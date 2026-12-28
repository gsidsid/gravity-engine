// Hosted Node 24. Set PAINT_GL=1 for the optional fragment proof.
// No flight client or scenery is constructed by this check.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const source=new URL('../../../apps/web/src/sandbox/',import.meta.url)
const text=p=>readFileSync(new URL(p,source),'utf8')
const {roadLot,roadDemand,trafficPaint}=await import(new URL('citykit/mobility/trafficPaint.ts',source))
const {lots,fleetGLSL}=await import(new URL('light/vehicles.ts',source))
const port=text('light/port.ts')
const optical=text('motorpool/finish.ts')
const fleet=text('urban/carriageways.ts')
const regional=text('urban/fleet/service.ts')
for(const file of [fleet,regional]){
  assert.match(file,/roadDemand\(lot,/)
  assert.match(file,/advance\(pending,\s*0\)/)
  assert.doesNotMatch(file,/pending\.next\(/)
}
assert.match(port,/if\(roadWindow\.a>=0\.\)/)
assert.match(port,/fleetGLSL\s*\+\s*trafficPaint/)
assert.match(optical,/motorLights\.y-2\.\*floor\(motorLights\.y\*\.5\+\.25\)/)
const themes=['alpine','ice','badlands']
const unique=new Set()
let samples=0,apron=0
for(const [depot,theme] of themes.entries())for(let model=0;model<8;model++){
  const lot=roadLot(theme,model)
  for(let number=0;number<64;number++)for(const b of [0,.5,1]){
    const raw=Math.fround(roadDemand(lot,number,b))
    const key=Math.floor(raw*.5+.25)
    const code=-key-1
    assert.ok(key<0&&Math.abs(raw)<=1024)
    assert.equal(raw-2*key,b)
    assert.equal(Math.floor(code/64),model)
    assert.equal(Math.floor(code%64/21),depot)
    assert.equal(code%64%21,number%21)
    unique.add(key)
    samples++
  }
}
assert.equal(unique.size,3*8*21)
for(let i=0;i<=lots+1;i++)for(const brake of [0,.5,1]){
  const raw=2*i+brake,lot=Math.floor(raw*.5+.25)
  assert.ok(!unique.has(lot))
  assert.equal(lot,i)
  assert.equal(raw-2*lot,brake)
  apron++
}
console.log('traffic paint', {samples,apron,roadLots:unique.size})

if(process.env.PAINT_GL==='1'){
  const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try{
    const page=await browser.newPage()
    await glazingProof(page)
    await contactProof(page)
    await lampProof()
    await screenProof(page)
    const noise=port.slice(port.indexOf('float lumenHash('),port.indexOf('void lumenTap('))
    const start=port.indexOf('// Negative lots are')
    const end=port.indexOf('else fleetWear(',start)
    assert.ok(start>0&&end>start)
    const handoff=port.slice(start,port.indexOf(';',end)+1).replace('$'+'{layers.enamel}','1').replace('$'+'{layers.rubber}','5')
    const result=await page.evaluate(({code,handoff,lots})=>{
      const canvas=document.createElement('canvas')
      canvas.width=512
      canvas.height=12
      const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
      if(!gl)throw Error('No WebGL2 context')
      gl.disable(gl.DITHER)
      const program=gl.createProgram()
      function compile(type,s){
        const q=gl.createShader(type)
        gl.shaderSource(q,s)
        gl.compileShader(q)
        if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q))
        gl.attachShader(program,q)
      }
      compile(gl.VERTEX_SHADER,`#version 300 es
        void main(){gl_Position=vec4(gl_VertexID==2?3.:-1.,gl_VertexID==1?3.:-1.,0.,1.);}`)
      compile(gl.FRAGMENT_SHADER,`#version 300 es
        #define MOTOR_TRACTION
        #define DIFFUSE
        precision highp float;
        precision highp int;
        ${code}
        out vec4 result;
        void main(){
          int row=int(gl_FragCoord.y);
          float x=floor(gl_FragCoord.x);
          float original=mod(x,${lots+2}.);
          float key=row==3||row==4?original:-(x+1.);
          vec2 motorLights=vec2(0.,2.*key+(row<3?float(row)*.5:0.));
          vec3 lumenP=vec3(.93,.737,-1.47);
          vec3 n=vec3(1.,0.,0.);
          if(row>=5){lumenP=vec3((x/512.-.5)*.52,.463,-2.41);n=vec3(0.,0.,-1.);}
          vec3 dpx=vec3(.002,0.,0.),dpy=vec3(0.,.002,0.);
          vec3 albedo=vec3(.242,.216,.167),glow=vec3(0.);
          vec2 vDiffuseUV=vec2(-2.,-1.);
          float kindOut=1.,rough=.4,metal=.17,ao=1.;
          int layer=1;
          if(row>=7&&row<=9){
            int family=int(floor(x/64.));
            float r=family==1?.406:family==2||family==5?.477:family==3?.402:family==6?.456:family==7?.548:.343;
            float z=family==1?1.18:family==2||family==5?2.05:family==3?1.88:family==6?1.736:family==7?2.335:1.49;
            float rho=row==7?.912:row==8?.588:.14;
            lumenP=vec3(.83,r*1.0+rho*r,z);
            vDiffuseUV=vec2(r*.25,-32.-z);
            albedo=row==7?vec3(.111):vec3(.42);
            layer=row==7?5:2;metal=row==7?0.:.85;rough=row==7?.85:.42;
          }
          if(row==10){
            glow=vec3(.04,.02,.013);
          }
          if(row==11){
            n=vec3(1.,0.,0.);
            lumenP=vec3(1.169,2.031,-.614);
          }
          if(row==4)fleetWear(original,lumenP,n,.002,true,albedo,rough,metal,ao);
          else {
            ${handoff}
          }
          float brake=motorLights.y-2.*floor(motorLights.y*.5+.25);
          result=row>=7&&row<=9?vec4(albedo.r,rough,metal,ao):vec4(albedo,brake);
        }`)
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      gl.viewport(0,0,512,12)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const data=new Uint8Array(512*12*4)
      gl.readPixels(0,0,512,12,gl.RGBA,gl.UNSIGNED_BYTE,data)
      const colour=(i,j)=>data.slice(4*(i+512*j),4*(i+512*j)+3).join('/')
      const classes=new Set(),skins=new Set()
      let checked=0
      for(let i=0;i<512;i++){
        if(i%64===63)continue
        if(colour(i,0)!==colour(i,1)||colour(i,1)!==colour(i,2))throw Error('braking repainted body '+i)
        if(colour(i,3)!==colour(i,4))throw Error('port changed '+i)
        if(data[4*i+3]!==0||Math.abs(data[4*(i+512)+3]-127.5)>.5||data[4*(i+1024)+3]!==255)
          throw Error('brake mask '+i)
        const pixel=j=>data.slice(4*(i+512*j),4*(i+512*j)+4)
        const [rubber,matte,iron]=pixel(7),[lip,gloss,bell]=pixel(8)
        if(rubber>16||rubber<1||matte<121||iron>10||lip<66||gloss>=pixel(9)[1]||bell<159)
          throw Error('wheel material '+i+' '+pixel(7)+' '+pixel(8)+' '+pixel(9))
        if(colour(i,10)!=='62/55/43')throw Error('lamps '+i+' '+colour(i,10))
        if(i>=320&&i<383&&pixel(11)[0]>65)throw Error('freight panel '+i+' '+pixel(11))
        if(i%64===0)classes.add(colour(i,0))
        skins.add(colour(i,0))
        checked++
      }
      return {checked,tyres:checked,lamps:checked,insulatedPlates:63,classes:classes.size,colours:skins.size,glError:gl.getError()}
    },{code:noise+fleetGLSL+trafficPaint,handoff,lots})
    console.log('traffic fragment',result)
    assert.equal(result.glError,0)
    assert.equal(result.checked,unique.size)
    assert.ok(result.classes>=6&&result.colours>60)
  }finally{await browser.close()}
}

