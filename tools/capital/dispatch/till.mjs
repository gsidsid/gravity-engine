// Hosted Node 24 + Chromium. Reuse the complete displayWindow programme
// and the glazing extents from 45/0/2. The sheet contains only the glass
// and its contents. Exterior columns and shop signs remain in flight views.
import {writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {library,Works} from '../terrace/load.mjs'
const {facesOf,paneHash,glassGLSL,litShare}=await library('../light/rooms.ts')
const {shopPitch}=await library('fitout/openings.ts')
const {addressModel}=await library('../urban/models.ts')
const {dimensions}=await library('../urban/chart.ts')
const all=['alpine','ice','badlands'],themes=(process.env.THEMES??all.join(',')).split(',')
const traits=['Optical case','Sealed canisters','Balance and bearing']
const cameras={
  alpine:[-4872.144,313.697,637.601,-4880.119,634.625],
  ice:[-6109.346,289.697,3969.209,-6114.381,3962.344],
  badlands:[-6055.36,337.697,-829.198,-6047.015,-827.517],
}
function original(theme){
  if(!cameras[theme])return
  const works=new Works()
  addressModel(works,theme,45,0,2)
  const g=works.g
  const {faces,edges}=facesOf(Float32Array.from(g.pos),Float32Array.from(g.uv))
  const shop=faces.filter(f=>f.shop&&f.across[0]>24&&Math.abs(f.corner[2]-26.34)<.14)
    .sort((a,b)=>a.corner[0]-b.corner[0])[0]
  if(!shop)throw Error('45/0/2 missing western pane')
  let tag=-1
  for(let i=0;i<g.pos.length/3;i++)if(edges[4*i+3]===shop.seed&&Math.abs(g.uv[2*i]+7)<.45&&g.uv[2*i+1]>7){
    tag=Math.floor(g.uv[2*i+1])-7
    if(tag<3)break
  }
  if(tag<0||tag>2)throw Error('Missing street chart '+tag)
  // Invert the two published local camera points from fitout.mjs to
  // recover the same instance seed used by renderer/profile.ts.
  const [x,y,z,a,b]=cameras[theme],dX=a-x,dZ=b-z
  const scale=Math.hypot(dX,dZ)*Math.hypot(5,6.89)
  const c=(5*dX-6.89*dZ)/scale,s=(-6.89*dX-5*dZ)/scale
  const front=dimensions(45,0)[1]+4.22
  const X=Math.fround(x+40.1*c-front*s),Z=Math.fround(z-40.1*s-front*c)
  const mod=(x,n)=>(x%n+n)%n
  const offset=mod(mod(Math.floor(X+.5),211)*13+mod(Math.floor(y-1.697+Z+.5),199)*29,401)
  const [xa,ya,za]=shop.corner,columns=Math.max(1,Math.round(shop.across[0]/shopPitch))
  const measure={seed:shop.seed+offset,tag,columns,width:shop.across[0],height:shop.up[1],
    eye:[-40.1-xa,1.697-ya,front-za],sill:Math.min(.94,ya),aim:[5,.214,6.89],fov:.948}
  console.log(theme,'#123 measured pane',measure)
  return measure
}
function seed(tag,trade,on,lease){
  for(let k=1;k<1399;k++){
    const hash=u=>paneHash(Math.fround(k+Math.fround(u)),Math.fround(k*7%97+Math.fround(u)))
    const p=hash(29.1)
    if(Math.abs(p-.62)<.04||Math.abs(p-.87)<.039)continue
    const role=p<.62?tag:p<.87?(tag+1)%3:(tag+2)%3
    if(trade!==role||Math.abs(3*hash(55.2)-lease-.5)>.41||on&&(hash(41.7)>.573||hash(61)<.27))continue
    if(on?hash(23)>1-litShare+.08:hash(23)<1-litShare-.08)return k
  }
  throw Error('No shop seed '+[tag,trade,on])
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
let issues=0
try{
  const page=await browser.newPage()
  await page.evaluate(({source})=>{
    const canvas=document.createElement('canvas')
    const gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false,alpha:false})
    const program=gl.createProgram()
    function attach(kind,text){
      const sh=gl.createShader(kind)
      gl.shaderSource(sh,'#version 300 es\nprecision highp float; precision highp int;\n'+text)
      gl.compileShader(sh)
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
      gl.attachShader(program,sh)
    }
    // Bypass only the span reject, never a hit test. Re-evaluate every
    // visible corner against the more expensive reference programme.
    const measured=source.replace(/bool tillSpan\([^{}]*\)\s*\{/,v=>v+'ops.z+=1.;if(rawMode)return true;')
      .replace(/void paneBox\([^{}]*\)\s*\{/,v=>v+'ops.x+=1.;')
      .replace(/bool goodsRound\([^{}]*\)\s*\{/,v=>v+'ops.y+=1.;')
      .replace(/displayFit\(o,d,[^;]*;\s*vec3 q=o\+d\*h\.t;/,v=>v+
        'sampleInfo=vec3(h.shine,clamp(h.t*.085,0.,1.)*255.,1.+float(lease*3+trade));')
      .replace(/vec3 tillFinish\([^{}]*\)\s*\{/,v=>v+'ops.w+=1.;')
    for(const needle of ['ops.z+=','ops.x+=','ops.y+=','ops.w+=','sampleInfo=vec3(h.shine'])
      if(!measured.includes(needle))throw Error('missing tap '+needle)
    attach(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
    attach(gl.FRAGMENT_SHADER,
      '#define PORT_FACE\n#define DIFFUSE\n#define PANES\nuniform bool rawMode;vec4 ops;vec3 sampleInfo;\n'+measured+`
      uniform vec4 screen,setup,solar;
      uniform vec3 eye,view;
      uniform int probe;
      out vec4 pixel;
      void main(){
        ops=vec4(0.);sampleInfo=vec3(0.);
        vec2 f=(gl_FragCoord.xy-.5*screen.xy)/screen.y;
        vec3 ahead=normalize(view);
        vec3 side=normalize(vec3(ahead.z,0.,-ahead.x)),up=cross(ahead,side);
        vec3 d=normalize(ahead+(side*f.x+up*f.y)*screen.z);
        vec2 uv=eye.xy+eye.z*d.xy/max(.001,d.z);
        vec2 grid=uv/setup.xy;
        if(d.z<.01||any(lessThan(grid,vec2(0.)))||grid.x>=solar.y||grid.y>=1.){
          pixel=probe==0?vec4(.078,.091,.089,1.):vec4(0.,0.,0.,1.);return;
        }
        float day=solar.x;
        Pane pane=displayWindow(fract(grid)*setup.xy,setup.xy,floor(grid),vec2(solar.y,1.),setup.z,int(setup.w),
          solar.z,d,vec4(.537,.413,.69,.491*day),vec2(screen.w),1.-day,.5*day);
        if(any(isnan(pane.glow))||any(isinf(pane.glow))||any(lessThan(pane.glow,vec3(-.0001)))||
           !(abs(length(pane.normal)-1.)<.001&&pane.rough>=.05&&pane.rough<1.)){
          pixel=vec4(1.,0.,1.,1.);return;
        }
        vec3 light=max(vec3(0.),pane.glow)*2.91;
        vec3 rgb=probe==0?sqrt(light/(1.+light)):probe==1?sampleInfo/255.:
          probe==2?ops.xyz/255.:vec3(ops.w/255.,max(light.g,max(light.r,light.b)),0.);
        pixel=vec4(rgb,1.);
      }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.disable(gl.DITHER)
    const u=k=>gl.getUniformLocation(program,k)
    window.tills=({theme,views,photo})=>{
      const w=654,h=371,paper=document.createElement('canvas')
      paper.width=2*w+18;paper.height=(views.length+(photo?1:0))*(h+36)+8
      const ctx=paper.getContext('2d')
      ctx.fillStyle='#10191a';ctx.fillRect(0,0,paper.width,paper.height)
      ctx.font='14px monospace';ctx.fillStyle='#dfdac5'
      const metrics=[],flags=[]
      const shoot=(v,W,H,pass,pitch,raw=false)=>{
        if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;gl.viewport(0,0,W,H)}
        gl.uniform1i(u('rawMode'),raw?1:0)
        gl.uniform1i(u('probe'),pass)
        gl.uniform4f(u('screen'),W,H,2*Math.tan(v.fov*.5),pitch)
        gl.uniform4f(u('setup'),v.width/v.columns,v.height,v.seed,v.tag)
        gl.uniform3fv(u('eye'),v.eye);gl.uniform3fv(u('view'),v.aim)
        gl.uniform4f(u('solar'),v.day,v.columns,v.sill,0)
        gl.drawArrays(gl.TRIANGLES,0,3)
        const rgb=new Uint8Array(4*W*H)
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
        if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL '+v.seed)
        for(let i=0;i<rgb.length;i+=4)if(rgb[i]===255&&!rgb[i+1]&&rgb[i+2]===255)
          throw Error('Nonfinite colour or normal '+[v.seed,v.tag,pass,pitch,i])
        return rgb
      }
      const plate=(v,i,j,name)=>{
        shoot(v,w,h,0,.00468)
        const x=6+j*(w+6),y=3+i*(h+36)
        ctx.fillText(theme+'   '+name,x,y+21)
        ctx.drawImage(canvas,x,y+29)
      }
      const count=(v,index)=>{
        const A=shoot(v,293,167,1,.0117)
        const B=shoot(v,293,167,1,.0117,true)
        let clips=0,faces={},depth=[255,0],lease={}
        for(let i=0;i<A.length;i+=4){
          if(A[i]!==B[i]||Math.abs(A[i+1]-B[i+1])>1)clips++
          if(A[i+2])lease[A[i+2]-1]=(lease[A[i+2]-1]??0)+1
          if(A[i]<31)continue
          faces[A[i]]=(faces[A[i]]??0)+1
          depth=[Math.min(depth[0],A[i+1]),Math.max(depth[1],A[i+1])]
        }
        if(clips)flags.push([v.seed,'incorrect span',clips])
        if(index>=0){
          const hardware=[64,72,83,67,73,89,45,46,50][index]
          if(!lease[index]||index>=6&&(!(faces[37]>31)||!(faces[34]>12))||!(faces[hardware]>9)||depth[1]-depth[0]<9)
            flags.push([v.seed,'missed surface',lease,faces,depth])
        }
        const calls=[]
        for(const pitch of [.014,.057,.145]){
          const gpu=shoot(v,196,112,2,pitch)
          let work=0,worst=0,regions=0
          for(let i=0;i<gpu.length;i+=4){
            const cost=gpu[i]+gpu[i+1]
            work+=cost;worst=Math.max(worst,cost);regions+=gpu[i+2]
          }
          const average=work/(196*112),tests=regions/(196*112)
          if(pitch>.135&&(work||regions)||worst>35||average>17)flags.push([v.seed,'work',pitch,average,worst])
          calls.push([pitch,+average.toFixed(2),worst,+tests.toFixed(2)])
        }
        metrics.push({seed:v.seed,lease,clips,depth,faces,calls})
      }
      for(const [i,{day,night,off,title,role}] of views.entries()){
        plate(day,i,0,title+'    DAY')
        plate(night,i,1,title+'    WET NIGHT')
        count(day,role)
        count(night,role)
        const dark=shoot(off,187,109,3,.019)
        for(let j=0;j<dark.length;j+=4)if(dark[j+1]>1){
          flags.push([off.seed,'unpowered emission',dark[j+1]])
          break
        }
      }
      if(photo){
        for(const day of [1,0]){
          const v={...photo,day}
          plate(v,views.length,1-day,'45/0/2   #123 GLASS ONLY   '+(day?'DAY':'WET NIGHT'))
          if(day)count(v,-1)
        }
      }
      return {jpg:paper.toDataURL('image/jpeg',.97).split(',')[1],flags,metrics}
    }
  },{source:glassGLSL})
  for(const theme of themes){
    const tag=all.indexOf(theme),photo=original(theme)
    const scenes=traits.map((title,trade)=>({title,trade,lease:2}))
    if(process.env.BENCH==='1'){
      const names=['Survey optics','Cold display','Bench lathe','Maps and stamps','Dual coffee urn','Bearing press']
      for(const lease of [0,1])scenes.push({title:names[tag+3*lease],trade:tag,lease})
    }
    const views=scenes.map(({title,trade,lease})=>{
      const on=seed(tag,trade,true,lease),off=seed(tag,trade,false,lease)
      const wide=2*shopPitch,room={width:wide,height:3.701,columns:2,sill:.63,seed:on,tag}
      const anchor=Math.fround(on*7%97)
      const odd=paneHash(on+Math.fround(55.2),anchor+Math.fround(55.2))
      const middle=2.225+.23*(wide-4.45)+.54*(wide-4.45)*odd
      const day={...room,eye:[middle-1.381,1.022,2.94],aim:[1.473,-.192,4.411],day:1,fov:.509}
      const night={...room,eye:[middle+1.21,1.063,2.36],aim:[-1.161,-.149,3.73],day:0,fov:.558}
      return {title,role:trade+3*lease,day,night,off:{...night,seed:off}}
    })
    const result=await page.evaluate(v=>window.tills(v),{theme,views,photo})
    console.log(theme,JSON.stringify(result.metrics,null,1))
    for(const issue of result.flags)console.log(theme,issue)
    issues+=result.flags.length
    writeFileSync((process.argv[2]??'till')+'-'+theme+'.jpg',Buffer.from(result.jpg,'base64'))
  }
}finally{await browser.close()}
console.log({issues})
if(issues&&process.env.STRICT!=='0')process.exitCode=1
