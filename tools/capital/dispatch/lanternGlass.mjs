// Hosted only. Replays the same surveyed elevation through the old and new
// falling-back paint/varnish and transparent passes. All comparisons linear
// in the target space of the respective pass. No game or asset baking.
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
import {bench,save} from './chromeShelf.mjs'

const {reflectionSurvey,streetFacing}=await library('roadlights/streetscape.ts')
const {carVarnish}=await library('roadlights/varnish.ts')
const {throughFragment}=await library('mobility/motor/transmission.ts')
assert(throughFragment.includes(reflectionSurvey)&&streetFacing.includes(reflectionSurvey))
assert(!/texture|sampler|texelFetch/.test(reflectionSurvey),'unexpected projection texture read')
// Frozen garden31 fallback. Keep the current intersection code in both
// versions so we compare just the style, energy and filter of the projection.
const end=reflectionSurvey.indexOf('  // The aperture shares')
assert(end>0)
const legacy=reflectionSurvey.slice(0,end).replace('vec4 reflectedWall(',`float windowInterval(float p,float width,float blur){
  return 1.-smoothstep(max(.0,width-blur),width+blur,abs(fract(p)-.5));
}
vec4 reflectedWall(`)+`
  float footprint=.025+.47*rough*rough*nearest;
  float pitch=wall.w/max(1.,floor(wall.w*.245+.5));
  vec2 bay=vec2((wall.x+wall.z)/3.26,wall.y/pitch);
  float variety=fract(dot(wall.zw,vec2(.1307,.053)));
  float a=windowInterval(bay.x,.419,footprint*.24);
  float b=windowInterval(bay.y-.047,.25+.085*variety,footprint/pitch);
  float glass=mix(a*b,.42+.13*variety,smoothstep(.42,1.98,footprint));
  float lit=fract(dot(floor(bay),vec2(.31137,.6951))+variety);
  float pane=mix(smoothstep(.527,.77,lit),.36,smoothstep(.32,1.31,footprint));
  float fade=(1.-smoothstep(88.,123.,nearest))*smoothstep(.012,.18,-dot(normal,ray));
  return vec4(glass,pane,variety,fade);
}
`
const film=throughFragment.replace(reflectionSurvey,'').replaceAll('varying ','')
 .replace('void main()', 'void transmitted()').replace('gl_FragColor','pixel')
const coat=carVarnish.replace('normalOf(texelFetch(surfaceNormal,p,0))','panelNormal((vec2(p)+.5)/full)')
const src=`precision highp float;
precision highp int;
uniform vec2 full,slide;
uniform float depthM,kind,roughness,swing,cutoff;
uniform vec3 datum,origin;
uniform vec4 urbanNight;
uniform vec3 sunward,sunLight;
in vec2 vUV;
out vec4 pixel;
const float skyMips=4.,skyGain=2.9;
vec3 skyward(vec3 d,float level){return mix(vec3(.149,.201,.271),vec3(.0035,.005,.008),urbanNight.x)*(.89+.11*d.y);}
vec3 outgoing(){return normalize(vec3(.12,.316,-1.));}
vec3 lampDir(vec2 q){
  q=q*2.-1.;
  return normalize(vec3(q.x*24.+swing,.63+(1.+q.y)*10.+q.x*.95,depthM));
}
vec3 panelNormal(vec2 q){return normalize(outgoing()+lampDir(q));}
`+streetFacing+film+coat+`
void main(){
  vec3 pos=datum+vec3(slide.x,slide.y,0.);
  vec3 ray=lampDir(vUV);
  if(kind<.5){
    // 20 x 12 old full bays, 32 px per bay, orthographic along the
    // local normal. Equal sampling area on both projections.
    pos+=vec3((vUV.x-.5)*65.2,vUV.y*48.-1.4,0.);
    vec3 axis;
    float d;
    vec4 wall=reflectedWall(pos,vec3(0.,0.,1.),roughness,cutoff,axis,d);
    pixel=vec4(wall.x*wall.y,wall.x,wall.y,wall.w);
  }else if(kind<1.5){
    pixel=streetElevation(pos-origin,ray,roughness,cutoff);
  }else if(kind<2.5){
    vec3 N=panelNormal(vUV),V=outgoing();
    float nv=max(.001,dot(N,V));
    vec3 light=mix(vec3(.043,.068,.106),vec3(.0051,.009,.013),urbanNight.x);
    vec3 incoming=mix(vec3(.16,.21,.25),vec3(.012,.023,.028),urbanNight.x);
    vec3 mirrored=vec3(.052+.53*pow(max(0.,1.-nv),5.));
    airFilm(pos-origin,N,V,nv,roughness,.156,4.12,cutoff,1.,vec3(.087,.148,.2),light,incoming,mirrored);
    pixel=vec4(light+incoming*mirrored,1.);
  }else{
    look=outgoing()*4.12; facing=panelNormal(vUV); site=pos;
    pane=vec2(2.02,.02)+vUV*.96;
    transmitted();
  }
}`