// Compile the exact vehicle finish in both lighting paths. The test
// provides only Babylon's surrounding names and a small UV raster.
async function glazingProof(page) {
  const {expressPane,expressView}=await import(new URL('citykit/rail/expressGlassShader.ts',source))
  const {roadGlass}=await import(new URL('citykit/mobility/motor/roadGlass.ts',source))
  const off=optical.indexOf('export const finish = String.raw' + String.fromCharCode(96))
  const end=optical.indexOf(String.fromCharCode(96), optical.indexOf('#ifdef DIFFUSE',off))
  assert.ok(off>=0 && end>off)
  const fragment=optical.slice(optical.indexOf('#ifdef DIFFUSE',off),end)
    .replace('.replace('$'+'{expressView}',expressView)
  const probes=await page.evaluate(body=>{
    const canvas=document.createElement('canvas')
    const W=96,H=64,J=8
    canvas.width=W;canvas.height=H*4*J
    const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('missing WebGL2')
    gl.disable(gl.DITHER)
    function sample(deferred,moving){
      const p=gl.createProgram()
      const include=(type,code)=>{
        const shader=gl.createShader(type)
        gl.shaderSource(shader,code)
        gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(p,shader)
      }
      include(gl.VERTEX_SHADER, `#version 300 es
        void main(){gl_Position=vec4(gl_VertexID==2?3.:-1.,gl_VertexID==1?3.:-1.,0.,1.);}`)
      include(gl.FRAGMENT_SHADER,`#version 300 es
        #define DIFFUSE
        ${deferred?'#define LUMEN':''}
        ${moving?'#define MOTOR_TRACTION':''}
        precision highp float;
        precision highp int;
        uniform float eyeShift;
        out vec4 result;
        float siteHash(vec2 p){return fract(dot(p,vec2(.87,.43)));}
        float siteNoise(vec2 p){return siteHash(p);}
        void main() {
          float slot=floor(gl_FragCoord.y/64.);
          bool flank=mod(slot,2.)<1.;
          bool night=mod(slot,4.)>=2.;
          float job=floor(slot*.25);
          vec2 xy=fract(gl_FragCoord.xy/vec2(96.,64.));
          vec2 vDiffuseUV=vec2((flank?-1.:1.)*(.25+(job+.0625+.875*xy.x)/32.),-10.-xy.y);
          // Actual upper and lower frame stations. Compress the whole
          // side into one raster to exercise seat and jamb occlusion on
          // both sides of a post. The end view follows the glass rake.
          const vec4 windowData[8]=vec4[8](
            vec4(.827,1.346,.815,.148),vec4(1.142,2.001,.881,.036),
            vec4(1.241,1.956,.638,.051),vec4(.955,2.274,1.008,.061),
            vec4(.901,1.661,.841,.109),vec4(1.32,2.16,1.021,.064),
            vec4(1.238,1.926,.876,0.),vec4(1.538,2.614,.973,0.));
          const vec4 endData[8]=vec4[8](
            vec4(-1.992,1.213,-1.112,.464),vec4(.17,1.872,.216,1.761),
            vec4(.81,2.96,.856,2.752),vec4(-2.519,2.561,-2.173,2.055),
            vec4(-2.103,1.385,-1.766,.763),vec4(.721,2.988,.767,2.745),
            vec4(-.5,1.01,-.5,1.01),vec4(.37,2.84,.37,2.84));
          vec4 a=windowData[int(job)],e=endData[int(job)];
          float midX=job==1.?.023:job==2.?-.397:job==7.?-.107:0.;
          float u=.958-.916*xy.y;
          float sideX=a.z-u*a.w-.024;
          vec2 sideZ=mix(e.xy,e.zw,u);
          float height=mix(a.x,a.y,u);
          vec3 componentP=flank?vec3(midX+sideX,height,mix(sideZ.x,sideZ.y,xy.x)):
            vec3(midX+sideX*(xy.x*2.-1.),height,sideZ.y-.024);
          vec3 vPositionW=componentP;
          vec3 normalW=normalize(flank?vec3(1.,a.w/(a.y-a.x),0.):vec3(0.,(e.y-e.w)/(a.y-a.x),1.));
          vec3 viewDirectionW=normalize(flank?vec3(1.,.073,.117+eyeShift):vec3(.106+eyeShift,.141,1.));
          ${deferred?'vec4 paneSun':'vec4 portStar'}=vec4(0.,night?-.4:.67,0.,1.);
          float portTime=.7;
          vec3 finalSpecular=vec3(.05);
          vec4 color=vec4(.119,.135,.153,1.);
          ${moving?'vec2 motorLights=vec2(0.,-2.);':''}
          ${body}
          result=vec4(${deferred?'sqrt(max(vec3(0.),roadWindow.rgb))':'color.rgb'},roadWindow.a);
        }`)
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
      gl.useProgram(p)
      gl.viewport(0,0,W,canvas.height)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const data=new Uint8Array(W*canvas.height*4)
      gl.readPixels(0,0,W,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data)
      const means=[]
      for(let tile=0;tile<4*J;tile++) {
        let sum=0,n=0
        for(let y=6;y<H-6;y++)for(let x=6;x<W-6;x++){
          const i=((tile*H+y)*W+x)*4
          if(data[i+3]<240)throw Error('opaque cabin centre at '+[tile,x,y])
          sum+=data[i]+data[i+1]+data[i+2];n+=3
        }
        means.push(Math.round(sum/n*100)/100)
      }
      const changes=[]
      if(moving&&deferred) {
        gl.uniform1f(gl.getUniformLocation(p,'eyeShift'),-.426)
        gl.drawArrays(gl.TRIANGLES,0,3)
        const moved=new Uint8Array(data.length)
        gl.readPixels(0,0,W,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,moved)
        for(let id=0;id<6;id++){
          let count=0,max=0
          for(let pane=0;pane<2;pane++)for(let y=7;y<H-7;y++)for(let x=7;x<W-7;x++){
            const i=(((id*4+pane)*H+y)*W+x)*4
            if(moved[i+3]!==data[i+3])throw Error('unstable seal '+[id,pane,x,y])
            const d=Math.abs(data[i+1]-moved[i+1])
            if(d>12)count++
            max=Math.max(max,d)
          }
          if(count<45||max<23)throw Error('flat road cabin '+[id,count,max])
          changes.push({id,count,max})
        }
      }
      if(gl.getError()!==0)throw Error('glazing GL error')
      return {deferred,moving,means,changes}
    }
    return [sample(true,true),sample(false,true),sample(true,false),sample(false,false)]
  },fragment)
  for(const {deferred,moving,means,changes} of probes){
    if(changes.length)console.log('road parallax',changes)
    for(const sample of means)assert.ok(sample>0&&sample<255,'invalid cabin luminance')
    console.log('road glazing',{deferred,moving,cells:means.length,
      hire:means.slice(0,4),shuttle:means.slice(12,16)})
    if(deferred&&moving) {
      assert.ok(means[2]<means[0],'dark outside the car at night')
      assert.ok(means[14]>means[2]*1.6,'light inside the night feeder')
    }
  }
}
+'{roadGlass}',roadGlass)
    .replace('.replace('$'+'{expressView}',expressView)
  const probes=await page.evaluate(body=>{
    const canvas=document.createElement('canvas')
    const W=96,H=64,J=8
    canvas.width=W;canvas.height=H*4*J
    const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('missing WebGL2')
    gl.disable(gl.DITHER)
    function sample(deferred,moving){
      const p=gl.createProgram()
      const include=(type,code)=>{
        const shader=gl.createShader(type)
        gl.shaderSource(shader,code)
        gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(p,shader)
      }
      include(gl.VERTEX_SHADER, `#version 300 es
        void main(){gl_Position=vec4(gl_VertexID==2?3.:-1.,gl_VertexID==1?3.:-1.,0.,1.);}`)
      include(gl.FRAGMENT_SHADER,`#version 300 es
        #define DIFFUSE
        ${deferred?'#define LUMEN':''}
        ${moving?'#define MOTOR_TRACTION':''}
        precision highp float;
        precision highp int;
        out vec4 result;
        float siteHash(vec2 p){return fract(dot(p,vec2(.87,.43)));}
        float siteNoise(vec2 p){return siteHash(p);}
        void main() {
          float slot=floor(gl_FragCoord.y/64.);
          bool flank=mod(slot,2.)<1.;
          bool night=mod(slot,4.)>=2.;
          float job=floor(slot*.25);
          vec2 xy=fract(gl_FragCoord.xy/vec2(96.,64.));
          vec2 vDiffuseUV=vec2((flank?-1.:1.)*(.25+(job+.0625+.875*xy.x)/32.),-10.-xy.y);
          vec3 normalW=flank?vec3(1.,0.,0.):vec3(0.,0.,1.);
          vec3 viewDirectionW=normalize(normalW+vec3(.112,.061,.137));
          vec3 componentP=flank?vec3(.9,2.24-1.31*xy.y,4.*xy.x-2.):
            vec3(1.64*xy.x-.82,2.24-1.31*xy.y,1.93);
          ${deferred?'vec4 paneSun':'vec4 portStar'}=vec4(0.,night?-.4:.67,0.,1.);
          float portTime=.7;
          vec3 finalSpecular=vec3(.05);
          vec4 color=vec4(.119,.135,.153,1.);
          ${moving?'vec2 motorLights=vec2(0.,-2.);':''}
          ${body}
          result=vec4(${deferred?'sqrt(max(vec3(0.),roadWindow.rgb))':'color.rgb'},roadWindow.a);
        }`)
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
      gl.useProgram(p)
      gl.viewport(0,0,W,canvas.height)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const data=new Uint8Array(W*canvas.height*4)
      gl.readPixels(0,0,W,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data)
      const means=[]
      for(let tile=0;tile<4*J;tile++) {
        let sum=0,n=0
        for(let y=6;y<H-6;y++)for(let x=6;x<W-6;x++){
          const i=((tile*H+y)*W+x)*4
          if(data[i+3]<240)throw Error('opaque cabin centre at '+[tile,x,y])
          sum+=data[i]+data[i+1]+data[i+2];n+=3
        }
        means.push(Math.round(sum/n*100)/100)
      }
      if(gl.getError()!==0)throw Error('glazing GL error')
      return {deferred,moving,means}
    }
    return [sample(true,true),sample(false,true),sample(true,false),sample(false,false)]
  },fragment)
  for(const {deferred,moving,means} of probes){
    for(const sample of means)assert.ok(sample>0&&sample<255,'invalid cabin luminance')
    console.log('road glazing',{deferred,moving,cells:means.length,
      hire:means.slice(0,4),shuttle:means.slice(12,16)})
    if(deferred&&moving) {
      assert.ok(means[2]<means[0],'dark outside the car at night')
      assert.ok(means[14]>means[2]*1.6,'light inside the night feeder')
    }
  }
}
+'{expressPane}',expressPane).replace('$'+'{expressView}',expressView)
  const probes=await page.evaluate(body=>{
    const canvas=document.createElement('canvas')
    const W=96,H=64,J=8
    canvas.width=W;canvas.height=H*4*J
    const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('missing WebGL2')
    gl.disable(gl.DITHER)
    function sample(deferred,moving){
      const p=gl.createProgram()
      const include=(type,code)=>{
        const shader=gl.createShader(type)
        gl.shaderSource(shader,code)
        gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(p,shader)
      }
      include(gl.VERTEX_SHADER, `#version 300 es
        void main(){gl_Position=vec4(gl_VertexID==2?3.:-1.,gl_VertexID==1?3.:-1.,0.,1.);}`)
      include(gl.FRAGMENT_SHADER,`#version 300 es
        #define DIFFUSE
        ${deferred?'#define LUMEN':''}
        ${moving?'#define MOTOR_TRACTION':''}
        precision highp float;
        precision highp int;
        out vec4 result;
        float siteHash(vec2 p){return fract(dot(p,vec2(.87,.43)));}
        float siteNoise(vec2 p){return siteHash(p);}
        void main() {
          float slot=floor(gl_FragCoord.y/64.);
          bool flank=mod(slot,2.)<1.;
          bool night=mod(slot,4.)>=2.;
          float job=floor(slot*.25);
          vec2 xy=fract(gl_FragCoord.xy/vec2(96.,64.));
          vec2 vDiffuseUV=vec2((flank?-1.:1.)*(.25+(job+.0625+.875*xy.x)/32.),-10.-xy.y);
          vec3 normalW=flank?vec3(1.,0.,0.):vec3(0.,0.,1.);
          vec3 viewDirectionW=normalize(normalW+vec3(.112,.061,.137));
          vec3 componentP=flank?vec3(.9,2.24-1.31*xy.y,4.*xy.x-2.):
            vec3(1.64*xy.x-.82,2.24-1.31*xy.y,1.93);
          ${deferred?'vec4 paneSun':'vec4 portStar'}=vec4(0.,night?-.4:.67,0.,1.);
          float portTime=.7;
          vec3 finalSpecular=vec3(.05);
          vec4 color=vec4(.119,.135,.153,1.);
          ${moving?'vec2 motorLights=vec2(0.,-2.);':''}
          ${body}
          result=vec4(${deferred?'sqrt(max(vec3(0.),roadWindow.rgb))':'color.rgb'},roadWindow.a);
        }`)
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
      gl.useProgram(p)
      gl.viewport(0,0,W,canvas.height)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const data=new Uint8Array(W*canvas.height*4)
      gl.readPixels(0,0,W,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data)
      const means=[]
      for(let tile=0;tile<4*J;tile++) {
        let sum=0,n=0
        for(let y=6;y<H-6;y++)for(let x=6;x<W-6;x++){
          const i=((tile*H+y)*W+x)*4
          if(data[i+3]<240)throw Error('opaque cabin centre at '+[tile,x,y])
          sum+=data[i]+data[i+1]+data[i+2];n+=3
        }
        means.push(Math.round(sum/n*100)/100)
      }
      if(gl.getError()!==0)throw Error('glazing GL error')
      return {deferred,moving,means}
    }
    return [sample(true,true),sample(false,true),sample(true,false),sample(false,false)]
  },fragment)
  for(const {deferred,moving,means} of probes){
    for(const sample of means)assert.ok(sample>0&&sample<255,'invalid cabin luminance')
    console.log('road glazing',{deferred,moving,cells:means.length,
      hire:means.slice(0,4),shuttle:means.slice(12,16)})
    if(deferred&&moving) {
      assert.ok(means[2]<means[0],'dark outside the car at night')
      assert.ok(means[14]>means[2]*1.6,'light inside the night feeder')
    }
  }
}

