window.NECO_SITE_CONFIG=Object.freeze({
  packBase:['localhost','127.0.0.1','[::1]'].includes(location.hostname)
    ? '' : 'https://neco-arc-packs.aruhonshou.workers.dev/catalog-downloads/',
  duelUrl:new URL('arcade/index.html',document.baseURI).href,
  apiBase:'https://great-cats-village-api.aruhonshou.workers.dev',
  downloadBase:'https://github.com/AruHonshou/Great-Cat-s-Village-R/releases/download/individual-2026-12-14/'
});
