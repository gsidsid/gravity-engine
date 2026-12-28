// Hosted only. Build a disposable field.mjs adapter. Resolve an entire
// yard's live pose list once, set one camera BEFORE the visibility walk,
// then check its exact compacted close instance and actual draw callback.
// No changes to traffic, animation time, shaders, or selection radii.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const [source,destination]=process.argv.slice(2)
if(!source||!destination||resolve(source)===resolve(destination))
  throw Error('Input field.mjs and a separate yardfield.mjs required')

function itinerary({r},mission){
  const [x,y,z]=r[0]
  if(process.env.PINTLE==='1'){
    // Acquire a real moving prototype near each runway reference point.
    // The two Frost holds match the east tug and west plow on final.
    // Copper's open north road clears the sorting hall's low canopy.
    const ice=mission==='snowport',ore=mission==='dustport'
    const tug=ice?[136,-57]:ore?[278,1549]:[-89.5,898]
    const plow=[-136,-49]
    return [
      ['apron-tug','tug',[ore?-4.821:4.82,3.628,-11.91],[0,1.381,-.818],.604,tug],
      ['apron-pin','tug',[-.424,2.538,-5.061],[0,1.702,-2.694],.736,tug],
      ['apron-plant','tug',[1.732,3.79,-4.09],[.122,1.865,-2.14],.673,tug],
      ['apron-plow','plow',[-5.44,4.19,-14.1],[0,1.786,-1.787],.568,plow],
      ['apron-hatch','plow',[.36,2.972,-7.577],[0,2.175,-4.266],.692,plow],
    ].filter(([,id])=>id!=='plow'||ice)
      .map(([name,id,eye,focus,fov,station])=>({name,metric:true,fov,wait:57,
        from:[x+24,y+6,z-9],at:[x,y+1,z],fleet:{id,eye,focus,station}}))
  }
  return [
    ['yard-tanker','tanker',[-4.94,3.86,7.437],[-.42,1.979,2.119],.795],
    ['yard-tug','tug',[4.617,2.846,5.727],[.21,1.317,.16],.769],
    ['yard-crane','crane',[-5.106,3.732,.874],[-.612,2.16,-1.867],.834],
    ['yard-rescue','service',[3.225,4.783,9.127],[0,2.126,2.091],.745],
    ['yard-plow','plow',[-5.464,3.954,7.84],[0,1.976,1.07],.742],
  ].filter(([,id])=>id!=='plow'||mission==='snowport')
    .map(([name,id,eye,focus,fov])=>({name,metric:true,fov,wait:57,
      from:[x+24,y+6,z-9],at:[x,y+1,z],fleet:{id,eye,focus}}))
}

function instrument(src){
  function after(anchor,code){
    if(src.split(anchor).length!==2)throw Error('Yard observer anchor changed: '+anchor)
    src=src.replace(anchor,()=>anchor+'; '+code)
  }
  after('this.timers.push((seconds) => {','let yardReceipt')
  after('if (scene.activeCamera) {',`
    if(detail&&tracks&&globalThis.__yardEnter)
      yardReceipt=globalThis.__yardEnter(name,root,seconds,mesh,buffer,detail.radius,scene.activeCamera)
  `)
  after('if (mesh.isVisible) upload()',`
    if(yardReceipt)globalThis.__yardLeave?.(yardReceipt,hero,close,compiled)
  `)
  return src
}

