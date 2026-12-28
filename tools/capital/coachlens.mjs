// Hosted field.mjs adapter. Follow a real timetabled railcar, verify its
// actual bound thin-instance matrix and project its own glazing onto the
// completed Lumen material target. The renderer and timetable stay intact.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const [source,destination]=process.argv.slice(2)
if(!source||!destination||resolve(source)===resolve(destination))throw Error('Separate input and output field scripts required')

function itinerary({r}){
  const [x,y,z]=r[0]
  return [
    ['coach-cab',0,[5.91,3.26,19.1],[.09,2.651,9.678],.772],
    ['coach-roof',1,[10.95,14.63,3.342],[.291,3.532,.311],.94],
    ['coach-door',2,[-6.32,2.712,4.41],[-2.132,2.608,6.662],.872],
    ['coach-glass',3,[7.284,3.021,1.809],[2.33,2.799,-.494],.78],
  ].map(([name,id,eye,focus,fov])=>({name,metric:true,fov,wait:48,
    from:[x+9,y+5,z-14],at:[x,y+1,z],fleet:{id,eye,focus,rail:true}}))
}

function observeStops(src) {
  const place="const runs = trainsets(plan, yard, region === 'ice')"
  if(src.split(place).length!==2)throw Error('Intercity registration changed')
  return src.replace(place,()=>place+`
  root.__coachStops=plan.stations
  root.__coachMiddle=runs[0]?.body.length-2
  `)
}

// Snapshot the true list before the close and distant arrays are compacted.
// Keep the registrations independent of which view is currently requested.
function observeTrains(src){
  function after(anchor,line){
    if(src.split(anchor).length!==2)throw Error('Changed train camera anchor '+anchor)
    src=src.replace(anchor,()=>anchor+'; '+line)
  }
  after('this.timers.push((seconds) => {','let coachEntry')
  after('if (scene.activeCamera) {',`
      if(root.__coachStops&&name.startsWith('Intercity • service ')){
        const bank=globalThis.__coachBank??=new Map()
        coachEntry=bank.get(mesh.uniqueId)
        if(!coachEntry){
          coachEntry={mesh,root,name,role:Number(name.slice(-1)),radius:detail?.radius??0}
          bank.set(mesh.uniqueId,coachEntry)
        }
        coachEntry.poses=buffer.slice()
        coachEntry.time=seconds
      }
  `)
  after('if (mesh.isVisible) upload()',`
    if(coachEntry)globalThis.__coachSubmitted?.(coachEntry,hero,close,mesh,buffer,compiled)
  `)
  return src
}

