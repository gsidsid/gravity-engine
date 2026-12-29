import type { Shell } from '../../vessel/geometry'

// Retain the physical dimensions of the dominant diffuser over a piece
// of metalware. The sign of the irradiance chart supplies colour and
// its magnitude already includes the bench, baffles and wash curtain.
// This second record gives a strip a moving reflection as the eye passes.
type Lens = { x:number, y:number, z:number, half:number, power:number }
const step=16, shift=8, side=512
const stride=(v:number)=>step*(shift+v)

// Explicit stock has priority over the default substance hint in U.
// Only reuse those hints when V is blank. Preserve every artwork UV. A channel
// holds a metric offset inside a 16 m cell. Its cell number records the
// elevation (4 mm) or half-length (8 mm) shared by a whole surface.
// A negative V beyond all charts and U > 120 identify the pair. Keep
// measuring the offsets in metres so interpolation across a panel is exact.
export function lineSource(t:Shell,first:number,lamps:readonly Lens[]){
  if(!lamps.length)return
  const {pos,uv,finish}=t.content(),idx=t.idx
  // Shell appends a connective band as one run of indices, including
  // the seam triangle on a turned part. Never switch source on a face.
  for(let k=idx.length-3;k>=0&&idx[k]>=first;){
    let i=Math.min(idx[k],idx[k+1],idx[k+2])
    let end=Math.max(idx[k],idx[k+1],idx[k+2])+1
    k-=3
    while(k>=0&&Math.max(idx[k],idx[k+1],idx[k+2])>=i){
      i=Math.min(i,idx[k],idx[k+1],idx[k+2])
      end=Math.max(end,idx[k]+1,idx[k+1]+1,idx[k+2]+1)
      k-=3
    }
    if(i<first)break
    let x=0,y=0,z=0,blank=true
    for(let j=i;j<end;j++){
      const stock=finish[2*j+1]
      if((stock!==64&&stock!==65&&stock!==66&&stock!==69&&stock!==72)||
         uv[2*j]>-1||uv[2*j+1]!==-1){blank=false;break}
      x+=pos[3*j];y+=pos[3*j+1];z+=pos[3*j+2]
    }
    if(!blank)continue
    x/=end-i;y/=end-i;z/=end-i
    let best=.021,light:Lens|undefined
    for(const p of lamps){
      const a=Math.max(0,Math.abs(p.x-x)-p.half),b=p.y-y,c=p.z-z
      if(b<=.024||p.half<=0||p.half>=4||p.y>6)continue
      const value=p.power/(.17+a*a+b*b+c*c)
      if(value>best){best=value;light=p}
    }
    if(!light)continue
    for(let j=i;j<end;j++)
      if(Math.max(Math.abs(light.x-pos[3*j]),Math.abs(light.z-pos[3*j+2]))>7.75)blank=false
    if(!blank)continue
    const u=stride(Math.round(250*light.y))
    const v=-stride(Math.round(125*light.half))
    for(let j=i;j<end;j++){
      uv[2*j]=u+light.x-pos[3*j]
      uv[2*j+1]=v+light.z-pos[3*j+2]
    }
  }
}

// turn() runs after all of the fit-out, before instancing the building.
// Rotate both the offset and the long axis of the lamp with the shell.
export function turnLine(uv:number[],k:number,c:number,s:number){
  const u=uv[k],v=uv[k+1]
  if(v>=-120||u<=120)return
  const a=step*Math.round(u/step),b=step*Math.round(v/step)
  uv[k]=a+c*(u-a)+s*(v-b)
  uv[k+1]=b-s*(u-a)+c*(v-b)+(s===0?0:(b<=-stride(side)?1:-1)*side*step)
}

