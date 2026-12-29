// Hosted-only proof of the four return counters and their real street seats.
// THEMES=badlands node tools/capital/dispatch/diningHot.mjs [012]
import {Works,library} from '../terrace/load.mjs'
import {capture,examine} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {pavilions}=await library('../urban/promenade/pavilions.ts')
const {cityKit}=await library()
const {serviceCase}=await library('tenants/returns.ts')
const {packLights}=await library('tenants/returnsFilm.ts')
const {paneBottom}=await library('tenants/returnsPlan.ts')
const {metal}=await library('../port/metalwork.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const name=p=>p.method+' ['+p.low.map((v,i)=>.5*(v+p.high[i])).map(v=>v.toFixed(3)).join(',')+']'
const drawings=new Set()
let jobs=0,flagged=0

// Rear sight rays on the installed pavilion including the original kitchen,
// steam bank and signs. Read actual triangles along the display normal, so
// a solid glass slab, signal bar or a leaked front prop cannot pass as depth.
function survey(w,q,issues){
  const g=w.g
  const {pos,idx}=g
  const polygons=[]
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3
    const x=pos[a],y=pos[a+1],z=pos[a+2]
    if(Math.min(z,pos[b+2],pos[c+2])>q.liner+.02)continue
    const ux=pos[b]-x,uy=pos[b+1]-y,uz=pos[b+2]-z
    const vx=pos[c]-x,vy=pos[c+1]-y,vz=pos[c+2]-z
    const d=ux*vy-uy*vx
    if(Math.abs(d)<1.e-9)continue
    polygons.push({x,y,z,ux,uy,uz,vx,vy,vz,d})
  }
  const through=(x,y)=>{
    let hit=Infinity
    for(const t of polygons){
      const a=((x-t.x)*t.vy-(y-t.y)*t.vx)/t.d
      if(a<0||a>1)continue
      const b=((y-t.y)*t.ux-(x-t.x)*t.uy)/t.d
      if(b<0||a+b>1)continue
      hit=Math.min(hit,t.z+a*t.uz+b*t.vz)
    }
    return hit-q.glass
  }
  const view=[]
  for(let b=1;b<q.bars.length;b++){
    const samples=[]
    const bottom=paneBottom(q,b-1)
    if(b===q.hatch+1){
      const middle=q.span*(.5-(q.bars[b]+q.bars[b-1])/2)
      const pull=through(middle,q.sill+.426)
      if(!(pull<-.051&&pull>-.093))issues.push('inaccessible pickup handle '+pull)
    }
    for(let i=0;i<11;i++)for(let j=0;j<13;j++){
      const u=q.bars[b-1]+(q.bars[b]-q.bars[b-1])*(.069+.0862*i)
      samples.push(through((.5-u)*q.span,bottom+(.069+.0712*j)*(q.head-bottom)))
    }
    const lo=Math.min(...samples),hi=Math.max(...samples)
    const relief=samples.filter(d=>d<q.liner-q.glass-.012).length/samples.length
    if(!(lo>.001&&hi<=q.liner-q.glass+.002&&hi-lo>.053&&relief>.071))
      issues.push('leaf '+b+' min / max / visible '+[lo,hi,relief].join('/'))
    view.push([Math.round(lo*1000),Math.round(hi*1000),Math.round(relief*100)].join('/'))
  }
  return view.join(' ')
}

