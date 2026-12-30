// Hosted optical test for the second crossing of dyed paint. Test all
// forty registered pigments against the same source in linear light.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bench,save} from './chromeShelf.mjs'
import {library,root} from '../terrace/load.mjs'
const {carVarnish}=await library('roadlights/varnish.ts')
const {pigments}=await library('mobility/workshop/dyes.ts')
const {response}=await library('../light/glsl.ts')
const source=readFileSync(new URL('light/passes.ts',root),'utf8')
const split=source.match(/vec3 lobe\(vec3 f0,float rough,float nv\)\{[^}]+\}/)?.[0]
assert(split&&source.includes('mirrored=min(lobe(f0,rough,nv),max(f0,vec3(edge)));'))
const old=String.raw`
// Estimate the solid angle of the reflected pixel only on painted panels.
// Read the other two members of its quad explicitly. In a masked bodywork
// branch derivatives need not be available at a silhouette.
vec3 panelSlope(ivec2 p){
  return normalOf(texelFetch(surfaceNormal,p,0));
}
float clearWidth(vec3 n,float rough){
  ivec2 q=ivec2(gl_FragCoord.xy),last=ivec2(full)-1;
  vec3 dx=panelSlope(min(last,q^ivec2(1,0)))-n;
  vec3 dy=panelSlope(min(last,q^ivec2(0,1)))-n;
  float width=min(.147,sqrt(max(dot(dx,dx),dot(dy,dy))));
  // Reflection moves by twice the change in the unit normal. The
  // footprint used by deckImage is close to half roughness squared.
  float sigma=clamp(.77*rough,.112,.245);
  return sqrt(sigma*sigma+1.26*width);
}
void airFilm(vec3 P,vec3 N,vec3 V,float nv,float rough,float metal,
             float depth,float limit,float amount,vec3 dye,inout vec3 light,
             inout vec3 incoming,inout vec3 reflected){
  float clean=amount*smoothstep(.042,.091,metal)*(1.-smoothstep(.292,.41,metal))
             *smoothstep(.086,.126,rough)*(1.-smoothstep(.181,.348,rough))
             *(1.-smoothstep(15.,29.,depth));
  if(clean<.006||limit<.18||nv<.046)return;

  vec3 ray=reflect(-V,N);
  float fine=clearWidth(N,rough);
  vec4 local=streetElevation(P+.014*N,ray,fine,limit);
  // Preserve real fixtures in the traced image. A facade proxy can
  // only restore missing angular information on a wall or railing.
  float peak=max(incoming.r,max(incoming.g,incoming.b));
  float source=1.-smoothstep(.36,1.19,peak);
  float over=local.w*(.30+.68*source)*(1.-.55*smoothstep(.198,.423,fine));
  // Broad reflections give back some sky at the edge of a wall. The
  // narrow coat sees it too past the last handrail. Avoid counting any
  // additional source under canopies or in a garage.
  local.rgb=mix(local.rgb,incoming,.078+.17*smoothstep(.179,.342,rough));
  vec3 outer=mix(incoming,local.rgb,over);

  // Clearcoat at IOR 1.52. Remove its energy on both journeys
  // through the film. At grazing angles the old lobe already carries
  // the Fresnel edge, so apportion only its colour here.
  float f=1.-nv;
  float edge=f*f*f*f*f;
  float veneer=clean*smoothstep(.047,.22,nv);
  float resin=.0426+.9574*edge;
  float skin=min(.27,resin);
  float pass=1.-veneer*skin;
  // A fine aligned metallic flake returns a tint along the surface.
  // At near-normal incidence its pigment is seen in the lamp axis.
  // At the perimeter the transparent layer supplies a neutral line.
  float g=smoothstep(.056,.207,metal);
  float flake=(.049+.065*g)*veneer*(1.-edge);
  float ink=max(.038,max(max(dye.r,dye.g),dye.b));
  vec3 dust=mix(vec3(1.),dye/ink,.47);
  float focus=dot(N,(V+sunward)/max(.001,length(V+sunward)));
  float sun=pow(max(0.,focus),22.)*max(0.,dot(N,sunward));
  float face=mix(.824,1.022,smoothstep(.16,.992,nv));
  float coat=pass*pass;
  light*=mix(1.,face*(.87-.064*g+.25*sun),veneer*(1.-.54*urbanNight.x))*coat;
  vec3 bottom=max(vec3(0.),reflected-vec3(veneer*skin*.57))*coat;
  vec3 lobe=vec3(skin*veneer)+dust*flake;
  vec3 gain=min(vec3(1.),bottom+lobe);
  // Off-axis sky at a polished edge is already present in the
  // traced energy. Let the narrow reflection occlude that sky only
  // where the wall lies in front and the base is clean.
  vec3 energy=bottom*mix(incoming,outer,.49*veneer)+lobe*outer;
  reflected=gain;
  incoming=energy/max(gain,vec3(.00001));
}
`
const palette=[]
for(const [slot,colours] of Object.entries(pigments))for(const [index,rgb] of colours.entries()){
 const p=[16,8,0].map(n=>Math.pow(((rgb>>n)&255)/255,2.2)*.744)
 const Y=.235*p[0]+.692*p[1]+.073*p[2],u=Math.min(1,Math.max(0,(Y-.026)/.162))
 palette.push([+slot,index,...p,.091+.153*u*u*(3-2*u)])
}
assert.equal(palette.length,40)
function build(coat){
 const material=coat.replace('normalOf(texelFetch(surfaceNormal,p,0))','vec3(0.,0.,1.)')
      .replace('ivec2(full)','ivec2(1)')
 return `
 precision highp float;
 precision highp int;
 uniform vec4 paint[40],scenario,urbanNight;
 uniform vec3 sunward;
 uniform float kind,mode;
 in vec2 vUV;
 out vec4 result;
 vec4 streetElevation(vec3 world,vec3 axis,float width,float limit){
   if(kind<2.)return vec4(0.);
   float opening=smoothstep(-.44,-.36,axis.x)*(1.-smoothstep(-.12,-.09,axis.x));
   return vec4(mix(vec3(.014,.019,.031),vec3(1.97,.74,.24)*scenario.z,opening),.94);
 }
 ${split}
 ${response}
 ${material}
 void main(){
   vec4 specimen=paint[int(gl_FragCoord.y)];
   vec3 dye=specimen.rgb;
   float depth=3.07,limit=120.,rough=scenario.x,metal=specimen.w,amount=1.;
   if(mode==1.)metal=0.;
   if(mode==2.)rough=.069;
   if(mode==3.)depth=34.;
   if(mode==4.)limit=.03;
   if(mode==5.)amount=0.;
   if(mode==6.)dye=vec3(.023);
   if(mode==7.)dye=vec3(.249,.311,.644);
   if(mode==8.)metal=.79;
   if(mode==9.)rough=.42;
   float nv=clamp(vUV.x+.001*scenario.w,.02,.99999);
   vec3 N=vec3(0.,0.,1.),V=vec3(sqrt(1.-nv*nv),0.,nv);
   vec3 f0=mix(vec3(.04),dye,metal);
   vec3 light=kind==0.?vec3(0.):dye*scenario.y;
   vec3 arriving=vec3(scenario.z);
   vec3 resultGain=min(lobe(f0,rough,nv),max(f0,vec3(1.)));
   airFilm(vec3(0.),N,V,nv,rough,metal,depth,limit,amount,dye,light,arriving,resultGain);
   result=vec4(light+arriving*resultGain,luminance(light));
 }`
}
function inspect({a,b,palette}){
 const {program,draw,colour,pixels,picture}=lab
 const base=program(a),candidate=program(b),W=512,H=40,T=colour(W,H)
 const sample=(p,mode=0,kind=0,lux=1,slide=0)=>{
   const [brightness,scene]=kind===0?[0,1]:kind===1?[.348,.298]:kind===2?[.241,.653]:[.031,.043]
   const paint=palette.flatMap(entry=>entry.slice(2))
   return pixels(draw(p,T,{},{
     paint,mode,kind,scenario:[.138,brightness*lux,scene*lux,slide],
     sunward:[-.18,.56,.805],urbanNight:[kind===3?1:0,0,0,0]
   }))
 }
 const prior=sample(base),now=sample(candidate)
 let cold=0,drift=0,peakStep=0,worstShift=0,minFloor=1,raised=0,active=0,grazing=0
 const rows=[],images={}
 for(let j=0;j<H;j++){
   const [slot,finish,r,g,binder]=palette[j]
   const pigment=[r,g,binder],order=[0,1,2].sort((a,b)=>pigment[a]-pigment[b])
   const [weak,,strong]=order
   const i=(j*W+W-2)*4
   const stats=buf=>({
     weak:buf[i+weak],strong:buf[i+strong],
     signal:buf[i+strong]/Math.max(.0001,buf[i+weak])
   })
   const before=stats(prior),after=stats(now)
   const scene=.213*r+.715*g+.072*binder
   if(scene<.046&&pigment[weak]<.28*pigment[strong]&&pigment[strong]>.055){
     active++
     if(after.signal<1.18*before.signal||after.weak>before.weak*.82)throw Error('dye '+[slot,finish,after.signal,before.signal,after.weak,before.weak])
   }
   rows.push({slot,finish,scene,old:before.signal,contrast:after.signal,originalGrey:before.weak,grey:after.weak})
   for(let x=0;x<W;x++){
     const i=4*(j*W+x)
     for(let c=0;c<3;c++){
       const n=now[i+c],p=prior[i+c]
       if(!Number.isFinite(n)||n>1||n<0)throw Error('bad lobe '+[i,c,n])
       if((x+.5)/W<=.22)grazing=Math.max(grazing,Math.abs(n-p))
       if(x>W*.6){
         minFloor=Math.min(minFloor,n);raised=Math.max(raised,n-p)
         if(x)peakStep=Math.max(peakStep,Math.abs(n-now[i+c-4]))
       }
     }
   }
 }
 for(let mode=1;mode<=9;mode++){
   const before=sample(base,mode),after=sample(candidate,mode)
   for(let i=0;i<before.length;i++){
     cold++
     drift=Math.max(drift,Math.abs(before[i]-after[i]))
   }
 }
 for(const kind of [1,2,3]){
    const a=sample(base,0,kind),b=sample(candidate,0,kind),moved=sample(candidate,0,kind,1,.45)
    const width=2*W,stretch=17,height=H*stretch
    const img=new Uint8Array(width*height*4)
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
       const i=(y*W+x)*4
       if(a[i+3]!==b[i+3])throw Error('changed body irradiance')
       for(let c=0;c<3;c++){
         const change=Math.abs(moved[i+c]-b[i+c])
         if(kind===1&&x>W*.25)worstShift=Math.max(worstShift,change)
         for(let k=0;k<2;k++){
           const v=(k?b:a)[i+c]*(kind===3?14:3)
           const enc=Math.min(1,Math.max(0,v*(2.51*v+.03)/(v*(2.43*v+.59)+.14)))
           for(let q=1;q<stretch;q++){
             const j=((height-1-y*stretch-q)*width+x+k*W)*4
             img[j+c]=Math.round(255*Math.pow(enc,1/2.2));img[j+3]=255
           }
         }
       }
    }
    images['panel-'+kind]=picture(width,height,img)
 }
 return {rows,active,cold,drift,minFloor,raised,grazing,peakStep,worstShift,images}
}
const result=await bench(page=>page.evaluate(inspect,{a:build(old),b:build(carVarnish),palette}))
save('undercoat',result)
const {rows,images,...report}=result
console.log(report);console.table(rows)
assert(result.cold>700000&&result.active>=4)
assert(!result.drift&&!result.grazing&&result.minFloor>.0422&&result.raised<.0001)
assert(result.peakStep<.004&&result.worstShift<.001)
