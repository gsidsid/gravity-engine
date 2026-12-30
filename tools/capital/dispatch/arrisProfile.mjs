// Hosted WebGL2. Compare optical replacement of the traced sample with
// a frozen forge32 survey. Same rays, occlusion limits and clearcoat.
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
import {bench,save} from './chromeShelf.mjs'
const {reflectionSurvey,streetFacing}=await library('roadlights/streetscape.ts')
const {carVarnish}=await library('roadlights/varnish.ts')
const {throughFragment}=await library('mobility/motor/transmission.ts')
assert(streetFacing.includes(reflectionSurvey)&&throughFragment.includes(reflectionSurvey))
assert(!/texture|sampler|texelFetch/.test(reflectionSurvey),'unexpected sampler')
const prior=String.raw`
uniform vec3 blockField; // count, curvature, oxidation
uniform vec4 blockRow[28];
// Box integral over a repeating cut-out. Wrapping the footprint (rather
// than just its centre) keeps a distant mullion from shimmering as the
// observer passes a column. Position and radius are in bays.
float outerCut(float at,float radius,float halfWidth){
  vec2 q=at+halfWidth+vec2(-radius,radius);
  vec2 area=2.*halfWidth*floor(q)+min(fract(q),vec2(2.*halfWidth));
  return max(0.,(area.y-area.x)*(.5/radius));
}
// Three independent channels per occupied suite. Use its address on
// the surveyed wall, never the wall's distance-sorted uniform index.
vec3 suiteLamp(vec2 room){
  vec3 h=fract(room.xyx*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yzx+33.33);
  return fract((h.xxy+h.yzz)*h.zyx);
}
vec4 reflectedWall(vec3 survey,vec3 ray,float rough,float limit,out vec3 normal,out float nearest){
  normal=vec3(0.);
  nearest=min(123.,limit+.65);
  if(blockField.x<.5)return vec4(0.);
  vec4 wall=vec4(0.);
  vec2 frontage=vec2(0.);
  for(int j=0;j<14;j++){
    if(float(j)>=blockField.x)break;
    vec4 axis=blockRow[j*2],box=blockRow[j*2+1];
    vec2 dx=vec2(axis.z,-axis.w),dz=axis.wz;
    vec2 offset=survey.xz-axis.xy;
    vec3 local=vec3(dot(offset,dx),survey.y,dot(offset,dz));
    vec3 along=vec3(dot(ray.xz,dx),ray.y,dot(ray.xz,dz));
    vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),along))/max(abs(along),vec3(.00001));
    vec3 l=(vec3(-box.x,box.z,-box.y)-local)*inv;
    vec3 h=(vec3(box.x,box.w,box.y)-local)*inv;
    vec3 lo=min(l,h),hi=max(l,h);
    float t=max(lo.x,max(lo.z,lo.y)),exitM=min(hi.x,min(hi.y,hi.z));
    if(t<.32||t>=nearest||exitM<t||t==lo.y)continue;
    // Do not reflect a tower underneath the road through its deck.
    vec3 q=local+along*t;
    if(q.y<survey.y-3.6)continue;
    bool side=lo.x>lo.z;
    vec2 outward=side?-dx*sign(along.x):-dz*sign(along.z);
    normal=vec3(outward.x,0.,outward.y);
    nearest=t;
    frontage=axis.xy;
    wall=vec4(side?q.z:q.x,q.y-box.z,side?box.y:box.x,box.w-box.z);
  }
  if(wall.w==0.)return vec4(0.);
  // The aperture shares a floor datum across the elevation. Choose a
  // whole number of bays so neither corner cuts through an open window.
  float variety=fract(dot(wall.zw,vec2(.1307,.053)));
  vec2 span=vec2(2.*wall.z,wall.w);
  vec2 cells=max(vec2(1.),floor(span*vec2(.284+.056*variety,.245)+.5));
  vec2 rate=cells/span;
  vec2 bay=vec2(wall.x+wall.z,wall.y)*rate;
  float cosine=max(.012,-dot(normal,ray));
  float fade=(1.-smoothstep(88.,123.,nearest))*smoothstep(.012,.18,cosine);
  // Reflect the finite clearcoat lobe onto each axis of the wall. A
  // shallow hit spreads horizontally along a street, a high one across
  // storeys. A broad lobe sees only the area-average, including the
  // reduced power of work lights behind the blinds.
  vec2 slope=vec2(dot(ray.xz,normal.zx*vec2(1.,-1.)),ray.y)/cosine;
  vec2 radius=(.052+.60*rough*rough*nearest)*rate*sqrt(1.+slope*slope);
  float height=.269+.064*variety;
  float mean=.844*2.*height;
  // Conditional mean behind one open pane, integrating both the cove
  // and its blind over occupied and unoccupied rooms.
  const float roomMean=.166;
  if(min(radius.x,radius.y)>=.5)return vec4(mean,roomMean,variety,fade);
  vec2 r=min(vec2(.5),radius);
  vec2 f=fract(bay);
  // Variable split between the vent leaf and fixed light. Form a
  // single aperture so a full-width footprint sees the proper area.
  float post=.355+.273*variety;
  float opening=outerCut(f.x-.5,r.x,.438)-outerCut(f.x-post,r.x,.016);
  float paneCut=outerCut(f.y-.545,r.y,height);
  float glass=clamp(opening*paneCut,0.,1.);

#ifdef STREET_COAT_PASS
  // Opaque glass and varnish share the HDR exposure. In broad daylight
  // avoid the suite hash and the two filtered ceiling cuts entirely.
  // The separate transparent pass uses its own twilight exposure.
  if(urbanNight.x<=0.)return vec4(glass,0.,variety,fade);
#endif
  float spread=max(r.x,r.y);
  float pane=roomMean;
  if(spread<.47&&glass>.002){
    // Rooms occupy two to four bays under a common lighting circuit.
    // Higher spandrels screen the fittings on the floor above. Under
    // the lintel only a short length of the recessed light is visible.
    float row=floor(bay.y);
    float width=2.+floor(3.*fract(.421*row+variety));
    vec2 suite=vec2(floor(bay.x/width),row);
    vec3 lamp=suiteLamp(suite+floor(frontage+.5));
    float on=smoothstep(.14,.52,lamp.x);
    float rail=.708+.067*lamp.z;
    float arc=outerCut(f.y-rail,r.y,.024)*outerCut(f.x-.5,r.x,.342);
    float bounce=.062+.24*smoothstep(.215,.734,f.y)+.089*lamp.z;
    float shade=.836-.478*lamp.y*lamp.y;
    float visibleBand=1.-.64*smoothstep(shade-r.y,shade+r.y,f.y);
    float room=.033+on*(.65+.43*lamp.z)*visibleBand*(bounce+.635*arc);
    // Blend only where the footprint reaches a neighbouring suite.
    // A mullion inside a dark room must not create a luminous edge.
    float along=bay.x-width*suite.x;
    vec2 border=vec2(min(along,width-along),min(f.y,1.-f.y));
    // Fade over the entire projected radius, including at the sill.
    // Shrinking it by frame width leaves an impulse as a slot closes.
    vec2 edge=smoothstep(vec2(0.),r,border);
    float visible=edge.x*edge.y*smoothstep(.002,.25,glass);
    pane=mix(pane,room,visible*(1.-smoothstep(.097,.47,spread)));
  }
  return vec4(glass,pane,variety,fade);
}
`
const shader=`
precision highp float;
precision highp int;
in vec2 vUV;
uniform vec4 urbanNight;
uniform vec3 datum;
uniform vec2 rotation;
uniform float roughness,sweep,heel,mode;
out vec4 result;
const float skyMips=4.,skyGain=2.9;
const vec3 sunward=vec3(-.415,.413,-.81);
uniform vec3 sunLight;
vec3 skyward(vec3 d,float level){return mix(vec3(.149,.201,.271),vec3(.0035,.005,.008),urbanNight.x)*(.89+.11*d.y);}
`+streetFacing+`
vec3 outgoing(){return normalize(vec3(.22,.759,-1.));}
`+carVarnish.replace('normalOf(texelFetch(surfaceNormal,p,0))','vec3(0.,1.,0.)')
.replace('float fine=clearWidth(N,rough);','float fine=rough;')
.replace('ivec2(full)','ivec2(1)')+`
void main(){
  float s=(vUV.x-.5)*sweep+heel;
  int row=int(vUV.y*6.);
  vec3 start=datum;
  vec3 local=vec3(-2.,-1.1,24.);
  if(row==0)local.x=14.-s;
  if(row==1)local.x=-14.+s;
  if(row==2)local.y=28.-13.-s;
  if(row==3){start.y-=11.45;local.y=s-1.55;}
  if(row==4)local.y=-3.6+s;
  float t=length(local);
  float stop=row==5?t-.65+s:92.;
  vec2 xy=mat2(rotation.x,-rotation.y,rotation.y,rotation.x)*local.xz;
  vec3 r=normalize(vec3(xy.x,local.y,xy.y));
  if(mode<.5){
    vec3 axis;float d;
    result=reflectedWall(start,r,roughness,stop,axis,d);return;
  }
  if(mode<1.5){result=streetElevation(start,r,roughness,stop);return;}
  vec3 V=outgoing();
  vec3 N=normalize(V+r);
  float nv=max(.001,dot(N,V));
  vec3 light=mix(vec3(.017,.043,.071),vec3(.005,.009,.013),urbanNight.x);
  vec3 arrival=mix(vec3(.42,.51,.65),vec3(.022,.024,.038),urbanNight.x);
  vec3 f=vec3(.071);
  airFilm(start-.014*N,N,V,nv,roughness,.17,4.39,stop,1.,vec3(.037,.063,.083),light,arrival,f);
  result=vec4(light+arrival*f,1.);
}`
const original=shader.replace(reflectionSurvey,prior)
 .replace('reflectedWall(survey,dir,rough,limit,normal,nearest,authority,corner);','reflectedWall(survey,dir,rough,limit,normal,nearest);')
 .replace('data.w*authority*','data.w*')