function aim(view,V,city,radius,inspect){
  let state=globalThis.__coachAim
  if(state?.view!==view)state=globalThis.__coachAim={view,misses:[],excluded:new Set(),shots:0}
  state.draw=null
  const id=view.fleet.id,proposals=[]
  const chart=city.computeWorldMatrix(true)
  const undo=chart.clone().invert()
  const versions=id===0?[0,2]:id===2?[2,1,0]:[1]
  for(const entry of globalThis.__coachBank?.values()??[]){
    const {poses,role,root,mesh}=entry
    if(!poses||mesh.isDisposed()||!root.isEnabled()||!versions.includes(role))continue
    const w=root.computeWorldMatrix(true),basis=w.multiply(undo)
    const count=role===1?root.__coachMiddle:1
    for(let i=0;i<poses.length;i+=16){
      const key=mesh.uniqueId+'/'+i/16
      if(state.excluded.has(key))continue
      const m=poses.subarray(i,i+16)
      const x=m[12],y=m[13],z=m[14],center=new V(x,y,z)
      const run=Math.floor(i/(16*count)),offset=(i/16)%count
      const at=V.TransformCoordinates(center,w)
      const fall=(at.x*at.x+at.z*at.z)/(2*radius)
      const distance=Math.min(...root.__coachStops.map(s=>Math.hypot(s.x-x,s.z-z)))
      const station=distance<164
      let eye=view.fleet.eye.slice(),focus=view.fleet.focus.slice(),fov=view.fov
      // The standard cab looks along +Z on either end. The reverse cab's
      // boarding side is its local -X, while all other cars board at +X.
      if(id===2){const side=role===2?-1:1;eye[0]=side*Math.abs(eye[0]);focus[0]=side*Math.abs(focus[0])}
      if(station){
        if(id===0){eye=[1.618,3.029,17.705];focus=[.133,2.73,10.369];fov=.836}
        if(id===1){eye=[5.367,6.681,3.677];focus=[.957,3.918,-.649];fov=1.003}
        if(id===2){eye[0]*=.855;focus[2]=6.231;fov=.944}
        if(id===3){eye=[5.396,2.873,1.244];focus=[2.317,2.84,-.22];fov=.961}
      }
      const here=([a,b,c])=>V.TransformCoordinates(new V(
        x+m[0]*a+m[4]*b+m[8]*c,
        y+m[1]*a+m[5]*b+m[9]*c,
        z+m[2]*a+m[6]*b+m[10]*c),basis).asArray()
      const from=here(eye),target=here(focus)
      const observer=V.TransformCoordinates(new V(...from),chart)
      observer.y-=(observer.x*observer.x+observer.z*observer.z)/(2*radius)
      const moving=V.Distance(at,observer)
      const local=V.TransformCoordinates(center,basis).asArray()
      // No station/fall cutoff. Frost can have every train parked. Score
      // actual range from the bent eye to the chart-space culling sphere.
      const score=(state.selected===key?-1.e6:0)+(moving>=entry.radius?1.e5:0)+
        (station?2.e4:0)+versions.indexOf(role)*1800+Math.abs(offset-(count-1)*.5)*66+
        (run===globalThis.__coachRun?-80:0)+moving+Math.abs(m[9])*210
      proposals.push({key,score,entry,i,run,role,offset,moving,fall,station,distance,from,target,eye,focus,fov,local})
    }
  }
  proposals.sort((a,b)=>a.score-b.score)
  const selected=proposals[0]
  if(!selected){
    view.proof={misses:state.misses,detail:0,absent:true}
    return
  }
  const {entry,key,i,run,eye,focus,from,target,fov}=selected
  view.from=from;view.at=target;view.fov=fov
  const proof=view.proof={
    name:entry.name,role:selected.role,key,id,run,eye,focus,from,at:target,fov,center:selected.local,
    frames:key===state.selected?1+(view.proof?.frames??0):1,time:entry.time,detail:0,radius,draws:0,
    candidates:proposals.map(q=>[q.key,q.run,q.role,q.offset,q.moving,q.fall,q.distance]),misses:state.misses,
    station:selected.distance,bend:selected.fall,expectedRange:selected.moving,
  }
  state.selected=key
  globalThis.__coachSubmitted=(row,hero,close,mesh,far,compiled)=>{
    if(row!==entry||globalThis.__cityReview!==view)return
    const pose=row.poses.subarray(i,i+16)
    proof.matrix=Array.from(pose);proof.time=row.time;proof.compiled=compiled
    let draw=-1,chosen
    for(const [model,data] of [[hero,close],[mesh,far]]){
      if(!model?.isVisible||!data)continue
      for(let j=0;j<model.thinInstanceCount;j++){
        const k=16*j
        if(Math.hypot(data[k+12]-pose[12],data[k+13]-pose[13],data[k+14]-pose[14])<.011&&
          Math.abs(data[k+8]-pose[8])+Math.abs(data[k+10]-pose[10])<.001){
          chosen=model;draw=j;break
        }
      }
      if(chosen)break
    }
    if(draw<0)return
    proof.detail=chosen===hero?2:1
    proof.sight={draw,count:chosen.thinInstanceCount,mesh:chosen.name,vertices:chosen.getTotalVertices(),indices:chosen.getTotalIndices()}
    const hook=chosen.__coachReceipt??={}
    hook.value={state,proof,chosen,draw}
    if(!hook.listener)hook.listener=(chosen.onBeforeDrawObservable??chosen.onAfterRenderObservable)
      .add(()=>inspect(hook.value))
  }
}

