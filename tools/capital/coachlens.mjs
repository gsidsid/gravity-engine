// Hosted field camera adapter. Apply to a temporary harness and leave all
// production modules unchanged. Neither issue stock nor alter the clock.
//   node coachsight.mjs field.mjs sightfield.mjs
//   OBSERVER=1 PREFETCH=1 MODEL_LOG=1 SETTLE=1 node sightfield.mjs snowport output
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
  ].map(([name,id,eye,focus,fov])=>({name,metric:true,fov,wait:57,
    from:[x+24,y+6,z-9],at:[x,y+1,z],fleet:{id,eye,focus}}))
}

// Stations use level tangents. All dispatchers start their first service
// at the central platform. Bound the observation against the actual stops
// before stream selection, without forcing a departure or setting time.
function observeStops(src){
  const key="const runs = trainsets(plan, yard, region === 'ice')"
  if(src.split(key).length!==2)throw Error('Intercity timing anchor changed')
  return src.replace(key,()=>key+`
    root.__coachStops=plan.stations
    root.__coachMiddle=runs[0]?.body.length-2
  `)
}

function observeTrain(src) {
  function after(anchor,code){
    if(src.split(anchor).length!==2)throw Error('Train observer anchor changed: '+anchor)
    src=src.replace(anchor,()=>anchor+'; '+code)
  }
  after('this.timers.push((seconds) => {','let coachShot')
  after('if (scene.activeCamera) {',`
    if(globalThis.__cityReview?.fleet && name==='Intercity • service '+globalThis.__cityReview.fleet.id)
      coachShot=buffer.slice()
  `)
  after('if (mesh.isVisible) upload()',`
    if(coachShot)globalThis.__coachTrain?.(name,root,seconds,coachShot,hero,close)
  `)
  return src
}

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
  globalThis.__coachTrain=(name,root,time,poses,hero,close)=>{
    if(!root.isEnabled()||!poses.length||!root.__coachStops?.length)return
    const world=local(root),stops=root.__coachStops
    const width=id===1?root.__coachMiddle:1
    const candidates=[]
    for(let i=0;i<poses.length;i+=16) {
      const key=name+'/'+i/16
      const x=poses[i+12],y=poses[i+13],z=poses[i+14]
      const p=V.TransformCoordinates(new V(x,y,z),world)
      const run=Math.floor(i/(16*width))
      const offset=(i/16)%width
      const station=Math.min(...stops.map(a=>Math.hypot(x-a.x,z-a.z)))
      const gap=Math.hypot(view.at[0]-p.x,view.at[1]-p.y,view.at[2]-p.z)
      const real=vec(p.asArray())
      const chart=V.TransformCoordinates(p,city.computeWorldMatrix(true))
      const bend=Math.abs(real.y-chart.y)
      const grade=Math.abs(poses[i+9])
      // Keep the whole 118 m train and the entire lens sweep clear of
      // platform canopies and portal mouths, with real 111 m residency.
      if(station<218||bend>86)continue
      const score=(previous?.key===key?-1000000:0)+(globalThis.__coachRun===run?-50000:0)
        +Math.abs(offset-(width-1)*.5)*75+gap+Math.abs(grade-.031)*1500
      candidates.push({score,key,run,i,station,bend,grade,offset})
    }
    const selected=candidates.sort((a,b)=>a.score-b.score)[0]
    if(!selected)return
    const {i:k,key,run}=selected
    const count=hero?.isVisible?hero.thinInstanceCount:0
    let draw=-1
    for(let j=0;close&&j<count*16;j+=16)
      if(Math.hypot(close[j+12]-poses[k+12],close[j+13]-poses[k+13],close[j+14]-poses[k+14])<.03)draw=j/16
    const m=poses.subarray(k,k+16)
    place(time,world,m,draw>=0?2:0,name,key)
    const at=vec(view.at),from=vec(view.from),proof=view.proof
    const sight=proof.sight={draw,draws:0,station:selected.station,bend:selected.bend,run,
      range:V.Distance(from,at),sceneAt:at.asArray(),sceneFrom:from.asArray(),count,
      candidates:candidates.map(({run,i,station,bend,grade,offset})=>[run,i/16,station,bend,grade,offset])}
    // Hero allocation is insufficient evidence. Confirm that the accepted
    // thin instance was bound and reached the normal camera draw.
    if(draw<0||!hero)return
    globalThis.__coachRun=run
    sight.mesh=hero.name
    sight.vertices=hero.getTotalVertices()
    sight.indices=hero.getTotalIndices()
    sight.passes=[]
    const note=hero.__coachProbe??={sight}
    note.sight=sight
    if(!note.observer)note.observer=(hero.onBeforeDrawObservable??hero.onAfterRenderObservable).add(()=>{
      const target=note.sight
      const scene=hero.getScene(),camera=scene.activeCamera
      if(!camera)return
      target.draws++
      target.passes.push([scene.getEngine().currentRenderPassId,camera.name,hero.thinInstanceCount])
    })
  }
}

let field=readFileSync(source,'utf8')
const before=(anchor,code)=>{
  if(!field.includes(anchor))throw Error('Camera adapter anchor changed: '+anchor)
  field=field.replace(anchor,()=>code+'\n '+anchor)
}
before("if(process.env.FLEET&&id.endsWith('/sandbox/urban/carriageways.ts'))",`
 if(id.endsWith('/sandbox/port/raise.ts'))return (${observeTrain.toString()})(src)
 if(id.endsWith('/sandbox/metropolis/intercity/index.ts'))return (${observeStops.toString()})(src)
`)
before('${process.env.FLEET?fleetAim:process.env.OBSERVER?',`
 if(frameView.fleet&&globalThis.__cityRoot)(${track.toString()})(frameView,V,camera,vec,globalThis.__cityRoot)
`)
before("writeFileSync(folder+'/itinerary.json',JSON.stringify({mission,W,H,list},null,2))",
  'list=('+itinerary.toString()+')(anchors)')
// Give streaming a chance to submit the exact close vehicle. If the route
// has no service, report the missing shot rather than substituting a model.
before('if(dt<430||dt<15500', 'if(dt<16800&&globalThis.__cityReview?.fleet&&globalThis.__cityReview.proof?.detail!==2)return')
before("if(!proof||(cam.fleet.id!==null&&proof.detail!==2))",`
     log('rail lens',cam.name,JSON.stringify(proof))
     if(!proof?.sight?.draws){log('Rail buffer did not draw',cam.name);continue}
`)
writeFileSync(destination,field)
