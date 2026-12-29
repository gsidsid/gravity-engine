// Hosted optics plate. THEMES=ice node tools/capital/dispatch/glassWalk.mjs seatplan/live.json
// Actual signed window positions, production shader and Works geometry.
// Only the opaque backing gets a neutral inspection light (no game launch).
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const web='../../../apps/web/node_modules/'
const {NullEngine}=await import(web+'@babylonjs/core/Engines/nullEngine.js')
const {Scene}=await import(web+'@babylonjs/core/scene.js')
const {TransformNode}=await import(web+'@babylonjs/core/Meshes/transformNode.js')
const {chromium}=await import(web+'playwright/index.mjs')
const {returnPanes}=await library('tenants/returnsFilm.ts')
const {streetOutlook}=await library('tenants/returnsOutlook.ts')
const {address,building}=await library('../urban/chart.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {retired}=await library('projectors/plan.ts')
const {diningRoom,diningGlass}=await library('merchants/diningPlan.ts')
const {roomDrawing}=await library('merchants/diningStreet.ts')
const {bench}=await library('tenants/workbench.ts')
const {estateIndex,firstAddition}=await library('../urban/estates/ledger.ts')
const {salesPlan}=await library('garages/plan.ts')
const {salesGlass}=await library('garages/salesGlass.ts')
const {salesGarage}=await library('garages/salesGarage.ts')
const {salesLayout}=await library('garages/salesPlan.ts')
const {fleet}=await library('../urban/fleet.ts')
const signed=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=signed.capital??signed.site.capital
const theme=['alpine','badlands','ice'][city.gate[6]]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme),'wrong climate')
const showrooms=salesPlan(city),plazas=plazaPlan(city)
const stakes=new Float32Array(16*(city.houses.length+(city.frontage?.length??0)))
const food=[],motors=[]
for(const w of city.wards){
  const plaza=plazas.at.get(w)
  for(let i=w[8];i<w[8]+w[9];i++){
    if(retired(plaza,i))continue
    const a=address(city,i),[x,z,,,y,,c,s]=building(w,a)
    stakes.set([c,0,-s,0,0,1,0,0,s,0,c,0,x,y,z,1],16*i)
    const f=a[5]
    if(showrooms.has(i))motors.push({i,f})
    if(food.length>=480||f<16||f>=46&&f<firstAddition)continue
    for(const side of [1,-1]){
      const p=diningRoom(theme,estateIndex(f),side)
      if(p&&p.seats.length&&p.panes[2].width>1.68)food.push({i,f,p})
    }
  }
}
const read=streetOutlook(city,stakes)
function stop(item){
  const {i,f,p}=item
  const seats=[],collector={set(panel,x,y,z,c,s){seats.push({panel,x,y,z,c,s})}}
  if(p)diningGlass(collector,stakes,i,theme,f,0)
  else salesGlass(collector,stakes,i,f)
  const qs=p?seats.filter(q=>p.panes.some(v=>q.panel===v.panel)):seats
  const walls=qs.map(q=>read(q))
  const center=p?2:1,wall=walls[center]
  assert(wall&&!wall.inward)
  assert.equal(read(qs[center]),wall,'cache')
  for(const [j,m] of walls.entries()){
    assert(Number.isFinite(m.u+m.d+m.rise+m.base+m.width+m.cos+m.sin))
    assert(Math.abs(m.sin*m.sin+m.cos*m.cos-1)<2e-5)
    assert.equal(m.inward,!p&&j%2===0,'dealer skin '+i+'/'+j)
    if(m.width)assert(m.d>=1.87&&m.d<=124&&m.rise>m.base)
  }
  const miss=wall.width-Math.abs(wall.u-wall.d*wall.sin/wall.cos)
  const name=p?p.sash:salesLayout(f).owner
  const score=wall.width?Math.min(19,miss)-wall.d*.23-(p?.panes[2].panel.reed?4:0):-1000
  return {...item,qs,wall,center,miss,score,name}
}
function choose(list,title){
  assert(list.length,title+' missing')
  const all=list.map(stop).sort((a,b)=>b.score-a.score)
  const {i,f,name,wall}=all[0]
  console.log(theme,title,{sample:all.length,signed:all.filter(q=>q.wall.width).length,
    normalHit:all.filter(q=>q.wall.width&&q.miss>=0).length,i,f,name,wall})
  return all[0]
}
const dinner=choose(food,'dining'),dealer=choose(motors,'dealer')
assert(dinner.wall.width>0||dealer.wall.width>0,'missing city wall samples')
const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('elevation',scene)
const fields=['position','axis','uv','spec','opposite','pavement']
let kernel
function panel(chart,mask,qs){
  const film=returnPanes(root,theme,chart,mask)
  const emit=()=>{
    film.begin()
    for(const {panel,x,y,z,c,s} of qs)film.set(panel,x,y,z,c,s)
    film.publish()
  }
  emit()
  const m=scene.meshes.at(-1),first=m.getVertexBuffer('position')
  assert(m.isEnabled())
  assert.equal(m.getTotalIndices(),qs.length*6)
  kernel=m.material.shaderPath
  const data=fields.map((key,j)=>{
    assert(m.material.options.attributes.includes(key),key+' binding')
    const a=m.getVerticesData(key),size=j<3?3:4
    assert(a.every(Number.isFinite)&&a.length===qs.length*4*size)
    return [key,size,[...a]]
  })
  const idx=[...m.getIndices()]
  emit()
  assert.equal(first,m.getVertexBuffer('position'))
  film.dispose()
  return {data,idx}
}
// Known wall separation, blank cut, a 3/4 turn and a split headlight.
// All three normals are checked before the optical response.
const chart={wards:[[0,0,78,82,0,0,1,0,0,1,0,0]],houses:[[1,22,12,7,19,16,0,0]]}
const test={panel:{name:'PANTRY',display:'warm',span:4.038,sill:.169,head:3.124,glass:0,bars:[0,1],hatch:-1},
  x:0,y:0,z:0,c:-1,s:0}
