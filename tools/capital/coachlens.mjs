// Hosted hardware and glass adapter for the existing coachlens.mjs seam.
// The two tender hardware views sample actual triangle centres inside the
// sensor drum and intake, then validate both the G-buffer motion ID and
// the octahedral world normal. Other views retain the skysight glass test.
// Hosted field adapter. Observe the existing flight lanes and actual Lumen
// geometry. No changes to route selection, motion, shaders or model switches.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const [source,destination]=process.argv.slice(2)
if(!destination||!source||resolve(source)===resolve(destination))
  throw Error('Need field.mjs and a separate output file')

function itinerary(anchors){
  const available=anchors?.airwise??[]
  console.log('Registered airborne fleet',JSON.stringify(available))
  const choices=[
    ['sky-tender','tender',3.1,[10.643,3.852,3.474],[5.665,1.659,.79],.743],
    ['sky-ferry','ferry',3.2,[11.758,3.328,-3.486],[7.711,1.831,-.791],.752],
    ['sky-saloon','ferry',3.4,[-.794,1.879,5.476],[.124,1.17,2.46],.809],
    ['sky-bearing','tender',3.1,[1.881,3.747,1.99],[-2.384,2.34,.03],.657],
    ['sky-stage','tender',3.1,[7.284,4.081,6.106],[4.73,.81,4.339],.88],
    ['sky-lifter','lighter',3.3,[11.879,4.541,2.759],[7.492,1.831,.73],.79],
    ['sky-belly','lighter',3.5,[9.129,-3.011,-4.725],[7.712,-.336,-1.602],.774],
    ['sky-roof','tender',3.1,[6.324,5.323,-2.934],[5.268,1.798,-.572],.82],
    ['sky-windows','ferry',3.4,[-1.943,2.106,-6.309],[.456,1.116,-2.411],.778],
    ['sky-formation','lighter',3.3,[18.7,6.61,-12.21],[3.814,.426,-.373],.809],
  ]
  return choices.filter(([,id])=>available.some(c=>c.fleet===id&&c.body>1))
    .map(([name,id,tag,eye,focus,fov])=>({name,fov,wait:42,metric:false,
      from:[0,1,-1],at:[0,0,0],fleet:{id,tag,eye,focus,
        rig:name==='sky-bearing'?'bearing':name==='sky-stage'?'stage':null}}))
}

function instrument(src){
  const at='paint.onBindObservable.add(mesh=>{'
  const step='c.levels.forEach((mesh,j)=>mesh.setEnabled(j===level))'
  for(const anchor of [at,step])if(src.split(anchor).length!==2)throw Error('Air traffic anchor changed '+anchor)
  return src.replace(at,()=>`
 globalThis.__skyRoster=craft
 `+at).replace(step,()=>step+`
       globalThis.__skyFollow?.(c,world,camera,seconds,level)`)
}

