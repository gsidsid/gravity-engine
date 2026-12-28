// Installed by Playwright before the first fixture module. Observe only.
// Leave the real worker URLs, posts, transferable buffers, response values,
// task order and WebGL inputs untouched. No forced synchronization.
export function installWorkerLoad({budget=8*1024*1024,capture=false,surveyLimit=0}={}) {
  const data=window.__workerLoad={version:1,workers:[],jobs:[],errors:[],budget,peak:0,
    evictions:0,timing:{post:0,receive:0},observed:{charts:0,orders:0}}
  // Keep complete input/output pairs only. Convert to portable byte
  // strings after measurement, without retaining actual worker replies.
  const samples=[],counts=new Map()
  let kept=0
  if(capture)data.captures={}
  if(capture)window.__workerLoadSample=(sequence,start=0,size=samples.length)=>{
    function encode(a){
      let str=''
      for(let i=0;i<a.length;i+=16384)str+=String.fromCharCode(...a.subarray(i,i+16384))
      return btoa(str)
    }
    return samples.slice(start,start+size).filter(s=>s.sequence===sequence).map(({input,room,arrays,...rest})=>
      ({...rest,input:encode(input),room:encode(room),arrays:arrays.map(encode)}))
  }
  if(capture)window.__workerLoadRelease=()=>{
    samples.length=0
    counts.clear()
    kept=0
  }
  const fail=why=>{ if(data.errors.length<12)data.errors.push(String(why).slice(0,320)) }
  const stamp=()=>{
    const r=window.__routeLog
    return [r?.sequence??-1,r?.frames.length??0,!!r?.done]
  }
  const at=()=>performance.now()
  const bytes=view=>new Uint8Array(view.buffer,view.byteOffset,view.byteLength)
  function equal(a,b) {
    if(a.length!==b.length)return false
    for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false
    return true
  }
  // Verify every survey and afar input, including the heights of the dynamically
  // changing drawn surface. ID is only echoed. Do not infer reuse from a
  // repeat of the signed tile address, a slot collision, or close colours.
  const history=new Map(), cache=new Map(), live=new Set(), slots=new Map()
  let used=0
  const recent=(map,key,value,limit)=>{
    map.delete(key)
    map.set(key,value)
    if(map.size>limit)map.delete(map.keys().next().value)
  }
  function pasture(q,p) {
    const kind=['sow','afar','strew','survey'].find(k=>q[k])
    const t=q[kind],j=p.job
    j.kind=kind
    j.id=t.id
    j.scale=t.scale??t.ring??t.level
    j.i=t.i
    j.j=t.j
    const key=p.key=[kind,t.world,j.scale,t.i,t.j].join('/')
    p.world=t.world
    const previous=history.get(key)
    if(previous){
      j.sameAddress=true
      if(previous.start[0]===j.start[0] && previous.start[1] && !previous.start[2])j.sameArm=true
    }
    if(live.has(key)) j.racing=true
    live.add(key)
    recent(history,key,j,65536)
    if(kind!=='survey'&&kind!=='afar')return
    const allowed=kind==='survey'?['id','world','i','j','n','scale','ground']:
      ['id','world','i','j','n','ring','minimum','room','ground']
    if(!(t.ground instanceof Float32Array) ||
      Object.keys(t).some(k=>!allowed.includes(k)))
      throw Error('Unrecognized survey inputs')
    const n=p.n=t.n??4
    if(t.ground.length!==15*(n+1)**2)throw Error('Unexpected survey size')
    if(kind==='survey'){
      const wrap=v=>(v%8+8)%8
      const slot=(j.scale*8+wrap(t.j))*8+wrap(t.i)
      p.slot=slot
      // One pasture worker belongs to one lawn. Never infer reassignment
      // from a different lawn during survey handoff (or from its helper).
      p.owner=[j.worker,t.world,slot].join('/')
      const owner=slots.get(p.owner)
      if(owner&&!owner.job.end&&owner.key!==key){
        owner.job.superseded=true
        owner.job.supersededAt=at()
      }
      slots.set(p.owner,p)
    }
    p.minimum=t.minimum
    p.m=t.room?.m
    p.room=t.room?bytes(t.room.metres).slice():new Uint8Array()
    p.input=bytes(t.ground).slice()
    const last=p.last=cache.get(key)
    if(last){
      if(last.n===n && equal(last.input,p.input) && Object.is(last.minimum,p.minimum)
          && last.m===p.m && equal(last.room,p.room)){
        j.exact=true
        j.samePassHit=last.index>0&&last.sequence===j.start[0]&&!last.done
      }else{
        j.changed=true
        if(last.n===n){
          let mask=0,max=0
          const a=new Float32Array(last.input.buffer), b=t.ground
          for(let i=0;i<b.length;i++)if(!Object.is(a[i],b[i])){
            mask|=1<<(i%15)
            max=Math.max(max,Math.abs(a[i]-b[i]))
          }
          j.channels=mask
          j.maxDelta=max
        }
      }
    }
  }
  function output(p,d) {
    const j=p.job
    let arrays, fields
    if(j.kind==='survey'){
      const c=d.chart
      if(!(c.pixels instanceof Uint8Array) || c.pixels.length!==1024 ||
         !(c.heights instanceof Float32Array) || c.heights.length!==16)
        throw Error('Unexpected survey reply')
      p.pixels=c.pixels
      arrays=[bytes(c.pixels),bytes(c.heights)]
    }else{
      const {blades,ranks,count,level,sight}=d.plot
      if(blades.byteLength!==count*16||level!==j.scale)throw Error('Unexpected afar reply')
      arrays=[new Uint8Array(blades),bytes(ranks)]
      if(sight)arrays.push(bytes(sight.counts))
      fields=sight?.minimum
    }
    j.bytes=arrays.reduce((n,a)=>n+a.length,0)
    if(p.last){
      j.sameOutput=arrays.length===p.last.arrays.length&&Object.is(fields,p.last.fields)
        &&arrays.every((a,i)=>equal(a,p.last.arrays[i]))
      if(j.exact&&!j.sameOutput)fail('Same input produced different pasture output')
    }
    const k=p.key,prior=cache.get(k)
    if(prior){used-=prior.bytes;cache.delete(k)}
    const cost=p.input.length+p.room.length+j.bytes
    const sample={input:p.input,n:p.n,m:p.m,minimum:p.minimum,room:p.room,arrays:arrays.map(a=>a.slice()),
      fields,bytes:cost,sequence:j.start[0],index:j.start[1],done:j.start[2]}
    cache.set(k,sample)
    if(capture&&sample.index&&!sample.done&&sample.sequence===j.end[0]&&!j.end[2]&&(!surveyLimit||j.kind==='survey')){
      const report=data.captures[sample.sequence]??={accepted:0,bytes:0,omitted:0}
      const group=[sample.sequence,j.kind,j.scale].join('/'), n=counts.get(group)??0
      if(surveyLimit?samples.length<surveyLimit&&kept+cost<=surveyLimit*5948:n<40&&kept+cost<=16*1024*1024){
        samples.push({...sample,world:p.world,id:j.id,i:j.i,j:j.j,scale:j.scale,kind:j.kind,worker:j.worker})
        counts.set(group,n+1)
        kept+=cost
        report.accepted++
        report.bytes+=cost
      }else report.omitted++
    }
    used+=cost
    while(used>budget&&cache.size){
      const victim=cache.keys().next().value
      used-=cache.get(victim).bytes
      cache.delete(victim)
      data.evictions++
    }
    data.peak=Math.max(data.peak,used)
    if(slots.get(p.owner)===p)slots.delete(p.owner)
  }
  const sameTree=(a,b)=>Object.is(a.x,b.x)&&Object.is(a.z,b.z)&&Object.is(a.height,b.height)
    && Object.is(a.seed,b.seed)&&Object.is(a.species,b.species)
  function far(state,q,p) {
    p.list=q.trees
    p.world=q.world
    const j=p.job
    j.trees=q.trees.length
    j.cached=j.generated=j.repacked=j.localRepacked=0
    for(const {tree,id,cached} of q.trees){
      if(cached){j.cached++;continue}
      j.generated++
      const old=state.previous.get(id)
      if(old&&old.world===q.world&&sameTree(tree,old.tree)){
        j.repacked++
        if(old.sequence===j.start[0]&&old.index>0&&!old.done)j.localRepacked++
      }
    }
  }
  function packed(state,p,d) {
    if(d.grown.length!==p.list.length||d.ids.length!==p.list.length)
      throw Error('Incorrect far packet size')
    const j=p.job
    j.bytes=0
    for(let k=0;k<p.list.length;k++){
      const packet=d.grown[k],{id,tree,cached}=p.list[k]
      if(id!==d.ids[k] || !!cached !== (packet===null))throw Error('Incorrect far response order')
      if(!packet)continue
      j.bytes+=packet.body.byteLength+packet.table.byteLength
      recent(state.previous,id,{world:p.world,tree,sequence:j.start[0],index:j.start[1],done:j.start[2]},65536)
    }
  }
  function send(state,q) {
    const kind=state.info.name
    if((kind==='order'&&!q.eye)||(kind==='far'&&!q.trees.length)||(kind==='sowing'&&!q.p))return
    const j={kind,worker:state.info.index,start:stamp()},p={job:j}
    if(kind==='pasture')pasture(q,p)
    if(kind==='far')far(state,q,p)
    if(kind==='gardener'){
      const {id,slot,...shape}=q
      j.id=id
      j.slot=slot
      const k=JSON.stringify(shape)
      // Slot and the worker's evolving capacity estimate can affect the
      // packed bytes. A repeated shape alone is not a safe cache hit.
      if(state.previous.has(k))j.gardenShape=true
      recent(state.previous,k,true,8192)
    }
    if(kind==='sowing'){
      j.kind='floor'
      j.key=q.p.key
    }
    p.time=j.postedAt=at()
    state.queue.push(p)
    data.jobs.push(j)
  }
  function receive(state,d,time) {
    const kind=state.info.name
    if((kind==='far'&&d.habits)||(kind==='sowing'&&!d?.p))return
    const p=state.queue[0]
    if(!p)throw Error('Unmatched response for '+kind)
    // A sorting pass emits a branch survey first, then one draw list.
    if(kind==='order'&&d.ids){
      const j={kind:'selection',worker:p.job.worker,start:p.job.start,end:stamp(),
        bytes:d.ids.byteLength,trip:time-p.time}
      data.jobs.push(j)
      return {job:j}
    }
    state.queue.shift()
    const j=p.job
    j.end=stamp()
    j.trip=time-p.time
    if(kind!=='sowing'&&kind!=='order'){
      if(!(Number.isFinite(d.ms)&&d.ms>=0))throw Error('Missing worker clock '+kind)
      j.ms=d.ms
    }
    if(kind==='pasture'){
      live.delete(p.key)
      if((d.chart??d.plot??d.strewn)?.id!==j.id)throw Error('Mismatched pasture reply')
      if(j.kind==='survey'||j.kind==='afar')output(p,d)
      else j.bytes=d.plot?.blades?.byteLength??(d.strewn.mesh.byteLength+d.strewn.indices.byteLength)
    }
    if(kind==='far')packed(state,p,d)
    if(kind==='gardener'){
      if(d.id!==j.id||d.slot!==j.slot)throw Error('Mismatched gardener reply')
      j.bytes=d.data.byteLength+(d.leaves?d.leaves.table.byteLength+d.leaves.bounds.byteLength:0)
    }
    if(kind==='order'){
      if(!(d instanceof Float32Array))throw Error('Unexpected order reply')
      p.list=d
      j.bytes=d.byteLength
    }
    return p
  }
  let active
  const gl=WebGL2RenderingContext.prototype, image=gl.texSubImage2D, sub=gl.bufferSubData
  gl.texSubImage2D=function(target,level,x,y,w,h,format,type,src) {
    const result=image.apply(this,arguments)
    if(active?.pixels&&w===16&&h===16){
      if(src?.buffer!==active.pixels.buffer || x!==16*(active.slot%8) || y!==16*Math.floor(active.slot/8))
        fail('Could not identify matching chart upload')
      else{
        active.job.upload=true
        data.observed.charts++
      }
    }
    return result
  }
  gl.bufferSubData=function(target,offset,src) {
    const result=sub.apply(this,arguments)
    if(active?.job.kind==='order'&&src?.buffer===active.list.buffer){
      active.job.upload=true
      data.observed.orders++
    }
    return result
  }
  const states=new WeakMap()
  window.Worker=class extends window.Worker{
    constructor(url,...args) {
      super(url,...args)
      const name=/\/(far|pasture|order|gardener|sowing)\.worker[-.]/.exec(String(url))?.[1]
      if(!name)return
      const info={name,index:data.workers.length}
      data.workers.push(info)
      states.set(this,{info,previous:new Map(),queue:[]})
    }
    postMessage(q,...args) {
      const state=states.get(this)
      if(state){
        const before=at()
        try{send(state,q)}catch(e){fail(e)}
        data.timing.post+=at()-before
      }
      return super.postMessage(q,...args)
    }
    get onmessage(){return states.get(this)?.handler??super.onmessage}
    set onmessage(fn){
      const state=states.get(this)
      if(!state||typeof fn!=='function'){
        if(state)state.handler=undefined
        super.onmessage=fn
        return
      }
      state.handler=fn
      super.onmessage=event=>{
        const before=at()
        let p
        try{p=receive(state,event.data,before)}catch(e){fail(e)}
        const start=at(), parent=active, posts=data.timing.post
        data.timing.receive+=start-before
        active=p
        try{return fn.call(this,event)}
        finally{
          if(p)p.job.callback=Math.max(0,at()-start-(data.timing.post-posts))
          active=parent
        }
      }
    }
  }
}