const calibration=panel(chart,undefined,[test])
const empty=panel(chart,new Float32Array(16),[test])
assert.equal(calibration.data[4][2][1],15)
assert.equal(calibration.data[4][2][2],12)
assert.equal(empty.data[4][2][2],0)
const rotated={...chart,wards:[[0,0,78,82,0,0,.8,.6,0,1,0,0]]}
const r=streetOutlook(rotated)({...test,c:-.8,s:-.6})
assert(Math.abs(r.d-15)<1e-5&&Math.abs(r.u+1)<1e-5&&Math.abs(r.sin)<1e-5)
const yaw=streetOutlook(rotated)(test)
assert(Math.abs(yaw.d-15)<1e-5&&Math.abs(yaw.sin-.6)<1e-5)
const bytes=(a,type)=>Buffer.from(new type(a).buffer).toString('base64')
function inspect(item){
  const {i,f,p,qs,wall,center,name}=item
  const pane=panel(city,stakes,qs)
  const m=pane.data[4][2],k=center*16
  assert(Math.abs((m[k]+m[k+4])*.5-wall.u)<.003)
  assert(Math.abs((m[k+1]+m[k+5])*.5-wall.d)<.003)
  const x0=qs[center].x,y0=qs[center].y,z0=qs[center].z,c=stakes[i*16],s=stakes[i*16+8]
  const data=[],indices=[]
  function subject({g},q={x:0,y:0,z:0,c:1,s:0}){
    const start=data.length/10
    for(let j=0;j<g.pos.length;j+=3){
      const x=g.pos[j],y=g.pos[j+1],z=g.pos[j+2],a=g.norm[j],n=g.norm[j+1],b=g.norm[j+2]
      const k=j/3
      data.push(x*q.c+z*q.s+q.x,y+q.y,z*q.c-x*q.s+q.z,
        a*q.c+b*q.s,n,b*q.c-a*q.s,
        g.tint[4*k],g.tint[4*k+1],g.tint[4*k+2],+(g.finish[2*k+1]===70))
    }
    for(const k of g.idx)indices.push(start+k)
  }
  const shell=new Works()
  if(p){
    roomDrawing(bench(shell,theme,2,[-p.side*p.panes[center].x,0,-p.depth],[0,0,1]),p)
    subject(shell)
  }else{
    const book=salesLayout(f)
    const x=-(book.mullions[0]+book.mullions[1])*.5,z=-book.v+.453
    salesGarage(shell,theme,f,1)
    subject(shell,{x,y:0,z,c:1,s:0})
    for(const q of book.cars){
      const car=new Works()
      fleet(car,theme,q.id,2)
      subject(car,{...q,x:x+q.x,z:z+q.z})
    }
  }
  assert(data.every(Number.isFinite)&&indices.length)
  console.log(name,'backing',indices.length/3,'triangles,',qs.length,'panes')
  return {name,food:!!p,i,pane,x0,y0,z0,c,s,
    vertices:bytes(data,Float32Array),indices:bytes(indices,Uint32Array)}
}
const scenarios=[inspect(dinner),inspect(dealer)]
root.dispose();scene.dispose();engine.dispose()
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const {plate,results}=await page.evaluate(({theme,kernel,calibration,empty,scenarios})=>{
    const W=420,H=225,pad=7,label=30
    const sheet=document.createElement('canvas'),out=sheet.getContext('2d')
    sheet.width=(W+pad)*4+pad;sheet.height=(H+label)*4+pad
    out.fillStyle='#191b1d';out.fillRect(0,0,sheet.width,sheet.height)
    out.font='14px monospace';out.fillStyle='#f5edda'
    const image=document.createElement('canvas')
    image.width=W;image.height=H
    const gl=image.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('WebGL2 unavailable')
    gl.disable(gl.DITHER)
    const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
    function program(v,f){
      const p=gl.createProgram()
      function stage(type,src){
        const s=gl.createShader(type)
        const head='#version 300 es\nprecision highp float;\n'
        const def=type===gl.VERTEX_SHADER?'#define attribute in\n#define varying out\n':
          '#define varying in\nout vec4 color;\n#define gl_FragColor color\n'
        gl.shaderSource(s,head+def+src);gl.compileShader(s)
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
        gl.attachShader(p,s)
      }
      stage(gl.VERTEX_SHADER,v)
      stage(gl.FRAGMENT_SHADER,f)
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
      return p
    }
    const film=program(kernel.vertexSource,kernel.fragmentSource)
    const opaque=program(
      'in vec3 at,normal; in vec4 coating; uniform mat4 projection,view; out vec3 n; out vec4 col; void main(){n=normal;col=coating;gl_Position=projection*view*vec4(at,1.);}',
      'in vec3 n;in vec4 col;uniform float dark;void main(){float s=max(0.,dot(n,vec3(-.33,.72,.52)));float g=.49+.53*s-.089*dark;vec3 tint=mix(vec3(1.),vec3(1.,.884,.767),dark);color=vec4(col.rgb*tint*mix(g,1.,col.a),1.);}')
    function upload(target,data){
      gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,data,gl.STATIC_DRAW)
    }
    function pointer(program,name,n,stride=0,offset=0){
      const id=gl.getAttribLocation(program,name)
      if(id<0)throw Error('inactive attribute '+name)
      gl.vertexAttribPointer(id,n,gl.FLOAT,false,stride,offset);gl.enableVertexAttribArray(id)
    }
    const matrix=(p,k,m)=>gl.uniformMatrix4fv(gl.getUniformLocation(p,k),false,m)
    function optical({data,idx}){
      const vao=gl.createVertexArray()
      gl.bindVertexArray(vao)
      for(const [k,size,values] of data){
        upload(gl.ARRAY_BUFFER,new Float32Array(values));pointer(film,k,size)
      }
      upload(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx))
      return ({world=identity,view=identity,projection,eye},night)=>{
        gl.useProgram(film);gl.bindVertexArray(vao)
        matrix(film,'world',world);matrix(film,'view',view);matrix(film,'projection',projection)
        gl.uniform3fv(gl.getUniformLocation(film,'eye'),eye)
        gl.uniform4f(gl.getUniformLocation(film,'air'),0,night,.00012,1)
        gl.depthMask(false);gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_INT,0);gl.depthMask(true)
      }
    }
    function room({vertices,indices}){
      const vao=gl.createVertexArray()
      gl.bindVertexArray(vao)
      const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer
      const triangles=new Uint32Array(decode(indices))
      upload(gl.ARRAY_BUFFER,new Float32Array(decode(vertices)))
      pointer(opaque,'at',3,40,0);pointer(opaque,'normal',3,40,12);pointer(opaque,'coating',4,40,24)
      upload(gl.ELEMENT_ARRAY_BUFFER,triangles)
      return ({view,projection},night)=>{
        gl.useProgram(opaque);gl.bindVertexArray(vao)
        matrix(opaque,'view',view);matrix(opaque,'projection',projection)
        gl.uniform1f(gl.getUniformLocation(opaque,'dark'),night)
        gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_INT,0)
      }
    }
    function get(){
      const arr=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,arr)
      if(gl.getError()!==gl.NO_ERROR)throw Error('invalid WebGL draw')
      return arr
    }
    const probe=optical(calibration),open=optical(empty)
    const project=[.5,0,0,0,0,2/2.9,0,0,0,0,0,0,0,-3.3/2.9,0,1]
    function clear(alpha=0){
      gl.clearColor(.058*alpha,.076*alpha,.089*alpha,alpha)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    }
    const results={}
    const tidy=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,+v.toFixed(4)]))
    const points=[['day',0,4,0],['night',0,4,1],['rake',5.1,1.9,0],
      ['rakeNight',5.1,1.9,1],['far',0,67.5,0],['beyond',0,95,0],['reverse',0,-4,0]]
    for(const [name,x,z,night] of points){
      const camera={eye:[x,1.65,z],projection:project}
      clear();probe(camera,night)
      const a=get()
      clear();open(camera,night)
      const b=get()
      let n=0,sum=0,through=0,difference=0,peak=0,sigma=0
      for(let y=H>>2;y<H*.75;y++)for(let i=W>>2;i<W*.75;i++){
        const j=(y*W+i)*4,k=a[j+3]/255
        let energy=0
        n++
        for(let u=0;u<3;u++){
          difference+=Math.abs(a[j+u]-b[j+u])*k/3
          energy+=a[j+u]*k/3;peak=Math.max(peak,a[j+u]*k)
        }
        sum+=energy;sigma+=energy**2;through+=1-k
      }
      results[name]=tidy({through:through/n,wallDelta:difference/n,energy:sum/n,
        rms:Math.sqrt(Math.max(0,sigma/n-(sum/n)**2)),peak})
    }
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
    const unit=a=>a.map(v=>v/Math.hypot(...a))
    const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
    function lens({x0,y0,z0,c,s,food},slope){
      const [u,h,v]=slope?(food?[3.35,1.65,2.91]:[4.64,1.65,3.66]):
        (food?[0,1.65,4.76]:[0,1.65,5.81])
      const e=[u,h,v],axis=[u,h-1.405,v+(food?.563:1.562)]
      const z=unit(axis),x=unit(cross([0,1,0],z)),y=cross(z,x)
      const a=Math.hypot(...axis)*2/(food?3.449:4.318)
      return {
        world:[c,0,s,0,0,1,0,0,-s,0,c,0,-c*x0+s*z0,-y0,-s*x0-c*z0,1],
        eye:[x0+c*u+s*v,y0+h,z0-s*u+c*v],
        view:[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(e,x),-dot(e,y),-dot(e,z),1],
        projection:[a*H/W,0,0,0,0,a,0,0,0,0,-1.0008,-1,0,0,-.080032,0],
      }
    }
    for(const [row,item] of scenarios.entries()){
      const backing=room(item),glass=optical(item.pane)
      for(const night of [0,1])for(const rake of [false,true]){
        const cam=lens(item,rake)
        gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND)
        clear(1);backing(cam,night)
        const old=get()
        function tile(index,text){
          const u=pad+index*(W+pad),v=pad+(2*row+night)*(H+label)
          out.drawImage(image,u,v)
          out.fillText(text,u+5,v+H+19)
        }
        const id=theme+' '+item.name+(night?' night ':' day ')+(rake?'oblique':'forward')
        tile(rake?2:0,id+'   open')
        gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
        glass(cam,night)
        const fresh=get()
        tile(rake?3:1,id+'   glazed')
        gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST)
        let total=0,n=0,ch=0,contrast=0,retained=0
        for(let y=H*.27|0;y<H*.72;y++)for(let x=W*.26|0;x<W*.74;x++){
          const j=(x+y*W)*4
          for(let k=j;k<j+3;k++){
            total+=Math.abs(fresh[k]-old[k]);n++
            if(fresh[k]!==old[k])ch++
            const before=Math.abs(old[k]-old[k-4])
            if(before>12){contrast+=before;retained+=Math.min(before,Math.abs(fresh[k]-fresh[k-4]))}
          }
        }
        results[id]=tidy({changed:ch/n,absolute:total/n,contrast:retained/Math.max(1,contrast)})
      }
    }
    return {plate:sheet.toDataURL('image/png').split(',')[1],results}
  },{theme,kernel,calibration,empty,scenarios})
  writeFileSync('fixedGlass-'+theme+'.png',Buffer.from(plate,'base64'))
  console.log(results)
  const {day,night,rake,rakeNight,far,beyond,reverse}=results
  assert(day.through>.754&&day.through<.89&&Math.abs(day.through-night.through)<.002)
  assert(rake.through<day.through-.074&&rake.through>.46)
  assert(day.wallDelta>.21&&day.rms>.17&&night.wallDelta>.09&&night.peak<56)
  assert(day.energy>night.energy&&rakeNight.peak<90)
  assert(far.through>day.through+.015&&far.through<.988&&beyond.through===1&&reverse.through===1)
  for(const [name,v] of Object.entries(results))if('contrast'in v){
    assert(v.changed>.075&&v.absolute<25&&v.contrast>.7,name+' poor interior visibility')
  }
  console.log(theme,'aperture, night return, fade, dual glazing, wall rejection and interior contrast clear')
}finally{await browser.close()}