// Submit the real colour-and-coverage shaders on the same four corners
// used by the moving batches. Test tandem axles, steering and distance.
async function contactProof(page) {
  const {contactFragment}=await import(new URL('citykit/mobility/motor/contactShader.ts',source))
  const lock=Number(text('motorpool/chassis.ts').match(/export const steerLock\s*=\s*([.\d]+)/)?.[1])
  assert.ok(lock>0&&lock<1)
  const field=text('citykit/mobility/motor/contact.ts')
  const vertex=field.split('const vertexSource = String.raw'+String.fromCharCode(96))[1]
    .split(String.fromCharCode(96))[0].replace('$'+'{bend()}','#define BEND 1.e-6')
    .replace('$'+'{curve}','float fall(vec3 p){return dot(p.xz,p.xz)*BEND;}')
  const contacts=await page.evaluate(({vertex,fragment})=>{
    const canvas=document.createElement('canvas')
    const w=canvas.width=192,h=canvas.height=320
    const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('no contact context')
    gl.disable(gl.DITHER)
    const program=gl.createProgram()
    const compile=(type,code)=>{
      const shader=gl.createShader(type)
      gl.shaderSource(shader,'#version 300 es\n'+code)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
    }
    compile(gl.VERTEX_SHADER,vertex.replaceAll('attribute ','in ').replaceAll('varying ','out '))
    compile(gl.FRAGMENT_SHADER,'out highp vec4 result;\n'+fragment.replaceAll('varying ','in ').replaceAll('gl_FragColor','result'))
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.viewport(0,0,w,h)
    function attr(name,n,data){
      const j=gl.getAttribLocation(program,name)
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW)
      gl.vertexAttribPointer(j,n,gl.FLOAT,false,0,0)
      gl.enableVertexAttribArray(j)
    }
    function matrix(name,m){
      gl.uniformMatrix4fv(gl.getUniformLocation(program,name),false,new Float32Array(m))
    }
    const uv=[-1,-1,1,-1,-1,1,1,1]
    attr('uv',2,uv)
    matrix('world',[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1])
    gl.uniform1f(gl.getUniformLocation(program,'air'),.00012)
    const list=[]
    for(const [a,b,track,r,axle] of [
      [.97,2.45,.714,.343,[-1.51,1.49]],
      [1.2,3.22,.857,.477,[-2.23,-1.01,2.05]],
      [1.35,3.68,.922,.548,[-2.525,-.94,2.335]],
    ]){
      const x=a+.68,z=b+.68
      attr('position',3,[-x,0,-z,x,0,-z,-x,0,z,x,0,z])
      matrix('projection',[1/x,0,0,0, 0,1/z,0,0, 0,0,.001,0, 0,0,0,1])
      gl.vertexAttrib4f(gl.getAttribLocation(program,'car'),a,b,track,r)
      for(const d of [13,240]){
        matrix('view',[1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,-d,1])
        gl.vertexAttrib4f(gl.getAttribLocation(program,'stations'),axle[0],axle[1],axle.at(-1),-.17)
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
        const pixels=new Uint8Array(4*w*h)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        const alpha=(u,v)=>pixels[4*(Math.floor((u/x+1)*w*.5)+w*Math.floor((v/z+1)*h*.5))+3]
        const tyres=Math.min(...axle.flatMap(t=>[alpha(-track,t),alpha(track,t)]))
        const chassis=alpha(0,0),edge=alpha(a,0),far=alpha(x-.018,0)
        if(d===13){
          if(tyres<220||chassis<144||edge>=chassis||edge<25||far>2)
            throw Error('wheel field '+[tyres,chassis,edge,far])
          list.push([tyres,chassis,edge,far])
        }else if(tyres||chassis||edge||far)throw Error('contact beyond cut')
      }
    }
    if(gl.getError()!==0)throw Error('contact GL error')
    return list
  },{vertex,fragment:contactFragment(Math.tan(lock))})
  console.log('tyre/chassis/flank/perimeter alpha',contacts)
}

