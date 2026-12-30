// Hosted only. Pack rimeSite.mjs with this probe.
// MISSION=snowport node tools/capital/dispatch/rimeCorridor.mjs seatplan/live.json
// Compare the kerbforged0830 thermal pass and its candidate on the same
// deferred weather pass. A neutral base distinguishes snow from painted tile;
// this plate isolates the receiver, without the tower, stalls or night lights.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,library} from '../terrace/load.mjs'
import {site,from,at,lens} from './rimeSite.mjs'
const {RainShadow}=await library('glazing/rainShadow.ts')
const {curbWalk,walkWidth}=await library('access/frostWalks.ts')
const {soakShader}=await library('../light/rain.ts')
const {streetRime}=await library('../urban/pavement/rime.ts')
const original=String.raw`
// A fragment of the track left when cutting a corner off the inner walk.
// The heel and forefoot compact separately. A drift can erase either.
float bootScuff(float along,float across,float grit,float px){
  float pace=along*1.45;
  float index_=floor(pace);
  float hand=2.*mod(index_,2.)-1.;
  float j=hash(vec2(index_,34.1));
  vec2 p=vec2((fract(pace)-.5)*.69+.14*(j-.5),across-hand*(.083+.053*j));
  p.y-=p.x*(hand*.091+j*.29-.14);
  float heel=length(vec2(max(0.,abs(p.x+.09)-.011),p.y))-.039;
  float toe=length(vec2(max(0.,abs(p.x-.052)-.043),p.y))-.048;
  float sole=min(heel,toe)+(grit-.5)*.03;
  float feather=.013+1.17*px;
  return (1.-smoothstep(-feather,feather,sole))*(.43+.54*j);
}
// walk.xy = distance to each street axis, z = shop setback; w measures
// distance outside the nearest arcade or its transverse transfer path.
// The cold strip here runs between the outer limits of the two heating
// loops (8.955 and setback - 1.83 m in access/frostWalks).
void trackedSnow(inout Snow o,inout float heat,vec4 walk,float height,
                vec2 siteAt,float distanceM,float px){
  if(walk.z<=0.||walk.x<=5.22||walk.y<8.955||walk.y>walk.z+1.22||
     abs(height)>.088||distanceM>=103.)return;
  float footprint=min(.046,.49*px);
  float fade=(1.-smoothstep(.013+footprint,.042+footprint,abs(height)))
             *(1.-smoothstep(56.,103.,distanceM))*smoothstep(5.22,6.1,walk.x)
             *(1.-smoothstep(.45,1.22,walk.y-walk.z));
  if(fade<=0.)return;
  float sill=walk.z-walk.y;
  float gap=min(walk.w,min(walk.y-8.955,abs(sill-.915)-.915));
  // The 214 mm drip slot between the signed lease and the underside of
  // a porch should read as damp paving, even at maximum snowfall.
  if(gap<=0.){
    o.cover*=1.-fade;
    o.deep*=1.-fade;
    o.ao=mix(o.ao,1.,fade);
    o.sun=mix(o.sun,1.,fade);
    heat=max(heat,fade);
    return;
  }
  // Drift follows the lane; smaller broken lumps and their analytic
  // slope stay anchored in site space, independent of the moving eye.
  vec3 clods=bankSlope(siteAt*3.15);
  float draft=value(siteAt*.71+vec2(.25,-.18)*clods.z);
  float fine=1.-smoothstep(.017,.063,px);
  float grit=.5;
  if(fine>0.){
    vec2 gritAt=mat2(14.7,-8.2,9.8,18.6)*walk.xy;
    grit=mix(.5,value(gritAt+clods.xy*.54+vec2(draft,clods.z)*1.73),fine);
  }
  // The 57 mm expansion drain in kerbs/kerb.apronJoints runs 57% up
  // the cant from the heel of the kerb. Runoff catches here in pockets
  // and fans towards the gutter. Vary both the side and the reach of
  // the overflow with the site, including opposing bays on one street.
  float chase=walk.y-mix(6.199,walk.z,.57);
  float flow=value(vec2(walk.x*.337-chase*.195,chase*.17)+siteAt*.093);
  float run=.69*flow+.15*draft+.16*clods.z;
  float throat=abs(chase+.14*(clods.z-.5)+.04*(grit-.5));
  float cut=(1.-smoothstep(.022,.19+.27*flow,throat))*smoothstep(.41,.74,run);
  float wash=smoothstep(.586,.826,run+.15*(grit-.5));
  float thaw=.48*draft+.34*clods.z+.18*grit;
  float bleed=.069+.43*smoothstep(.18,.87,thaw)+.156*(grit-.5)+.37*wash;
  // The heated cross-connection clears a full cart width. Heat
  // carried out of the passage is strongest in the worn diagonal
  // between the door and the curb walk. The compacted banks on
  // either side melt back different distances. Do not put snow on
  // the raised sill or the heated mesh to soften the boundary.
  float melt=0.;
  if(walk.w<2.94){
    float offset=walk.y-(walk.z-2.93);
    float diagonal=value(vec2((walk.x-.46*offset)*.643,offset*.448)+siteAt*.174);
    float diagonalWear=1.-smoothstep(.116,.748,abs(offset+.241-.371*walk.w+.43*(draft-.5)));
    float marginIn=.027+.14*(clods.z-.5)+.085*(grit-.5);
    float tail=.51+1.06*diagonal+.935*diagonalWear;
    melt=(1.-smoothstep(marginIn,tail,walk.w))*(.75+.25*diagonalWear);
    bleed+=min(.41,.45*melt);
  }
  float margin=smoothstep(bleed,bleed+.132+px*1.78,gap);
  // Broad streaks eroded by passing feet. Avoid an uninterrupted row
  // of prints: the wandering track comes and goes under fresh powder.
  float trail=sill-2.42+(flow-.5)*.92;
  float traffic=smoothstep(.22,.72,draft+.18*(grit-.5));
  float track=0.;
  if(abs(trail)<.31&&fine>0.&&traffic>.02)
    track=bootScuff(walk.x+.38*flow,trail,grit,px)*fine*traffic;
  float rub=(1.-smoothstep(.04,.41,abs(trail)))*traffic;
  float scatter=smoothstep(.56,.86,thaw+.13*rub);
  float slush=min(1.,.84*cut+.67*wash);
  float pressed=clamp(.82*track+.47*rub+.38*scatter+.31*slush,0.,1.);
  pressed=max(pressed,.73*melt);
  float hold=margin*(1.-.76*scatter)*(1.-.78*track)*(1.-.26*rub)*(1.-slush)*(1.-.75*melt);
  float loss=(1.-hold)*fade;
  heat=max(heat,loss);
  o.cover*=1.-loss;
  o.deep*=(1.-loss)*(1.-.78*pressed*fade);
  o.crust=mix(o.crust,1.,.84*pressed*fade);
  float edge=1.-abs(2.*margin-1.);
  o.ao=mix(o.ao,1.,loss)*(1.-(.29*pressed+.12*edge)*fade);
  o.sun=mix(o.sun,1.,loss);
  float pitch=fade*(.039+.102*edge+.063*pressed);
  o.n=normalize(o.n+vec3(clods.x,0.,clods.y)*pitch);
}
`

