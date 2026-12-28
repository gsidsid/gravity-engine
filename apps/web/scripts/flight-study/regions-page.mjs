// A resource-control experiment. A skipped update leaves the corresponding
// resident scene in place. It can produce missing, stale or misplaced detail.
export function recordRegions(variants){
  let row,gap={},measuring=false,omit=''
  const workers={},seen=new WeakMap()
  const clock=()=>performance.now()
  const add=(table,key,ms,cut=false)=>{
    const a=table[key]??=[0,0,0,0]
    a[0]++
    a[1]+=ms
    a[2]=Math.max(a[2],ms)
    if(cut)a[3]++
  }
  // Each callback can have substantial main-thread work after receiving
  // a worker result, including new requests. Never block or reorder it.
  window.Worker=class extends window.Worker{
    constructor(url,...args){
      super(url,...args)
      this.studyName=/([\w]+)\.worker(?:-|\.)/.exec(String(url))?.[1]??'other'
      workers[this.studyName]=(workers[this.studyName]??0)+1
    }
    get onmessage(){return this.studyHandler??null}
    set onmessage(fn){
      this.studyHandler=fn
      if(typeof fn!=='function'){super.onmessage=fn;return}
      super.onmessage=event=>{
        if(!measuring)return fn.call(this,event)
        const start=clock()
        try{return fn.call(this,event)}
        finally{add(gap,'worker.'+this.studyName,clock()-start)}
      }
    }
  }
  function wrap(obj,method,label,cut=label){
    if(!obj||typeof obj[method]!=='function')return
    let methods=seen.get(obj)
    if(!methods)seen.set(obj,methods=new Set())
    if(methods.has(method))return
    methods.add(method)
    const fn=obj[method]
    obj[method]=function(...args){
      if(!measuring)return fn.apply(this,args)
      const counts=row?.calls??gap
      if(row&&omit===cut){
        add(counts,label,0,true)
        return
      }
      const start=clock()
      try{return fn.apply(this,args)}
      finally{add(counts,label,clock()-start)}
    }
  }
  let land,plants
  window.__regions={
    owner(name,obj){
      if(obj&&!seen.has(obj)){
        if(name==='woods')wrap(obj,'update','woods')
        if(name==='clumps'){
          wrap(obj,'advance','clumps')
          wrap(obj,'show','clumpList','clumps')
        }
      }
      return obj
    },
    observe(frame,trace){
      const next=frame.planetScene?.auditRegionLand
      if(!next)return
      if(!trace.regions)trace.regions={variants,workers}
      wrap(frame.surface,'update','chart')
      if(land!==next){
        land=next
        wrap(land,'update','land')
        wrap(land,'follow','follow')
        wrap(land,'setDetail','contact')
        wrap(land,'receive','receive')
        wrap(land,'receiveRubble','rubble')
        wrap(land.terrain?.tiles,'update','tiles')
      }
      if(plants!==land.auditRegionPlants){
        plants=land.auditRegionPlants
        wrap(plants,'update','plants')
        wrap(plants,'place','place')
        wrap(plants,'settle','settle')
        wrap(plants?.turf,'update','lawn')
      }
    },
    begin(log,cut){
      const variant=variants[log.sequence]
      // Frame zero and all warm-up frames update every class. Keep worker
      // callbacks between frame zero and one in the first measured sample.
      measuring=true
      omit=log.frames.length?variant.omit:''
      row=cut.regions={key:variant.key,calls:{},gap}
      gap={}
    },
    end(){
      if(row&&plants?.turf?.stats)row.lawn={...plants.turf.stats}
      row=undefined
      omit=''
    },
  }
}