function inspect({state,proof,chosen,draw}){
  if(state!==globalThis.__coachAim||globalThis.__cityReview?.proof!==proof)return
  const scene=chosen.getScene(),engine=scene.getEngine(),gl=engine._gl
  const program=gl.getParameter(gl.CURRENT_PROGRAM),fbo=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
  if(!program||!fbo||gl.getParameter(gl.DRAW_BUFFER3)!==gl.COLOR_ATTACHMENT3)return
  const gpu=proof.gpu={pass:engine.currentRenderPassId,draw,viewport:Array.from(gl.getParameter(gl.VIEWPORT)),
    screen:[gl.drawingBufferWidth,gl.drawingBufferHeight],sources:{},attributes:[]}
  proof.draws++
  const saved=gl.getParameter(gl.COPY_READ_BUFFER_BINDING)
  function fromBuffer(buffer,byte,count){
    if(!buffer||!gl.isBuffer(buffer))return
    gl.bindBuffer(gl.COPY_READ_BUFFER,buffer)
    const bytes=gl.getBufferParameter(gl.COPY_READ_BUFFER,gl.BUFFER_SIZE)
    if(byte<0||byte+4*count>bytes)return
    const values=new Float32Array(count)
    gl.getBufferSubData(gl.COPY_READ_BUFFER,byte,values)
    return Array.from(values)
  }
  try{
    // Thin-instance data may have been compacted or reallocated at exactly
    // the same simulation time. Read the VAO currently about to be drawn.
    const actual=[]
    for(let k=0;k<4;k++){
      const name='world'+k,index=gl.getAttribLocation(program,name)
      if(index<0){gpu.issue='missing '+name;return}
      const attr=kind=>gl.getVertexAttrib(index,kind)
      const buffer=attr(gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)
      const stride=attr(gl.VERTEX_ATTRIB_ARRAY_STRIDE)||16
      const base=gl.getVertexAttribOffset(index,gl.VERTEX_ATTRIB_ARRAY_POINTER)
      const divisor=attr(gl.VERTEX_ATTRIB_ARRAY_DIVISOR)
      gpu.attributes.push([name,index,base,stride,divisor])
      if(!attr(gl.VERTEX_ATTRIB_ARRAY_ENABLED)||divisor<1||attr(gl.VERTEX_ATTRIB_ARRAY_TYPE)!==gl.FLOAT){
        gpu.issue='unbound '+name;return
      }
      const row=fromBuffer(buffer,base+Math.floor(draw/divisor)*stride,4)
      if(!row){gpu.issue='missing row '+k;return}
      actual.push(...row)
    }
    gpu.instance=actual
    gpu.instanceError=Math.max(...actual.map((x,i)=>Math.abs(x-proof.matrix[i])))
    const matrices=[]
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
      const u=gl.getActiveUniform(program,i)
      if(u?.type===gl.FLOAT_MAT4)matrices.push([i,u.name])
    }
    const matrix=name=>{
      const found=matrices.find(([,n])=>n===name||n.endsWith('.'+name))
      if(!found)return
      const [index,full]=found,at=gl.getUniformLocation(program,full)
      if(at!==null){
        gpu.sources[name]='uniform'
        return Array.from(gl.getUniform(program,at))
      }
      const block=gl.getActiveUniforms(program,[index],gl.UNIFORM_BLOCK_INDEX)[0]
      if(block===gl.INVALID_INDEX||block<0)return
      const slot=gl.getActiveUniformBlockParameter(program,block,gl.UNIFORM_BLOCK_BINDING)
      const buffer=gl.getIndexedParameter(gl.UNIFORM_BUFFER_BINDING,slot)
      const start=gl.getIndexedParameter(gl.UNIFORM_BUFFER_START,slot)??0
      const offset=gl.getActiveUniforms(program,[index],gl.UNIFORM_OFFSET)[0]
      gpu.sources[name]=[full,slot,start,offset]
      return fromBuffer(buffer,start+offset,16)
    }
    gpu.world=matrix('world')
    gpu.viewProjection=matrix('viewProjection')
    if(!gpu.world||!gpu.viewProjection){
      gpu.uniforms=matrices
      gpu.issue='missing model or camera matrix'
      return
    }
    const points=chosen.__coachReceipt.points??=[]
    if(!points.length){
      const pos=chosen.getVerticesData('position'),uv=chosen.getVerticesData('uv'),idx=chosen.getIndices()
      const coord=(i,j)=>pos[i*3+j]
      for(let i=0;i<idx.length;i+=3){
        const a=idx[i],b=idx[i+1],c=idx[i+2]
        const x=uv[2*a],y=uv[2*a+1]
        if(x<=.96875||x>=.98828125||y<=-11||y>=-10)continue
        const zone=Math.floor((x-.96875)*256)
        const A=[0,1,2].map(k=>coord(a,k)),B=[0,1,2].map(k=>coord(b,k)),C=[0,1,2].map(k=>coord(c,k))
        // Sample the interior of the real front and saloon triangles, never
        // the arbitrary centre of the carriage or another car in its draw.
        for(const [u,v] of [[1/3,1/3],[.21,.44],[.43,.39],[.39,.16]]){
          const point=A.map((p,j)=>p*(1-u-v)+B[j]*u+C[j]*v)
          points.push({point,zone})
        }
      }
    }
    gpu.samples=points.length
    state.draw={gl,fbo,proof,points}
  }catch(e){gpu.issue=String(e)}
  finally{gl.bindBuffer(gl.COPY_READ_BUFFER,saved)}
}