function prime(view,V,city){
  const {id,eye,focus}=view.fleet
  // Source matrices survive in-place compaction for this observer only.
  // Even a close route in a second ward can carry the same kind/variant.
  if(globalThis.__yardFrame?.view!==view)
    globalThis.__yardFrame={view,candidates:[],rejected:[],seen:{},chosen:null}
  const state=globalThis.__yardFrame
  const transform=(m,world,[u,v,w])=>V.TransformCoordinates(new V(
    m[12]+u*m[0]+v*m[4]+w*m[8],m[13]+u*m[1]+v*m[5]+w*m[9],
    m[14]+u*m[2]+v*m[6]+w*m[10]),world).asArray()
  const local=root=>root.computeWorldMatrix(true).multiply(city.computeWorldMatrix(true).clone().invert())
  function chart(row){
    const m=row.pose,w=local(row.root)
    return {center:transform(m,w,[0,0,0]),from:transform(m,w,eye),at:transform(m,w,focus)}
  }
  if(state.chosen){
    const v=view.proof
    // A route that left residency may have no active draw callback.
    // Keep a pending shader under observation if the camera is in range.
    const unavailable=!state.chosen.root.isEnabled()||!v?.sight||
      v.sight.range>v.sight.radius-.1||v.sight.compiled&&v.sight.draw<0
    if(unavailable&&state.lock>=5&&state.candidates.length>1){
      state.rejected.push(state.chosen.key)
      state.chosen=null
    }
  }
  if(!state.chosen&&state.candidates.length){
    // Prefer open straight sections, not a wing beneath the high tower.
    // Keep enough separation from adjacent vehicles and make no change
    // to the original motion callback to resolve a difficult framing.
    const score=row=>{
      const m=row.pose
      const station=view.fleet.station
      if(station){
        const [x,,z]=chart(row).center
        return Math.hypot(x-station[0],z-station[1])+Math.abs(m[9])*1e4+
          Math.min(Math.abs(m[8]),Math.abs(m[10]))*35+row.index*.0001
      }
      let closest=120
      for(const other of state.candidates){
        if(row===other||row.root!==other.root)continue
        const a=other.pose
        closest=Math.min(closest,Math.hypot(m[12]-a[12],m[14]-a[14]))
      }
      const ch=chart(row)
      return Math.abs(m[9])*3e4+Math.min(Math.abs(m[8]),Math.abs(m[10]))*110+
        Math.max(0,45-closest)*2.7+Math.hypot(ch.center[0],ch.center[2])*.007+
        (Math.hypot(m[12],m[14])<631?25:0)+row.index*.0001
    }
    for(const row of state.candidates)row.score=score(row)
    state.candidates.sort((a,b)=>a.score-b.score)
    state.chosen=state.candidates.find(r=>!state.rejected.includes(r.key)&&r.root.isEnabled())??state.candidates[0]
    state.lock=0
  }
  const row=state.chosen
  view.proof=null
  if(row){
    const aim=chart(row)
    if(![...aim.center,...aim.from,...aim.at].every(Number.isFinite))throw Error('Invalid apron frame')
    view.from=aim.from
    view.at=aim.at
    view.proof={...aim,time:row.time,name:row.name,key:row.key,id,detail:0,
      matrix:[...row.pose],frames:++state.lock,fov:view.fov,choices:state.candidates.length,
      variants:state.seen,rejected:[...state.rejected]}
    if(view.fleet.station){
      const [x,z]=view.fleet.station
      view.proof.station={x,z,range:Math.hypot(aim.center[0]-x,aim.center[2]-z)}
    }
  }
  // Every callback below is observational. Changing the active camera
  // while walking variants can push the selected vehicle out of detail
  // range before its own batch reaches the camera test.
  globalThis.__yardEnter=(name,root,time,mesh,buffer,radius,camera)=>{
    if(!root.isEnabled())return
    const parts=name.split(' ')
    if(parts.length!==4||!['Apron','Surface','Copper','Frost'].includes(parts[0])||
      parts[1]!=='•'||parts[2]!==id||!/^[0-9]+$/.test(parts[3]))return
    const group=name+'#'+mesh.uniqueId
    if(!state.seen[group]){
      state.seen[group]=buffer.length/16
      for(let j=0;j<buffer.length;j+=16){
        state.candidates.push({name,root,time,group,index:j/16,key:group+'/'+j/16,
          pose:buffer.slice(j,j+16)})
      }
    }
    if(!row||row.group!==group)return
    const j=row.index*16
    if(j>=buffer.length)return
    row.pose.set(buffer.subarray(j,j+16))
    row.time=time
    const pos=V.TransformCoordinates(new V(buffer[j+12],buffer[j+13],buffer[j+14]),root.getWorldMatrix())
    const actual=camera.globalPosition
    const proof=view.proof
    const sight=proof.sight={range:V.Distance(pos,actual),radius,world:pos.asArray(),eye:actual.asArray(),
      passes:[],draws:0,draw:-1,compiled:false,observer:camera.name}
    proof.time=time
    proof.matrix=[...row.pose]
    proof.center=chart(row).center
    return {sight,proof,pose:row.pose}
  }
  globalThis.__yardLeave=({sight,proof,pose},hero,close,compiled)=>{
    sight.compiled=compiled
    const count=sight.instances=hero?.isVisible?hero.thinInstanceCount:0
    for(let j=0;close&&j<count*16;j+=16){
      if(Math.hypot(close[j+12]-pose[12],close[j+13]-pose[13],close[j+14]-pose[14])<.01&&
        Math.abs(close[j+8]-pose[8])+Math.abs(close[j+10]-pose[10])<.001)sight.draw=j/16
    }
    if(sight.draw<0||!hero)return
    proof.detail=2
    sight.mesh=hero.name
    sight.vertices=hero.getTotalVertices()
    sight.indices=hero.getTotalIndices()
    const tap=hero.__yardProbe??={}
    tap.sight=sight
    if(!tap.observer)tap.observer=(hero.onBeforeDrawObservable??hero.onAfterRenderObservable).add(()=>{
      const scene=hero.getScene(),camera=scene.activeCamera,probe=tap.sight
      if(!camera||camera.name!==probe.observer||globalThis.__cityReview?.proof?.sight!==probe)return
      probe.draws++
      probe.passes.push([scene.getEngine().currentRenderPassId,camera.name,hero.thinInstanceCount])
    })
  }
}

