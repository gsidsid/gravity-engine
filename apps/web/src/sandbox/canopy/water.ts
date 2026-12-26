import {clamp} from '../simulation/frames.ts'
import type {Exposure} from './weather.ts'

export type Drop={x:number;y:number;r:number;vx:number;vy:number;phase:number}
export const width=1280,height=720
export function noise(seed:number){
  let bits=seed>>>0
  return ()=>{
    bits=(Math.imul(1664525,bits)+1013904223)>>>0
    return bits/0x100000000
  }
}
const stride=16
const cols=Math.ceil(width/stride)+2
const rows=Math.ceil(height/stride)+2

// Millimetre-scale caps pin to the coating until gravity or aerodynamic
// shear wins. Adjacent beads merge by volume and leave pinpricks behind.
// A uniform bin index avoids an all-pairs pass over the glass.
export function beadField(){
  const beads:Drop[]=[]
  const cells=new Int32Array(cols*rows)
  let rng=noise(3741523),carry=0
  const add=(x:number,y:number,r:number)=>{
    if(beads.length<1850)beads.push({x,y,r,vx:0,vy:0,phase:6.28*rng()})
  }
  function sprinkle(count:number){
    for(let i=0;i<count;i++){
      const r=.72+Math.pow(rng(),4)*(rng()<.145?6.8:3.6)
      add(rng()*width,rng()*height,r)
    }
  }
  // Meltwater gathers where the ice draws back, then runs like rain.
  function thaw(f:Exposure,ice:(x:number,y:number)=>number){
    for(let i=Math.min(3000,f.melt*70000);i>0;i--){
      const x=rng(),y=rng(),gone=ice(x,y)-f.frost
      if(gone>-.02&&gone<f.melt+.05)add(x*width,y*height,1.2+rng()**2*5.2)
    }
  }
  function step(f:Exposure,dt:number){
    carry+=f.rain*(140+Math.min(f.speed,145)*23)*dt
    if(carry>=1){sprinkle(Math.floor(carry));carry%=1}
    const pressure=Math.min(2300,f.speed*f.speed*.024)
    const dry=Math.exp(-dt*(.045+f.evaporation*.22))
    cells.fill(-1)
    // Do not age the trail drops born during this interval twice.
    const n=beads.length
    for(let i=0;i<n;i++){
      const b=beads[i]
      const slip=clamp((b.r-.71)/4)
      const wind=pressure*slip*(.48+.5*slip)
      const run=clamp((b.r-2.7)/3.5)
      const vx=wind*((b.x/width-.5)*.82-f.slip*1.5)-f.bank*68*run
      const vy=run*78-wind*(f.flow+f.up*.47)
      const k=-Math.expm1(-dt*(10+slip*16))
      b.vx+=(vx+run*8*Math.sin(.078*b.y+b.phase)-b.vx)*k
      b.vy+=(vy-b.vy)*k
      const d=Math.hypot(b.vx,b.vy)*dt
      if(d>.5&&b.r>2.3&&rng()<Math.min(.9,d/22)){
        add(b.x,b.y,.66+.73*rng());b.r*=.977
      }
      b.x+=dt*b.vx;b.y+=dt*b.vy;b.r=b.r*dry-.15*dt
      if(b.x<0||b.x>=width||b.y<0||b.y>=height||b.r<.52){b.r=0;continue}
      const bin=1+Math.floor(b.x/stride)+(1+Math.floor(b.y/stride))*cols
      for(let j=-1;j<=1;j++)for(let a=-1;a<=1;a++){
        const other=cells[bin+j*cols+a]
        if(other<0)continue
        const q=beads[other]
        if(!q.r||(b.x-q.x)**2+(b.y-q.y)**2>.68*(b.r+q.r)**2)continue
        const m=b.r**3,v=q.r**3
        b.x=(b.x*m+q.x*v)/(m+v);b.y=(b.y*m+q.y*v)/(m+v)
        b.r=Math.min(10,Math.cbrt(m+v));q.r=0
      }
      cells[bin]=i
    }
    let j=0
    for(const b of beads)if(b.r)beads[j++]=b
    beads.length=j
  }
  function advance(f:Exposure,dt:number,start=false,ice?:(x:number,y:number)=>number){
    if(start||dt>4){
      beads.length=0;rng=noise(3741523);carry=0
      sprinkle(Math.floor(1340*f.wet))
      step(f,.01)
      return
    }
    if(ice&&f.melt>0)thaw(f,ice)
    if(!beads.length&&!f.rain)return
    const count=Math.min(48,Math.ceil(60*dt))
    for(let i=0;i<count;i++)step(f,dt/count)
  }
  return {beads,advance}
}
