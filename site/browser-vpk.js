// Standalone Source 2 VPK v2, matching _build/compose.py and lib/vpkwrite.py.
// All input/output offsets refer to OPFS files, not in-memory array indexes.
const LIMIT = 1_500_000_000;
const HEADER = 28, TAIL = 48, CHUNK = 1024 * 1024;
const utf8 = new TextEncoder();

function check(ok) {
  if (!ok) throw new Error('Invalid VPK resource or incomplete file');
}

// Python sorts Unicode scalar values, not locale-specific collation weights.
function compare(a, b) {
  if (a === b) return 0;
  for (let i = 0; i < a.length && i < b.length; i++) {
    const av = a.codePointAt(i), bv = b.codePointAt(i);
    if (av !== bv) return av - bv;
    if (av > 0xffff) i++;
  }
  return a.length - b.length;
}

function addName(tree, path, block) {
  const slash = path.lastIndexOf('/');
  const dir = (slash < 0 ? '' : path.slice(0, slash)) || ' ';
  const file = path.slice(slash + 1), dot = file.lastIndexOf('.');
  const name = dot < 0 ? file : file.slice(0, dot);
  const ext = (dot < 0 ? '' : file.slice(dot + 1)) || ' ';
  check(name && !path.includes('\0'));
  if (!tree.has(ext)) tree.set(ext, new Map());
  const dirs = tree.get(ext);
  if (!dirs.has(dir)) dirs.set(dir, []);
  dirs.get(dir).push({name, block});
}

function plan(batch, index) {
  const tree = new Map();
  for (const block of batch.blocks) {
    for (const path of block.names) addName(tree, path, block);
  }
  // Name cost from the desktop first-fit heuristic is an upper bound on
  // directory bytes. Repeated extensions and directory names are stored once.
  const maxTree = batch.cost - batch.blocks.reduce((n, b) => n + b.size, 0) + 1;
  const buf = new Uint8Array(HEADER + maxTree);
  const view = new DataView(buf.buffer);
  const order = [];
  let p = HEADER, dataSize = 0;
  function string(text) {
    const {read, written} = utf8.encodeInto(text, buf.subarray(p));
    check(read === text.length);
    p += written + 1;
  }
  for (const ext of [...tree.keys()].sort(compare)) {
    string(ext);
    const dirs = tree.get(ext);
    for (const dir of [...dirs.keys()].sort(compare)) {
      string(dir);
      for (const {name, block} of dirs.get(dir).sort((a,b) => compare(a.name,b.name))) {
        if (block.start === undefined) {
          block.start = dataSize;
          dataSize += block.size;
          order.push(block);
        }
        string(name);
        view.setUint32(p, block.crc, true);
        view.setUint16(p + 4, 0, true);
        view.setUint16(p + 6, 0x7fff, true);
        view.setUint32(p + 8, block.start, true);
        view.setUint32(p + 12, block.size, true);
        view.setUint16(p + 16, 0xffff, true);
        p += 18;
      }
      p++;
    }
    p++;
  }
  p++;
  check(p <= buf.length && dataSize < 2 ** 32);
  const header = [0x55aa1234, 2, p - HEADER, dataSize, 0, TAIL, 0];
  header.forEach((value, i) => view.setUint32(i * 4, value, true));
  return {name: 'pak' + (80 + index) + '_dir.vpk', size: p + dataSize + TAIL,
          prefix: buf.subarray(0,p), order};
}

export function splitVpk(entries) {
  const unique = new Map(), paths = new Set(), bins = [];
  for (const {name, crc, size, digest, offset} of entries) {
    const path = name.replaceAll('\\','/'), key = path.toLowerCase();
    check(!paths.has(key) && Number.isSafeInteger(offset) && offset >= 0 &&
          Number.isSafeInteger(size) && size >= 0 && Number.isSafeInteger(offset + size) &&
          Number.isInteger(crc) && crc >= 0 && crc <= 0xffffffff &&
          typeof digest === 'string' && /^[0-9a-f]{64}$/.test(digest));
    paths.add(key);
    if (!unique.has(digest)) unique.set(digest, {size, digest, crc, offset, names:[], cost:size});
    const block = unique.get(digest);
    check(block.size === size && block.crc === crc);
    block.names.push(path);
    block.cost += utf8.encode(path).length + 28;
  }
  check(unique.size > 0);
  // Stable ties preserve the first occurrence of a payload in the compressor.
  for (const block of [...unique.values()].sort((a, b) => b.size - a.size)) {
    check(block.cost <= LIMIT);
    let bin = bins.find(b => b.cost + block.cost <= LIMIT);
    if (!bin) {
      bin = {cost:0, blocks:[]};
      bins.push(bin);
    }
    bin.cost += block.cost;
    bin.blocks.push(block);
  }
  return bins.map(plan);
}