function pixels(gl,fbo,x,y,w,h){
  const old=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
  const pbo=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)
  const keys=[gl.PACK_ALIGNMENT,gl.PACK_ROW_LENGTH,gl.PACK_SKIP_PIXELS,gl.PACK_SKIP_ROWS]
  const previous=keys.map(k=>gl.getParameter(k))
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo)
  const attachment=gl.getParameter(gl.READ_BUFFER)
  try{
    if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return null
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    keys.forEach((k,i)=>gl.pixelStorei(k,i===0?1:0))
    gl.readBuffer(gl.COLOR_ATTACHMENT3)
    const data=new Uint8Array(w*h*4)
    gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
    return data
  }finally{
    gl.readBuffer(attachment)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,old)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo)
    keys.forEach((k,i)=>gl.pixelStorei(k,previous[i]))
  }
}

function verify(state,read){
  const {draw}=state
  if(!draw||draw.proof!==state.view.proof)return
  const {gl,fbo,points,proof}=draw
  const gpu=proof.gpu,[u,v,w,h]=gpu.viewport
  const mul=(m,[x,y,z])=>[0,1,2,3].map(j=>m[j]*x+m[4+j]*y+m[8+j]*z+m[12+j])
  const project=point=>{
    const world=mul(gpu.world,mul(gpu.instance,point))
    // Only this port material bends. The culling transform stays flat.
    world[1]-=(world[0]*world[0]+world[2]*world[2])*.5/proof.radius
    const clip=mul(gpu.viewProjection,world)
    const ndc=clip.slice(0,3).map(q=>q/clip[3])
    const x=(1+ndc[0])*.5,y=(1+ndc[1])*.5
    return {point,world,depth:clip[3],ndc,screen:[x*gpu.screen[0],(1-y)*gpu.screen[1]],
      viewport:[Math.floor(u+x*w),Math.floor(v+y*h)]}
  }
  const target=gpu.target=project(proof.focus)
  const windows=points.filter(({point:p,zone})=>{
    if(proof.id===0)return zone===4
    if(zone!==0||p[0]*proof.eye[0]<=0)return false
    return proof.id!==2||p[2]>2.3
  }).map(({point})=>project(point)).filter(({viewport:[x,y],depth,ndc})=>
    depth>0&&Math.abs(ndc[2])<=1.0001&&x>=u&&x<u+w&&y>=v&&y<v+h)
  gpu.inView=windows.length
  gpu.centerError=Math.hypot(target.ndc[0],target.ndc[1])
  if(!windows.length||target.depth<=0||gpu.centerError>.069||gpu.instanceError>.004)return
  const xs=windows.map(q=>q.viewport[0]),ys=windows.map(q=>q.viewport[1])
  const left=Math.min(...xs),bottom=Math.min(...ys)
  const width=Math.max(...xs)-left+1,height=Math.max(...ys)-bottom+1
  const data=read(gl,fbo,left,bottom,width,height)
  if(!data){gpu.issue='material read unavailable';return}
  const hits=[],unique=new Set(),histogram={}
  // Unpowered intercity windows still carry motion body 31 in the light
  // pass. Their tag is therefore 31*8 + 2. Ordinary metal and rail beds
  // cannot satisfy this check, even if the train mesh submitted a draw.
  for(const window of windows){
    const [x,y]=window.viewport
    const index=((y-bottom)*width+x-left)*4
    const tag=data[index+3]
    histogram[tag]=(histogram[tag]??0)+1
    if(tag!==250||unique.has(index))continue
    unique.add(index);hits.push(window)
  }
  let area=0
  for(let i=3;i<data.length;i+=4)area+=+(data[i]===250)
  gpu.histogram=histogram;gpu.hits=hits.length;gpu.area=area
  gpu.landmarks=hits.sort((a,b)=>Math.hypot(a.ndc[0],a.ndc[1])-Math.hypot(b.ndc[0],b.ndc[1])).slice(0,6)
  proof.confirmed=hits.length>=3&&hits.length>=windows.length*.045&&area>=94
  if(proof.confirmed)globalThis.__coachRun=proof.run
}

