// Hosted field camera adapter. Apply to a temporary harness and leave all
// production modules unchanged. Neither issue stock nor alter the clock.
//   node coachlens.mjs field.mjs coachfield.mjs
//   OBSERVER=1 PREFETCH=1 MODEL_LOG=1 SETTLE=1 node coachfield.mjs snowport output
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const [source,destination]=process.argv.slice(2)
if(!source||!destination||resolve(source)===resolve(destination))throw Error('Input field.mjs and a separate camera harness required')

function itinerary({r}) {
  const [x,y,z]=r[0]
  return [
    ['coach-cab',0,[6.6,2.94,19.5],[.12,2.51,8.84],.733],
    ['coach-roof',1,[9.4,15.8,2.4],[0,3.65,.17],.925],
    ['coach-door',2,[-6.1,2.72,4.97],[-1.72,2.47,7.19],.89],
    ['camp-pickup',6,[4.18,3.935,-4.882],[0,1.18,-.24],.785],
    ['camp-service',7,[6.93,3.908,5.157],[.2,1.497,-.25],.834],
  ].map(([name,id,eye,focus,fov])=>({name,metric:true,fov,wait:57,
    from:[x+24,y+6,z-9],at:[x,y+1,z],fleet:{id,eye,focus}}))
}

// The original placement buffer is compacted in place during culling.
// Only take a snapshot of the requested type, and match the result to a
// real close upload before accepting the image.
function observeTrain(src) {
  function after(anchor,code){
    if(src.split(anchor).length!==2)throw Error('Train observer anchor changed: '+anchor)
    src=src.replace(anchor,()=>anchor+'; '+code)
  }
  after('everywhere?.set(buffer)',`
    if(globalThis.__cityReview?.fleet?.id<3 && name==='Intercity • service '+globalThis.__cityReview.fleet.id)
      coachShot=buffer.slice()
  `)
  after('this.timers.push((seconds) => {','var coachShot')
  after('if (mesh.isVisible) upload()',`
    if(coachShot)globalThis.__coachTrain?.(name,root,seconds,coachShot,hero?.isVisible?close:undefined,hero?.thinInstanceCount??0)
  `)
  return src
}

function observeRoad(src) {
  function after(anchor,code){
    if(src.split(anchor).length!==2)throw Error('Road observer anchor changed: '+anchor)
    src=src.replace(anchor,()=>anchor+'; '+code)
  }
  after('let active:Alignment, view:Eye','let coachPlots')
  after('view=eye','coachPlots=globalThis.__cityReview?.fleet?.id>=6?[]:undefined')
  after('batch.submit(active,p,d,opening)',`
    if(coachPlots && model===globalThis.__cityReview.fleet.id)
      coachPlots.push([active,p,batch.level])
  `)
  after('lighting?.finish()',`
    if(coachPlots)globalThis.__coachRoad?.(root,time,routes,coachPlots,orient)
  `)
  return src
}

