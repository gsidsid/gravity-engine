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