// World-space lighting and site-space haze take different paths through
// the renderer. At remote survey stations both must still meet the lens.
async function lampProof() {
  const {library}=await import('../terrace/load.mjs')
  const {surfaceLamp,halo,lowBeam,rearLamp}=await library('mobility/motor/contactLight.ts')
  const {fall}=await library('../land/curve.ts')
  const {Vector3,Matrix}=await import(new URL('../../node_modules/@babylonjs/core/Maths/math.vector.js',source))
  const positions=new Float32Array(3)
  let count=0,worst=0
  const a=new Vector3(),b=new Vector3()
  for(const yaw of [0,.785,-1.28])for(const axis of [0,.017])for(const shift of [0,930,14500]){
    const m=Matrix.RotationYawPitchRoll(yaw,axis,-.47*axis)
    m.setTranslationFromFloats(-shift,570,shift*.35)
    for(const x of [-.61,.61])for(const z of [-2.447,2.447]){
      surfaceLamp(a,m,x,.624,z)
      halo(positions,0,m,x,.624,z)
      Vector3.TransformCoordinatesFromFloatsToRef(...positions,m,b)
      const c=Vector3.TransformCoordinates(new Vector3(x,.624,z),m)
      c.y-=fall(Math.hypot(c.x,c.z))
      worst=Math.max(worst,Vector3.Distance(a,b),Vector3.Distance(a,c))
      count++
    }
  }
  assert.ok(worst<.003,'halo shift '+worst)
  const clear={sight_m:6000,precipitation:0}
  const day=lowBeam(.82,clear),dusk=lowBeam(.044,clear),night=lowBeam(-.3,clear)
  assert.ok(day>.1&&day<.3&&day<dusk&&dusk<night&&night===1)
  assert.ok(lowBeam(.82,{...clear,sight_m:310})===night)
  assert.ok(lowBeam(.82,{...clear,precipitation:.8})>dusk)
  for(const power of [day,dusk,night]){
    assert.ok(rearLamp(0,power)<rearLamp(.5,power))
    assert.equal(rearLamp(1,power),96)
  }
  console.log('surveyed lamp pairs',{count,worst,day,dusk,night})
}