export const lineReflection=String.raw`
float fixtureRay=0.;
#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(MOTOR_TRACTION) && !defined(CITY_SHAPES)
  {
    // Derivatives have to be evaluated before branching on a chart.
    vec3 alongX=dFdx(vPositionW),alongY=dFdy(vPositionW);
    if(vDiffuseUV.y< -120.&&vDiffuseUV.x>120.&&abs(fitted.x+2.)<.01&&
       abs(fitted.y)>.075&&kindOut<1.5&&dot(wn,vNormalW)>0.){
      vec2 cell=floor(vDiffuseUV/16.+.5);
      vec2 delta=vDiffuseUV-16.*cell;
      vec3 src=vec3(delta.x,(cell.x-8.)*.004-lumenP.y,delta.y);
      float halfSpan=mod(-cell.y-8.,512.)*.008;
      // Work in the surface's metric frame. Pick the longer projected
      // tangent at a grazing edge. Both frames share a handedness.
      vec3 ax=alongX-wn*dot(wn,alongX),ay=alongY-wn*dot(wn,alongY);
      bool useX=dot(ax,ax)>dot(ay,ay);
      vec3 tw=useX?ax:ay,tm=useX?dpx:dpy;
      tm-=n*dot(tm,n);
      if(src.y>.018&&halfSpan>.001&&min(dot(tm,tm),dot(tw,tw))>1.e-15){
        tm=normalize(tm);tw=normalize(tw);
        mat3 toWorld=mat3(tw,cross(wn,tw),wn)*transpose(mat3(tm,cross(n,tm),n));
        vec3 axis=toWorld[cell.y< -519.5?2:0];
        vec3 here=toWorld*src;
        // Use the nearest part of the actual strip for contact
        // shadows. Unlike its reflection it stays fixed as the eye
        // turns. Bound the trace to the front of the light itself.
        vec3 lamp=here-axis*clamp(dot(here,axis),-halfSpan,halfSpan);
        float reach=length(lamp);
        if(reach>.101&&dot(N,lamp)>.08*reach){
          vec3 o=lamp/dot(abs(lamp),vec3(1.));
          vec2 key=o.z>=0.?o.xy:(1.-abs(o.yx))*vec2(o.x>=0.?1.:-1.,o.y>=0.?1.:-1.);
          vec2 code=clamp(floor((key+1.)*16.),0.,31.);
          float span=reach>.398?4.:reach>.201?2.:1.;
          fixtureRay=-span*(1.+(code.x+32.*code.y)/1024.);
        }
        vec3 sight=reflect(-viewDirectionW,N);
        // Closest approach of the reflected viewing ray and the luminous
        // segment. Clamp to the physical end returns, including in profile.
        float ra=dot(sight,axis),ha=dot(here,axis);
        float travel=max(0.,dot(sight,here-axis*ha)/max(1.e-5,1.-ra*ra));
        vec3 beam=here+axis*clamp(travel*ra-ha,-halfSpan,halfSpan);
        float d=max(.025,length(beam));
        vec3 L=beam/d;
        float nl=dot(N,L);
        if(nl>0.&&rough<.68){
          vec3 H=normalize(L+viewDirectionW);
          float nh=clamp(dot(N,H),0.,1.),vh=clamp(dot(viewDirectionW,H),0.,1.);
          float r2=rough*rough,across=.068/d,arc=dot(L,axis);
          float span=halfSpan*sqrt(max(.001,1.-arc*arc))/d;
          float width=r2*r2+.22*across*across;
          float core=width/(width+1.-nh*nh);
          // Integrate the unresolved width and length separately. The
          // return cannot exceed the radiance of the physical aperture.
          float area=across/(across+1.36*r2)*span/(span+1.36*r2);
          vec3 f=mix(vec3(.042),albedo,metal);
          f+=(1.-f)*pow(1.-vh,5.);
          vec3 tint=fitted.y<0.?vec3(1.,.704,.414):vec3(.76,.907,1.);
          float open=smoothstep(.075,.62,abs(fitted.y))*smoothstep(0.,.32,nl);
          float shield=smoothstep(.025,.38,src.y/d)*(.32+.68*ao);
          glow+=tint*f*(4.1*shield*open*area*core*core);
        }
      }
    }
  }
#endif
`
