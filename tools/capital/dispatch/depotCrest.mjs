// Hosted under Node 24. Check the actual 12-float ember records and wet
// road emitters. Only replace the scene-to-pipeline lookup, never spill().
import {registerHooks} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const page=new URL('urban/carriageways/lighting.ts',root)
const lookup=registerHooks({
  resolve(spec,ctx,next){
    if(ctx.parentURL===page.href&&spec==='../../light/pipeline')
      return {url:'data:text/javascript,export%20const%20pipelineOf%3Ds%3D%3Es',shortCircuit:true}
    return next(spec,ctx)
  }
})
const {spill}=await import(page)
lookup.deregister()
const {EMBER}=await library('../light/embers.ts')
const {fleet,lamps}=await library('../urban/fleet.ts')
const {coachSlot,chassis}=await library('mobility/workshop/identity.ts')
const {coupeLamps}=await library('mobility/workshop/coupePlan.ts')
const {dot,sub,cross}=await library('../vessel/geometry.ts')
const {fall}=await library('../land/curve.ts')
const {Matrix}=await import(new URL('../../node_modules/@babylonjs/core/Maths/math.vector.js',root))
const {abs,hypot,cos,sin,max}=Math
const faults=new Set(),check=(ok,...msg)=>{if(!ok)faults.add(msg.join(' '))}
function hit(g,axis,hand,h,v){
  const {pos,idx,finish,uv,norm}=g
  let d=-Infinity,mat=-1,band=-1
  for(let j=0;j<idx.length;j+=3){
    const i=idx[j],k=3*i,r=3*idx[j+1],l=3*idx[j+2],x=2-axis
    if(norm[k+axis]*hand<.01)continue
    const u=pos[r+x]-pos[k+x],w=pos[l+x]-pos[k+x],X=h-pos[k+x]
    const a=pos[r+1]-pos[k+1],b=pos[l+1]-pos[k+1],Y=v-pos[k+1]
    const f=u*b-w*a
    if(abs(f)<1e-13)continue
    const c=(X*b-Y*w)/f,e=(u*Y-a*X)/f
    if(c< -1e-7||e< -1e-7||c+e>1+1e-7)continue
    const newD=hand*((1-c-e)*pos[k+axis]+c*pos[r+axis]+e*pos[l+axis])
    if(newD<=d)continue
    d=newD
    mat=finish[2*i+1]
    band=Math.floor((-4-uv[2*i+1])*.5)
  }
  return {d:+d.toFixed(6),mat,band}
}

const scene={lamps:new Set(),haze:{local:new Set()},frame:{sunward:{y:.541},air:{sight_m:12000,precipitation:0}}}
const m=Matrix.Identity()
const effects=spill({getScene:()=>scene,getWorldMatrix:()=>m,onDisposeObservable:{addOnce(){}}})
const [haze]=scene.haze.local,beams=[...scene.lamps]
let crest=0,oldMetal=0,samples=0,offset=0
let lenses=0,legacy=0,near=0,limit=0,flood=0
const themes=(process.env.THEMES??'alpine').split(',')
const inspected=[0,4,10,11,17]
for(const theme of themes)for(let slot=0;slot<=17;slot++){
  const id=chassis(slot)
  const moved=inspected.includes(slot)
  const [gap,y,f,a]=slot===17?coupeLamps:lamps[id]
  const meshes=[]
  if(moved)for(const d of [0,1,2]){
    const k=new Works()
    fleet(k,theme,slot,d)
    meshes.push(k.g)
  }
  for(const local of [true,false]){
    const number=Array.from({length:230},(_,i)=>i+1).find(n=>coachSlot(id,n,!local)===slot)
    if(!number)continue
    for(const [yaw,grade,bank,range] of [[0,0,0,4],[-1.347,.12,-.058,42],[1.721,-.081,.059,102]]){
      const dx=sin(yaw),dz=cos(yaw),p={x:-1711,y:443,z:5522,bank,grade,dx,dz,brake:.23}
      const t=1/hypot(1,grade),c=1/hypot(1,bank),s=bank*c
      const forward=[dx*t,grade*t,dz*t]
      const lateral=[dz*c-dx*grade*t*s,t*s,-dx*c-dz*grade*t*s]
      const up=cross(forward,lateral)
      const localPos=([x,y,z])=>{
        const q=sub([x,y+fall(hypot(x,z)),z],[p.x,p.y,p.z])
        return [dot(q,lateral),dot(q,up),dot(q,forward)]
      }
      effects.update([{p,id,range:range*range,number,local:local||undefined}])
      check(haze.count===4,slot,'emitters',haze.count)
      for(const end of [0,1]){
        const sign=end?-1:1,origin=end?a:f
        const beam=beams[end]
        if(range<74){
          const [bx,by,bz]=localPos([beam.from.x,beam.from.y,beam.from.z])
          const travel=slot===0&&!end?gap*t:0
          const start=[travel*dx,travel*(grade-.08),travel*dz]
          const err=max(abs(bx-dot(lateral,start)),abs(by-y-dot(up,start)),abs(bz-origin-sign*.085-dot(forward,start)))
          check(err<.001,slot,'road source',end,err)
          flood=max(flood,err)
          near++
        }else check(beam.reach===0,slot,'stale road source')
        for(const hand of [-1,1]){
          const start=(2*end+(hand>0?1:0))*EMBER
          const [x,h,z]=localPos(haze.data.slice(start,start+3))
          const miss=max(abs(x-hand*gap),abs(z-origin-sign*(moved?.018:.085)))
          limit=max(limit,miss)
          check(miss<.001,slot,'halo centre',end,hand,x,h,z)
          if(!moved){
            check(abs(h-y)<.001,slot,'legacy shift',end,h)
            legacy++
            continue
          }
          for(const [d,g] of meshes.entries()){
            const q=hit(g,2,sign,x,h)
            check(q.band===(end?6:5)&&abs(q.d-abs(origin))<.001,slot,'blocked lamp',end,hand,d,x,h,JSON.stringify(q))
            if(slot===4&&!end){
              // Probe the physical 19 mm light guide, not the bounding box
              // of its chrome housing. Include rebase, grade and banking.
              crest++
              const old=hit(g,2,1,x,.6954)
              if(old.band!==5)oldMetal++
              offset=max(offset,abs(h-.6685))
              check(abs(h-.6685)<.0005,'off axis',theme,d,h)
              for(const u of [-.018,0,.018])for(const v of [-.008,0,.008]){
                const at=hit(g,2,1,x+u,h+v)
                check(at.band===5&&abs(at.d-f)<.0005,'slot 4 aperture',theme,d,x,h,u,v,JSON.stringify(at))
                samples++
              }
              for(const v of [-.0105,.0105]){
                const edge=hit(g,2,1,x,h+v)
                check(edge.band!==5&&Number.isFinite(edge.d),'slot 4 edge',theme,d,v,JSON.stringify(edge))
              }
            }
            lenses++
          }
        }
      }
    }
  }
}
effects.dispose()
check(crest>=18*themes.length&&samples===9*crest,'aperture coverage',crest,samples)
console.log({crest,oldMetal,samples,offsetMM:offset*1000})
check(!scene.haze.local.size&&!scene.lamps.size,'cleanup')
check(lenses>=170&&legacy>100&&near>40,'coverage',lenses,legacy,near)
console.log({lenses,legacy,near,maxCentreMM:limit*1000,maxSpillMM:flood*1000,flags:faults.size})
if(faults.size){console.log([...faults].slice(0,34));process.exitCode=1}