for(const theme of themes){
  const entries=new Map(cityKit.filter(item=>item.themes.includes(theme)).map(item=>[item.id,item]))
  pavilions(theme,entries)
  const windows=[...entries.values()].filter(p=>p.window)
  if(windows.length!==4)throw Error(theme+' display count '+windows.length)
  for(const host of windows)for(const lod of Array.from(process.argv[2]??'012',Number)){
    const q=host.window
    const draw=(w,t,l)=>serviceCase(w,t,l,q,metal.enamel(0x305675))
    const fixture={...host,draw,placement:{mount:'ground'}}
    const report=examine(fixture,theme,lod,true)
    const issues=report.issues
    if(drawings.has(report.shape))issues.push('repeated case')
    drawings.add(report.shape)
    const w=new Works(),end=capture(w)
    draw(w,theme,lod)
    const parts=end()
    const overlaps=skins(w.g,parts)
    if(overlaps.length)issues.push('coplanar '+overlaps.length,...overlaps.slice(0,18))
    const loose=islands(w.g,parts)
    if(loose.length)issues.push('unseated '+loose.length,...loose.slice(0,27).map(a=>a.length+' '+name(a[0])))
    const {finish,tint,norm}=w.g
    if(tint.some(v=>!Number.isFinite(v)||v<0||v>1))issues.push('invalid finish tint')
    let emit=0
    for(let j=0;j<finish.length;j+=2){
      if(finish[j+1]===71)issues.push('opaque lens')
      if(finish[j+1]===70&&norm[j*1.5+1]<-.85)emit++
    }
    if(emit<(q.bars.length-1)*4)issues.push('missing task light')
    const installed=new Works()
    if(lod)host.build(installed,lod===2)
    else host.far(installed)
    const view=survey(installed,q,issues)
    if(q.name==='BROTH'){
      const {kioskPlan}=await library('merchants/diningKiosk.ts')
      const layout=kioskPlan(q)
      const {pos,idx}=installed.g
      if(layout.ends[3]-layout.ends[2]<1.29)issues.push('door too narrow')
      const clear=[[-layout.door-.51,.061,q.glass-.09],[-layout.door+.51,2.18,.432]]
      for(let j=0;j<idx.length;j+=3){
        const inside=clear[0].every((v,k)=>{
          const a=pos[idx[j]*3+k],b=pos[idx[j+1]*3+k],c=pos[idx[j+2]*3+k]
          return Math.min(a,b,c)<clear[1][k]&&Math.max(a,b,c)>v
        })
        if(inside){issues.push('entry obstructed '+pos.slice(3*idx[j],3*idx[j]+3));break}
      }
      if(q.liner-q.glass<2.55)issues.push('shallow counter')
    }
    const {p,axis,uv,spec,index}=packLights([{panel:q,x:3217,y:487,z:-1222,c:.6,s:.8}],1,theme)
    if(q.name==='BROTH'){
      for(let k=0;k<spec.length;k+=4)
        if(spec[k+3]!==+(theme==='ice'&&k<16)*2)issues.push('wrong thermal film '+k)
    }
    if(index.length!==6*(q.bars.length-1)||p.length!==index.length*2||p.length!==uv.length||spec.length*3!==p.length*4)
      issues.push('batch sizes')
    for(let k=0;k<p.length;k+=3){
      const x=p[k]-3217,z=p[k+2]+1222
      const b=Math.floor(k/12)
      const ok=Math.abs(-x*.6+z*.8-uv[k]-q.span*(q.bars[b]-.5)-.019)<.00025&&
        Math.abs(x*.8+z*.6-q.glass)<.00025&&Math.abs(p[k+1]-487-paneBottom(q,b)-uv[k+1])<.00008&&
        Math.abs(.8*axis[k]+.6*axis[k+2]+1)<1.e-6
      if(!ok)issues.push('glass registration '+k)
    }
    console.log(theme,q.name,lod,report.triangles+' new / '+installed.g.idx.length/3+' total',view)
    if(issues.length){console.log(issues);flagged++}
    jobs++
  }
}
console.log({jobs,flagged})
if(flagged)process.exitCode=1

