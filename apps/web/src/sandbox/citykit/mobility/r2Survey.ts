import type { StationBox } from '../../simulation/sites'
import type { Route } from './lines'
import { pointOn } from './lines.ts'
import { coachCentres, platform } from './r2.ts'

type Row={box:StationBox}

// A second deck inside the road box needs flight contacts on all four
// outside faces, while the two passenger lanes are open inside it. Split
// at changes of grade so a long climb cannot fill the rail headroom.
export function tunnel(boxes:Row[],line:Route,
  q:{x:number,y:number,z:number,length:number,rise:number}){
  const {dx,dz}=line
  const u=q.length*.5,h=Math.abs(q.rise)*.5
  for(const s of [-1,1]){
    const z=s*(16+platform.back)*.5
    boxes.push({box:[q.x-dz*z,q.z+dx*z,u,(16-platform.back)*.5,
      q.y-h-18,20.4+2*h,dx,-dz]})
  }
  const count=Math.max(1,Math.ceil(Math.abs(q.rise)/.78))
  for(let j=0;j<count;j++){
    const t=(j+.5)/count-.5
    const x=q.x+dx*q.length*t,z=q.z+dz*q.length*t
    const b=q.y+q.rise*t-h/count,rise=2*h/count
    boxes.push({box:[x,z,u/count,platform.back,b-18,4+rise,dx,-dz]})
    boxes.push({box:[x,z,u/count,platform.back,b-6.96,9.36+rise,dx,-dz]})
  }
}

export function regionalBay(rows:Row[],line:Route,end:number){
  const sign=end?-1:1
  const [x,y,z]=pointOn(line,end*line.length)
  const dx=line.dx*sign,dz=line.dz*sign,grade=line.level[end]-y
  const {first,last,level,edge,back,rise}=platform
  function box(l:number,r:number,a:number,b:number,bottom:number,top:number){
    const i=(l+r)/2,j=(a+b)/2
    rows.push({box:[x+dx*i-dz*j,z+dz*i+dx*j,(r-l)/2,(b-a)/2,y+bottom,top-bottom,dx,-dz]})
  }
  // The backstop and road shaft stay solid. The two low corridors are
  // behind the passenger lifts, directly opposite their platform doors.
  box(-21,-6.42,-23,23,grade,16)
  box(-6.42,21,-23,23,-6.96,16)
  box(-6.42,21,-20.36,20.36,grade,-14)
  for(const s of [-1,1]){
    const side=(l:number,r:number,a:number,b:number,bottom:number,top:number)=>
      s>0?box(l,r,a,b,bottom,top):box(l,r,-b,-a,bottom,top)
    side(-6.42,1.2,20.36,23,grade,-14)
    side(1.2,21,22.277,23,grade,-14)
    side(1.2,21,20.36,22.277,grade,grade+rise+.02)
    side(1.2,21,20.36,22.277,grade+4.88,-14)
    // A 40 mm crown includes the tactile strips and metal locks.
    side(-6.42,last,edge,back,-14,level+.04)
    side(-6.42,.796,back,23,-14,-6.96)
    side(9.64,21,back,23,-14,-6.96)
    side(.796,9.64,17.11,23,-14,-6.96)
    side(.796,9.64,back,17.11,-14,level+.04)
    for(let i=1;i<coachCentres.length;i++){
      const x=coachCentres[i]
      side(x-.26,x+.26,edge,back,-8.76,-6.96)
    }
    // End stop beyond the last pair of door pads. No guard crosses a
    // connection at X=21. The truss already carries both side screens.
    side(last-.34,last,edge,back,level,level+1.42)
    side(first,last,edge,back,-14.56,-14)
  }
}