function transfer(handle, method, bytes, at) {
  let offset = 0;
  while (offset < bytes.length) {
    const n = handle[method](bytes.subarray(offset), {at:at + offset});
    check(n > 0 && n <= bytes.length - offset);
    offset += n;
  }
}

// Supply three initialized hash-wasm instances. Handles belong to the caller.
// MD5 is required by VPK v2. The independent integrity check uses SHA-256.
export function writeVpk(part, source, output, {sha256,md5,crc32}, onProgress = () => {}) {
  const {prefix, order, size, name} = part;
  check(source !== output);
  output.truncate(0);
  const buf = new Uint8Array(CHUNK), tail = new Uint8Array(TAIL);
  tail.set(md5.init().update(prefix.subarray(HEADER)).digest('binary'));
  tail.set(md5.init().digest('binary'), 16);
  sha256.init();
  md5.init();
  let position = 0, progress = -1;
  function report(n) {
    const value = Math.floor(1000 * n / (2 * size));
    if (value !== progress) onProgress(value / 1000);
    progress = value;
  }
  function append(bytes) {
    transfer(output, 'write', bytes, position);
    sha256.update(bytes);
    md5.update(bytes);
    position += bytes.length;
    report(position);
  }
  append(prefix);
  let used = 0;
  for (const block of order) {
    crc32.init();
    for (let read = 0; read < block.size;) {
      const n = Math.min(CHUNK - used, block.size - read);
      const bytes = buf.subarray(used, used + n);
      transfer(source, 'read', bytes, block.offset + read);
      crc32.update(bytes);
      read += n;
      used += n;
      if (used === CHUNK) {
        append(buf);
        used = 0;
      }
    }
    check(parseInt(crc32.digest(), 16) === block.crc);
  }
  if (used) append(buf.subarray(0, used));
  tail.set(md5.update(tail.subarray(0, 32)).digest('binary'), 32);
  transfer(output, 'write', tail, position);
  const digest = sha256.update(tail).digest();
  output.flush();
  check(position + TAIL === size && output.getSize() === size);

  // Re-read the physical file. Every path references a checked block, and
  // both directory and footer must exactly match their serialized bytes.
  position = 0;
  crc32.init();
  function fetchBlock(n) {
    const bytes = buf.subarray(0, n);
    transfer(output, 'read', bytes, position);
    crc32.update(bytes);
    position += n;
    report(size + position);
    return bytes;
  }
  function match(expected) {
    for (let i = 0; i < expected.length; i += CHUNK) {
      const bytes = fetchBlock(Math.min(CHUNK, expected.length - i));
      for (let j = 0; j < bytes.length; j++) check(bytes[j] === expected[i + j]);
    }
  }
  match(prefix);
  let chunk = buf.subarray(0, 0), cursor = 0;
  for (const block of order) {
    check(position - chunk.length + cursor === prefix.length + block.start);
    sha256.init();
    for (let left = block.size; left > 0;) {
      if (cursor === chunk.length) {
        const n = Math.min(CHUNK, size - TAIL - position);
        check(n > 0);
        chunk = fetchBlock(n);
        cursor = 0;
      }
      const n = Math.min(chunk.length - cursor, left);
      sha256.update(chunk.subarray(cursor, cursor + n));
      left -= n;
      cursor += n;
    }
    check(sha256.digest() === block.digest);
  }
  check(position === size - TAIL && cursor === chunk.length);
  match(tail);
  return {name, bytes:size, sha256:digest, crc:parseInt(crc32.digest(),16)};
}
