// Hosted Chromium. Uses the street-assembly path and the measured camera
// positions in taskFittings. Crop to the instrument for a legible print.
// Isolated material test, with a controlled street key and no depth fog.
import {writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {library} from '../terrace/load.mjs'
process.env.SHEET='1'
const {cases}=await import('./taskFittings.mjs')
const {serviceTaskGLSL}=await library('streetside/servicesGlow.ts')
const {fixtureSurface}=await library('merchants/fixtureLight.ts')
const {response}=await library('../light/glsl.ts')
const flags=[]
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  await page.evaluate(({response,source,surface,total})=>{
    const W=560,H=388
    const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
    const scene=canvas(W,H),sheet=canvas(W*3+24,(H+20)*total+30)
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
      out vec4 pigment,fitted;
      out vec2 uv;
      uniform vec4 frame;
      uniform vec3 observer;
      void main(){
        lumenP=p;lumenN=n;vNormalW=n;uv=mapping;pigment=paint;fitted=fittings;
        vec3 dir=normalize(frame.xyz-observer),across=normalize(cross(dir,vec3(0.,1.,0.)));
        vec3 up=cross(across,dir);
        vec3 local=p-observer;
        float d=dot(local,dir),k=1.85*length(frame.xyz-observer)/frame.w;
        gl_Position=vec4(dot(local,across)*k*${H/W},dot(local,up)*k,.98*d-.1,d);
      }`))
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
      #define PORT_FACE
      #define CITY_COVER
      #define DIFFUSE
      in vec3 lumenP,lumenN,vNormalW;
      in vec4 pigment,fitted;
      in vec2 uv;
      out vec4 pixel;
      vec4 lumenBase,lumenMeta;
      uniform vec4 citySun;
      uniform vec3 observer;
      uniform int mode;
      ${response}
      ${source}
      void main(){
        vec3 n=normalize(lumenN),view=normalize(observer-lumenP);
        float metal=fitted.z>64.5&&fitted.z<66.5?.897:.079;
        float rough=fitted.w,ao=.86,kindOut=0.;
        vec3 albedo=pow(max(pigment.rgb,vec3(0.)),vec3(2.2));
        vec3 glow=vec3(0.);
        if(mode!=0){
          ${surface}
        }
        lumenBase=vec4(sqrt(albedo),rough);
        lumenMeta=vec4(metal,1.,1.,0.);
        vec3 energy=vec3(0.);
        bool local=uv.y< -48.&&uv.y> -50.&&uv.x<-.5;
        if(mode!=0&&local)serviceTask(uv,view,energy);
        vec3 added=unpack(energy);
        if(mode==2){
          pixel=vec4(.57*luminance(added),min(1.,3.*luminance(glow)),local?(uv.y< -49.?1.:.5):0.,1.);
          return;
        }
        float t=smoothstep(-.106,.176,citySun.y);
        vec3 key=normalize(vec3(.577,.539,.615));
        float direct=max(0.,dot(n,key));
        float lobe=max(0.,dot(n,normalize(view+key)));
        float gleam=pow(lobe,mix(58.,5.,clamp(rough,0.,1.)))*metal;
        bool optic=fitted.z>69.5&&fitted.z<70.5;
        vec3 sky=mix(vec3(.028,.036,.048),vec3(.38,.43,.51),t);
        vec3 incident=sky*clamp(.78+.49*n.y,.23,1.);
        incident+=vec3(1.,.827,.657)*mix(.156,1.47,t)*(.73*direct+gleam);
        vec3 total=albedo*(incident+(optic?vec3(3.75):vec3(0.)))+added*citySun.w+glow;
        pixel=vec4(pack(toneCurve(total)),1.);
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

    ctx.fillStyle='#16191b'
    ctx.fillRect(0,0,sheet.width,sheet.height)
    ctx.font='14px monospace'
    ctx.fillStyle='#ede6d2'
    ;['Night, street key only','Night, local returns','Day, diffusers off'].forEach((s,i)=>ctx.fillText(s,8+i*(W+6),19))
    window.measure=({id,frame,eye,fine,geo,count,indices},slot)=>{
      for(const [i,size] of [3,3,4,2,4].entries()){
        gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i])
        gl.bufferData(gl.ARRAY_BUFFER,bytes(geo[i]),gl.STREAM_DRAW)
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i,size,gl.FLOAT,false,0,0)
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers[5])
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,bytes(indices),gl.STREAM_DRAW)

      gl.uniform4fv(field('frame'),frame)
      gl.uniform3fv(field('observer'),eye)
      function render(sun,mode,gain=1){
        gl.uniform4f(field('citySun'),.11,sun,.43,gain)
        gl.uniform1i(field('mode'),mode)
        if(mode===2)gl.clearColor(0,0,0,0)
        else gl.clearColor(.119,.138,.148,1)
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)
      }
      function meter(sun,gain=1){
        render(sun,2,gain)
        const data=new Uint8Array(W*H*4)
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data)
        let strips=0,power=0,returning=0,field=0,bake=0,lit=0
        for(let i=0;i<data.length;i+=4){
          if(data[i+2]>228){strips++;power+=data[i]}
          else if(data[i+2]){returning++;field+=data[i]}
          if(data[i+1]){lit++;bake+=data[i+1]}
        }
        return {strips,returning,power,field,lit,bake}
      }
      const night=meter(-.41),dusk=meter(.035),day=meter(.39),boost=meter(-.41,3.8)
      const ratio=a=>+(a/night.power).toFixed(4)
      ctx.fillText(id+'   '+(fine?'inspection':'street'),8,40+slot*(H+20))
      for(let k=0;k<3;k++){
        render(k===2?.39:-.41,k===0?0:1)
        ctx.drawImage(scene,6+k*(W+6),45+slot*(H+20))
      }
      if(gl.getError()!==gl.NO_ERROR)throw Error(id+' WebGL')
      return {...night,leak:day.power+day.field,dusk:ratio(dusk.power),
        gain:ratio(boost.power*3.8),fixed:day.bake===night.bake}
    }
    window.proof=()=>sheet.toDataURL('image/png').split(',')[1]
  },{response,source:serviceTaskGLSL,surface:fixtureSurface,total:cases.length})
  for(const [index,c] of cases.entries()){
    const r=await page.evaluate(([body,index])=>window.measure(body,index),[c,index])
    console.log(c.label,r)
    if(!r.strips||r.power<1000||!r.field||r.returning<100)flags.push(c.label+' hidden optics')
    if(r.leak||!r.fixed||Math.abs(r.dusk-.5)>.022||Math.abs(r.gain-1)>.04)flags.push(c.label+' switched response')
    if(r.lit<110||r.bake<1200)flags.push(c.label+' dark surveyed work')
  }
  writeFileSync((process.argv[2]??'taskLens')+'.png',Buffer.from(await page.evaluate(()=>window.proof()),'base64'))
}finally{await browser.close()}
console.log({issues:flags.length,flags})
if(flags.length)process.exitCode=1
