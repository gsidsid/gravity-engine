// Hosted Node 24. THEMES=badlands PLATES=1 node tools/capital/dispatch/macadam.mjs
// These are dry material coupons in a fixed studio, not in-game captures.
// Compile the actual shared stock response, sample its outputs before
// tonemapping, and compare pressure, paint, scale, climate and exposure.
import assert from 'node:assert/strict'
import { writeFileSync,readFileSync } from 'node:fs'
import { library,root } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const {palette,mix}=await library('../urban/pavement/surface.ts')
const {streetWear}=await library('../urban/pavement/wear.ts')
const {siteNoise}=await library('../port/weathering.ts')
const {metal}=await library('../port/metalwork.ts')
const text=path=>readFileSync(new URL(path,root),'utf8')
const dust=Array.from(text('port/finish.ts').matchAll(/updateFloat4\('portDust',([^)]*)\)/g),m=>m[1].split(',').map(Number))
assert.equal(dust.length,3)
const climate={ice:dust[0],badlands:dust[1],alpine:dust[2]}
const live=['port/stock.ts','port/stockShader.ts'].map(file=>{
  const data=text(file),a=data.indexOf('vec3 pavementTint='),stop=data.indexOf(';',data.indexOf('${streetWear}',a))
  assert(a>0&&stop>a)
  return data.slice(a,stop+1).replace('${streetWear}',streetWear)
})
assert.doesNotMatch(streetWear,/texture\w*\s*\(|sampler|while\s*\(|for\s*\(/)
const glsl=(base,forward)=>`#version 300 es
precision highp float;
precision highp int;
uniform vec4 portDust;
uniform vec3 base[6];
uniform vec4 setting;
uniform vec2 dims,loc;
uniform float foot;
uniform int sourceKind,photo;
out vec4 pixel;
${siteNoise}
void main(){
  vec2 uv=gl_FragCoord.xy/dims;
  vec2 at=loc+setting.xy*(uv-.5);
  if(photo==1){
    float ahead=1.55/(.14+(1.-uv.y)*.824);
    at=loc+vec2(ahead,ahead*(uv.x-.5)*2.251);
  }
  float span=max(foot,.5*(length(dFdx(at))+length(dFdy(at))));
  float lane=abs(at.y),gap=abs(abs(lane-2.35)-.849);
  int kind=sourceKind;
  if(kind<0)kind=lane>6.07?3:lane>5.77?4:
    ((lane>.066&&lane<.2)||abs(lane-5.57)<.0845)?2:gap<.285?1:0;
  int coat=kind<=1?76:kind==2?77:kind==3?78:79;
  float coating=kind==0?${metal.asphalt()[1]}:kind==1?${metal.wheelpath()[1]}:
    kind==2?${metal.stripe()[1]}:kind==3?setting.z:kind==4?${metal.grate()[1]}:${metal.tactile()[1]};
  vec4 fitted=vec4(setting.w,0.,float(coat),coating);
  vec3 siteP=vec3(at.x+230.117,0.,at.y-537.991);
  vec3 albedo=pow(base[kind],vec3(2.2));
  vec4 color=vec4(base[kind],1.);
  vec2 slope=vec2(0.);
  float brightness=1.,depression=1.,surface=coating;
  ${base}
  bool broken=any(isnan(pavementTint))||any(isinf(pavementTint))||any(isnan(slope))||
    any(isinf(slope))||!(brightness>0.&&surface>=.12&&surface<=.97&&depression>.0);
  if(photo<0){
    pixel=photo==-1?vec4(brightness*.5,surface,length(slope),broken?0.:1.):
       vec4(pavementTint/5.,broken?0.:1.);
    return;
  }
  vec3 source=${forward?'pow(color.rgb,vec3(2.2))':'albedo*depression'};
  vec3 normal=normalize(vec3(slope.x,1.,slope.y));
  vec3 lamp=normalize(vec3(.54,.48,-.884));
  float diffuse=.613+1.23*max(0.,dot(normal,lamp));
  vec3 shade=source*diffuse;
  pixel=vec4(pow(max(vec3(0.),shade),vec3(1./2.2)),1.);
}
`
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const proof=[],flags=[]
try{
const page=await browser.newPage()
for(const theme of themes){
  const p=palette(theme)
  const palette3=[p.asphalt,mix(p.asphalt,p.track,.32),p.paint,p.walk,p.seam,p.caution].flatMap(rgb=>[rgb>>16,(rgb>>8)&255,rgb&255].map(v=>v/255))
  const result=await page.evaluate(({source,theme,palette3,dust,plan})=>{
    const el=document.createElement('canvas')
    el.width=1136;el.height=452
    const gl=el.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('No WebGL2')
    gl.disable(gl.DITHER)
    function program(s){
      const p=gl.createProgram()
      function compile(t,s){
        const m=gl.createShader(t)
        gl.shaderSource(m,s)
        gl.compileShader(m)
        if(!gl.getShaderParameter(m,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(m))
        gl.attachShader(p,m)
      }
      compile(gl.VERTEX_SHADER,`#version 300 es
      void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`)
      compile(gl.FRAGMENT_SHADER,s)
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
      return p
    }
    const versions=source.map(program)
    const report=[],planes=[]
    function read(code,kind,photo,W,H,x,z,xSpan,zSpan,foot=0,zone=-1){
      gl.viewport(0,0,W,H)
      const p=versions[code]
      gl.useProgram(p)
      const u=s=>gl.getUniformLocation(p,s)
      gl.uniform4fv(u('portDust'),dust)
      gl.uniform3fv(u('base[0]'),palette3)
      gl.uniform4f(u('setting'),xSpan,zSpan,theme==='ice'?.793:theme==='badlands'?.778:.753,zone)
      gl.uniform2f(u('loc'),x,z)
      gl.uniform2f(u('dims'),W,H)
      gl.uniform1f(u('foot'),foot)
      gl.uniform1i(u('sourceKind'),kind)
      gl.uniform1i(u('photo'),photo)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const buffer=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
      const error=gl.getError()
      if(error!==0)throw Error('readback '+error)
      return buffer
    }
    function moments(data,dim){
      let total=0,sq=0,n=0,min=999,max=0,change=0
      for(let j=dim;j<data.length;j+=4){
        const x=data[j]/255
        min=Math.min(min,x);max=Math.max(max,x);total+=x;sq+=x*x;n++
        if(j>3)change+=Math.abs(x-data[j-4]/255)
      }
      const q=v=>+v.toFixed(6)
      return {avg:q(total/n),sd:q(Math.sqrt(Math.max(0,sq/n-(total/n)**2))),min:q(min),max:q(max),step:q(change/n)}
    }
    for(let kind=0;kind<6;kind++)for(const spec of [
      ['near',.741,.408,0],['block',16.3,8.6,0],['far',.741,.408,.51],['distant',.741,.408,1.8]]){
      const [level,w,h,foot]=spec,run=code=>read(code,kind,-1,224,122,4.221,4.831,w,h,foot)
      const a=run(0),b=run(1)
      let mismatch=0,invalid=0
      for(let j=0;j<a.length;j++){
        if(Math.abs(a[j]-b[j])>1)mismatch++
        if(j%4===3&&(a[j]===0||b[j]===0))invalid++
      }
      report.push({theme,kind,level,mismatch,invalid,luma:moments(a,0),rough:moments(a,1),slope:moments(a,2)})
    }
    const colour=(kind,zone)=>read(1,kind,-2,420,150,3.,4.345,33.5,3.4,0,zone)
    const mineral={}
    for(const [id,kind,zone] of [['open',0,-1],['closed',0,-2],['wheel',1,-1],['paint',2,-1]]){
      const rgb=colour(kind,zone)
      mineral[id]=[0,1,2].map(k=>moments(rgb,k))
    }
    // Compare both treatments at an identical surveyed point. The
    // polish may read as a distinct material over the centre of an
    // insert, but not at its edge, where the next triangle takes over.
    const wheelEdge=[]
    for(const axis of [-3.199,-1.501,1.501,3.199])for(const edge of [-.285,.285]){
      const plate=(kind,z,photo)=>read(1,kind,photo,448,1,37.13,z,8.26,0,.006)
      const z=axis+edge,changes=(a,b,component)=>{
        let peak=0,sum=0
        for(let k=component;k<a.length;k+=4){
          const d=Math.abs(a[k]-b[k])/255
          peak=Math.max(peak,d);sum+=d
        }
        return {avg:sum*4/a.length,peak}
      }
      wheelEdge.push({axis,edge,red:changes(plate(0,z,2),plate(1,z,2),0),
        rough:changes(plate(0,z,-1),plate(1,z,-1),1),
        tread:changes(plate(0,axis,-1),plate(1,axis,-1),1)})
    }
    if(plan){
      const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d')
      sheet.width=1136;sheet.height=1078
      function patch(x,y,arr,w,h){
        const image=ctx.createImageData(w,h)
        for(let j=0;j<h;j++)image.data.set(arr.subarray((h-1-j)*4*w,(h-j)*4*w),j*4*w)
        ctx.putImageData(image,x,y)
      }
      patch(0,0,read(1,-1,1,1136,414,-4.124,2.136,1,1),1136,414)
      patch(0,414,read(1,-1,2,568,332,3.2,4.732,6.28,3.67),568,332)
      patch(568,414,read(1,-1,2,568,332,2.23,7.82,6.28,3.67),568,332)
      patch(0,746,read(1,-1,2,568,332,2.137,3.52,1.27,.742),568,332)
      patch(568,746,read(1,-1,2,568,332,3.26,5.574,1.27,.742),568,332)
      planes.push(sheet.toDataURL('image/jpeg',.951).split(',')[1])
    }
    return {report,mineral,planes,wheelEdge}
  },{theme,palette3,dust:climate[theme],source:[glsl(live[0],true),glsl(live[1],false)],plan:!!process.env.PLATES})
  const {planes,mineral,report,wheelEdge}=result
  for(const q of wheelEdge)if(q.red.avg>.025||q.rough.peak>.009||q.tread.avg<.033)
    flags.push(['unresolved wheel contact boundary',q])
  console.log('wheel-bed edge',theme,'max red mean',Math.max(...wheelEdge.map(q=>q.red.avg)),
    'max roughness step',Math.max(...wheelEdge.map(q=>q.rough.peak)),
    'min centre separation',Math.min(...wheelEdge.map(q=>q.tread.avg)))
  for(const row of report){
    if(row.invalid||row.mismatch||row.rough.min<.116||row.rough.max>.976)flags.push(row)
    if(row.level==='near'&&row.kind<4&&row.luma.sd<.018)flags.push(['blank surface',row])
    if(row.level==='distant'&&row.slope.max>.008)flags.push(['unfiltered',row])
  }
  const near=report.find(r=>r.level==='near'&&r.kind===0)
  const far=report.find(r=>r.level==='far'&&r.kind===0)
  if(far.luma.step>=near.luma.step*.44)flags.push(['grain alias',near,far])
  if(mineral.closed.some(c=>c.sd>.001||Math.abs(c.avg-.2)>.004))flags.push(['indoor weather',mineral.closed])
  const [red,,blue]=mineral.open
  if(theme==='badlands'&&(red.avg<=blue.avg+.003||red.avg<=mineral.wheel[0].avg||
      red.avg<=mineral.paint[0].avg))flags.push(['sand exposure',mineral])
  const out={theme,report,mineral,wheelEdge}
  proof.push(out)
  if(planes.length)writeFileSync('macadam-'+theme+'.jpg',Buffer.from(planes[0],'base64'))
  console.log(theme,report.length+' tests × 2 paths',JSON.stringify({near:near.luma,far:far.luma,red,blue}))
}
}finally{await browser.close()}
writeFileSync('macadam.json',JSON.stringify({proof,flags},null,2))
console.log(flags.length,'flags',JSON.stringify(flags.slice(0,4)))
if(flags.length)process.exitCode=1