// Build the probe list from actual mesh triangles and material IDs. No
// separately surveyed anchor can count as evidence of a window on screen.
function prime(view,V,camera){
  const {id,tag,eye,focus,rig}=view.fleet
  if(globalThis.__skyAim?.view!==view){
    const pool=(globalThis.__skyRoster??[]).filter(c=>c.lane.fleet===id&&c.body>1&&c.node.isEnabled())
    const c=pool.sort((a,b)=>b.node.position.y-a.node.position.y)[0]
    if(!c)throw Error('No live motion body for '+id)
    const mesh=c.levels[0]
    const pos=mesh.getVerticesData('position'),uv=mesh.getVerticesData('uv'),finish=mesh.getVerticesData('uv2'),idx=mesh.getIndices()
    const normals=rig?mesh.getVerticesData('normal'):null
    const points=[],axes=[]
    for(let k=0;k<idx.length;k+=3) {
      const a=idx[k],b=idx[k+1],d=idx[k+2]
      if(rig?finish[a*2+1]>1:Math.abs(finish[a*2+1]-tag)>.027)continue
      const avg=(values,n,j)=>(values[a*n+j]+values[b*n+j]+values[d*n+j])/3
      const u=-2-avg(uv,2,0),v=avg(uv,2,1)
      if(!rig&&Math.min(u,v,1-u,1-v)<.096)continue
      const p=[0,1,2].map(j=>avg(pos,3,j))
      if(rig){
        if(rig==='bearing'){
          // Upper cassette and inspection drum clear of fuselage and rails.
          if(p[1]<2.195||p[1]>2.98||Math.hypot(p[0]+2.4,p[2])>.89)continue
        }else{
          // Exclude both the cowl and bell, keeping spinner and fixed guides.
          const height=(p[1]-.37)/1.61
          if(height<.285||height>.549||Math.hypot(p[0]-4.844,p[2]-4.367)>1.61*.63)continue
        }
        const n=[0,1,2].map(j=>avg(normals,3,j))
        const facing=n.reduce((sum,t,j)=>sum+t*(eye[j]-p[j]),0)
        if(!(facing>.18))continue
        axes.push(n)
      }else if(p[2]*eye[2]<0)continue
      points.push(p)
    }
    if(!points.length)throw Error('No matching optical or hardware patch for '+id+' tag '+tag)
    const state=globalThis.__skyAim={view,c,mesh,points,axes,draw:null}
    const receipt=mesh.__flightReceipt??={}
    receipt.state=state
    if(!receipt.listener){
      receipt.listener=(mesh.onBeforeDrawObservable??mesh.onAfterRenderObservable).add(()=>{
        const live=receipt.state
        if(globalThis.__skyAim!==live||globalThis.__cityReview!==live.view)return
        const current=live.view.proof
        if(!current||current.level!==0)return
        const scene=mesh.getScene(),engine=scene.getEngine(),gl=engine._gl
        const program=gl.getParameter(gl.CURRENT_PROGRAM)
        const fbo=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
        if(!program||!fbo||gl.getParameter(gl.DRAW_BUFFER3)!==gl.COLOR_ATTACHMENT3)return
        const get=name=>{
          const at=gl.getUniformLocation(program,name)
          return at===null?null:gl.getUniform(program,at)
        }
        const body=get('body'),serial=get('serial'),projection=get('worldViewProjection')
        if(!projection||body!==live.c.body||serial!==mesh.metadata.registration)return
        current.draws++
        current.matrix=Array.from(projection)
        current.world=Array.from(get('world')??[])
        current.viewport=Array.from(gl.getParameter(gl.VIEWPORT))
        current.screen=[gl.drawingBufferWidth,gl.drawingBufferHeight]
        current.camera=scene.activeCamera.name
        current.pass=engine.currentRenderPassId
        current.serial=serial
        current.body=body
        live.draw={gl,fbo,stamp:current}
      })
    }
  }
  const state=globalThis.__skyAim,c=state.c,mesh=state.mesh
  state.draw=null
  const proof=view.proof={
    frames:(view.proof?.frames??0)+1,draws:0,level:-1,detail:0,mesh:mesh.name,
    indices:mesh.getTotalIndices(),tag,points:state.points.length,scale:c.scale,
  }
  const set=(world,cam,seconds,level,realign)=>{
    const transformed=p=>V.TransformCoordinates(new V(...p),world)
    const from=transformed(eye),at=transformed(focus)
    if(realign){
      cam.setTarget(at);cam.setPosition(from);cam.getViewMatrix(true)
    }
    view.at=proof.at=at.asArray()
    view.from=proof.from=from.asArray()
    proof.level=level
    proof.seconds=seconds
    proof.detail=level===0?2:0
  }
  // The flight nodes are direct scene matrices in the moving origin.
  // Applying the ground's additional planetary curvature a second time
  // would move the eye below the window on long approaches.
  set(c.node.computeWorldMatrix(true),camera,null,c.levels.findIndex(m=>m.isEnabled()),false)
  globalThis.__skyFollow=(craft,world,cam,time,level)=>{
    if(craft!==c||globalThis.__cityReview!==view)return
    set(world,cam,time,level,true)
  }
}