function replay({shader,original}){
 const {program,draw,colour,pixels,picture}=lab
 const current=program(shader),old=program(original)
 const W=512,H=48,T=colour(W,H),matrix=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
 const rows=[],images={}
 let exact=0,miss=0,off=0,moved=0,leak=0,originDrift=0
 const sample=(p,{mode,angle,dark,rough,heel=0,swap=false})=>{
   const x=-4988.75,z=870.125,b=361.5,c=Math.cos(angle),s=Math.sin(angle)
   const box=[x+31*s,z+31*c,c,s,14,7,b,b+28]
   const hide=[x+23*s,z+23*c,c,s,4,2,b+34,b+39]
   return pixels(draw(p,T,{},{
     mode,roughness:rough,rotation:[c,s],datum:[x,b+13,z],sweep:7.4,heel,
     blockField:[2,0,.81],blockRow:swap?hide.concat(box):box.concat(hide),
     blockFrame:matrix,railCount:0,urbanNight:[dark,0,0,0],
     sunLight:dark?[0,0,0]:[3.09,2.98,2.72]
   }))
 }
 const close=(x,y)=>Math.abs(x-y)
 for(const angle of [0,-.47,.88])for(const dark of [0,1])for(const rough of [.106,.164,.235]){
   const setup={angle,dark,rough},a=sample(old,{...setup,mode:0}),b=sample(current,{...setup,mode:0})
   const before=sample(old,{...setup,mode:1}),now=sample(current,{...setup,mode:1})
   const reverse=sample(current,{...setup,mode:1,swap:true})
   const slide=sample(current,{...setup,mode:1,heel:.012})
   const A=sample(old,{...setup,mode:2}),B=sample(current,{...setup,mode:2})
   let raw=0,oldPeak=0,peak=0,firstLight=0,currentLight=0,fringe=0
   for(let i=0;i<a.length;i+=4){
     const x=(i/4)%W,y=Math.floor((i/4)/W)
     for(let k=i;k<i+4;k++){
       if(!Number.isFinite(now[k]+B[k]+b[k]))throw Error('bad output '+k)
       raw=Math.max(raw,close(a[k],b[k]))
       originDrift=Math.max(originDrift,close(reverse[k],now[k]))
     }
     const prev=before[i+3],q=now[i+3]
     if(prev<.0001){
       miss++
       leak=Math.max(leak,q)
       for(let k=i;k<i+3;k++)off=Math.max(off,close(A[k],B[k]))
     }else if(x>=W-1){
       exact++
       for(let k=i;k<i+4;k++)off=Math.max(off,close(A[k],B[k]),close(before[k],now[k]))
     }
     if(q>prev+1e-6)throw Error('gained visibility at '+[x,y])
     if(q>.001&&q<.999)fringe++
     if(x){
       oldPeak=Math.max(oldPeak,close(prev,before[i-1]))
       peak=Math.max(peak,close(q,now[i-1]))
       const step=Math.max(close(prev,before[i-1]),close(q,now[i-1]))
       if(step>.001){
         for(let k=i;k<i+3;k++){
          firstLight=Math.max(firstLight,close(A[k],A[k-4]))
          currentLight=Math.max(currentLight,close(B[k],B[k-4]))
         }
       }
     }
     moved=Math.max(moved,close(q,slide[i+3]))
   }
   rows.push({...setup,raw,fringe,oldPeak,peak,firstLight,currentLight})
   if(!angle&&rough===.164){
     const scale=7,width=2*W,height=H*scale
     const out=new Uint8Array(width*height*4)
     for(let y=0;y<height;y++)for(let x=0;x<width;x++){
       const before=x<W,q=before?A:B
       const j=(Math.floor(y/scale)*W+x%W)*4,k=(y*width+x)*4
       for(let c=0;c<3;c++){
        const v=q[j+c]*(dark?31:5)
        out[k+c]=y%(8*scale)<1?15:Math.min(255,Math.round(255*Math.sqrt(v/(1.+v))))
       }
       out[k+3]=255
     }
     images[dark?'night':'day']=picture(width,height,out)
   }
 }
 return {rows,images,exact,miss,leak,originDrift,off,moved}
}
const report=await bench(page=>page.evaluate(replay,{shader,original}))
save('arrisProfile',report)
const {images,...metrics}=report
console.table(report.rows)
console.log('controls',JSON.stringify({...metrics,rows:undefined}))
for(const r of report.rows){
 assert(r.raw===0,'survey modified')
 assert(r.oldPeak>.95&&r.peak<.105&&r.fringe>580,'step response '+[r.angle,r.dark,r.rough,r.peak,r.fringe])
}
assert(report.exact>600&&report.miss>10000&&report.off===0,'lost painted plate')
assert(report.leak===0&&report.originDrift<1e-5,'occlusion or row order')
assert(report.moved<.083,'camera shift')
