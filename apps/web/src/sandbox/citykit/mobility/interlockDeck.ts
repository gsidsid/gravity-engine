import type { V } from '../../vessel/geometry'
import type { StationBox } from '../../simulation/sites'
import { type Arm, type Gate, type Hand, entrance, joint, shoulder, sill } from './interlock.ts'

export type Course={ fraction:number, width:number, reach:number }
export const toe=12.25
export const head=66
export const railHeight=2.062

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

// Continue the ring's plane through the edge. Project the measured
// longitudinal grade of the kerb onto A1's X axis, interpolating the
// two station gradients where the turn straddles a chord break.
function across({edge}:Arm,z:number){
  let i=1
  while(i+1<edge.length&&edge[i][2]<z)i++
  function slope(j:number){
    const l=edge[Math.max(0,j-1)],r=edge[Math.min(edge.length-1,j+1)]
    const x=r[0]-l[0],v=r[2]-l[2]
    return (r[1]-l[1])*x/(x*x+v*v)
  }
  const t=(z-edge[i-1][2])/(edge[i][2]-edge[i-1][2])
  return (1-t)*slope(i-1)+t*slope(i)
}

export function coursePoint(a:Arm,row:Course,q:number,up=0,edge=0):V{
  const {fraction:f,width,reach}=row
  const side=Math.sign(q)
  const z=Math.abs(q)<=toe?q:side*(toe+(Math.abs(q)-toe)*(width-toe)/(shoulder-toe))
  const [x,y]=joint(a,z)
  const root=Math.max(0,1-f/.36),run=a.s*reach-x
  return [x+run*f+a.s*edge*root,
    (1-f)*(1-f)*(y*(1+2*f)+across(a,z)*run*f)+up,z+side*edge*(1-.74*root)]
}

// Include every transverse splice in the asphalt mesh, even if it falls
// within a painted line. Otherwise its edge cuts across the ring chord.
export function seamCuts(arm:Arm){
  return arm.edge.slice(1,-1).map(([, ,z])=>Math.abs(z)<=toe?z:
    Math.sign(z)*(toe+(Math.abs(z)-toe)*(shoulder-toe)/(entrance-toe)))
}

// Carry the transverse joints through the full flare even on a distant
// span. Otherwise a long deck triangle shortcuts the outside wheel path.
export function trafficCuts(a:Arm,tracks:boolean){
  const half=[0,.079,.246,7.116,7.284,toe,12.54,12.74,13,13.24,13.52,shoulder]
  for(const c of [4.5,9.9])for(const v of [-.867,.867]){
    if(tracks)half.push(c+v-.237,c+v+.237)
    else half.push(c+v)
  }
  const all=half.flatMap(p=>[-p,p]).concat(seamCuts(a)).sort((l,r)=>l-r)
  return all.filter((x,i)=>!i||x-all[i-1]>1e-6)
}

function shape(gate:Gate,x:number,z:number,u:number,v:number,low:number,high:number,
  dx=1,dz=0):{box:StationBox}{
  const {dx:c,dz:s}=gate
  return {box:[gate.x+c*x-s*z,gate.z+s*x+c*z,u,v,gate.y+low,high-low,c*dx-s*dz,-s*dx-c*dz]}
}

// Widths are local to the P1 frame. A sloping surface uses short boxes
// across its width, keeping the tall outer rail out of the turning lane.
export function* apronBoxes(gate:Gate,climate=0){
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
          Math.min(y,h)-1.47,Math.max(y,h)+railHeight,(p-x)/length,(q-z)/length)
      }
    }
    yield shape(gate,arm.s*64,0,29.99,12.97,-10.4,-1.38)
    // All direction plates register against the same plane. The
    // different brackets and enclosed roofs have independent bounds.
    const socket=(x:number,z:number,w:number,h:number,lo:number,hi:number)=>
      shape(gate,x*arm.s,z*arm.s,w,h,lo,hi)
    yield socket(head,0,1.67,15.97,6.4,10.64)
    if(climate===2){
      yield socket(63.937,0,.921,15.943,10.322,13.181)
      yield socket(79.137,0,14.802,16.38,8.872,15.44)
      for(const s of [-1,1])yield socket(78.89,s*15.476,15.058,1.66,.281,12.91)
    }else if(climate===1){
      yield socket(head,0,1.61,15.83,10.31,13.59)
      for(const s of [-1,1]){
        yield socket(head-1.974,s*14.823,1.052,1.019,8.328,13.463)
        yield socket(head,s*15.181,2.107,1.57,.334,13.561)
        yield socket(83.921,s*9.1,9.45,6.49,8.46,11.81)
        for(const u of [78.123,89.243])yield socket(u,s*14.826,1.277,1.093,.431,10.819)
      }
    }else{
      yield socket(head-2.19,14.803,.917,.731,1.646,11.156)
      yield socket(head-.855,-14.803,.95,.727,6.594,11.073)
      yield socket(head,14.847,2.179,1.262,.311,18.491)
      // Cut the cable envelope back above the opposite kerb, leaving
      // the triangular opening over the light steel end support.
      for(let j=0;j<6;j++)yield socket(head,-12.5+j*5,.935,2.69,9.41,11.31+j*1.242)
    }
    for(const s of [-1,1]){
      yield shape(gate,arm.s*head,s*14.864,1.391,.894,-1.52,8.81)
      const [x,y,z]=coursePoint(arm,rows[4],s*shoulder,0,.928)
      yield shape(gate,x,z,.956,.956,y-.67,y+6.85)
    }
  }
}