// The last pass to write these pixels wins. A submitted mesh and even
// correct projected coordinates alone cannot prove it survived occlusion.
function confirm(){
  const live=globalThis.__skyAim,view=globalThis.__cityReview
  if(!live||live.view!==view||!live.draw||live.draw.stamp!==view.proof)return
  const {gl,fbo,stamp:p}=live.draw
  const rig=view.fleet.rig
  const surface=8*p.body+(rig?1:2)
  const [u,v,w,h]=p.viewport
  const project=(point,index)=>{
    const q=[0,1,2,3].map(i=>p.matrix[12+i]+point[0]*p.matrix[i]+point[1]*p.matrix[4+i]+point[2]*p.matrix[8+i])
    const ndc=q.slice(0,3).map(c=>c/q[3])
    const x=.5*(1+ndc[0]),y=.5*(1+ndc[1])
    return {point,index,ndc,depth:q[3],pixel:[x*p.screen[0],(1-y)*p.screen[1]],viewport:[Math.floor(u+w*x),Math.floor(v+h*y)]}
  }
  const target=p.target=project(view.fleet.focus)
  const visible=live.points.map(project).filter(({depth,ndc,viewport:[x,y]})=>depth>.1&&Math.abs(ndc[2])<=1.00001&&x>=u&&x<u+w&&y>=v&&y<v+h)
  p.onScreen=visible.length
  if(!visible.length||target.depth<=0||Math.hypot(target.ndc[0],target.ndc[1])>.08)return
  const xs=visible.map(a=>a.viewport[0]),ys=visible.map(a=>a.viewport[1])
  const left=Math.min(...xs),bottom=Math.min(...ys)
  const width=Math.max(...xs)-left+1,height=Math.max(...ys)-bottom+1
  const pixels=new Uint8Array(width*height*4)
  const normals=rig?new Uint8Array(pixels.length):null
  const old=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
  const pbo=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)
  const keys=[gl.PACK_ALIGNMENT,gl.PACK_ROW_LENGTH,gl.PACK_SKIP_PIXELS,gl.PACK_SKIP_ROWS]
  const previous=keys.map(k=>gl.getParameter(k))
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo)
  const attachment=gl.getParameter(gl.READ_BUFFER)
  try{
    if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    keys.forEach((k,i)=>gl.pixelStorei(k,i===0?1:0))
    gl.readBuffer(gl.COLOR_ATTACHMENT3)
    gl.readPixels(left,bottom,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    if(normals){
      gl.readBuffer(gl.COLOR_ATTACHMENT1)
      gl.readPixels(left,bottom,width,height,gl.RGBA,gl.UNSIGNED_BYTE,normals)
    }
  }finally{
    gl.readBuffer(attachment)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,old)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo)
    keys.forEach((k,i)=>gl.pixelStorei(k,previous[i]))
  }
  const histogram={},hits=[],cells=new Set()
  const alignment=(offset,index)=>{
    const normal=live.axes[index]
    if(!normal||p.world?.length!==16)return -1
    const w=[0,1,2].map(i=>p.world[i]*normal[0]+p.world[i+4]*normal[1]+p.world[i+8]*normal[2])
    let x=(256*normals[offset]+normals[offset+2])*2/65535-1
    let y=(256*normals[offset+1]+normals[offset+3])*2/65535-1
    const z=1-Math.abs(x)-Math.abs(y)
    if(z<0){
      const a=x
      x=(x<0?-1:1)*(1-Math.abs(y))
      y=(y<0?-1:1)*(1-Math.abs(a))
    }
    return (x*w[0]+y*w[1]+z*w[2])/Math.max(1e-8,Math.hypot(x,y,z)*Math.hypot(...w))
  }
  for(const probe of visible){
    const [x,y]=probe.viewport,alpha=pixels[4*((y-bottom)*width+x-left)+3]
    histogram[alpha]=(histogram[alpha]??0)+1
    if(alpha!==surface)continue
    if(normals){
      probe.alignment=alignment(4*((y-bottom)*width+x-left),probe.index)
      if(probe.alignment<.89)continue
      cells.add(Math.floor(x/12)+','+Math.floor(y/12))
    }
    hits.push({...probe,alpha})
  }
  let areas=0
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]===surface)areas++
  if(rig){
    p.hardware=rig;p.hardwarePixels=areas;p.matchedCells=cells.size
  }else p.glassPixels=areas
  p.histogram=histogram;p.hits=hits.length
  p.pointsInImage=hits.sort((a,b)=>Math.hypot(...a.ndc.slice(0,2))-Math.hypot(...b.ndc.slice(0,2))).slice(0,8)
  p.confirmed=rig?hits.length>=8&&cells.size>=5&&areas>=400:hits.length>=2&&areas>=76
}

let field=readFileSync(source,'utf8')
function before(anchor,snippet){
  if(!field.includes(anchor))throw Error('Flight adapter anchor changed: '+anchor)
  field=field.replace(anchor,()=>snippet+'\n '+anchor)
}
before("if(process.env.FLEET&&id.endsWith('/sandbox/urban/carriageways.ts'))",
  "if(id.endsWith('/sandbox/view/airTraffic.ts'))return ("+instrument.toString()+")(src)")
before('const {at,from,fov}=frameView.lift',
  'if(frameView.fleet?.tag)('+prime.toString()+')(frameView,V,camera)')
before('if(!frameView.metric||!globalThis.__cityRoot)return new V(',
  'if(frameView.fleet?.tag)return new V(x,y,z)')
before('lifts,notes:globalThis.__placemarks?.(),',
  'airwise:globalThis.__skyRoster?.map(c=>({fleet:c.lane.fleet,body:c.body,name:c.node.name})),')
before("writeFileSync(folder+'/itinerary.json',JSON.stringify({mission,W,H,list},null,2))",
  'list=('+itinerary.toString()+')(anchors); if(!list.length)throw Error("No registered flight lane")')
before('if(dt<430||dt<15500',
  'if(dt<10500&&(!globalThis.__cityReview?.proof||globalThis.__cityReview.proof.frames<3))return')
before('if(globalThis.__citySave||globalThis.__cityN>=globalThis.__cityTarget)',`
   ;(${confirm.toString()})()
   if(globalThis.__cityReview?.fleet?.tag&&globalThis.__photoPass>0&&globalThis.__photoPass<5&&
      !globalThis.__cityReview?.proof?.confirmed&&globalThis.__cityTarget!==Infinity)
      globalThis.__cityTarget=globalThis.__cityN+1
`)
before('if(!proof||(cam.fleet.id!==null&&proof.detail!==2))',`
     log('Flight projection',cam.name,JSON.stringify(proof))
     if(!proof?.confirmed){
       writeFileSync(folder+'/'+cam.name+'-miss.json',JSON.stringify(proof??{}))
       log('No matching hardware or glass visible',cam.name);continue
     }
`)
writeFileSync(destination,field)