// Test the actual inclined windscreen normals, the quantised laminate
// roughness and the weather branch used to reclassify a screen as snow.
// Vertical glazing, static windows and opaque sloping hoods are controls.
async function screenProof(page) {
  const {library,Works}=await import('../terrace/load.mjs')
  const {fleet}=await library('../urban/fleet.ts')
  const {restless}=await library('../light/motion.ts')
  const rough=Number(port.match(/if\(roadWindow\.a>=0\.\)\{[^}]*?rough\s*=\s*([.\d]+)/)?.[1])
  assert.ok(rough>0&&rough<1)
  const value=Math.round(255*rough)/255
  const cases=[]
  for(let id=0;id<6;id++){
    const g=new Works()
    fleet(g,'ice',id,0)
    const {uv,norm}=g.g
    let front=0,low=1,high=0
    for(let j=0;j<uv.length/2;j++){
      const u=uv[2*j],v=uv[2*j+1]
      if(v< -11.01||v> -9.99||u<.25||u>.5||norm[3*j+2]<.1)continue
      low=Math.min(low,norm[3*j+1])
      high=Math.max(high,norm[3*j+1])
      front++
    }
    assert.ok(front>0,'no forward laminate on '+id)
    for(const up of [low,high])cases.push([restless,2,up,value,1])
  }
  cases.push([restless,2,0,value,0],[0,2,.8,value,0],[1,2,.8,value,0],
    [restless,1,.8,value,0],[restless,2,.8,.035,0],[restless,2,.8,.06,0])
  const weather=text('light/rain.ts')
  const start=weather.indexOf('bool heatedScreen='),end=weather.indexOf('if(settled||frosty)',start)
  assert.ok(start>0&&end>start,'install the heated-screen overlay')
  const source=weather.slice(start,end).replace('$'+'{restless}',String(restless))
  const change=weather.match(/if\(o\.cover>\.6\)kind=4;else if\(kind==2&&o\.cover>\.3\)kind=1;/)?.[0]
  const film=weather.match(/float wetness=ship\?chill\.z:fall\.x;/)?.[0]
  assert.ok(change&&film)
  const measured=await page.evaluate(({cases,source,change,film})=>{
    const canvas=document.createElement('canvas')
    canvas.width=cases.length;canvas.height=1
    const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('no windshield WebGL2 context')
    gl.disable(gl.DITHER)
    const program=gl.createProgram()
    function add(type,body){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,'#version 300 es\n'+body)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
    }
    add(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==2?3.:-1.,gl_VertexID==1?3.:-1.,0.,1.);}')
    add(gl.FRAGMENT_SHADER,`
      precision highp float;
      precision highp int;
      out vec4 result;
      struct Snow { float cover; };
      void main(){
        int body=0,kind=0;
        float rough=0.;
        vec3 n=vec3(0.);
        ${cases.map(([b,k,y,r],i)=>
          'if(int(gl_FragCoord.x)=='+i+'){body='+b+';kind='+k+';n.y='+y.toFixed(7)+';rough='+r.toFixed(7)+';}').join('\n')}
        bool deiced=false,ship=body==1;
        vec3 fall=vec3(1.,0.,.28),chill=vec3(.6,.2,1.);
        float ice=.1;
        ${source}
        ${film}
        Snow o;o.cover=settled?.35:0.;
        ${change}
        result=vec4(heatedScreen?1.:0.,frosty?1.:0.,kind==2?1.:0.,wetness);
      }
    `)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.viewport(0,0,cases.length,1)
    gl.drawArrays(gl.TRIANGLES,0,3)
    const data=new Uint8Array(4*cases.length)
    gl.readPixels(0,0,cases.length,1,gl.RGBA,gl.UNSIGNED_BYTE,data)
    if(gl.getError()!==0)throw Error('windscreen GL error')
    return cases.map((_,i)=>Array.from(data.slice(4*i,4*i+4)))
  },{cases,source,change,film})
  for(const [i,[,,,,warm]] of cases.entries())
    assert.deepEqual(measured[i],warm?[255,0,255,255]:[0,255,0,255],'screen '+i+' '+cases[i].join(','))
  console.log('heated screens',{models:6,minUp:Math.min(...cases.slice(0,12).map(c=>c[2])),glass:12,controls:6,water:true})
}