function finish(state,lumen,check,read){
  if(state?.view!==globalThis.__cityReview||!state?.view?.fleet?.rail)return
  const proof=state.view.proof
  if(!proof||globalThis.__cityTarget===Infinity)return
  check(state,read)
  if(!globalThis.__photoPass)return
  state.shots++
  if(proof.confirmed&&(proof.detail===2||proof.expectedRange>=110.5)){
    state.stable=(state.stable??0)+1
    if(state.stable<2&&globalThis.__photoPass<7)globalThis.__cityTarget=globalThis.__cityN+1
    return
  }
  state.stable=0
  // Allow a draw permutation to link, then try another live service.
  // Never report a camera pointed at empty track as a train shot.
  if(globalThis.__photoPass>=7||proof.absent)return
  if(state.shots>=2&&proof.candidates.length>1){
    state.misses.push({...proof,misses:undefined})
    state.excluded.add(proof.key)
    state.selected=null
    state.shots=0
    lumen?.cut()
  }
  globalThis.__cityTarget=globalThis.__cityN+1
}

let field=readFileSync(source,'utf8')
function before(anchor,snippet){
  if(!field.includes(anchor))throw Error('Train camera harness anchor changed '+anchor)
  field=field.replace(anchor,()=>snippet+'\n '+anchor)
}
before("if(process.env.FLEET&&id.endsWith('/sandbox/urban/carriageways.ts'))",`
 if(id.endsWith('/sandbox/port/raise.ts'))return (${observeTrains.toString()})(src)
 if(id.endsWith('/sandbox/metropolis/intercity/index.ts'))return (${observeStops.toString()})(src)
`)
before('const {at,from,fov}=frameView.lift',
  'if(frameView.fleet?.rail&&globalThis.__cityRoot)('+aim.toString()+')(frameView,V,globalThis.__cityRoot,RADIUS,'+inspect.toString()+')')
before("writeFileSync(folder+'/itinerary.json',JSON.stringify({mission,W,H,list},null,2))",
  'list=('+itinerary.toString()+')(anchors)')
before('if(dt<430||dt<15500',`
   const train=globalThis.__cityReview?.proof
   if(dt<14500&&(!train||train.frames<3||!train.detail))return
`)
before('if(globalThis.__citySave||globalThis.__cityN>=globalThis.__cityTarget)',
  ';('+finish.toString()+')(globalThis.__coachAim,lumen,'+verify.toString()+','+pixels.toString()+')')
const guard='if(!proof||(cam.fleet.id!==null&&proof.detail!==2))'
before(guard,`
     log('Rail lens',cam.name,JSON.stringify(proof))
     if(!proof?.confirmed){
       writeFileSync(folder+'/'+cam.name+'-miss.json',JSON.stringify(proof??{}))
       writeFileSync(folder+'/'+cam.name+'-diagnostic.jpg',Buffer.from(out.split(',')[1],'base64'))
       log('Rail glazing not visible on selected car',cam.name)
       continue
     }
     if(proof.detail===1)log('Regular rail prototype in actual view',cam.name)
`)
field=field.replace(guard,'if(!proof?.confirmed)')
writeFileSync(destination,field)
