// profile.mjs BUILD forest OUT --plain --settle --wood
// Only the dedicated far tree worker's handshake and its replies are traced.
// Record actual atlas writes during keep(), independently of request intent.
export function recordWood(){
  const log=window.__woodEvidence={version:1,batches:[],errors:[],workers:0,
    layout:'id, species, x, z, height, seed, usedRows, bodySlot, limbSlot. A negative slot means no write. Frame n covers the interval before frame n. Frame zero includes launch and warm-up.'}
  const workers=new WeakMap(), proto=Worker.prototype, send=proto.postMessage
  const gl=WebGL2RenderingContext.prototype, upload=gl.texSubImage2D
  let active, batch, item, sequence=0
  function fail(why){if(log.errors.length<8)log.errors.push(why)}
  const at=()=>{
    const route=window.__routeLog
    return [route?.mode??'startup',route?.frames.length??0,!!route?.done]
  }
  gl.texSubImage2D=function(target,level,x,y,w,h,format,type,data){
    const value=upload.apply(this,arguments)
    if(active){
      // A strip always ends at the last packet read by woodStrips.
      // A rejected packet, a gap in slots or a row break ends the run.
      if(w>=18&&w%18===0&&h===25&&data?.byteLength===w*h*2){
        const n=w/18
        if(x%18||y%25||x+w>56*18||item<n-1)fail('Wrong body strip')
        else for(let i=0;i<n;i++){
          const row=batch.rows[item+1-n+i]
          if(row[7]!==-1)fail('Duplicate body slot')
          row[7]=y/25*56+x/18+i
        }
      }else if(h>=1&&h<=24&&w<=192&&x===0&&data?.byteLength===16*w*h&&item>=h-1){
        for(let i=0;i<h;i++){
          const k=item+1-h+i,row=batch.rows[k]
          if(row[8]!==-1||row[6]>w||(data[4*w*i+3]&65535)!==row[6])fail('Wrong limb strip')
          row[8]=y+i
          batch.width[k]=w
        }
      }else fail('Unexpected atlas upload '+w+'x'+h)
      batch.uploads++
    }
    return value
  }
  function observe(worker){
    const state={worker:++log.workers,pending:[],seen:new Map()}
    workers.set(worker,state)
    const receive=worker.onmessage
    if(typeof receive!=='function'){fail('Missing far worker receiver');return state}
    worker.onmessage=function(event){
      const {data}=event
      if(data.habits)return receive.call(this,event)
      const b=state.pending.shift(), packed=data.grown
      if(!b||b.rows.length!==data.ids.length||packed.length!==b.rows.length){
        fail('Unmatched far packet')
        return receive.call(this,event)
      }
      b.end=at()
      b.received=++sequence
      b.ms=data.ms
      b.bytes=0
      b.sizes=[]
      b.width=new Array(b.rows.length).fill(0)
      b.uploads=0
      for(const [i,p] of packed.entries()){
        const row=b.rows[i]
        if(row[0]!==data.ids[i])fail('Reply address mismatch')
        if(p===null){
          const prior=state.seen.get(row[0])
          if(!prior||!b.cached.includes(i)||prior.world!==b.world||
              !prior.row.slice(0,6).every((n,j)=>Object.is(n,row[j])))fail('Unmatched cached reply')
          row[6]=prior?.row[6]??0
          b.sizes.push(0)
          continue
        }
        row[6]=p.table[3]&65535
        state.seen.set(row[0],{world:b.world,row})
        const bytes=p.body.buffer.byteLength+p.table.buffer.byteLength
        b.sizes.push(bytes)
        b.bytes+=bytes
        if((p.table.byteLength!==3072&&p.table.byteLength!==16*row[6])||p.body.byteLength!==776||
           row[6]!==p.count||row[6]<1||row[6]>192)fail('Unexpected packet layout')
      }
      // Keep original typed arrays and native MessageEvent. Only the array
      // selecting the current reply item gets an observer during dispatch.
      batch=b
      data.grown=new Proxy(packed,{get(target,k){
        if(typeof k==='string'&&Number.isInteger(+k))active=b.rows[item=+k]
        return target[k]
      }})
      try{return receive.call(this,event)}
      finally{active=batch=undefined;data.grown=packed}
    }
    return state
  }
  proto.postMessage=function(q){
    if(q&&typeof q.measured==='boolean'&&Number.isFinite(q.world)&&Array.isArray(q.trees)&&!q.trees.length)
      observe(this)
    const state=workers.get(this)
    if(state&&q.trees.length){
      const rows=q.trees.map(({id,tree:t})=>[id,t.species,t.x,t.z,t.height,t.seed,0,-1,-1])
      const cached=q.trees.flatMap((t,i)=>t.cached?[i]:[])
      const batch={worker:state.worker,world:q.world,start:at(),issued:++sequence,rows,cached}
      state.pending.push(batch)
      log.batches.push(batch)
    }
    return send.apply(this,arguments)
  }
}

export function woodSummary(log){
  const seen=new Set(), totals={}
  for(const b of log.batches){
    if(!b.end)continue
    const [mode,index,done]=b.end
    const k=mode+(done?' after':index===0?' warm':'')
    const r=totals[k]??={trees:0,repeats:0,hits:0,workerMs:0,transfer:0,bodies:0,limbs:0,limbOnly:0,neither:0,
      atlas:0,livePrefix:0,uploads:0}
    r.workerMs+=b.ms
    r.transfer+=b.bytes
    r.uploads+=b.uploads??b.rows.reduce((n,r)=>n+Number(r[7]>=0)+Number(r[8]>=0),0)
    for(const [j,[id,s,x,z,h,seed,n,body,limb]] of b.rows.entries()){
      const key=JSON.stringify([b.worker,b.world,id,s,x,z,h,seed])
      r.trees++
      if(b.sizes?.[j]===0)r.hits++
      if(seen.has(key))r.repeats++
      seen.add(key)
      if(body>=0){r.bodies++;r.atlas+=900;r.livePrefix+=900}
      if(limb>=0){r.limbs++;r.atlas+=16*(b.width?.[j]??192);r.livePrefix+=n*16}
      if(limb>=0&&body<0)r.limbOnly++
      if(limb<0&&body<0)r.neither++
    }
  }
  return totals
}
