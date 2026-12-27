import type { Yard } from '../../urban/admiralty/works'
import { interval } from './plan'
import { coat, pier, seal, seat, trench, web } from '../summits/section'
import { hood, screen } from '../summits/duct'
import { casting, warning } from '../summits/copperCast'
import { caliche, cinder, floor, glowing, header, iron, liner, nickel, oxide, residue, scale, steps } from './scrubberLines'

export const dryBoxes=[
  interval(1488,1552,-561,-332,floor,64),
  interval(1649,1718,-561,-332,floor,64),
  interval(1488,1718,-562,-326,51,171),
  interval(1493,1712,-548,-356,165,251),
  interval(1516,1692,-526,-387,243,294),
  interval(1527,1586,-514,-395,288,418),
  interval(1621,1680,-514,-395,288,418),
]

// Ash collection straddles a truck-height through road. All four
// discharge gates are carried by the ceiling, well above the load.
function hopper(d:Yard) {
  for(const [l,r] of [[1489,1551],[1650,1717]]){
    const x=(l+r)/2
    seat(d,scale,[l,r,floor,60,-560,-338],8.86)
    coat(d,cinder,[x-19,x+19,-7.11,45.09,-341,-337.47],5.14)
    screen(d,x,24.5,32.68,30,-337.96,-333.17,iron)
    hood(d,x,1.68,-337.47,22.16)
  }
  pier(d,cinder,[1492,1714,53.48,170.37,-556,-347],12.61,2.73,{
    rear:[[92.5,107.24,'office',24],[111.33,126.19,'view',19]],
    east:[[76.14,118.27,'return',19],[147.31,158.53,'view',13]],
    west:[[87.38,105.16,'return',27],[143.73,156.17,'office',16]],
  })
  for(const x of [1576,1624])for(const z of [-490,-397]){
    seat(d,trench,[x-21,x+21,51.66,54.44,z-38,z+38],7.14)
    if(d.mid)seat(d,iron,[x-13,x+13,51.21,52.12,z-20,z+20],4.26)
  }
  // Common purge header across the two bay inlets. Sleeves receive
  // the wash line and separate return from the wet recovery bed.
  casting(d,header,1602,67.83,121.68,189.35,-349.1,-335.2,8.26,2.82)
  for(const x of [1579,1666]){
    const y=x===1579?95:82
    d.t.pipe(iron,[x,y,-339.14],[x,y,-328.42],13.3,steps(d))
    if(d.mid)d.t.pipe(nickel,[x,y,-333.26],[x,y,-330.18],14.43,steps(d))
  }
  for(const x of [1537,1602,1667])screen(d,x,144.09,52.53,25.49,-347.71,-336.21,iron)
  pier(d,residue,[1497,1706,169.82,249.87,-543.81,-381],14.56,2.63,{
    east:[[179,221,'return',13]],rear:[[222.91,237.34,'return',18]],
  })
  for(let i=0;i<6;i++){
    const x=1531+i*28.36
    const path:[number,number][]=[[x-6.7,175.71],[x+6.7,175.71],[x+12.1,181.11],
      [x+12.1,239.27],[x-12.1,239.27],[x-12.1,181.11]]
    web(d,i===0?oxide:scale,path,-381.77,-362.52)
    coat(d,caliche,[x-8.72,x+8.72,188.46,236.34,-362.82,-359.24],2.17)
    if(!d.mid)continue
    for(const y of [195.2,227.3]){
      coat(d,iron,[x-6.26,x+6.26,y-1.47,y+1.47,-359.51,-357.4],.55)
      if(d.fine)for(const j of [-1,1]){
        const c=x+j*4.69
        coat(d,seal,[c-.36,c+.36,y-.52,y+.52,-357.51,-357.22])
      }
    }
  }
}

// Tall split return. Each flue has a continuous refractory spine and an
// open inspection well. The lower light box shines through fixed blades.
function arrester(d:Yard,x:number,s:number) {
  const v=-455,q=x+s*20
  seat(d,header,[x-25,x+25,289.5,305,v-54,v+54],6.27)
  seat(d,cinder,[x-20.41,x+20.41,303.75,394.22,v-47.78,v+35.19],4.42)
  seat(d,oxide,[q-4.81,q+4.81,301.61,397.28,v-41,v+38],3.4)
  seat(d,iron,[x-21.86,x+21.86,393.88,405.74,v-49.87,v+41.67],4)
  seat(d,seal,[x-17.42,x+17.42,405.37,406.26,v-43,v+35],3.41)
  for(let j=0;j<7;j++){
    const z=v-36.47+j*10.73
    seat(d,iron,[x-15.46,x+15.46,406,407.53,z-.89,z+.89],.61)
  }
  warning(d,q,v,405.47,11.61,1.08)
  const z=v+35.19,a=x-s*2.45
  coat(d,trench,[a-13.28,a+13.28,308.51,390.74,z-.42,z+3.81],3.21)
  coat(d,glowing,[a-8.62,a+8.62,315.33,384.17,z+3.5,z+4.23],1.66)
  for(let i=0;i<9;i++){
    const y=314.74+i*8.73
    coat(d,i===8?liner:iron,[a-11.31,a+11.31,y-3.52,y+3.52,z+3.1,z+8.61],1.32)
    if(d.mid)coat(d,header,[a-10.18,a+10.18,y-2.37,y+1.41,z+8.39,z+9.17],.76)
  }
  for(const t of [-1,1]){
    const p=a+11.61*t
    coat(d,iron,[p-1.26,p+1.26,310.65,389.17,z+2.96,z+10.64],.88)
  }
  if(!d.mid)return
  const b=x-16.18*s
  d.t.pipe(iron,[b,303.66,v-47.56],[b,394.53,v-47.56],3.46,steps(d))
  for(let j=0;j<3;j++){
    const y=318.34+j*30.68
    d.t.pipe(nickel,[b,y-1.93,v-47.56],[b,y+1.93,v-47.56],4.32,steps(d))
  }
}

export function dry(d:Yard) {
  hopper(d)
  pier(d,scale,[1517.13,1691.24,249.27,293,-522.7,-391.4],8.71,1.68,{
    front:[[262.74,276.66,'view',7]],rear:[[259.48,282.8,'return',14]],
  })
  arrester(d,1555,-1)
  arrester(d,1651,1)
}
