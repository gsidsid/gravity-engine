// Hosted only. Compile the issued room shader in WebGL2 and check
// registered 3.258 m retail and 2.4 m upper bays. No full planet launch.
// node tools/capital/dispatch/counterLight.mjs counterLight.jpg
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { library } from '../terrace/load.mjs'

const { glassGLSL,paneHash,roomLights }=await library('../light/rooms.ts')
const { shopPitch }=await library('fitout/openings.ts')
const seats=[]
for(let seed=1;seed<128;seed++){
  const u=seed*7%97
  const occupied=[0,1,2].map(floor=>paneHash(seed+23,u+floor+23))
  const lit=occupied.every(q=>q>.49)&&paneHash(seed+Math.fround(29.1),u+Math.fround(29.1))<.536
  if(lit||occupied[0]<.181){
    const shop={corner:[0,0,0],across:[2*shopPitch,0,0],up:[0,3.701,0],shop:true,seed,id:3}
    const upper={...shop,across:[4.8,0,0],up:[0,10.8,0],shop:false}
    assert.equal(roomLights(shop).length,+lit)
    if(lit)assert.equal(roomLights(upper).length,3)
    seats.push({seed,lit})
  }
}
const on=seats.find(s=>s.lit)?.seed,off=seats.find(s=>!s.lit)?.seed
assert(on&&off,'insufficient switchable windows')
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const result=await page.evaluate(({glassGLSL,shopPitch,on,off})=>{
    const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
    const W=260,H=148,probe=make(W,H),proof=make(1110,1036)
    const g=proof.getContext('2d')
    g.fillStyle='#191919'
    g.fillRect(0,0,proof.width,proof.height)
    g.font='13px monospace'
    g.fillStyle='#d3d4ce'
    for(const [i,name] of ['SUPPLY  /  DAY','SUPPLY  /  WET NIGHT','WELL  /  DAY','WELL  /  WET NIGHT'].entries())
      g.fillText(name,19+273*i,23)
    const gl=probe.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('WebGL2 unavailable')
    const p=gl.createProgram()
    function add(type,shader){
      const s=gl.createShader(type)
      gl.shaderSource(s,'#version 300 es\nprecision highp float;\nprecision highp int;\n'+shader)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    add(gl.VERTEX_SHADER,`void main(){
      gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
    }`)
    add(gl.FRAGMENT_SHADER,'#define PORT_FACE\n#define DIFFUSE\n#define PANES\n'+glassGLSL+`
      uniform vec4 config,aim;
      uniform float pitch;
      uniform int mode;
      out vec4 pixel;
      void main(){
        int zone=int(config.x);
        bool shop=zone<3;
        vec2 span=shop?vec2(pitch,3.701):vec2(2.4,3.6);
        vec2 grid=gl_FragCoord.xy/vec2(130.,148.);
        vec2 cell=floor(grid)+vec2(.0,config.z);
        vec2 pos=grid*span;
        float lift=shop?.6375:.15;
        vec3 ray=normalize(vec3(pos.x-span.x+aim.x,pos.y+lift-aim.y,aim.z));
        vec4 sun=vec4(.57,.76,.313,config.w*.44);
        Pane hit=displayWindow(fract(grid)*span,span,cell,vec2(2.,shop?1.:3.),config.y,zone,lift,
          ray,sun,vec2(aim.w),1.-config.w,.5*config.w);
        vec3 value=hit.glow;
        if(any(isnan(value))||any(isinf(value))||any(lessThan(value,vec3(-.001)))||
          abs(length(hit.normal)-1.)>.0001||hit.rough<.045||hit.rough>1.||hit.metal<0.||hit.metal>1.){
          pixel=vec4(1.,0.,1.,1.);return;
        }
        if(mode==1){
          pixel=vec4(hit.rough,.5+19.*hit.normal.y,hit.metal,1.);return;
        }
        // Only the transmitted light and local return. No sky capture,
        // ground effects, bloom, scene fog or automatic exposure.
        vec3 v=max(vec3(0.),value)*2.21;
        pixel=vec4(sqrt(v/(1.+v)),1.);
      }`)
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    gl.useProgram(p)
    gl.disable(gl.DITHER)
    const uniform=name=>gl.getUniformLocation(p,name)
    gl.uniform1f(uniform('pitch'),shopPitch)
    let samples=0
    function shoot(tag,seed,floor,day,x=0,y=1.65,depth=5.9,pixel=.024,mode=0){
      gl.uniform4f(uniform('config'),tag,seed,floor,day)
      gl.uniform4f(uniform('aim'),x,y,depth,pixel)
      gl.uniform1i(uniform('mode'),mode)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const a=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a)
      if(gl.getError()!==gl.NO_ERROR)throw Error('GL read failure '+tag)
      for(let i=0;i<a.length;i+=4)if(a[i]===255&&a[i+1]===0&&a[i+2]===255)
        throw Error('nonfinite glass sample '+[tag,seed,floor,day,i])
      samples++
      return a
    }
    const mean=(a,b)=>{
      let sum=0
      for(let i=0;i<a.length;i++)if(i%4!==3)sum+=Math.abs(a[i]-(b?.[i]??0))
      return sum/(W*H*3)
    }
    const rowNames=['ALPINE','ICE','BADLANDS']
    const report=[]
    for(let k=0;k<3;k++){
      const header=34+335*k
      g.fillText(rowNames[k]+'    /    eye 1.65 m    +    raking view',19,header+10)
      const row={climate:rowNames[k]}
      for(let j=0;j<4;j++){
        const upper=j>1,tag=k+(upper?3:0),day=1-j%2
        const frame=shoot(tag,on,0,day)
        g.drawImage(probe,17+273*j,header+16)
        const second=shoot(tag,on,upper?1:0,day,-3.12,upper?-1.95:1.65,4.23)
        g.drawImage(probe,17+273*j,header+171)
        if(mean(frame)<2||mean(frame,second)<1)throw Error('Missing parallax '+[j,tag])
        if(upper&&day===0){
          const other=shoot(tag,on,1,day)
          const high=shoot(tag,on,2,day)
          row.otherFloors=Math.min(mean(other,frame),mean(high,frame),mean(other,high))
          if(row.otherFloors<1.5)throw Error('Duplicated rooms '+tag)
        }
        if(!upper&&day===0)row.wetNight=mean(frame)
      }
      const unlit=shoot(k,off,0,0)
      row.unlit=mean(unlit)
      if(row.unlit>.1)throw Error('Unpowered lighting '+row.unlit)
      const dry=shoot(k,on,0,1,0,1.65,5.9,.024,1)
      const wet=shoot(k,on,0,0,0,1.65,5.9,.024,1)
      row.coating=mean(dry,wet)
      if(row.coating<.62)throw Error('Unchanged in rain '+row.coating)
      for(const tag of [k,k+3]){
        const before=shoot(tag,on,0,1,0,1.65,5.9,.1349)
        const after=shoot(tag,on,0,1,0,1.65,5.9,.1351)
        if(mean(before,after)>.7)throw Error('LOD jump '+tag)
      }
      report.push(row)
    }
    return {samples,report,proof:proof.toDataURL('image/jpeg',.946).split(',')[1]}
  },{glassGLSL,shopPitch,on,off})
  if(process.argv[2])writeFileSync(process.argv[2],Buffer.from(result.proof,'base64'))
  console.log('Counter and glazing exposures',result.samples,'lighting circuits',on,off)
  for(const row of result.report)console.log(row)
}finally{await browser.close()}
