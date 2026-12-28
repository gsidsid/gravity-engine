// Extends the existing region and draw probes. In a cut the previous scene
// remains resident. Never cut startup, workers, frame zero, or camera updates.
export function recordUrban(variants,recordRegions){
  recordRegions(variants)
  const base=window.__regions,seen=new WeakMap()
  let row,omit='',phase='',inside=false,selection,profiled=false
  const clock=()=>performance.now()
  function add(target,name,ms,cut=false){
    const a=target[name]??=[0,0,0,0]
    a[0]++;a[1]+=ms;a[2]=Math.max(a[2],ms)
    if(cut)a[3]++
  }
  const pack={
    traffic:'mobility',arrivals:'mobility',freight:'mobility',express:'mobility',aerial:'mobility',
    walkers:'mobility',media:'mobility',signs:'mobility',
    districts:'district',streetscape:'district',
    port:'terminal',flights:'terminal',transit:'terminal',
    standing:'standing',streetLights:'standing',
  }
  function method(obj,key,label,category=label){
    const original=obj[key]
    if(typeof original!=='function')throw Error('Missing '+label+'.'+key)
    obj[key]=function(...args){
      if(!row||!inside)return original.apply(this,args)
      const skip=!!omit&&(category===omit||pack[category]===omit)
      if(skip){
        add(row.calls,label,0,true)
        // Prevent the entire begin/populate/end transaction. Never clear the
        // resident placements or interfere with a partial worker reply.
        return label==='selection'?false:undefined
      }
      const parent=phase
      phase=label
      const start=clock()
      let changed
      try{
        if(label==='stream'){
          const model=this.loading
          row.queue={backlog:this.backlog.length,models:this.models.size,parked:this.parked.size,
            active:!!this.terminal.active,key:model?.key,stale:!!model&&model.used!==this.tick}
        }
        if(['cancel','load','install','promote'].includes(label)){
          row.events.push([label,(label==='cancel'?this.loading:args[0])?.key??'unknown'])
        }
        if(label==='publish'&&selection!=null){
          add(row.calls,'populate',start-selection)
          selection=undefined
        }
        const result=original.apply(this,args)
        if(label==='selection')changed=result
        return result
      }finally{
        const end=clock()
        add(row.calls,label,end-start)
        if(label==='selection'&&changed)selection=end
        if(label==='stream'&&row.queue){
          row.queue.after=this.backlog.length
          row.queue.pending=!!this.pending
          row.queue.next=this.loading?.key
        }
        phase=parent
      }
    }
  }
  const contexts=new WeakSet()
  function instrument(frame){
    const chart=frame.surface
    if(!chart||contexts.has(chart))return
    contexts.add(chart)
    const update=chart.update
    chart.update=function(...args){
      if(!row)return update.apply(this,args)
      inside=true
      try{return update.apply(this,args)}
      finally{inside=false}
    }
    if(profiled)return
    profiled=true
    const gl=frame.scene.getEngine()._gl
    // GL calls include browser queue stalls. Keep their wall cost separate
    // within each owner so a busy GPU cannot masquerade as CPU geometry work.
    for(const name of ['bufferData','bufferSubData','texImage2D','texSubImage2D','texImage3D','texSubImage3D','generateMipmap']){
      const raw=gl[name]
      if(!raw)continue
      gl[name]=function(...args){
        if(!inside||!row)return raw.apply(this,args)
        const t=clock()
        try{return raw.apply(this,args)}
        finally{
          const ms=clock()-t
          add(row.gl,(phase||'chartOther')+'/'+name,ms)
          if(ms>=5&&row.blocked.length<12)row.blocked.push({name,phase,ms})
        }
      }
    }
  }
  window.__regions={
    ...base,
    owner(label,obj){
      if(label==='clumps'||label==='woods')return base.owner(label,obj)
      if(!obj||seen.has(obj))return obj
      seen.set(obj,label)
      if(label==='street'){
        method(obj,'begin','selection')
        method(obj,'end','publish')
        method(obj,'light','light')
        method(obj,'stream','stream')
        for(const key of ['cancel','install','promote','load'])method(obj,key,key)
      }else method(obj,'update',label)
      return obj
    },
    observe(f,trace){
      base.observe(f,trace)
      instrument(f)
    },
    begin(log,cut){
      base.begin(log,cut)
      row=cut.regions
      Object.assign(row,{events:[],gl:{},blocked:[]})
      omit=log.frames.length?variants[log.sequence].omit:''
      phase=''
      selection=undefined
    },
    end(){
      if(row&&selection!=null)row.partial=true
      base.end()
      row=undefined
      omit=''
    },
  }
}