assert.ok(soakShader.includes(streetRime))
const old=soakShader.replace(streetRime,original)
const {deposits,packDeposit}=await library('../light/matter.ts')
const {heatedFloorKind}=await library('../light/glsl.ts')
const {paving}=await library('../urban/terraces.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {w,id,plots,line,mask,areas}=site(process.argv[2])
const [a,b,u,v,y,,c,s,,,use,seed]=w
assert.equal(id,298)
assert.equal(line,13)
assert.equal(walkWidth,1.83)
assert.ok(Math.abs(curbWalk-8.955)<.00001)
assert.ok(areas.some(r=>r.i===3306))
const work=new Works()
paving(work,...structuredClone(['ice',u,v,mask,false,use-4,plots,seed]))
const task=prepareWorks(work,false,true)
let it=task.next()
while(!it.done)it=task.next()
const {data:{position:p,normal:n,indices:idx},panel}=it.value
const faces=[]
let heated=0
for(let j=0;j<idx.length;j+=3){
  const q=[idx[j],idx[j+1],idx[j+2]]
  if(q.some(k=>Math.abs(p[k*3+1])>.0001||n[k*3+1]<.9))continue
  if(q.every(k=>p[3*k]<-86)||q.every(k=>p[3*k]>-27)||q.every(k=>p[3*k+2]<6)||q.every(k=>p[3*k+2]>16.5))continue
  const hot=q.map(k=>panel[k*4]<-.5)
  assert.ok(hot.every(h=>h===hot[0]))
  for(const k of q)faces.push(p[k*3],p[k*3+2],hot[0]?heatedFloorKind:1)
  if(hot[0])heated++
}
assert.ok(heated>0&&heated<faces.length/9)
const survey=new RainShadow()
survey.begin({x:from[0],y:from[1],z:from[2]})
survey.pavement(0,a,y,b,c,s,u,v,line)
for(const {body:t,d} of areas)survey.address(d,t[8]*4+t[9],t[0],t[4],t[1],t[6],t[7],t[2],t[3])
assert.equal(survey.rows.length,88)
assert.equal(survey.streets,1)
assert.equal(survey.rows[71],y+line)
const rows=Array.from(survey.rows),roofs=survey.roofs
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
const page=await browser.newPage()
const {records,plate}=await page.evaluate(({rows,roofs,w,faces,from,at,lens,deposit,soak,old,hot})=>{
 const [a,b,,,,,c,s]=w
 const ground=w[4]
 const canvas=document.createElement('canvas')
 const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
 if(!gl)throw Error('WebGL2 unavailable')
 const mat='uniform mat4 observer;uniform vec4 lens;uniform vec2 clip;'
 const plain='#version 300 es\nprecision highp float;'
 const draw=plain+mat+`
 layout(location=0)in vec3 face;
 uniform vec2 bearing;
 out float code;
 void main(){
   vec3 P=vec3(face.x*bearing.x+face.y*bearing.y,0.,face.y*bearing.x-face.x*bearing.y);
   vec3 q=transpose(mat3(observer))*(P-observer[3].xyz);
   float d=-q.z;
   gl_Position=vec4(q.xy/lens.xy-lens.zw*d,((clip.y+clip.x)*d-2.*clip.x*clip.y)/(clip.y-clip.x),d);
   code=face.z;
 }`
 const gbuffer=plain+`
 in float code;
 layout(location=0)out vec4 normal;
 layout(location=1)out vec4 colour;
 layout(location=2)out vec4 meta;
 void main(){
   normal=vec4(128.,255.,0.,255.)/255.;
   colour=vec4(.238,.247,.264,.71);
   meta=vec4(0.,.95,.92,code/255.);
 }`
 const quad=plain+`
 out vec2 vUV;void main(){vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(vUV*2.-1.,0.,1.);}`
 function compile(v,f){
   const prog=gl.createProgram()
   for(const [kind,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
     const shader=gl.createShader(kind)
     gl.shaderSource(shader,src.includes('#version')?src:'#version 300 es\n'+src)
     gl.compileShader(shader)
     if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader).slice(0,720))
     gl.attachShader(prog,shader)
   }
   gl.linkProgram(prog)
   if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
   return prog
 }
 const drawProgram=compile(draw,gbuffer),current=compile(quad,soak),previous=compile(quad,old)
 const mesh=gl.createVertexArray()
 gl.bindVertexArray(mesh)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(faces),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)
 gl.bindVertexArray(null)
 const unit=v=>{const size=Math.hypot(...v);return v.map(x=>x/size)}
 const cross=([x,y,z],[j,k,l])=>[y*l-z*k,z*j-x*l,x*k-y*j]
 const front=unit(at.map((x,i)=>x-from[i])),right=unit(cross(front,[0,1,0])),up=unit(cross(right,front))
 const id=(x=0,y=0,z=0)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]
 function texture(unit,W,H,depth=false,data=null){
   const q=gl.createTexture()
   gl.activeTexture(gl.TEXTURE0+unit)
   gl.bindTexture(gl.TEXTURE_2D,q)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   gl.texImage2D(gl.TEXTURE_2D,0,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,W,H,0,depth?gl.DEPTH_COMPONENT:gl.RGBA,depth?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,data)
   return q
 }
 texture(0,1,1,false,new Uint8Array([128,128,128,128]))
 const attachments=[gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2]
 const photos=document.createElement('canvas')
 photos.width=1440;photos.height=336*2+384*2+4*29
 const ctx=photos.getContext('2d')
 ctx.fillStyle='#132027';ctx.fillRect(0,0,photos.width,photos.height)
 let top=0
 const records=[]
 function scene(name,W,H,observer,extent){
   const target=(slot,depth)=>{
     const buffer=gl.createFramebuffer()
     gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
     attachments.forEach((where,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,where,gl.TEXTURE_2D,texture(slot+i,W,H),0))
     gl.drawBuffers(attachments)
     if(depth)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,texture(4,W,H,true),0)
     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('bad target')
     return buffer
   }
   const base=target(1,true),processed=target(5,false)
   const at=(p,n)=>gl.getUniformLocation(p,n)
   function camera(p){
     gl.useProgram(p)
     gl.uniformMatrix4fv(at(p,'observer'),false,observer)
     gl.uniform4fv(at(p,'lens'),extent)
     gl.uniform2f(at(p,'clip'),.45,2200)
   }
   function read(i){
     const bytes=new Uint8Array(W*H*4)
     gl.readBuffer(attachments[i])
     gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
     const err=gl.getError()
     if(err)throw Error('webgl '+err+' '+name)
     return bytes
   }
   gl.viewport(0,0,W,H)
   gl.bindFramebuffer(gl.FRAMEBUFFER,base);gl.bindVertexArray(mesh)
   camera(drawProgram)
   gl.uniform2f(at(drawProgram,'bearing'),c,s)
   gl.clearColor(0,0,0,0)
   gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT)
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
   gl.drawArrays(gl.TRIANGLES,0,faces.length/3)
   gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null)
   const groundMeta=read(2)
   gl.bindFramebuffer(gl.FRAMEBUFFER,processed)
   function drive(apply,yard=1,rise=0){
   const weather=apply?current:previous
   camera(weather)
   const loc=n=>at(weather,n)
   gl.uniform2f(loc('full'),W,H)
   ;['surfaceNormal','surfaceBase','surfaceMeta','depthMap'].forEach((n,i)=>gl.uniform1i(loc(n),i+1))
   gl.uniform4f(loc('localCeiling'),roofs,1,0,1)
   gl.uniform4f(loc('pile'),1,1,20,90)
   gl.uniform4f(loc('plan'),0,0,100,100)
   gl.uniform4f(loc('fall'),0,0,.105,0)
   gl.uniform2f(loc('snowWind'),.917,.399)
   gl.uniform4fv(loc('deposit[0]'),deposit)
   gl.uniform3f(loc('sunward'),.5,.8,.2)
   gl.uniform1f(loc('detailGrain'),extent[1]*2/H)
   gl.uniform1f(loc('most'),.125)
   gl.uniformMatrix4fv(loc('toSite'),false,id(a,ground,b))

     gl.uniform4fv(loc('localSection[0]'),rows)
     gl.uniform1f(loc('yard'),yard)
     gl.uniformMatrix4fv(loc('localMap'),false,id(a,ground+rise,b))
     gl.drawArrays(gl.TRIANGLES,0,3)
     return {ink:read(1),mix:read(2),normal:read(0)}
   }
   const before=drive(false),after=drive(true)
   const result={name,cold:0,warm:0,changed:0,warmChange:0,otherClimate:0,high:0,drip:0,dripBefore:0,dripAfter:0,edge:0,edgeBefore:0,edgeAfter:0,field:0,snow:0,scuff:0,pressure:0,missing:0}
   function changed(A,B,k){
     for(const layer of ['ink','mix','normal'])for(let i=k;i<k+4;i++)if(A[layer][i]!==B[layer][i])return true
     return false
   }
   if(name==='Plan'){
     for(const [key,climate,h] of [['otherClimate',0,0],['high',1,.15]]){
       const x=drive(false,climate,h),z=drive(true,climate,h)
       for(let i=0;i<x.ink.length;i+=4)if(changed(x,z,i))result[key]++
     }
   }
   for(let j=0;j<H;j++)for(let i=0;i<W;i++){
     const k=(j*W+i)*4,kind=groundMeta[k+3]
     const diff=changed(before,after,k)
     if(kind===hot){result.warm++;if(diff)result.warmChange++}
     if(kind===1){result.cold++;if(diff)result.changed++}
     if(name!=='Plan')continue
     const X=Math.abs(-42.5-(i+.5-W*.5)/60),Z=10.9+(j+.5-H*.5)/60
     const start=before.ink[k],end=after.ink[k]
     if(!kind){result.missing++;continue}
     if(kind!==1)continue
     const cut=Math.abs(X-45)-1.51
     if(Z>13.01&&Z<13.2&&cut>.08){
       result.drip++
       if(start>138)result.dripBefore++
       if(end>100)result.dripAfter++
     }
     if(Z>8.955&&Z<11.17&&cut>.001){
       const edge=Math.min(Z-8.955,11.17-Z,cut)
       if(edge<.075){result.edge++;if(start>150)result.edgeBefore++;if(end>115)result.edgeAfter++}
       if(edge>.15){
         result.field++
         if(end>172)result.snow++
         if(start-end>37)result.scuff++
         if(after.mix[k+2]<221&&after.ink[k]>85)result.pressure++
       }
     }
   }
   // Top down. Pixel width is 1/60 m. Aggregate each 10 cm of travel.
   // Report variation on BOTH edges and on the centre of mass. Fraying
   // a parallel strip can shift a silhouette without moving its centre.
   if(name==='Plan'){
     function stats(pixel,X0,X1){
       const spans=[]
       let opening=0,hotHit=0,ice=0,drain=0,slot=0,base=0,bare=0,intersect=0
       const chase=6.199+.57*(13-6.199)
       for(let i=0;i<W;i+=6){
         const X=42.5+(i+3-W*.5)/60
         if(X<X0||X>X1)continue
         const route=X>=43.49&&X<=46.51
         let zsum=0,weight=0,occupied=[]
         for(let y=0;y<H;y++){
           const z=10.9+(y+.5-H*.5)/60
           let row=0
           for(let dx=0;dx<6;dx++){
             const k=((y*W)+i+dx)*4,l=pixel.ink[k]
             const tag=groundMeta[k+3]
             if(!tag)continue
             if(tag===hot){
               opening++
               if(l>87)hotHit++
               if(route&&z>8.97&&z<11.15)intersect++
               continue
             }
             if(z<8.955||z>11.17)continue
             if(Math.abs(chase-z)<.0285){
               drain++
               if(l<140)slot++
             }
             row+=Math.max(0,Math.min(1,(l-61)/156))
             if(l>155)ice++
             if(l<90)bare++
             base++
           }
           if(row>2.97)occupied.push(z)
           zsum+=row*z
           weight+=row
         }
         if(!route){
            const width=weight/360
            spans.push([width,weight>42?zsum/weight:NaN,occupied[0]??NaN,occupied.at(-1)??NaN])
         }
       }
       function summarize(a){
         if(!a.length)return 0
         const mean=a.reduce((s,n)=>s+n,0)/a.length
         return Math.sqrt(a.reduce((s,n)=>s+(n-mean)**2,0)/a.length)
       }
       const sigma=[0,1,2,3].map(i=>+summarize(spans.map(s=>s[i]).filter(Number.isFinite)).toFixed(4))
       let longest=0,len=0,min=Infinity,max=0,limited=0
       for(const [width] of spans){
         len=width>.57?len+1:0
         longest=Math.max(longest,len)
         min=Math.min(min,width)
         max=Math.max(max,width)
         if(width<.3)limited++
       }
       const frac=(x,y)=>+(x/Math.max(y,1)).toFixed(4)
       return {opening,hotHit,intersect,drain,slot:frac(slot,drain),ice:frac(ice,base),
        bare:frac(bare,base),sigma,min:+min.toFixed(3),max:+max.toFixed(3),
        longest:longest/10,patchy:limited/10}
     }
     for(const [x,y,key] of [[30.65,54.4,'full'],[34,43.49,'fore']])
       result[key]={before:stats(before,x,y),after:stats(after,x,y)}
   }
   records.push(result)
   for(const [label,pixel] of [['Existing melt',before],['Revised bank and scuff',after]]){
     const art=ctx.createImageData(W,H)
     for(let j=0;j<H;j++)for(let i=0;i<W;i++){
       const k=(j*W+i)*4,m=((H-j-1)*W+i)*4
       const shade=.52+.48*pixel.mix[k+2]/255
       for(let t=0;t<3;t++)art.data[m+t]=pixel.ink[k+t]*shade
       art.data[m+3]=255
     }
     ctx.fillStyle='#f0eee9';ctx.font='15px sans-serif'
     ctx.fillText(name+'    /    '+label+'    /    Frost 298    ·    deferred albedo, uniform incident light',16,top+20)
     ctx.putImageData(art,(photos.width-W)/2,top+29)
     top+=H+29
   }
 }
 const scale=Math.tan(lens.fov/2)/lens.height
 scene('Cinema 362',1360,336,[...right,0,...up,0,...front.map(f=>-f),0,from[0]-a,from[1]-ground,from[2]-b,1],
      [1360*scale,336*scale,0,1-lens.height/336])
 scene('Plan',1440,384,[-c,0,s,0,s,0,c,0,0,1,0,0,-42.5*c+10.9*s,10,42.5*s+10.9*c,1],[1.2,.32,0,0])
 return {records,plate:photos.toDataURL('image/jpeg',.967).split(',')[1]}
},{rows,roofs,w,faces,from,at,lens,old,deposit:packDeposit(deposits.snow),soak:soakShader,hot:heatedFloorKind})
console.log({id,triangles:faces.length/9,heated,roofs,records})
writeFileSync('rime-corridor.jpg',Buffer.from(plate,'base64'))
writeFileSync('rime-corridor.json',JSON.stringify(records,null,2))
for(const r of records){
  assert.ok(r.cold>18000&&r.warm>18000)
  assert.equal(r.warmChange+r.otherClimate+r.high,0)
}
const {full,fore}=records[1]
console.log(JSON.stringify({full,fore},null,2))
assert.ok(full.after.opening>250000&&full.after.intersect>20000&&!full.after.hotHit)
assert.ok(full.after.drain>2000&&full.after.slot>.15,'insufficient exposed drain')
assert.ok(full.after.ice>.215&&full.after.bare>.34,'loss of snow or tile')
for(const [key,r] of Object.entries({full,fore})){
  const movement=q=>q.sigma[1]+(q.sigma[2]+q.sigma[3])*.5
  assert.ok(movement(r.after)>movement(r.before)*1.22,'little change in bank profile '+key)
}
console.log('Cold cell cover and two protected walks pass')
}finally{await browser.close()}
