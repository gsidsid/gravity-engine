import type { V } from '../../vessel/geometry'
import type { StationBox } from '../../simulation/sites'
import { type Arm, type Gate, type Hand, entrance, joint, shoulder, sill } from './interlock.ts'

export type Course={ fraction:number, width:number, reach:number }
export const toe=12.25
export const head=66

// The corner splays leave the two central lanes at a constant gauge.
// First close the wide turning shoulder, then ease the crossfall down
// to the level bay. An expansion joint separates the flat last course.
export function courses(arm:Arm):Course[] {
  const reach=Math.max(50,Math.max(...arm.edge.map(p=>Math.abs(p[0])))+20)
  return [[0,entrance],[.074,19.533],[.167,16.22],[.273,14.28],
    [.362,shoulder],[.45,shoulder],[.464,shoulder],[.631,shoulder],
    [.754,shoulder],[.877,shoulder],[1,shoulder]].map(([fraction,width])=>
      ({fraction,width,reach})).concat([{fraction:1,width:shoulder,reach:sill}])
}

export function coursePoint(a:Arm,row:Course,q:number,up=0,edge=0):V{
  const {fraction:f,width,reach}=row
  const side=Math.sign(q)
  const z=Math.abs(q)<=toe?q:side*(toe+(Math.abs(q)-toe)*(width-toe)/(shoulder-toe))
  const [x,y]=joint(a,z)
  const root=Math.max(0,1-f/.36)
  return [x+(a.s*reach-x)*f+a.s*edge*root,
    y*(1-f)*(1-f)*(1+2*f)+up,z+side*edge*(1-.74*root)]
}

// Include every transverse splice in the asphalt mesh, even if it falls
// within a painted line. Otherwise its edge cuts across the ring chord.
export function seamCuts(arm:Arm){
  return arm.edge.slice(1,-1).map(([, ,z])=>Math.abs(z)<=toe?z:
    Math.sign(z)*(toe+(Math.abs(z)-toe)*(shoulder-toe)/(entrance-toe)))
}

function shape(gate:Gate,x:number,z:number,u:number,v:number,low:number,high:number,
  dx=1,dz=0):{box:StationBox}{
  const {dx:c,dz:s}=gate
  return {box:[gate.x+c*x-s*z,gate.z+s*x+c*z,u,v,gate.y+low,high-low,c*dx-s*dz,-s*dx-c*dz]}
}

// Widths are local to the P1 frame. A sloping surface uses short boxes
// across its width, keeping the tall outer rail out of the turning lane.
export function* apronBoxes(gate:Gate){
  const widths=[-shoulder,-toe,-9,-6,-3,0,3,6,9,toe,shoulder]
  for(const arm of gate.arms){
    const rows=courses(arm)
    for(let i=1;i<rows.length;i++){
      const l=rows[i-1],r=rows[i]
      for(let k=1;k<widths.length;k++){
        const q=[widths[k-1],widths[k]]
        const points=q.flatMap(z=>[coursePoint(arm,l,z),coursePoint(arm,r,z)])
        const X=points.map(p=>p[0]),Y=points.map(p=>p[1]),Z=points.map(p=>p[2])
        const a=Math.min(...X),b=Math.max(...X),u=Math.min(...Z),v=Math.max(...Z)
        yield shape(gate,(a+b)*.5,(u+v)*.5,(b-a)*.5,(v-u)*.5,Math.min(...Y)-1.74,Math.max(...Y))
      }
      for(const s of [-1,1] as Hand[]){
        const [x,y,z]=coursePoint(arm,l,s*shoulder,0,.917)
        const [p,h,q]=coursePoint(arm,r,s*shoulder,0,.917)
        const length=Math.hypot(p-x,q-z)
        yield shape(gate,(x+p)*.5,(z+q)*.5,length*.5,.938,
          Math.min(y,h)-1.47,Math.max(y,h)+1.521,(p-x)/length,(q-z)/length)
      }
    }
    yield shape(gate,arm.s*64,0,29.99,12.97,-10.4,-1.41)
    yield shape(gate,arm.s*head,0,1.67,15.97,6.4,10.64)
    for(const s of [-1,1]){
      yield shape(gate,arm.s*head,s*14.864,1.391,.894,-1.52,8.81)
      const [x,y,z]=coursePoint(arm,rows[4],s*shoulder,0,.928)
      yield shape(gate,x,z,.956,.956,y-.67,y+6.85)
    }
  }
}
