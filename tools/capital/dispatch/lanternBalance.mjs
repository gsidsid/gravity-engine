// Exposure stability and dark-suite edges. Each band samples a complete
// elevation by area. All lengths in local survey metres. No game launch.
import {library} from '../terrace/load.mjs'
import {bench,save} from './chromeShelf.mjs'
import assert from 'node:assert/strict'
const {reflectionSurvey,streetFacing}=await library('roadlights/streetscape.ts')
const {throughFragment}=await library('mobility/motor/transmission.ts')
assert(streetFacing.includes(reflectionSurvey)&&throughFragment.includes(reflectionSurvey))
assert(streetFacing.includes('#define STREET_COAT_PASS'))
assert(!throughFragment.includes('#define STREET_COAT_PASS'))
// Immutable first-pass projection, kerbbright1809.
const control=String.raw`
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
  if(min(radius.x,radius.y)>=.5)return vec4(mean,.184,variety,fade);
  vec2 r=min(vec2(.5),radius);
  vec2 f=fract(bay);
  // Variable split between the vent leaf and fixed light. Form a
  // single aperture so a full-width footprint sees the proper area.
  float post=.355+.273*variety;
  float opening=outerCut(f.x-.5,r.x,.438)-outerCut(f.x-post,r.x,.016);
  float paneCut=outerCut(f.y-.545,r.y,height);
  float glass=clamp(opening*paneCut,0.,1.);

  float spread=max(r.x,r.y);
  float pane=.184;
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
    // A sample straddling two suites must cross-fade, never swap
    // hashes midway across the frame. The exterior bands stay visible.
    vec2 edge=smoothstep(vec2(0.),r,min(f,1.-f));
    pane=mix(pane,room,edge.x*edge.y*(1.-smoothstep(.097,.47,spread)));
  }
  return vec4(glass,pane,variety,fade);
}
`
const source=(shader,paint)=>`precision highp float;
precision highp int;
in vec2 vUV;
uniform vec3 origin;
uniform vec2 sizeM;
uniform vec4 urbanNight;
out vec4 wallProbe;
`+(paint?'#define STREET_COAT_PASS\n':'')+shader+`
void main(){
  float row=floor(vUV.y*6.);
  float d=row==0.?12.:row==1.?20.:row==2.?36.:row==3.?80.:row==4.?34.:18.;
  float rough=row==0.?.106:row==1.?.169:row==2.?.201:row==3.?.335:row==4.?.166:.174;
  vec3 ray=row==4.?normalize(vec3(.92,.17,.286)):vec3(0.,0.,1.);
  vec2 q=vec2(vUV.x,fract(vUV.y*6.));
  if(row==5.){
    // Every suite has at least two bays. Probe the centre and both
    // sides of the first *internal* post. Below the high cove cutoff,
    // their interior contributions should be the same behind the frame.
    float look=fract(dot(vec2(.5*sizeM.x,sizeM.y),vec2(.1307,.053)));
    vec2 count=floor(sizeM*vec2(.284+.056*look,.245)+.5);
    q=vec2(1.+.19*(floor(q.x*3.)-1.),floor(q.y*count.y)+.433)/count;
  }
  vec3 target=origin+vec3((q.x-.5)*sizeM.x,q.y*sizeM.y,-8.);
  vec3 axis;
  float hit;
  vec4 wall=reflectedWall(target-ray*d,ray,rough,124.,axis,hit);
  wallProbe=vec4(wall.xy,wall.x*wall.y,wall.w);
}`
function grade({base,paint,film}){
 const {program,draw,pixels,colour,discard}=globalThis.lab
 const w=240,h=144,n=w*h,out=colour(w,h*6)
 const first=program(base),current=program(paint),clear=program(film)
 const rows=Array.from({length:5},()=>({old:0,now:0,glass:0,samples:0}))
 let originDrift=0,nightDrift=0,dayLeak=0,dayGlass=0,suiteFirst=0,suiteNow=0,checks=0,dayWork=0
 const cases=[]
 for(let i=0;i<12;i++){
   const x=-3625+i*284,y=338+i*3,z=1586-i*357
   const width=[33.25,44.875,55.25,65.65,72.96,91.24][i%6],height=[25.67,41.3,55.2,73.41,96.5][i%5]
   const sample=(p,dark=1)=>pixels(draw(p,out,{},{
    blockField:[1,0,.39],blockRow:[x,z,1,0,width*.5,8,y,y+height],
    sizeM:[width,height],origin:[x,y,z],urbanNight:[dark,0,0,0]
   }))
   const a=sample(first),b=sample(current)
   const f=i<3?sample(clear,0):null,day=i<3?sample(current,0):null
   const byBand=[]
   for(let l=0;l<5;l++){
     const entry=rows[l]
     let s=0,r=0
     for(let p=l*n;p<(l+1)*n;p++){
       const k=4*p
       if(!(a[k+3]===1&&b[k+3]===1&&b[k+2]>=0&&Number.isFinite(b[k+2])))throw Error('broken wall '+[i,l,p])
       originDrift=Math.max(originDrift,Math.abs(a[k]-b[k]))
       if(day){
         nightDrift=Math.max(nightDrift,Math.abs(b[k+2]-f[k+2]))
         dayGlass=Math.max(dayGlass,Math.abs(b[k]-day[k]))
         if(l===0){
           dayLeak=Math.max(dayLeak,day[k+1]);dayWork+=f[k+2]
         }
       }
       s+=a[k+2];r+=b[k+2];entry.glass+=b[k]
     }
     byBand.push(r/n)
     entry.old+=s;entry.now+=r;entry.samples+=n
   }
   for(let q=0;q<h;q++){
     const k=(5*n+q*w+w/2)*4
     for(const j of [k-4*w/3,k+4*w/3]){
       if(!(b[k]>.12&&b[j]>.12))throw Error('blind sample behind opaque post')
       suiteFirst+=Math.abs(a[k+1]-a[j+1]);suiteNow+=Math.abs(b[k+1]-b[j+1]);checks++
     }
   }
   cases.push({width,height,byBand})
 }
 discard(out)
 for(const q of rows){q.old/=q.samples;q.now/=q.samples;q.glass/=q.samples}
 return {rows,originDrift,nightDrift,dayLeak,dayWork,dayGlass,suiteFirst:suiteFirst/checks,suiteNow:suiteNow/checks,checks,cases}
}
const result=await bench(page=>page.evaluate(grade,{base:source(control,true),paint:source(reflectionSurvey,true),film:source(reflectionSurvey,false)}))
save('lanternBalance',result)
const {cases,...summary}=result
console.log(JSON.stringify(summary,null,2))
const {rows}=result,diff=k=>Math.abs(rows[3][k]-rows[0][k])
assert(diff('now')<.012&&diff('now')<diff('old'),'broad response drift')
assert(result.suiteFirst>.03&&result.suiteNow<.002,'internal post leak')
assert(result.originDrift===0&&result.dayGlass===0,'changed wall coverage')
assert(result.nightDrift===0&&result.dayLeak===0&&result.dayWork>100,'exposure selection')
