// Hosted optical replay. A ray cuts across an exact front corner, an
// outside silhouette, a roof, the road and a blocked lease in one draw.
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
import {bench,save} from './chromeShelf.mjs'

const {streetFacing}=await library('roadlights/streetscape.ts')
const {carVarnish}=await library('roadlights/varnish.ts')
const header=`
precision highp float;
precision highp int;
in vec2 vUV;
uniform vec4 urbanNight;
uniform vec3 datum;
uniform float turn,side,roughness,slide,mode;
out vec4 result;
const float skyMips=4.,skyGain=2.9;
const vec3 sunward=vec3(.91,.36,-.20);
uniform vec3 sunLight;
vec3 skyward(vec3 d,float level){return mix(vec3(.149,.201,.271),vec3(.0035,.005,.008),urbanNight.x)*(.89+.11*d.y);}
`
const coat=carVarnish.replace('normalOf(texelFetch(surfaceNormal,p,0))','vec3(0.,1.,0.)')
  .replace('float fine=clearWidth(N,rough);','float fine=rough;')
  .replace('ivec2(full)','ivec2(1)')
const fragment=header+streetFacing+coat+`
void main(){
  int row=int(gl_FragCoord.y);
  float x=(vUV.x-.5)*4.+slide;
  vec3 point=vec3(14.68+x,1.27,14.68);
  if(row==1)point.x+=14.8;
  if(row==2)point=vec3(18.90,14.+x,14.68);
  if(row==3)point=vec3(18.90,-3.6+x,14.68);
  if(row==4)point=vec3(18.90,1.27,14.68);
  if(row==5)point=vec3(1.80,1.27,14.68);
  float c=cos(turn),s=sin(turn);
  vec2 d=mat2(c,-s,s,c)*vec2(point.x*side,point.z);
  vec3 dir=normalize(vec3(d.x,point.y,d.y));
  float limit=row==4?length(point)-.65+x:row==6?7.:92.;
  if(mode<.5){
    vec3 axis;float t;
    result=reflectedWall(datum,dir,roughness,limit,axis,t);return;
  }
  if(mode<1.5){result=streetElevation(datum,dir,roughness,limit);return;}
  vec3 V=normalize(vec3(-.48*side,.65,-.31));
  vec3 N=normalize(V+dir);
  vec3 light=mix(vec3(.009,.023,.062),vec3(.003,.006,.009),urbanNight.x);
  vec3 incoming=mix(vec3(.49,.55,.74),vec3(.022,.024,.038),urbanNight.x);
  vec3 reflected=vec3(.06);
  airFilm(datum-.014*N,N,V,max(.001,dot(N,V)),roughness,.17,3.54,limit,
    1.,vec3(.011,.021,.085),light,incoming,reflected);
  result=vec4(light+incoming*reflected,1.);
}`
// Disable just the inner edge correction. The complete six-argument raw
// survey and its shared aperture code are checked separately at both ends.
const prior=fragment.replace('if(inset.x<shoulder.x&&wall.x*transverse<0.)','if(false)')
assert.notEqual(prior,fragment)
function inspect({fragment,prior}){
 const {program,draw,colour,pixels,picture}=lab
 const old=program(prior),later=program(fragment),W=401,H=7,T=colour(W,H)
 const frames=[],images={}
 const blockFrame=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
 let sampled=0,external=0,leaks=0,moved=0,off=0
 for(const turn of [0,-.47,.88])for(const side of [-1,1])
 for(const night of [0,1])for(const roughness of [.116,.158,.233]){
   const x=-4988.75,z=870.125,h=314.5,c=Math.cos(turn),s=Math.sin(turn)
   const box=[x+(14.68+7.4)*side*c+(14.68+11.2)*s,z-(14.68+7.4)*side*s+(14.68+11.2)*c,c,s,7.4,11.2,h-14,h+14]
   const values={turn,side,roughness,datum:[x,h,z],blockField:[1,0,.81],
     blockFrame,railCount:0,urbanNight:[night,0,0,0],blockRow:box,
     sunLight:night?[0,0,0]:[3.09,2.98,2.72]}
   const replay=(p,mode,slide=0)=>pixels(draw(p,T,{},{...values,mode,slide}))
   const U=replay(old,0),V=replay(later,0),A=replay(old,1),B=replay(later,1)
   const C=replay(old,2),D=replay(later,2),E=replay(later,2,.006)
   let dark=1,min=1,peakA=0,peakB=0,energyA=0,energyB=0,shift=0
   for(let i=0;i<A.length;i+=4){
     const y=Math.floor(i/(4*W)),x=(i/4)%W
     for(let k=i;k<i+4;k++){
       if(!Number.isFinite(B[k]+D[k]))throw Error('bad pixel '+k)
       if(U[k]!==V[k])throw Error('changed glass '+[y,x])
       if(y!==0)off=Math.max(off,Math.abs(B[k]-A[k]),Math.abs(D[k]-C[k]))
     }
     if(y){external++;if((y===5||y===6)&&B[i+3]!==0)leaks++;continue}
     sampled++
     min=Math.min(min,B[i+3]);dark=Math.min(dark,A[i+3])
     if(B[i+3]!==A[i+3])moved++
     if(x&&Math.abs(x-200)<11){
       for(let k=i;k<i+3;k++){
         peakA=Math.max(peakA,Math.abs(C[k]-C[k-4]))
         peakB=Math.max(peakB,Math.abs(D[k]-D[k-4]))
         shift=Math.max(shift,Math.abs(E[k]-D[k]))
         energyA+=C[k]
         energyB+=D[k]
       }
     }
   }
   frames.push({turn,side,night,roughness,dark,min,peakA,peakB,shift,energyA,energyB})
   if(!turn&&side===-1&&roughness===.158){
     const w=W*2,h=H*46,out=new Uint8Array(w*h*4)
     for(let y=0;y<h;y++)for(let x=0;x<w;x++){
       const i=4*(Math.floor(y/46)*W+(x%W)),j=4*(y*w+x),r=x<W?C:D
       for(let k=0;k<3;k++){
         const value=r[i+k]*(night?39:5)
         out[j+k]=y%46>1?Math.round(255*Math.sqrt(value/(1+value))):4
       }
       out[j+3]=255
     }
     images[night?'night':'day']=picture(w,h,out)
   }
 }
 return {sampled,external,moved,leaks,off,frames,images}
}
const report=await bench(page=>page.evaluate(inspect,{fragment,prior}))
save('arrisFit',report)
const {frames,images,...counts}=report
console.log(counts)
console.table(frames)
assert(counts.external>80000&&counts.moved>1500)
assert(counts.off===0&&counts.leaks===0,'exposed edge or blocked path')
assert(frames.every(r=>r.dark<.001&&r.min>.999&&r.peakB<.004&&r.shift<.003),'corner transfer')
assert(frames.filter(r=>!r.night).every(r=>r.energyB<r.energyA*.735),'residual sky flare')