// Optional hosted SwiftShader exercise, no scene launch. Compile the exact
// Babylon material, check a real aperture from both sides and fade it out.
// RETURNS_GL=1 THEMES=badlands node tools/capital/dispatch/diningHot.mjs
if(process.env.RETURNS_GL==='1'){
  const {default:assert}=await import('node:assert/strict')
  const web='../../../apps/web/node_modules/'
  const {NullEngine}=await import(web+'@babylonjs/core/Engines/nullEngine.js')
  const {Scene}=await import(web+'@babylonjs/core/scene.js')
  const {TransformNode}=await import(web+'@babylonjs/core/Meshes/transformNode.js')
  const {chromium}=await import(web+'playwright/index.mjs')
  const {returnPanes}=await library('tenants/returnsFilm.ts')
  const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('courtyard',scene)
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try{
    const page=await browser.newPage()
    for(const theme of themes){
      const entries=new Map(cityKit.filter(item=>item.themes.includes(theme)).map(item=>[item.id,item]))
      pavilions(theme,entries)
      const q=entries.get('pavilion BROTH').window
      const film=returnPanes(root,theme)
      const counter=()=>film.set(q,0,0,-q.glass,1,0)
      film.begin();film.publish()
      assert.equal(scene.meshes.length,0)
      film.begin();counter();film.publish()
      film.update({x:0,y:1.65,z:-3},-.93)
      const m=scene.meshes[0]
      const expected=(q.bars.length-1)*6
      assert.equal(m.getTotalIndices(),expected)
      const kernel=m.material.shaderPath,first=m.getVertexBuffer('position')
      film.begin();counter();film.publish()
      assert.equal(first,m.getVertexBuffer('position'))
      film.begin();counter();film.set(q,8,5,-6,0,1);film.publish()
      assert.equal(m.getTotalIndices(),expected*2)
      assert.equal(scene.meshes.length,1)
      film.begin();film.publish()
      assert.equal(m.isEnabled(),false)
      film.begin();counter();film.publish()
      assert(m.isEnabled())
      assert.equal(m.getTotalIndices(),expected)
      const fields=['position','axis','uv','spec'].map(k=>[k,[...m.getVerticesData(k)]])
      const report=await page.evaluate(({kernel,fields,q,idx})=>{
        const canvas=document.createElement('canvas')
        canvas.width=240
        canvas.height=64
        const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true})
        if(!gl)throw Error('WebGL2 unavailable')
        const p=gl.createProgram()
        function bind(type,src){
          const s=gl.createShader(type)
          const head='#version 300 es\nprecision highp float;\n'
          const define=type===gl.VERTEX_SHADER?'#define attribute in\n#define varying out\n':
            '#define varying in\nout vec4 color;\n#define gl_FragColor color\n'
          gl.shaderSource(s,head+define+src)
          gl.compileShader(s)
          if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
          gl.attachShader(p,s)
        }
        bind(gl.VERTEX_SHADER,kernel.vertexSource)
        bind(gl.FRAGMENT_SHADER,kernel.fragmentSource)
        gl.linkProgram(p)
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
        gl.useProgram(p)
        gl.disable(gl.DITHER)
        for(const [attr,data] of fields){
          const key=gl.getAttribLocation(p,attr)
          gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
          gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW)
          gl.vertexAttribPointer(key,attr==='spec'?4:3,gl.FLOAT,false,0,0)
          gl.enableVertexAttribArray(key)
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx),gl.STATIC_DRAW)
        const uniform=n=>gl.getUniformLocation(p,n)
        const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
        for(const key of ['world','view'])gl.uniformMatrix4fv(uniform(key),false,identity)
        const h=q.head-q.sill
        gl.uniformMatrix4fv(uniform('projection'),false,[-2/q.span,0,0,0,0,2/h,0,0,0,0,0,0,0,-(q.head+q.sill)/h,0,1])
        const shot=(x,z,night)=>{
          gl.uniform3f(uniform('eye'),x,1.65,z)
          gl.uniform4f(uniform('air'),0,night,.00013,1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_INT,0)
          const data=new Uint8Array(240*64*4)
          gl.readPixels(0,0,240,64,gl.RGBA,gl.UNSIGNED_BYTE,data)
          if(gl.getError()!==gl.NO_ERROR)throw Error('optical WebGL error')
          const i=(Math.floor(120*(q.bars[0]+q.bars[1]))+24*240)*4
          const mist=(Math.floor(120*(q.bars[0]+q.bars[1]))+53*240)*4
          let peak=0
          for(let k=0;k<data.length;k+=4)peak=Math.max(peak,Math.max(data[k],data[k+1],data[k+2])*data[k+3]/255)
          return {alpha:data[i+3],dew:data[mist+3],peak:+peak.toFixed(2)}
        }
        return {day:shot(0,-3,0),night:shot(0,-3,1),rake:shot(7,-1.7,1),back:shot(0,3,1),far:shot(0,-96,1)}
      },{kernel,fields,q,idx:[...m.getIndices()]})
      console.log('actual glazing',theme,report)
      if(theme==='ice')assert(report.day.dew>report.day.alpha+11)
      assert(report.day.alpha>11&&report.day.alpha<45&&report.night.peak<35)
      assert(report.rake.alpha>report.night.alpha*2)
      assert(report.back.alpha===0&&report.far.alpha===0)
      film.dispose()
      assert.equal(scene.meshes.length,0)
    }
  }finally{
    await browser.close();scene.dispose();engine.dispose()
  }
}
