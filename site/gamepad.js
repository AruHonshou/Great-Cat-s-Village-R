// Read the standard browser layout once per frame. Some browsers reuse and
// mutate Gamepad objects in place, so keep independent samples for edges.
export function padStyle(pad){
  if(/xbox|xinput|045e/i.test(pad?.id||''))return 'xbox'
  return /playstation|dualsense|dualshock|wireless controller|054c|sony|ps[345]/i.test(pad?.id||'')?'ps':'xbox'
}
export function axis(value,dead=.17){
  if(!Number.isFinite(value)||Math.abs(value)<=dead)return 0
  return Math.sign(value)*Math.min(1,(Math.abs(value)-dead)/(1-dead))
}
function snapshot(raw,slot){
  const axes=Array.from({length:4},(_,i)=>Math.min(1,Math.max(-1,Number(raw.axes?.[i])||0)))
  const buttons=Array.from({length:17},(_,i)=>{
    const b=raw.buttons?.[i]
    const value=Number(b?.value??b?.pressed??b)||0
    return {pressed:!!b?.pressed||value>=.5,value}
  })
  return {connected:true,index:raw.index??slot,id:raw.id||'',axes,buttons}
}
export function createGamepad(getPads=()=>globalThis.navigator?.getGamepads?.()){
  let last=new Map(),active=null
  return {
    lost:false,changed:false,
    read(){
      let slots
      try{slots=getPads()}catch{} // A parent frame can restrict access.
      const current=new Map()
      let moved
      if(slots)for(let i=0;i<slots.length;i++){
        const raw=slots[i]
        if(!raw||raw.connected===false)continue
        const pad=snapshot(raw,i)
        current.set(pad.index,pad)
        const prev=last.get(pad.index)
        if(pad.buttons.some((b,k)=>b.pressed&&!prev?.buttons[k].pressed)||
           pad.axes.some((v,k)=>k<2&&Math.abs(v)>.45&&Math.abs(prev?.axes[k]||0)<=.45))moved=pad
      }
      const same=active&&current.get(active.index)
      this.lost=!!active&&same?.id!==active.id
      const next=moved||same||current.values().next().value||null
      this.changed=this.lost||next?.index!==active?.index
      active=next
      last=current
      return active
    }
  }
}

// D-pad and left stick share edges. Only directions repeat, never confirm.
export function createPadNavigation({repeatVertical=true}={}){
  let previous=[],repeat=[],index
  return (pad,now=performance.now(),ignore=false)=>{
    if(!pad){previous=[];repeat=[];index=undefined;return []}
    if(index!==pad.index){previous=[];repeat=[];index=pad.index}
    const down=pad.buttons.map(b=>b.pressed)
    const [x,y]=pad.axes
    const directions=[-y,y,-x,x]
    directions.forEach((v,k)=>{down[12+k]||=v>(previous[12+k] ? .37 : .57)})
    const taps=down.map((held,i)=>{
      if(!held)return false
      const direction=(repeatVertical&&(i===12||i===13))||i===14||i===15
      const fresh=!previous[i]
      if(!fresh&&(!direction||now<repeat[i]))return false
      repeat[i]=now+(fresh?390:135)
      return !ignore
    })
    previous=down
    return taps
  }
}