function inspect({code,old}){
 const {colour,pixels,draw,program,picture,discard}=globalThis.lab
 const modern=program(code),base=program(old)
 const w=640,h=384,panel=colour(w,h)
 const id=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
 const diagnostics={},images={}
 function sample(shader,kind,{depth=15,rough=.106,dark=1,swing=0,bank=0,slide=[0,0],rebase=0,stop=123,reverse=false}={}){
  const x=-3128-79*bank,y=360,z=712+355*bank
  const sun=dark?[0,-.8,.6]:[0,.8,-.6]
  const wall=[x,z+depth+8,1,0,32.6,8,y,y+48]
  const other=[x,z+depth+82,1,0,34.6,8,y,y+48]
  const origin=[rebase,0,-rebase]
  const m=id.slice()
  m[12]=origin[0];m[14]=origin[2]
  const v={full:[w,h],datum:[x,y+1.4,z],slide,origin,view:id,world:id,blockFrame:m,
    blockField:[2,0,.39],blockRow:reverse?other.concat(wall):wall.concat(other),railCount:0,
    sun,sunward:sun,sunLight:dark?[0,0,0]:[3,2.915,2.7],urbanNight:[dark,0,0,0],
    depthM:depth,roughness:rough,kind,swing,cutoff:stop}
  const a=pixels(draw(shader,panel,{},v))
  for(let i=0;i<a.length;i++)if(!Number.isFinite(a[i])||a[i]<0||a[i]>1.2)throw Error('bad response '+[kind,i,a[i]])
  return a
 }
 const check=(v,why,data)=>{if(!v)throw Error(why+' '+JSON.stringify(data))}
 function difference(a,b){
  let max=0,err=0,alpha=0
  for(let i=0;i<a.length;i+=4){
   const d=Math.max(Math.abs(b[i]-a[i]),Math.abs(b[i+1]-a[i+1]),Math.abs(b[i+2]-a[i+2]))
   if(d>max)max=d
   err+=d
   alpha=Math.max(alpha,Math.abs(b[i+3]-a[i+3]))
  }
  return {max,avg:err/(w*h),alpha}
 }
 function stats(a){
  let avg=0,power=0,high=0,visible=0,peak=0,active=0,broad=0,meanGlass=0
  const fields=Array(20*12).fill(0)
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
   const v=a[k]
   avg+=v;power+=v*v;peak=Math.max(v,peak)
   meanGlass+=a[k+1]
   if(a[k+3]>.98)visible++
   if(v>.61)high++
   if(v>.047)active++
   if(x&&y&&v>.41&&Math.abs(v-a[k-4])<.004&&Math.abs(v-a[k-4*w])<.004)broad++
   fields[(x>>5)+20*(y>>5)]+=v/1024
  }
  avg/=w*h
  let covariance=0,left=0,right=0
  for(let y=0;y<11;y++)for(let x=0;x<19;x++){
   const u=fields[x+20*y]-avg,v=fields[x+20*y+21]-avg
   covariance+=u*v;left+=u*u;right+=v*v
  }
  return {avg,sigma:Math.sqrt(Math.max(0,power/(w*h)-avg*avg)),peak,visible,glass:meanGlass/(w*h),
   bright:high/(w*h),active:active/(w*h),broad:broad/(w*h),diagonal:covariance/Math.max(1e-9,Math.sqrt(left*right))}
 }
 function plate(key,a,b,boost,mask=false){
  const out=new Uint8Array(2*w*h*4)
  for(const [n,data] of [a,b].entries()){
   for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
    const o=4*(n*w+x+2*w*y)
    for(let c=0;c<3;c++){
     const v=boost*data[k+(mask?0:c)]
     out[o+c]=Math.round(255*Math.sqrt(v/(1+v)))
    }
    out[o+3]=255
   }
  }
  images[key]=picture(w*2,h,out)
 }
 const before=sample(base,0),after=sample(modern,0)
 diagnostics.old=stats(before)
 diagnostics.new=stats(after)
 plate('projection',before,after,2.8,true)
 const test=diagnostics.new,control=diagnostics.old
 check(test.visible===w*h&&control.visible===w*h,'missed wall',diagnostics)
 check(control.diagonal>.9&&Math.abs(test.diagonal)<.45,'periodic diagonal retained',diagnostics)
 check(test.broad<control.broad*.22&&test.bright<control.bright*.48,'flat light blocks',diagnostics)
 check(test.active>.22&&test.avg>.046&&test.avg<control.avg&&test.peak>.36,'missing return',diagnostics)
 check(Math.abs(control.glass-test.glass)<.05,'changed daytime coverage',diagnostics)
 const far=stats(sample(modern,0,{depth:80,rough:.35}))
 diagnostics.far=far
 check(far.sigma<.001&&Math.abs(far.avg-test.avg)<.049,'unresolved at distance',far)
 const slide=difference(after,sample(modern,0,{slide:[.008,-.009]}))
 diagnostics.shift=slide
 check(slide.avg<.022&&slide.max<.155,'shimmer',slide)
 const independence=difference(after,sample(modern,0,{bank:1}))
 diagnostics.nextBlock=independence.avg
 check(independence.avg>.034,'same tenants repeated',independence)
 const names=['wall','paint','film']
 for(const dark of [0,1])for(const kind of [1,2,3]){
  const k=names[kind-1]+(dark?'-night':'-sun')
  const options={rough:kind===1?.106:.157,dark}
  const a=sample(base,kind,options),b=sample(modern,kind,options)
  const order=difference(b,sample(modern,kind,{...options,reverse:true}))
  const origin=difference(b,sample(modern,kind,{...options,rebase:256}))
  const d=difference(a,b)
  diagnostics[k]={...d,reorder:order.max,origin:origin.max}
  check(d.alpha===0&&d.avg>.00005&&order.max<.00002&&origin.max<.004,'lost coverage or misregistered projection '+k,diagnostics[k])
  plate(k,a,b,(dark?[7,18,8]:[2,4,3])[kind-1])
 }
 const grazing=sample(modern,1,{swing:19,rough:.212})
 const occluded=sample(modern,1,{stop:12})
 let hidden=0,hits=0
 for(let i=3;i<occluded.length;i+=4){hidden+=occluded[i];if(grazing[i]>.95)hits++}
 diagnostics.grazing={hidden,hits}
 check(hidden===0&&hits>w*h*.5,'failed depth or angle',diagnostics.grazing)
 discard(panel)
 return {images,diagnostics}
}
const result=await bench(page=>page.evaluate(inspect,{code:src,old:src.replace(reflectionSurvey,legacy)}))
console.log('left garden31 / right projection update',JSON.stringify(result.diagnostics,null,2))
save('lanternGlass',result)