// These callbacks run inside the temporary scene, after ordinary drawing
// decisions. The root matrices can differ for regional and city traffic.
// Work in the metre chart for residency and only curve the render lens.
function track(view,V,camera,vec,city) {
  const {id,eye,focus}=view.fleet
  const previous=view.proof
  view.proof=null
  const local=root=>root.computeWorldMatrix(true).multiply(city.computeWorldMatrix(true).clone().invert())
  function place(time,world,matrix,detail,name,key) {
    const transform=([u,v,w])=>V.TransformCoordinates(new V(
      matrix[12]+u*matrix[0]+v*matrix[4]+w*matrix[8],
      matrix[13]+u*matrix[1]+v*matrix[5]+w*matrix[9],
      matrix[14]+u*matrix[2]+v*matrix[6]+w*matrix[10]),world).asArray()
    const center=transform([0,0,0])
    const from=view.from=transform(eye),at=view.at=transform(focus)
    if(![...center,...from,...at].every(Number.isFinite))throw Error('Invalid mobile chart')
    view.proof={time,id,name,key,detail,center,from,at,fov:view.fov,
      matrix:[...matrix],frames:previous?.key===key?previous.frames+1:1}
    camera.setTarget(vec(at))
    camera.setPosition(vec(from))
    camera.getViewMatrix(true)
  }
  globalThis.__coachTrain=(name,root,time,poses,close,count)=>{
    if(id>2||!poses.length||!root.isEnabled())return
    const world=local(root)
    let best=Infinity,k=-1,detail=0
    for(let i=0;i<poses.length;i+=16) {
      const x=poses[i+12],y=poses[i+13],z=poses[i+14]
      const p=V.TransformCoordinates(new V(x,y,z),world)
      // A nearby straight is preferable to a portal, grade break, or a
      // shell so remote that the planet curvature exceeds the LOD radius.
      const d=Math.hypot(p.x-view.at[0],p.z-view.at[2],p.y-view.at[1])
      const rank=previous?.key===name+'/'+i/16?-1:d+530*Math.abs(poses[i+9])
      if(rank>=best)continue
      best=rank
      k=i
    }
    if(k<0)return
    for(let j=0;close&&j<count*16;j+=16)
      if(Math.hypot(close[j+12]-poses[k+12],close[j+13]-poses[k+13],close[j+14]-poses[k+14])<.03)detail=2
    place(time,world,poses.subarray(k,k+16),detail,name,name+'/'+k/16)
  }
  globalThis.__coachRoad=(root,time,routes,issued,orient)=>{
    if(id<6||!root.isEnabled())return
    let best=Infinity,chosen
    const world=local(root)
    function candidate(line,p,detail){
      if(p.model!==id||p.x<98||p.x>line.length-98)return
      const key=[line.x,line.z,p.z,p.number].join('/')
      const at=V.TransformCoordinates(new V(line.x+line.dx*p.x-line.dz*p.z,p.y,line.z+line.dz*p.x+line.dx*p.z),world)
      const distance=Math.hypot(at.x-view.at[0],at.y-view.at[1],at.z-view.at[2])
      const score=previous?.key===key?-1:distance+Math.abs(p.slope)*320
      if(score>=best)return
      best=score
      chosen={line,p,key,detail}
    }
    for(const row of issued)candidate(...row)
    // The Camp routes may not cross the initial frustum. Only for the
    // first acquisition, use an actual trip in the existing timetable.
    // Such a candidate is explicitly unproven until the renderer submits it.
    if(!chosen)for(const {line,lanes} of routes)for(const lane of lanes)
      if(lane.mix.includes(id)&&line.length>200)
        lane.sample(time,99,line.length-99,p=>candidate(line,p,-1))
    if(!chosen)return
    const {line,p,detail,key}=chosen,m=new Float32Array(16)
    orient(m,0,line,p)
    place(time,world,m,detail,'Regional • road '+id+'/'+detail,key)
  }
}

let field=readFileSync(source,'utf8')
const before=(anchor,code)=>{
  if(!field.includes(anchor))throw Error('Camera adapter anchor changed: '+anchor)
  field=field.replace(anchor,()=>code+'\n '+anchor)
}
before("if(process.env.FLEET&&id.endsWith('/sandbox/urban/carriageways.ts'))",`
 if(id.endsWith('/sandbox/port/raise.ts'))return (${observeTrain.toString()})(src)
 if(id.endsWith('/sandbox/urban/fleet/service.ts'))return (${observeRoad.toString()})(src)
`)
before('${process.env.FLEET?fleetAim:process.env.OBSERVER?',`
 if(frameView.fleet&&globalThis.__cityRoot)(${track.toString()})(frameView,V,camera,vec,globalThis.__cityRoot)
`)
before("writeFileSync(folder+'/itinerary.json',JSON.stringify({mission,W,H,list},null,2))",
  'list=('+itinerary.toString()+')(anchors)')
// Give streaming a chance to submit the exact close vehicle. If the route
// has no service, report the missing shot rather than substituting a model.
before('if(dt<430||dt<15500', 'if(dt<16800&&globalThis.__cityReview?.fleet&&globalThis.__cityReview.proof?.detail!==2)return')
writeFileSync(destination,field)