let field=readFileSync(source,'utf8')
function before(anchor,text){
  if(!field.includes(anchor))throw Error('Yard harness anchor changed: '+anchor)
  field=field.replace(anchor,()=>text+'\n '+anchor)
}
before("if(process.env.FLEET&&id.endsWith('/sandbox/urban/carriageways.ts'))",
  "if(id.endsWith('/sandbox/port/raise.ts'))return ("+instrument.toString()+")(src)")
before('const {at,from,fov}=frameView.lift',
  'if(frameView.fleet&&globalThis.__cityRoot)('+prime.toString()+')(frameView,V,globalThis.__cityRoot)')
before("writeFileSync(folder+'/itinerary.json',JSON.stringify({mission,W,H,list},null,2))",
  'list=('+itinerary.toString()+')(anchors,mission)')
before('if(dt<430||dt<15500',`
   const yard=globalThis.__cityReview?.proof
   if(dt<15000&&(!yard||yard.frames<3||yard.detail!==2))return
`)
// On the first encounter with a new draw permutation the renderer can
// need an additional warm frame to link the material on the GPU.
before('if(globalThis.__citySave||globalThis.__cityN>=globalThis.__cityTarget)',`
   const yardImage=globalThis.__cityReview?.proof
   if(yardImage&&globalThis.__photoPass>0&&globalThis.__photoPass<5&&
      (!yardImage.sight?.draws||yardImage.detail!==2)&&globalThis.__cityTarget!==Infinity)
      globalThis.__cityTarget=globalThis.__cityN+1
`)
before('if(!proof||(cam.fleet.id!==null&&proof.detail!==2))',`
     log('apron sight',cam.name,JSON.stringify(proof))
     if(!proof?.sight?.draws){log('Apron mesh never drew',cam.name);continue}
`)
writeFileSync(destination,field)
