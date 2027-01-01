// Playwright installs this before flight. Read all 104 pairs in a single
// submission after the route. Older checkouts time a standalone compute
// pass. RaySynapse's camera includes the spatial method, so measure from
// that pass through the end of the native resolve for every method.
export function watchResolve() {
  const first=23, last=126, count=last-first+1
  const state=window.aaCost={samples:[]}
  let device,queries,lost=false,next=first,collection,open

  window.__aliasTimestamp=(gpu,method,width,height,times=1,scope='resolve')=>{
    const index=window.__flightPhase-34
    if(!(index>=first&&index<=last))return
    if(index!==next||times!==1)throw Error('Missing or repeated resolve at frame '+index)
    if(!device){
      device=gpu
      state.method=method
      state.scope=scope
      state.viewport=[0,0,width,height]
      state.available=device.features.has('timestamp-query')
      if(state.available)queries=device.createQuerySet({label:'Flight resolve',type:'timestamp',count:2*count})
      else state.reason='timestamp-query unavailable'
      void device.lost.then(()=>{lost=true})
    }
    if(lost||device!==gpu||method!==state.method||scope!==state.scope||width!==state.viewport[2]||height!==state.viewport[3])
      throw Error('Resolve device, method or output changed at frame '+index)
    next++
    if(!queries)return
    const start=2*(index-first)
    return {querySet:queries,beginningOfPassWriteIndex:start,endOfPassWriteIndex:start+1}
  }

  window.__aliasNativePass=(flight,pass,method)=>{
    const index=window.__flightPhase-34
    if(!flight||!(index>=first&&index<=last))return
    const start=pass.label==='Opaque'||pass.label==='Opaque and transparent'
    if(!start&&pass.label!=='Temporal resolve')return
    if(pass.timestampWrites)throw Error('The flight pass already has timestamp writes')
    if(start){
      if(open)throw Error('Missing native resolve after camera at '+open.index)
      const {device,lens:{width,height}}=flight
      const pair=window.__aliasTimestamp(device,method,width,height,1,'camera through resolve')
      open={index,pair}
      if(pair)pass.timestampWrites={querySet:pair.querySet,beginningOfPassWriteIndex:pair.beginningOfPassWriteIndex}
    }else{
      if(open?.index!==index)throw Error('Unpaired native resolve at '+index)
      const {pair}=open
      if(pair)pass.timestampWrites={querySet:pair.querySet,endOfPassWriteIndex:pair.endOfPassWriteIndex}
      open=undefined
    }
  }

  async function collect() {
    let result,copy,timer
    try{
      if(!device||next!==last+1||lost||open)throw Error('Missing or interrupted resolve at frame '+next)
      if(!state.available)return state
      // Each query occupies eight bytes. A single range starts at offset
      // zero, satisfying the 256-byte alignment requirement for resolves.
      const size=16*count
      result=device.createBuffer({size,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC})
      copy=device.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
      const encoder=device.createCommandEncoder({label:'Read flight resolve timestamps'})
      encoder.resolveQuerySet(queries,0,2*count,result,0)
      encoder.copyBufferToBuffer(result,0,copy,0,size)
      device.queue.submit([encoder.finish()])
      await Promise.race([
        copy.mapAsync(GPUMapMode.READ),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('GPU timestamp readback timed out')),15000)}),
      ])
      if(lost)throw Error('Device lost during resolve timing')
      const stamps=new BigUint64Array(copy.getMappedRange())
      for(let i=0;i<count;i++){
        const start=stamps[2*i],end=stamps[2*i+1],index=first+i
        // Unwritten queries resolve to zero. Equal, nonzero timestamps are
        // real readings on quantized clocks and must stay in the sample.
        if(!start||end<start)throw Error('Invalid GPU timestamps at frame '+index)
        state.samples.push({index,ms:Number(end-start)/1e6})
      }
      return state
    }finally{
      clearTimeout(timer)
      if(copy?.mapState==='mapped')copy.unmap()
      copy?.destroy()
      result?.destroy()
      queries?.destroy()
    }
  }
  window.collectCost=()=>collection??=collect()
}
