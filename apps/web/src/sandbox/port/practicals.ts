import { Matrix, Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Lamp } from './kit'
import type { Flux } from './irradiance'

// The coarse illumination volume describes distant sky and spill. At a
// threshold the spacing between sources can be centimetres. Rank the local
// fittings by projected influence and shade those lights at fragment scale.
// Negative signal modes denote shielded downward task lights.
export const sockets=6
export type LocalLamp={lamp:Lamp,strength:number}
export type PracticalLight={eye:V,lights:LocalLamp[]}
const cell=44
const address=(x:number,z:number)=>Math.floor(x/cell)+2048*Math.floor(z/cell)
export function practicals(field:Flux,root:TransformNode,fixed:Lamp[],moving:Lamp[]){
  const grid=new Map<number,LocalLamp[]>()
  const tracked=moving.map(lamp=>({lamp,strength:0}))
  for(const lamp of fixed){
    const [x,,z]=lamp.at
    const id=address(x,z)
    const list=grid.get(id)??[]
    list.push({lamp,strength:0})
    grid.set(id,list)
  }
  const eye=V.Zero(), inv=Matrix.Identity()
  const lights:LocalLamp[]=[]
  const nearest:LocalLamp[]=[]
  field.local={lights,eye}
  function consider(source:LocalLamp){
    const {at:[u,y,v],size,mode=0}=source.lamp
    const dx=u-eye.x,dy=y-eye.y,dz=v-eye.z
    const d2=dx*dx+dy*dy+dz*dz
    if(d2>cell*cell)return
    const lamp=mode<0?size*2.22:Math.min(5,size)*.86
    const rank=(1-d2/(cell*cell))**2*(lamp*lamp)/(d2+lamp*lamp)
    if(nearest.length>sockets && rank<=nearest[sockets].strength)return
    let k=nearest.length
    while(k&&rank>nearest[k-1].strength)k--
    source.strength=rank
    nearest.splice(k,0,source)
    if(nearest.length>sockets+1)nearest.length=sockets+1
  }
  return ()=>{
    const camera=root.getScene().activeCamera
    if(!camera)return
    root.getWorldMatrix().invertToRef(inv)
    V.TransformCoordinatesToRef(camera.globalPosition,inv,eye)
    lights.length=nearest.length=0
    if(eye.y>830||eye.y< -205||Math.abs(eye.x)>4980||Math.abs(eye.z)>4980)return
    const center=address(eye.x,eye.z)
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const list=grid.get(center+2048*j+i)
      if(list)for(const light of list)consider(light)
    }
    for(const light of tracked)consider(light)
    const cutoff=nearest[sockets]?.strength??0
    for(let i=0;i<Math.min(sockets,nearest.length);i++){
      const source=nearest[i],score=source.strength
      source.strength=Math.min(1,Math.max(0,(score-cutoff)/(.003+.21*cutoff)))
      lights.push(source)
    }
  }
}
export const lampUniforms=Array.from({length:sockets},(_,j)=>['lampBase'+j,'lampPower'+j]).flat()
export const reflector=String.raw`
  vec3 fitting(vec3 xyz,vec3 n,vec3 v,vec4 source,vec4 lamp,vec3 albedo,float shine){
    vec3 d=source.xyz-xyz;
    float b=max(.001,dot(d,d));
    float radius=source.w;
    if(radius<=.001||b>radius*radius*30.)return vec3(0.);
    vec3 l=d*inversesqrt(b);
    float cone=lamp.w<0.?smoothstep(-.25,.56,l.y):1.;
    float falloff=1./(1.+b/(radius*radius));
    float atten=falloff*(1.-smoothstep(.6,1.,b/(radius*radius*30.)))*cone;
    float matte=max(0.,dot(n,l));
    float ndh=max(0.,dot(n,normalize(l+v)));
    float broad=pow(ndh,13.);
    float tight=pow(ndh,149.);
    float view=1.-abs(dot(n,v));
    float fresnel=.073+.927*view*view*view*view;
    vec3 diffuse=(.162+.89*matte)*albedo;
    vec3 reflected=vec3((.138*broad+.356*tight)*shine*(.359+1.8*fresnel));
    return lamp.rgb*atten*(diffuse+reflected);
  }
`
export const illuminate=String.raw`
  {
    vec3 d=apronEye.xyz-siteP;
    if(dot(d,d)<6400.&&apronEye.w>.5){
      vec3 eye=normalize(d);
      vec3 n=normalize(siteN);
      vec3 coating=baseColor.rgb;
      float shine=.49;
      #ifdef PORT_FACE
        if(fitted.z>=64.){
          shine=clamp(1.37-fitted.w,.14,1.19);
          if(fitted.z>=80.||abs(fitted.z-70.)<.1)coating*=.041;
        }else if(fitted.z==3.||fitted.z==11.||fitted.z==18.||fitted.z==19.){
          coating*=.14;
          shine=1.075;
        }
      #endif
      vec3 spill=vec3(0.);
      ${Array.from({length:sockets},(_,i)=>'spill+=fitting(siteP,n,eye,lampBase'+i+',lampPower'+i+',coating,shine);').join('\n')}
      color.rgb+=spill*(1.-smoothstep(42.,80.,length(d)))/(1.+.54*spill);
    }
  }
`
