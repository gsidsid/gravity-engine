import type { Yard } from '../../urban/admiralty/works'
import { basalt, coat, cold, nickel, pier, seal, seat, trench, web } from './section'
import { hood, screen, runner, throat } from './duct'
import { alloy, binder, bloom, casting, feed, oil, refractory, shoe, slag, warm, warning } from './copperCast'

// The transfer decks tie the two guide walls below and above the open
// launch track. Keep the central sightline continuous through both faces.
function cradle(d:Yard,x:number) {
  pier(d,basalt,[x-52.74,x+52.74,207.36,285.8,-95.6,50.32],9.81,2.6,{
    front:[[227.13,237.89,'view',12]],
    rear:[[224.27,262.04,'return',11.34]],
  })
  casting(d,oil,x,241.86,280.24,92.07,50.04,65.87,8.47,2.27)
  screen(d,x,260.32,70.21,27.43,65.1,71.53,slag)
  // A refractory landing nest. Run the open guide rails all the way
  // past it rather than painting an implied opening on a solid wall.
  seat(d,trench,[x-37.91,x+37.91,285.45,291.27,-76.83,45.53],8.64)
  seat(d,bloom,[x-36.47,x+36.47,290.92,294.15,-73.42,43.81],6.19)
  seat(d,seal,[x-23.67,x+23.67,293.87,295.32,-61.27,30.82],4.49)
  for(const s of [-1,1]){
    const t=x+s*29
    seat(d,oil,[t-5,t+5,293.79,301.7,-59.17,29.34],1.93)
    seat(d,alloy,[t-3,t+3,301.53,302.61,-56.32,26.71],.88)
    hood(d,x+s*24.3,244.62,65.87,12.61)
    if(!d.mid)continue
    for(let i=0;i<5;i++){
      const z=-48+16.1*i
      seat(d,d.service,[t-4.21,t+4.21,302.19,303.63,z-1.53,z+1.53],.7)
      if(d.fine)seat(d,warm,[t-2.23,t+2.23,303.48,303.86,z-.72,z+.72])
    }
  }
}

// Paired steel columns, heatbrick beds and return mains. All forward
// cladding on the upper floor steps back with its structural bearing.
function cheek(d:Yard,x:number,s:number,upper:boolean) {
  const lo=upper?614:206.793,hi=upper?812:614
  const reach=upper?85.86:96.71
  const a=x+s*39,b=x+s*reach
  const v=upper?-79.51:-99.51,z=upper?41.54:50.19
  const shift=upper?0:6,p=(a+b)/2
  const side:[number,number,'view'|'return'|'office',number][]=upper?
    [[643,655,'view',8],[667,711,'return',13],[764,777,'office',11],[782,793,'view',9]]:
    [[263,279,'office',9],[288,321,'return',13],[469,482,'office',10],
     [492,505,'view',10],[547,589,'return',13]]
  pier(d,oil,[Math.min(a,b),Math.max(a,b),lo,hi,v,z],7.74,1.86,{
    [s<0?'west':'east']:side,
    rear:upper?[[629,648,'return',7],[758,768,'view',4]]:
      [[245,263,'return',5],[373,388,'view',6],[551,577,'return',5]],
  })
  const u=upper?30.16:37.63
  const t=x+s*(upper?66.73:73.08)
  const f=upper?61.42:77.63
  const y0=upper?622.5:234.7,y1=hi-10.76
  // Long keyed shell. Two broad closures leave space for inspection at
  // both ends and a deep dropout over the middle transfer landing.
  const low=upper?700.2:364.11
  const high=upper?716.48:389.26
  casting(d,basalt,t,y0,y1,u+5.13,z-.84,f-8.94,6.27,1.97)
  refractory(d,t,y0+4,low,u,f-9.72,f-.26,1,upper)
  refractory(d,t,high,y1-3.7,u,f-9.68,f,3,!upper)
  const y=(low+high)/2
  casting(d,oil,t,low+.73,high-.73,u+4.42,f-9.21,f+.11,3.42,1.31)
  hood(d,t,y,f+.11,u*.64,false)
  const c=x+s*(45.14+shift*.32)
  runner(d,c,y0+2,y1-2,z,z+13.15,10.51,nickel)
  // Extraction chambers run down the opposite elevation. The inlet is
  // cut out of the pier itself and the clean line breaks at each hood.
  const returnZ=upper?-87.28:-104.42
  const m=upper?d.lip:slag
  casting(d,m,p,upper?666.3:401.2,upper?736.83:530.75,u,v+.41,returnZ,5.36,1.83)
  const start=upper?671.46:408.9,end=upper?732.25:523.8
  coat(d,trench,[p-u*.32,p+u*.32,start,end,returnZ-1.13,returnZ+.25],2.91)
  for(const e of [-1,1]){
    const q=p+e*u*.19
    feed(d,q,returnZ-3.06,start+2,end-2,1.77,e>0?bloom:alloy,returnZ-1.13)
  }
  if(!d.mid)return
  const i=x+s*(upper?56.45:58.11)
  const n=upper?3:6,pitch=(y1-y0-24)/n
  for(let j=0;j<n;j++){
    const h=y0+12+pitch*(j+.5)
    coat(d,seal,[i-1.6,i+1.6,h-6.72,h+6.72,z-.72,f-8.04],.93)
    coat(d,bloom,[i-1.09,i+1.09,h-5.1,h+5.1,f-8.61,f-7.41])
    if(d.fine)coat(d,alloy,[i-.61,i+.61,h-1.16,h+1.16,f-7.62,f-7.26])
  }
}

