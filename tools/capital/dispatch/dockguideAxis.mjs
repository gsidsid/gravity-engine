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
const {rearLamp,lowBeam}=await library('mobility/motor/contactLight.ts')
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


// Optical masks in mm from the projected first-hit survey. Each row
// records an exposed rectangle within one white and one red light, plus
// the red aperture span. The D7 has an open arc around a recessed lens.
// The Ito has clipped corners, so sample an inscribed rectangle.
const gauges={
  1:[[653,626,83,78],[653,626,83,78],93],
  2:[[677,688,303,34],[690,681,371,47],371],
  3:[[642.5,687.5,363,21],[679,739,422,24],422],
  5:[[714,712,366,46],[714,651,366,46],366],
  6:[[653,626,83,78],[653,626,83,78],93],
  7:[[677,688,303,34],[690,681,371,47],371],
  8:[[665,634,76,18],[637,716,294,48],294],
  9:[[543.5,658,375,19,-13],[582.5,732,321,22,-34],321],
  12:[[526,711,40,12],[634,565,90,83],108],
  13:[[639.5,642,493,22],[639.5,642,493,32],493],
  14:[[550,764.6,333,11],[735.5,781.5,33,219],219],
  15:[[696,734.5,224,21],[666,688.5,38,139],139],
  16:[[639.5,661,203,36],[697.5,676,319,46],319]
}
const known=[0,4,10,11,17]
const scene={lamps:new Set(),haze:{local:new Set()},frame:{sunward:{y:.541},air:{sight_m:12000,precipitation:0}}}
const m=Matrix.Identity()
const effects=spill({getScene:()=>scene,getWorldMatrix:()=>m,onDisposeObservable:{addOnce(){}}})
const [haze]=scene.haze.local,beams=[...scene.lamps]
let aperture=0,directions=0,road=0,power=0,changed=0,fixed=0,flood=0,limit=0,deflection=0
const seen=new Set()
function strip(g,z){
  const row=[],s=Math.sign(z)
  for(let k=0;k<g.idx.length;k+=3){
    const a=g.idx[k],b=g.idx[k+1],c=g.idx[k+2]
    if(max(s*g.pos[3*a+2],s*g.pos[3*b+2],s*g.pos[3*c+2])>=abs(z)-.27)row.push(a,b,c)
  }
  return {idx:row,pos:g.pos,norm:g.norm,uv:g.uv,finish:g.finish}
}
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
for(const theme of themes)for(let slot=0;slot<=17;slot++){
  const id=chassis(slot)
  const guide=known.includes(slot)
  const [gap,y,f,a]=slot===17?coupeLamps:lamps[id]
  const meshes=[]
  for(const d of [0,1,2]){
    const w=new Works()
    fleet(w,theme,slot,d)
    meshes.push([strip(w.g,f),strip(w.g,a)])
  }
  for(const local of [true,false]){
    const number=Array.from({length:230},(_,i)=>i+1).find(n=>coachSlot(id,n,!local)===slot)
    if(!number)continue
    seen.add(slot)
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
      const dip=lowBeam(scene.frame.sunward.y,scene.frame.air)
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
          const shift=Array.from(beam.opticalPair)
          check(abs(dot(shift,lateral)-gap)<.00001 && abs(dot(shift,up))<.00001 &&
            abs(dot(shift,forward))<.00001,slot,'optical shift',end)
          check(abs(shift[3]-(end?-1:1+travel/t))<.00001,slot,'wrong aperture')
          check(beam.reach===(end?2.97:7.42),slot,'reach')
          flood=max(flood,err)
          road++
        }else check(beam.reach===0,slot,'stale road source')
        const carrier=gauges[slot], dock=end&&carrier
        const level=end?(slot===0?.618:slot===4?.611:slot===17?.605:y):(slot===0?.6328:slot===4?.6685:y)
        const [width,height,span,stripH,rise=0]=carrier?carrier[end].map(v=>v*.001):[gap,level,0,0]
        for(const hand of [-1,1]){
          const start=(2*end+(hand>0?1:0))*EMBER
          const row=haze.data.slice(start,start+EMBER)
          const [x,h,z]=localPos(row)
          const miss=max(abs(x-hand*width),abs(h-height),abs(z-origin-sign*(carrier?.012:guide?.018:.085)))
          limit=max(limit,miss)
          check(miss<.001,slot,'halo centre',end,hand,x,h,z,miss)
          const watts=end?.794*rearLamp(p.brake,dip):630*dip
          const colour=end?[3.96,.181,.042]:[.87,1.02,1.19]
          check(abs(row[3]-watts)<.00008&&colour.every((v,j)=>abs(v-row[4+j])<.000001),slot,'peak power')
          const rad=dock?max(.131,.001*carrier[2]/Math.sqrt(6)):end?guide?(slot===17?.43:.37)/Math.sqrt(6):.113:.182
          check(abs(row[7]-rad)<.000001&&row[11]===(end&&guide&&!local?.25:0),slot,'radius or mark')
          power++
          const axis=row.slice(8,11)
          if(dock){
            const tilt=max(abs(dot(axis,up)+.09),abs(dot(axis,forward)+Math.sqrt(1-.09**2)),
              abs(dot(axis,lateral)),abs(hypot(...axis)-1))
            deflection=max(deflection,tilt)
            check(tilt<.000001,slot,'beam crossed housing',tilt)
            check(row[7]>.13&&row[11]===0,slot,'marker core still enabled')
            directions++
          }else{
            const v=end?(-.99594+.09*grade)*t:.962*t
            check(abs(axis[0]-v*dx)+abs(axis[1]-(end?(-.99594*grade-.09)*t:v*grade-.117))+
               abs(axis[2]-v*dz)<.000001,slot,'control direction')
            fixed++
          }
          for(const [detail,bank] of meshes.entries()){
            const g=bank[end]
            const sample=(dx,dy)=>{
              const q=hit(g,2,sign,x+hand*dx,h+dy)
              const aligned=q.band===(end?6:5)&&abs(q.d-abs(origin))<.001
              check(aligned,slot,detail,hand,end,'blocked lamp',dx,dy,x,h,JSON.stringify(q))
              aperture++
            }
            sample(0,0)
            if(carrier&&yaw===0){
              for(const xf of [-.4,-.2,0,.2,.4])for(const yf of [-.35,.35]){
                const du=xf*span,at=width+du
                // Two pitched branches meet in the middle of the courier brow.
                const dy=slot===14 && !end ? .766-abs(at-.517)*.056-.7646 : xf*rise
                sample(du,yf*stripH+dy)
              }
              changed+=10
            }
          }
        }
      }
    }
  }
}
effects.update([])
check(haze.count===0&&beams.every(q=>q.reach===0),'stale emitters')
effects.dispose()
check(!scene.haze.local.size&&!scene.lamps.size,'cleanup')
check(seen.size===18&&changed>=2880&&directions>=144&&fixed>=240&&road>=110,'coverage')
console.log({aperture,directions,road,power,changed,fixed,models:seen.size,maxCentreMM:limit*1000,maxSpillMM:flood*1000,
   angularDrift:deflection,flags:faults.size})
if(faults.size){console.log([...faults].slice(0,34));process.exitCode=1}
