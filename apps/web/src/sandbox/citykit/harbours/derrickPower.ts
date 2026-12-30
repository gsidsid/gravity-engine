import type { Yard } from '../../urban/admiralty/works'
import { type V, add, mul } from '../../vessel/geometry'
import { seat, coat } from '../summits/section'
import { throat } from '../summits/duct'
import { casting } from '../summits/copperCast'
import { flightLabel as inscription } from '../letterpress/cast'
import { amber, blue, brass, carbon, enamel, machined, oxide, soot, walk, wear, webSteel, z0 } from './derrickStock'
import { interval } from './plan'
import { lower } from './derrickLift'

// The power track runs under the forward chord on the inside face.
// The suspended operator cabin is in front of it, main falls behind.
const z=z0+49
const trolleys=[-1519,-1465,-1412,-1363,-1318,-1276,-1238,-1205,-1176,-1151,-1131]
export const festoonBoxes=[
  interval(-1525,-1124,z-4,z+4,lower+215,lower+246),
  interval(-1525,-1513,z-3,z+11,lower+230,lower+242),
]

// The two faces of this flat insulated cable share a centre curve.
// A more compact pitch at the fixed end gives a deeper hanging loop.
function bight(d:Yard,start:number,end:number,p:number) {
  const span=end-start,h=.419*Math.sqrt(58*58-span*span)
  const count=d.fine?22:d.mid?16:10
  let last:V[]=[]
  for(let i=0;i<=count;i++){
    const a=i*Math.PI/count,r=Math.sin(a),u=Math.cos(a)
    const dx=.5*span*r,dy=-h*u,len=Math.hypot(dx,dy)
    const n:V=[-dy/len,dx/len,0]
    const at:V=[start+(1-u)*span*.5,239.43-h*r,p]
    const path=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([j,k])=>
      add(at,add(mul(n,j*.52),[0,0,k*.73])))
    if(i>0){
      for(let j=0;j<4;j++){
        const k=(j+1)%4
        const normal:V=j===0?[0,0,-1]:j===1?n:j===2?[0,0,1]:mul(n,-1)
        d.t.face([last[j],last[k],path[k],path[j]],j===1?wear:j===2?carbon:soot,normal)
      }
    }
    last=path
  }
}

export function festoon(d:Yard) {
  seat(d,carbon,[-1524.2,-1124.8,241.36,243.21,z-2.91,z+2.91])
  seat(d,wear,[-1523.8,-1125.2,240.71,241.62,z-3.29,z+3.29])
  for(const [i,x] of trolleys.entries()){
    coat(d,oxide,[x-3.63,x+3.63,237.71,241.22,z-2.84,z+2.84],.74)
    if(d.mid)for(const s of [-1,1]){
      const a=z+s*2.73
      d.t.pipe(machined,[x,239.64,a],[x,239.64,a+s*.62],1.27,10)
    }
    if(i===0)continue
    for(const p of [-1.08,1.08])bight(d,trolleys[i-1]+1.38,x-1.38,z+p)
  }
  // Main feed and cabin junction box seat against the rear cabin wall.
  coat(d,blue,[-1523.1,-1514.9,231.8,239.1,z-2.14,z+2.14],1.32)
  for(const s of [-1,1]){
    const p=-1519+s*1.72
    d.t.pipe(soot,[p,234.42,z+1.74],[p,234.42,z+10.86],1.21,10)
  }
  coat(d,blue,[-1136,-1126,232.6,239.3,z-2.41,z+2.41],2)
  coat(d,brass,[-1134,-1128,234.17,235.56,z+2.14,z+2.71],.49)
}

export function plate(d:Yard) {
  const x=-1579,y=315.39,f=z+16.31
  casting(d,oxide,x,y-7.16,y+7.16,72.2,z+13.76,f,3.26,.79)
  coat(d,carbon,[x-33.86,x+33.86,y-5.91,y+5.91,f-.22,f+.42],1.87)
  // The working load is the rating of all four grabs together.
  const front=f+.45
  inscription(d.g,'SWL',[x-19,y,front],23.6,9.3,enamel,true,true,.43)
  inscription(d.g,'KT',[x+23,y,front],14.9,9.5,enamel,true,true,.43)
  for(const j of [-1,1]){
    const u=x+5.1+j*5.24
    for(const k of [-1,1]){
      const a=u+3.08*k,p=y+3.69*k
      coat(d,brass,[a-.75,a+.75,y-2.89,y+2.89,f+.38,f+.56])
      coat(d,brass,[u-3.17,u+3.17,p-.71,p+.71,f+.38,f+.56])
    }
    if(j<0)coat(d,brass,[u-2.25,u+2.25,y-.64,y+.64,f+.38,f+.56])
  }
  if(!d.mid)return
  for(const s of [-1,1]){
    const q=x+s*23.24
    coat(d,carbon,[q-8.1,q+8.1,y+6,y+7.28,f-.27,f+1.71],.52)
    coat(d,amber,[q-6.61,q+6.61,y+5.79,y+6.31,f+.79,f+1.48])
  }
}

export function inspection(d:Yard) {
  const v=z+17.16,y=259.27
  // The lower deck is narrow enough to clear both cab suspension
  // columns, even as the hoist traverses the length of the bridge.
  walk(d,-1860,-1029,y,v,1)
  seat(d,blue,[-1859.6,-1029.4,y-1.15,y-.42,v-.73,v+1.56])
  seat(d,brass,[-1858.3,-1030.7,y-.52,y-.04,v+1.49,v+1.71])
  for(let i=0;i<=26;i++){
    const x=-1850.8+i*31.24
    seat(d,webSteel,[x-1.66,x+1.66,255.63,y-.89,z+10.71,z+18.47],.58)
    if(!d.mid)continue
    seat(d,carbon,[x-2.81,x+2.81,255.31,256.74,z+15.63,z+18.82],.47)
    if(i%4===2)coat(d,amber,[x-1.78,x+1.78,255.63,256.39,z+18.61,z+18.99],.27)
  }
  for(const x of [-1852,-1036]){
    seat(d,wear,[x-5.81,x+5.81,y-.78,y+.03,z+9.76,z+15.79],.91)
    const rear=throat(d,x,y+2.38,6.43,5.48,z+10.31,z+13.72,1.21,.71,blue,soot)
    coat(d,wear,[x-2.04,x+2.04,y+.09,y+4.27,rear-.11,rear+.74],.52)
    coat(d,amber,[x-1.3,x+1.3,y+4.35,y+4.81,z+13.52,z+13.94],.13)
  }
}
