// Use the same module keys as the desktop builder in selection.json.
export class Collection {
  constructor(items){
    this.items=items.filter(item=>item.kind==='standalone');
    this.byId=new Map(this.items.map(item=>[item.id,item]));
    this.byKey=new Map(this.items.map(item=>[item.moduleId,item]));
    this.ids=new Set();
    this.edition='Original Size';
  }
  get entries(){return this.items.filter(item=>this.ids.has(item.id))}
  add(id){
    const item=this.byId.get(id);
    if(!item)throw Error('invalid_selection');
    const replaced=[];
    for(const key of ['chooseOneWith','includes','includedIn']){
      for(const other of item[key]||[])if(this.ids.delete(other))replaced.push(other);
    }
    this.ids.add(id);
    return replaced;
  }
  // For a batch, keep the concerts and team names separately editable.
  // Prefer a previously chosen hideout to the Christmas default.
  defaults(folder){
    return this.items.filter(item=>(!folder||item.folder===folder)&&
      (!item.edition||item.edition===this.edition)&&!item.includes?.length&&
      (item.edition||!item.chooseOneWith?.length||this.ids.has(item.id)||
        item.chooseOneWith.every(other=>!this.ids.has(other)&&item.id<other)));
  }
  select(folder){
    const replaced=[];
    for(const item of this.defaults(folder))replaced.push(...this.add(item.id));
    return replaced;
  }
  export(){return {selection:this.entries.map(item=>item.moduleId)}}
  load(data){
    const keys=data?.selection;
    if(!Array.isArray(keys)||keys.length>this.items.length||keys.some(key=>!this.byKey.has(key)))
      throw Error('invalid_selection');
    const next=new Collection(this.items);
    const replaced=[];
    for(const key of keys)replaced.push(...next.add(this.byKey.get(key).id));
    this.ids=next.ids;
    const heroes=next.entries.filter(item=>item.edition);
    this.edition=heroes.length&&heroes.every(item=>item.edition==='Big Model')?'Big Model':'Original Size';
    return replaced;
  }
}