function track(d:Yard,x:number,s:number) {
  const a=x+s*39
  for(const v of [-47,16]){
    for(let j=0;j<7;j++)shoe(d,a,-s,325.71+j*60.83,v,41.46,j%4===1)
  }
  // A pair of polished lift rails, backed by the face of the opening.
  // The two rail cars stay outside the protected central light path.
  for(const z of [-70,39]){
    const u=x+s*35.6
    seat(d,slag,[u-4.22,u+4.22,293.46,725.7,z-3.82,z+3.82],1.12)
    seat(d,alloy,[u-1.73,u+1.73,296.08,722.45,z+3.66,z+5.27],.51)
    for(const h of [386.11,593.84]){
      seat(d,oil,[u-6.64,u+6.64,h-18.72,h+18.72,z-5.73,z+6.48],2.16)
      seat(d,d.spine,[u-7.3,u+7.3,h-4.89,h+4.89,z-6.04,z+7.16],1.91)
      if(d.mid)hood(d,u,h,z+7.16,9.55)
    }
  }
  // One central air spine per jamb. A heat-resistant lining sits in a
  // recess between the contacts, lit by the hot gaps at their edges.
  const u=x+s*37.9
  seat(d,bloom,[u-2.58,u+2.58,291.54,723.71,-23.7,-7.3],1.8)
  if(d.mid){
    const r=x+s*35.26
    d.t.pipe(seal,[r,293.71,-15.4],[r,721.46,-15.4],2.46,d.fine?20:14)
    for(let i=0;i<6;i++){
      const h=357.84+i*60.83
      seat(d,d.lip,[r-4.31,r+4.31,h-1.89,h+1.89,-21.4,-9.85],1.07)
    }
  }
}

function head(d:Yard,x:number) {
  pier(d,slag,[x-49.53,x+49.53,720.71,811.84,-78.83,40.89],9,2.07,{
    front:[[778,791,'view',5]],rear:[[732,743,'office',9],[764,799,'return',12]],
  })
  casting(d,oil,x,723.25,772.34,99.13,40.53,53.7,9.21,2.13)
  const v=throat(d,x,747.91,79.58,33.08,52.96,58.24,6.26,3.57,binder,seal)
  for(let i=-2;i<=2;i++){
    const q=x+13.1*i
    coat(d,basalt,[q-5.91,q+5.91,737.78,758.04,v-.36,57.74],1.83)
    coat(d,bloom,[q-4.23,q+4.23,739.33,756.11,57.53,58.57],1.27)
    if(d.mid)coat(d,warm,[q-2.19,q+2.19,740.52,741.38,58.4,58.73])
  }
  for(const s of [-1,1]){
    // Closed 45° knees land on the cheek walls, never on a window.
    const path:[number,number][]=[[23.2,721.52],[43,701.72],[43,734.89],[23.2,734.89]]
    const pts=path.map(([u,y]):[number,number]=>[x+s*u,y])
    for(const [a,b] of [[-73.52,-51.44],[11.61,41.61]])web(d,slag,s===1?pts:[...pts].reverse(),a,b)
    hood(d,x+s*24,767.62,53.7,21.38)
  }
}

function aerial(d:Yard,x:number) {
  pier(d,basalt,[x-71.9,x+71.9,811.65,862,-71.71,43.86],9.67,1.92,{
    front:[[819.73,833.6,'view',16],[837.7,846.92,'office',9]],
    east:[[824.96,841.36,'return',9]],west:[[822,835.16,'view',11]],
    rear:[[820.35,830.4,'view',13],[833.64,846.94,'return',14]],
  })
  pier(d,oil,[x-54.32,x+54.32,861.82,873.61,-51.94,23.96],4.91,.87)
  seat(d,slag,[x-20.78,x+20.78,873.31,887.96,-34.78,6.78],3.04)
  screen(d,x,880.71,30.12,13.86,6.53,8.1,d.lip)
  seat(d,d.lip,[x-8.27,x+8.27,887.74,909.92,-22.27,-5.73],1.32)
  warning(d,x,-14,909.534,19.826,1.827)
  for(const s of [-1,1]){
    warning(d,x+s*61.785,32.177,861.815,9.751,1.211)
    const t=x+s*39.09
    seat(d,slag,[t-10.82,t+10.82,873.33,878.71,-30.86,2.86],2.57)
    seat(d,oil,[t-3.77,t+3.77,878.35,891.33,-20.35,-9.27],1.36)
    casting(d,d.spine,t,881.74,898.98,19.01,-11.87,-6.14,2.84,.88)
    coat(d,seal,[t-7.24,t+7.24,884.04,897.14,-6.42,-5.29],1.61)
    for(let i=-2;i<=2;i++){
      const u=t+i*2.53
      coat(d,nickel,[u-.84,u+.84,885.19,896.23,-5.62,-4.72])
    }
    const q=x+s*12.41
    seat(d,d.service,[q-2.89,q+2.89,887.74,902.86,-19.12,-10.28],.97)
    seat(d,alloy,[q-.81,q+.81,902.51,920.12,-14.78,-13.19],.36)
    if(!d.mid)continue
    for(let i=0;i<5;i++){
      const y=905.35+i*2.64
      coat(d,oil,[q-1.74,q+1.74,y-.48,y+.48,-15.16,-12.83],.28)
    }
  }
  coat(d,cold,[x-5.68,x+5.68,857.53,858.13,43.69,44.21])
}

export function launch(d:Yard,x:number) {
  cradle(d,x)
  for(const s of [-1,1]){
    cheek(d,x,s,false)
    cheek(d,x,s,true)
    track(d,x,s)
  }
  head(d,x)
  aerial(d,x)
}
