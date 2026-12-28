// Serialized into an instrumented browser page. Restrict the trial to
// still-standing, coarse, individually modelled trees. Never intercept
// the fallback cards, branches, shared plant stock or either fine grove.
export function installGrove(policy){
  const report={policy,eyes:[],jobs:[],errors:[]}
  const data=new WeakMap(),pumps=new Set(),known=new Map()
  let track,old,now
  const running=()=>globalThis.__routeLog?.frames?.length>0&&!globalThis.__routeLog.done
  const stamp=()=>({at:performance.now(),frame:now?.frame,recording:running()})
  // Exact source of the plant shader's heightfield sampler, NOT the raw
  // survey elevation or the blended contact material. Follow cellOffset
  // and onTriangle in land/foliage.ts and land/footing.ts. Return unknown
  // on the rim and outside the patch where a tile ledger would be needed.
  function sample(x,z){
    const field=now?.field
    if(!field?.nested)return
    const {east,south,heights}=field,n=east.length
    if(n!==257||heights.length!==n*n||x<=east[0]+.1||z<=south[0]+.1||x>=east[n-1]-.1||z>=south[n-1]-.1)return
    function cell(a){
      const t=Math.abs(a)
      return 128+Math.sign(a)*(t<=12?4*t:t<=28?48+2*(t-12):t<=48?80+t-28:t<=80?100+.5*(t-48):116+.25*(t-80))
    }
    const u=cell(x-(east[0]+east[n-1])/2),v=cell(z-(south[0]+south[n-1])/2)
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*n+i
    const h=a+b<=1?heights[k]*(1-a-b)+heights[k+1]*a+heights[k+n]*b:
      heights[k+n+1]*(a+b-1)+heights[k+1]*(1-b)+heights[k+n]*(1-a)
    const p=now.root.position
    return h-now.fall(Math.hypot(x+p.x,z+p.z))
  }
  function radius(o){
    const y=sample(o.x,o.z)
    if(!Number.isFinite(y))return
    const [a,b,c]=now.eye,x=o.x-a,z=o.z-c
    const d=Math.hypot(x,y-b,z)
    const ahead=now.step?(x*now.dx+z*now.dz)/now.step:0
    return {d,y,ahead}
  }
  // The 0.25 m guard exceeds the arithmetic error of this near-field
  // diagnostic. Never infer safety from y of a coarse scatter record.
  function probe(o){
    const r=now&&radius(o)
    // Optional ceiling if the next forward job would simply fill the
    // released slot. Protect a two-step descent at the measured rate.
    // This is an extrapolation and stops on any brake, cut or zoom.
    const high=!!(r&&old&&now.eye[1]-r.y>47.25+2*Math.max(0,old.eye[1]-now.eye[1]))
    const defer=!!(running()&&r&&now.steady&&r.d>47.25&&(r.ahead< -1||policy==='glide'&&high)&&
      !now.down.has(o.id)&&now.patches[Math.floor(o.id/65536)]?.trees[(o.id%65536)*8]===o.x)
    return {...r,defer,high}
  }
  function look(job){
    const row=data.get(job)
    return row.coarse?probe(job.order):{defer:false}
  }
  globalThis.__groveStudy={
    eye(root,patches,eye,gaze,fov,down,field,fall){
      if(!globalThis.__routeLog||globalThis.__routeLog.done)return
      if(track&&track!==root){
        if(running())report.errors.push('Chart changed during measurement')
        known.clear()
        now=undefined
      }
      track=root
      old=now
      const frame=globalThis.__routeLog.frames.length
      const dx=old?eye[0]-old.eye[0]:0,dz=old?eye[2]-old.eye[2]:0,step=Math.hypot(dx,dz)
      const dot=old?gaze.x*old.gaze[0]+gaze.y*old.gaze[1]+gaze.z*old.gaze[2]:0
      const straight=step>=1&&step<=32&&old&&old.frame+1===frame&&dot>.995&&
        Math.abs(eye[1]-old.eye[1])<1&&Math.abs(fov-old.fov)<.001
      const steady=!!(straight&&old.straight&&(dx*old.dx+dz*old.dz)>.985*step*old.step)
      now={root,patches,eye,gaze:[gaze.x,gaze.y,gaze.z],fov,field,fall,frame,down,steady,straight,dx,dz,step}
    },
    ask(job,pump){
      pumps.add(pump)
      const {id,x,z,fine,leaves,height,species}=job.order
      const coarse=!fine&&leaves===8192
      const row={id,x,z,height,species,coarse,fine,leaves,asked:stamp()}
      if(coarse)known.set(id,job.order)
      data.set(job,row)
      report.jobs.push(row)
    },
    choose(waiting){
      const first=waiting.values().next().value
      let chosen=first,state=look(first)
      if(state.defer&&policy!=='fifo'){
        chosen=undefined
        const bypassed=[]
        for(const job of waiting){
          const s=look(job)
          if(!s.defer){chosen=job;state=s;break}
          bypassed.push([data.get(job),s])
        }
        if(!chosen&&policy==='rank')chosen=first
        else {
          for(const [row,s] of bypassed)row.delayed??={...stamp(),...s}
          if(!chosen)return
        }
      }
      const row=data.get(chosen)
      row.sent={...stamp(),...state,eye:now?.eye,bypass:chosen!==first,waiting:waiting.size}
      return chosen
    },
    cancel(job){data.get(job).cancel=stamp()},
    receive(job,result){data.get(job).reply={...stamp(),workerMs:result.ms}},
    dispose(pump){pumps.delete(pump)},
    draw(root,lists){
      if(!now||track!==root||globalThis.__routeLog?.done)return
      // Revisit deferred work on every view, including braking or a turn
      // without a new local planting survey. Never mutate a posted job.
      for(const pump of pumps)pump()
      if(!lists){if(running())report.errors.push('Missing branch list');return}
      const {eye,frame,steady,step,field,down}=now
      const samples=[]
      for(const [id,o] of known){
        if(Math.hypot(o.x-eye[0],o.z-eye[2])>56)continue
        const r=radius(o)
        samples.push({id,...r,full:lists.grown.has(id),branch:lists.branches.has(id),
          hidden:lists.hidden.has(id),down:down.has(id)})
      }
      report.eyes[frame]={frame,at:performance.now(),eye,steady,step,nested:!!field?.nested,samples}
    },
    report,
  }
}
