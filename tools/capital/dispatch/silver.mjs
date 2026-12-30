// Replay street-scale bodywork from the measured seven G buffer attachments.
import {library} from '../terrace/load.mjs'
import {bench,readFrame,save} from './chromeShelf.mjs'
import assert from 'node:assert/strict'
const {shadeShader}=await library('../light/passes.ts')
const {camera,response}=await library('../light/glsl.ts')
const {carVarnish}=await library('roadlights/varnish.ts')
const {streetFacing}=await library('roadlights/streetscape.ts')
const extract=signature=>{
 const i=shadeShader.indexOf(signature)
 assert.ok(i>=0,signature)
 return shadeShader.slice(i,shadeShader.indexOf('}',i)+1)
}
const sky=extract('const float skyGain=').replace('textureLod(sky,d*vec3(1.,-1.,-1.),max(0.,level)).rgb','textureLod(horizon,vec2(atan(d.x,d.z)*.15915494309,asin(clamp(d.y,-1.,1.))*.31830988618)+.5,0.).rgb')
const src=`precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 vUV;
out vec4 result;
uniform vec3 sunward,sunLight;
uniform vec4 urbanNight;
uniform vec2 streetLens,full,offset;
uniform float shown,skyMips,view,limit;
uniform sampler2D horizon,incident,returned,ns,pigment,mirrorTex;
`+camera+response+sky+streetFacing+extract('vec3 lobe(vec3 f0')+carVarnish.replace('normalOf(texelFetch(surfaceNormal,p,0))','texelFetch(ns,p,0).xyz')+`
void main(){
 ivec2 q=ivec2(gl_FragCoord.xy);
 vec4 inc=texelFetch(incident,q,0),ret=texelFetch(returned,q,0);
 vec4 n=texelFetch(ns,q,0);
 float rough=inc.w,depth=ret.w;
 vec4 pig=texelFetch(pigment,q,0),m=texelFetch(mirrorTex,q,0);
 vec3 albedo=pig.rgb;float metal=pig.a;
 vec3 col=inc.rgb+ret.rgb;
 result=vec4(col,0.);
 if(n.w!=249.||depth<=0.||depth>29.||streetLens.x<=.01)return;
 vec3 P=worldAt((gl_FragCoord.xy+offset)/full,depth),V=normalize(observer[3].xyz-P);
 vec3 N=normalize(n.xyz);
 float nv=clamp(dot(N,V),.02,1.);
 vec3 f0=mix(vec3(.04),albedo,metal);
 float edge=mix(1.,.2,smoothstep(.35,.85,rough)*(1.-metal));
 vec3 mirrored=min(lobe(f0,rough,nv),max(f0,vec3(edge)));
 vec3 light=inc.rgb;
 if(view>4.5){
  vec3 H=normalize(V+sunward);float nl=max(0.,dot(N,sunward)),vh=clamp(dot(V,H),0.,1.);
  float nh=clamp(dot(N,H),0.,1.),a2=max(.000022,pow(rough,4.));
  float dd=nh*nh*(a2-1.)+1.;
  float D=a2/(3.14159*dd*dd);
  float G=.5/max(1e-4,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  vec3 F=f0+max(vec3(0.),vec3(edge)-f0)*pow(max(0.,1.-vh),5.);
  vec3 source=sunLight*nl*(min(60.,D*G)*F);
  if(view<5.5)result=vec4(inc.rgb,rough);
  else if(view<6.5)result=vec4(ret.rgb,metal);
  else if(view<7.5)result=vec4(source,nh);
  else if(view<8.5)result=vec4(albedo,nl);
  else result=vec4(N*.5+.5,nv);
  return;
 }
 float ao=m.a;
 vec3 control=light+m.rgb*mirrored*mix(1.,ao,.8);
 vec4 loc=streetElevation(P+.014*N,reflect(-V,N),clearWidth(N,rough),limit);
 if(view<.5){result.a=1.;return;}
 if(view<1.5){result=vec4(control,loc.a);return;}
 if(view<2.5){
   vec3 incoming=m.rgb;
   airFilm(P,N,V,nv,rough,metal,depth,limit,streetLens.x,albedo,light,incoming,mirrored);
   vec3 varied=light+incoming*mirrored*mix(1.,ao,.8);
   result=vec4(max(vec3(0.),col+(varied-control)),loc.a);
   return;
 }
 if(view<3.5){result=vec4(loc.rgb*loc.a,loc.a);return;}
 result=vec4(m.rgb,nv);
}`
const root=process.argv[2]
for(const name of process.argv.slice(3)){
 const buffer=readFrame(root,name,'buffers')
 if(!buffer)throw Error('missing '+name)
 const {shade,reflect,rect,size,frame,horizon}=buffer
 console.log(name,frame,rect,size,'sky',!!horizon,shade.streetLens,reflect.blockField,'rails',reflect.railCount,'shown',shade.shown,reflect.error||'')
 const result=await bench(async page=>page.evaluate(({buffer,src})=>{
  const {gl,program,draw,colour,pixels,picture}=globalThis.lab
  const {rect:[sx,sy,w,h],size:[fw,fh],source:[W,H],type,horizon,reflect,shade}=buffer
  const p=program(src),t=colour(w,h)
  const raw=k=>colour(w,h,{bytes:buffer[k],linear:false,type})
  const inputs={incident:raw('incident'),returned:raw('returned'),ns:raw('normal'),pigment:raw('pigment'),mirrorTex:raw('mirror'),
    horizon:horizon?colour(512,256,{type,bytes:horizon,wrap:true}):colour(1,1)}
  const replay=(view,limit=130)=>pixels(draw(p,t,inputs,{...reflect,...shade,skyMips:horizon?reflect.skyMips:0,full:[fw,fh],offset:[sx,sy],view,limit}))
  const a=replay(0),b=replay(1),c=replay(2),d=replay(3),e=replay(4)
  const direct=replay(5),reflected=replay(6),solar=replay(7),pig=replay(8),normal=replay(9)
  const lum=(x,i)=>.2126*x[i]+.7152*x[i+1]+.0722*x[i+2]
  const rnd=n=>+n.toFixed(7)
  let peak=0,mae=0,count=0,outsiders=0,visible=0,changed=0
  for(let i=0;i<a.length;i+=4){
    if(!(Number.isFinite(c[i])&&Number.isFinite(c[i+1])&&Number.isFinite(c[i+2])))throw Error('nonfinite '+i)
    let delta=Math.abs(lum(a,i)-lum(b,i)),v=Math.abs(lum(a,i)-lum(c,i))
    if(a[i+3]){
      peak=Math.max(peak,delta);mae+=delta;count++
      if(c[i+3]>.01)visible++
      if(v>.000001)changed++
    }else if(v>0)outsiders++
  }
  const details={sun:shade.sunward,energy:shade.sunLight,orientation:reflect.blockFrame.slice(12),field:Array.from({length:reflect.blockField[0]},(_,i)=>reflect.blockRow.slice(8*i+6,8*i+8).map(x=>+x.toFixed(2))),peak:rnd(peak),err:rnd(mae/Math.max(count,1)),count,visible,changed,outsiders}
  const regions={}
  for(const [id,u,v,ww,hh] of [...buffer.regions,['rail',523,494,46,20],['front',290,477,28,17],['unused',681,392,76,23],['wipe',544,448,57,22],['door',678,439,84,18],['dry',800,488,80,19]]){
    const x=Math.round(u*fw/W)-sx,y=fh-Math.round((v+hh)*fh/H)-sy,r=x+Math.round(ww*fw/W),z=y+Math.round(hh*fh/H)
    const offsets=[]
    for(let j=Math.max(0,y);j<Math.min(h,z);j++)for(let k=Math.max(0,x);k<Math.min(w,r);k++){
     const i=4*(j*w+k)
     if(a[i+3]>0.)offsets.push(i)
    }
    if(!offsets.length)continue
    const n=offsets.length
    const avg=fn=>rnd(offsets.reduce((t,i)=>t+fn(i),0)/n)
    function stats(tex){
      const mean=avg(i=>lum(tex,i))
      const spread=rnd(Math.sqrt(avg(i=>(lum(tex,i)-mean)**2)))
      const step=avg(i=>i% (w*4)>0&&a[i-1]?Math.abs(lum(tex,i)-lum(tex,i-4)):0)
      const line=avg(i=>i%(w*4)>=16&&a[i-13]?Math.abs(lum(tex,i)-lum(tex,i-16)):0)
      return [mean,spread,step,line]
    }
    regions[id]={n,seen:stats(a)[0],direct:stats(direct)[0],return:stats(reflected)[0],solar:stats(solar)[0],rough:avg(i=>direct[i+3]),metal:avg(i=>reflected[i+3]),nh:avg(i=>solar[i+3]),albedo:stats(pig)[0],ny:avg(i=>2*normal[i+1]-1)}
  }
  function jpg(tex,exposure,dim=false){
    const bytes=new Uint8ClampedArray(w*h*4)
    for(let i=0;i<bytes.length;i+=4){
      for(let j=0;j<3;j++){
        const x=Math.max(0,tex[i+j])*exposure*(dim&&!a[i+3]?.05:1)
        bytes[i+j]=255*(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14))**(1/2.2)
      }
      bytes[i+3]=255
    }
    return picture(w,h,bytes)
  }
  const strength=1.03
  return {details,regions,images:{direct:jpg(direct,1.03,true),reflect:jpg(reflected,3.1,true),sun:jpg(solar,1.03,true),pig:jpg(pig,1.3,true),normal:jpg(normal,.71,true)}}
 },{buffer,src}))
 save('silver-'+name,result)
 console.log(result.details)
 for(const [k,v] of Object.entries(result.regions))console.log(k,JSON.stringify(v))
 assert.ok(result.details.err<.001&&result.details.outsiders===0)
}
