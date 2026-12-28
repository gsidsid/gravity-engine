// Hosted Node 24 + Chromium/SwiftShader. Pair with serviceProof.mjs for
// shelf openings, physical contacts, type sightlines and triangle limits.
// This uses production Works/AO buffers, real sky response and the task
// fragment in a controlled light. It does not simulate the surrounding city.
import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {library,root,Works} from '../terrace/load.mjs'
const {services}=await library('streetside/services.ts')
const {shop}=await library('streetside/servicesKit.ts')
const {serviceCircuits,serviceNames,serviceChart}=await library('streetside/servicesLight.ts')
const {serviceTaskGLSL}=await library('streetside/servicesGlow.ts')
const {weir,wharf,sorting}=await library('streetside/servicesRange.ts')
const {glycol,mailbox,pulper}=await library('streetside/servicesFrost.ts')
const {rotor,dispatch,baler}=await library('streetside/servicesCopper.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {response}=await library('../light/glsl.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const previous={alpine:[weir,wharf,sorting],ice:[glycol,mailbox,pulper],badlands:[rotor,dispatch,baler]}
const controls={
  'weir-transformer':[[-1.146,1.138],[-.749,1.276]],
  'wharf-parcels':[[-.551,1.436],[-.66,.464],[.148,.452],[.946,1.893],[-.898,1.631]],
  'sorting-carts':[[-.79,1.047],[.79,1.047],[-.79,1.335],[.79,1.335]],
  'glycol-rectifier':[[-.632,1.476],[-.199,1.608],[.782,2.507]],
  'roller-post':[[-.659,1.307],[.341,.726],[.636,2.254]],
  'fibre-pulper':[[-.319,1.401],[.729,1.167]],
  'rotary-converter':[[-1.227,1.145],[-.876,1.15],[-.981,1.386]],
  'dispatch-rack':[[0,1.318],[-.974,.728],[.974,.728],[-.974,1.643],[.974,1.643]],
  'scrap-baler':[[1.234,1.279],[1.244,.682],[.044,1.738],[-.398,1.478]],
}
const flags=new Set(),fail=(id,why)=>flags.add(id+' '+why)
const shade=readFileSync(new URL('urban/daylight/shading.ts',root),'utf8')
const hook=shade.slice(shade.indexOf('void cityTop('),shade.indexOf('void cityLight('))
if(!shade.includes('${serviceTaskGLSL}')||!hook.includes('serviceTask('))fail('cityTop','missing task hook')
const buf=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
function draw(theme,item,k,fine){
  const {id,width,height}=item,label=[theme,id,+fine].join('/')
  const plain=new Works(),works=new Works(),orig=plain.g,g=works.g
  previous[theme][k](shop(plain,theme,id,fine))
  item.build(works,fine)
  const n=orig.pos.length/3,nLamp=serviceCircuits[id].length
  const key=serviceNames.indexOf(id),s=serviceChart(key),glass=serviceChart(key,true)
  // A source capture and a receiver tag may have no effect on previously
  // printed surfaces, unlit stock, terminal fixtures or their lamp census.
  for(const key of ['pos','idx','norm','finish','tint'])
    if(orig[key].some((v,i)=>v!==g[key][i]))fail(label,'prior '+key+' changed')
  let active=0,lit=0,rim=0
  for(let j=0;j<g.pos.length/3;j++){
    const u=g.uv[2*j],v=g.uv[2*j+1],stock=g.finish[2*j+1]
    if(j<n&&(orig.uv[j*2]!==u||((orig.uv[j*2+1]!==-1||stock===70)&&orig.uv[j*2+1]!==v)))
      fail(label,'disturbed existing UV')
    if(stock===70){
      if(j>=n)fail(label,'additional street optic')
      rim++
    }else if(stock>=64&&stock<=74){
      if(v===s&&u<-.5)active++
      else if(j>=n&&stock===64&&v===glass&&u<-.5)lit++
      else fail(label,'missing chart '+[u,v,stock])
    }
  }
  if(!active||lit<4*nLamp||works.lamps.length)fail(label,'new global lamp or missing source')
  const job=prepareWorks(works,false,true)
  let result=job.next()
  while(!result.done)result=job.next()
  const {data,panel,optical,lamps}=result.value
  const {indices,position,normal,uv,color}=data
  if(!panel||lamps.length||optical||![position,normal,uv,color,panel].every(v=>v.every(Number.isFinite)))
    throw Error(label+' bad upload')
  if(uv.some((v,i)=>v!==Math.fround(g.uv[i]))||normal.some((v,i)=>Math.abs(v-g.norm[i])>2e-6))
    fail(label,'chart or normal lost in prepareWorks')
  if(position.slice(0,n*3).some((v,i)=>Math.abs(v-orig.pos[i])>.000002))fail(label,'local frame')
  if(g.finish.some((v,i)=>Math.abs(v-panel[4*(i>>1)+(i%2?2:3)])>.000003))fail(label,'stock/roughness changed')
  console.log(label,{active,lit,oldOptics:rim,extraTriangles:(indices.length-orig.idx.length)/3})
  return {id,width,height,fine,label,controls:controls[id],geo:[position,normal,color,uv,panel].map(buf),
    count:indices.length,indices:buf(Uint32Array.from(indices))}
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  await page.evaluate(({response,source})=>{
    const W=702,H=506
    const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
    const scene=canvas(W,H),sheet=canvas(W*3+24,H*3+74)
    const ctx=sheet.getContext('2d')
    const gl=scene.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false,alpha:true})
    const shader=(kind,body)=>{
      const s=gl.createShader(kind)
      gl.shaderSource(s,'#version 300 es\nprecision highp float;\nprecision highp int;\n'+body)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      return s
    }
    const program=gl.createProgram()
    gl.attachShader(program,shader(gl.VERTEX_SHADER,`
      layout(location=0) in vec3 p;
      layout(location=1) in vec3 n;
      layout(location=2) in vec4 paint;
      layout(location=3) in vec2 mapping;
      layout(location=4) in vec4 fittings;
      out vec3 lumenP,lumenN,vNormalW;
      out vec4 pigment,stock;
      out vec2 uv;
      uniform vec4 frame;
      void main(){
        lumenP=p;lumenN=n;vNormalW=n;uv=mapping;pigment=paint;stock=fittings;
        gl_Position=vec4(p.x*frame.x*frame.w,(p.y-frame.z)*frame.y,-p.z*.87*frame.w,1.);
      }`))
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
      in vec3 lumenP,lumenN,vNormalW;
      in vec4 pigment,stock;
      in vec2 uv;
      out vec4 pixel;
      vec4 lumenBase,lumenMeta;
      uniform vec3 citySun;
      uniform int mode;
      ${response}
      ${source}
      void main(){
        vec3 n=normalize(lumenN);
        bool light=stock.z>69.5&&stock.z<70.5;
        bool metal=stock.z>64.5&&stock.z<66.5;
        vec3 albedo=pow(pigment.rgb,vec3(2.2));
        lumenBase=vec4(mode==2?vec3(.72):sqrt(albedo),stock.w);
        lumenMeta=vec4(metal?.87:.096,1.,1.,0.);
        vec3 energy=vec3(0.);
        if(mode!=0&&uv.y< -48.&&uv.y> -50.&&uv.x<-.5)
          serviceTask(uv,vec3(0.,0.,1.),energy);
        vec3 added=unpack(energy);
        if(mode==2){
          bool type=abs(stock.w-.3538)<.000002&&n.z>.9999;
          pixel=vec4(luminance(added),type?1.:0.,uv.y< -49.?1.:0.,1.);
          return;
        }
        float daylight=smoothstep(-.106,.176,citySun.y);
        float key=max(0.,dot(n,normalize(vec3(-.393,.654,.529))));
        vec3 sky=mix(vec3(.017,.022,.028),vec3(.42,.487,.53),daylight);
        vec3 lamp=vec3(1.,.91,.77)*key*mix(.062,1.35,daylight);
        vec3 energyOut=albedo*(sky*(.74+.26*n.y)+lamp)+(light?4.1*albedo:vec3(0.))+added;
        pixel=vec4(pack(toneCurve(energyOut)),1.);
      }`))
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.frontFace(gl.CW)
    gl.enable(gl.CULL_FACE)
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.DITHER)
    const field=name=>gl.getUniformLocation(program,name)
    const buffers=Array.from({length:6},()=>gl.createBuffer())
    const bytes=raw=>Uint8Array.from(atob(raw),c=>c.charCodeAt(0))
    window.measure=({id,width,height,fine,controls,geo,count,indices},slot)=>{
      if(slot===0&&!fine){
        ctx.fillStyle='#101415'
        ctx.fillRect(0,0,sheet.width,sheet.height)
        ctx.font='14px monospace'
        ctx.fillStyle='#e3dfd2'
        ;['Night, street only','Night, local optics','Day, local optics off'].forEach((s,i)=>ctx.fillText(s,9+i*(W+6),20))
      }
      for(const [i,size] of [3,3,4,2,4].entries()){
        gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i])
        gl.bufferData(gl.ARRAY_BUFFER,bytes(geo[i]),gl.STREAM_DRAW)
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i,size,gl.FLOAT,false,0,0)
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers[5])
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,bytes(indices),gl.STREAM_DRAW)
      const gain=1.91/Math.max(width,height*W/H),gy=gain*W/H
      function render(sun,mode,axis=1){
        gl.uniform4f(field('frame'),gain,gy,height*.5,axis)
        gl.uniform3f(field('citySun'),.11,sun,.43)
        gl.uniform1i(field('mode'),mode)
        if(mode===2)gl.clearColor(0,0,0,0)
        else gl.clearColor(.102,.121,.132,1)
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)
      }
      function meter(sun,axis=1){
        render(sun,2,axis)
        const data=new Uint8Array(W*H*4)
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data)
        let sum=0,duty=0,bright=0,source=0
        for(let i=0;i<data.length;i+=4){
          if(data[i+2])source++
          else sum+=data[i]
          if(data[i+1]){
            duty++
            if(data[i]>=6)bright++
          }
        }
        return {sum,duty,bright,source,data}
      }
      const night=meter(-.38),dusk=meter(.035),day=meter(.44),back=meter(-.38,-1)
      const levels=controls.map(([x,y])=>{
        const u=Math.round((.5+.5*x*gain)*W),v=Math.round((.5+.5*(y-.5*height)*gy)*H)
        const r=Math.round(.034*W*gain)
        let n=0,light=0
        for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
          const index=4*((v+i)*W+u+j)
          if(night.data[index+3]&&!night.data[index+2]){n++;light+=night.data[index]}
        }
        return n?+(light/n).toFixed(2):0
      })
      if(fine){
        ctx.fillText(id,8,41+slot*(H+16))
        for(let i=0;i<3;i++){
          render(i===2?.44:-.38,i===0?0:1)
          ctx.drawImage(scene,6+i*(W+6),44+slot*(H+16))
        }
      }
      if(gl.getError()!==gl.NO_ERROR)throw Error(id+' WebGL')
      return {duty:night.duty,bright:night.bright,lenses:night.source,night:night.sum,
        daylight:day.sum,back:back.sum,dusk:+(dusk.sum/night.sum).toFixed(4),levels}
    }
    window.proof=()=>sheet.toDataURL('image/jpeg',.965).split(',')[1]
  },{response,source:serviceTaskGLSL})
  for(const theme of themes){
    for(const [k,item] of services(theme).entries())for(const fine of [false,true]){
      const geometry=draw(theme,item,k,fine),{label}=geometry
      const r=await page.evaluate(([body,index])=>window.measure(body,index),[geometry,k])
      console.log(label,r)
      if(r.daylight||r.back)fail(label,'stray illumination')
      if(r.night<20000||!(Math.abs(r.dusk-.5)<.018))fail(label,'solar response')
      if(fine&&(!r.duty||r.bright<r.duty*.975))fail(label,'lost duty type')
      if(fine&&r.levels.some(v=>v<6))fail(label,'dark operating surface')
      if(fine&&!r.lenses)fail(label,'hidden diffusers')
    }
    const out=(process.argv[2]??'cabinetLight')+'-'+theme+'.jpg'
    writeFileSync(out,Buffer.from(await page.evaluate(()=>window.proof()),'base64'))
    console.log(out)
  }
}finally{await browser.close()}
console.log({issues:flags.size})
for(const item of flags)console.log(item)
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
