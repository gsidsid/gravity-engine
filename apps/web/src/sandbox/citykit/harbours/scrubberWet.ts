import type { Yard } from '../../urban/admiralty/works'
import { X, Y, Z, type Coating } from '../../vessel/geometry'
import { interval } from './plan'
import { coat, pier, seat, seal, trench, web } from '../summits/section'
import { hood, screen } from '../summits/duct'
import { warning } from '../summits/copperCast'
import { caliche, cinder, floor, glowing, header, iron, liner, nickel, oxide, residue, scale, steps } from './scrubberLines'

export const wetBoxes=[
  interval(1066,1456,-563,-315,floor,65),
  interval(1094,1274,-524,-344,41,334),
  interval(1114,1254,-504,-364,334,413),
  interval(1140,1228,-478,-390,413,511),
  interval(1302,1438,-539,-393,45,273),
  interval(1317,1423,-519,-413,273,379),
]

type Turn=[height:number,radius:number]
const stages=(d:Yard,x:number,z:number,n:number)=>
  (m:Coating,...p:Turn[])=>d.t.turn(m,[x,0,z],p,n,[Y,Z,X])

function plinth(d:Yard) {
  seat(d,scale,[1067,1455,floor,13.65,-562,-316],21.87)
  pier(d,cinder,[1071,1449,13.27,53.16,-556,-329],14,2.14,{
    front:[[19.31,38.06,'return',16]],
    west:[[19.16,34.68,'return',11]],
    east:[[26.72,37.46,'view',22]],rear:[[27.31,40.25,'office',36]],
  })
  seat(d,residue,[1072,1447,52.86,57.21,-554,-327],13.2)
  for(const [x,w] of [[1146.5,98],[1261,70],[1371,94]]){
    coat(d,trench,[x-w/2,x+w/2,-11.13,7.73,-316.81,-315.72],3.77)
    hood(d,x,46.32,-329,w*.32)
    if(d.mid)for(const s of [-1,1]){
      const q=x+s*w*.36
      coat(d,nickel,[q-1.12,q+1.12,-7.72,4.33,-316.87,-315.39])
    }
  }
}

// The annular Venturi is real. The downcomer is constricted between two
// 45° necks. Two different full-bore connections terminate in its throat.
function scrubber(d:Yard) {
  const x=1184,z=-434,n=d.fine?48:d.mid?36:24
  const ring=stages(d,x,z,n)
  ring(cinder,[55.89,68],[69,68],[74,63],[74,52])
  ring(iron,[74,52],[81,45],[114,45],[122,53],[178,53])
  ring(residue,[178,53],[182,57],[193,57],[213,37])
  ring(header,[213,37],[273,37],[289,53])
  ring(iron,[289,53],[321,53],[337,37],[352,37])
  ring(oxide,[352,37],[356,41],[372.42,41],[378.42,35])
  ring(scale,[378.42,35],[387,35],[392,30],[466.63,30])
  ring(iron,[466.63,30],[471.11,34.48],[480.36,34.48],[482.82,32.02])
  ring(liner,[482.82,32.02],[495.62,32.02],[495.62,27.25])
  ring(trench,[495.62,27.25],[493.6,25.23],[471.21,25.23],[471.21,0])
  for(const [h,r] of [[100,45],[134,53],[166,53],[225,37],[265,37],[304,53],[346,37],[421,30],[453,30]]){
    ring(h<280?scale:iron,[h-2,r-.17],[h-2,r+2.41],[h+2,r+2.41],[h+2,r-.17])
    if(d.mid)ring(nickel,[h-.47,r+2.17],[h-.47,r+2.63],[h+.47,r+2.63],[h+.47,r+2.17])
  }
  const ports:[number,number,number,number,Coating][]=[
    [1184,248,14,31,iron],[1154,210,9.36,13,header],
  ]
  for(const [u,y,r,a,m] of ports){
    d.t.turn(m,[u,y,z],[[a,1.32*r],[44,1.32*r],[47,1.32*r-3],[47,r-.5]],steps(d),[Z,X,Y])
    d.t.pipe(nickel,[u,y,z+39],[u,y,z+42],r*1.42,steps(d))
  }
  for(const s of [-1,1]){
    const a=x+s*69.5
    const b=s===1?-458:-417
    // Two long guides pick up the perforated shroud. The separate
    // cheeks protect the hot feed line without concealing the neck.
    seat(d,scale,[a-12,a+12,56.73,78.7,b-25,b+25],4.14)
    pier(d,s>0?header:cinder,[a-9.94,a+9.94,77.66,328.76,b-22,b+22],4.33,1.44)
    coat(d,iron,[a-6.18,a+6.18,89.2,319.4,b+21.74,b+28.14],3.81)
    for(const h of [101.26,165.71,303.18]){
      const left=x+s*37,right=x+s*77
      seat(d,cinder,[Math.min(left,right),Math.max(left,right),h-7.1,h+7.1,b-15.5,b+15.5],3.53)
      hood(d,a,h,b+28.14,9.68,false)
    }
    // A clear view through the gaps of the collector before discharge.
    const count=d.mid?5:3
    for(let i=0;i<count;i++){
      const q=(i/(count-1)-.5)*29.71
      const w=Math.sqrt(25.23**2-q*q)
      seat(d,s>0?iron:scale,[x+q-.81,x+q+.81,480+s*4,482+s*4,z-w-.64,z+w+.64])
    }
  }
  // Four insulated sprays reach the exposed annulus from behind. Their
  // ends are embedded in the two diameter changes of the vessel itself.
  for(let j=0;j<4;j++){
    const u=x-28.4+j*18.92,a=z-Math.sqrt(48**2-(u-x)**2)
    d.t.pipe(j===2?nickel:oxide,[u,181.28,a],[u,302.38,a],4.31,steps(d))
    if(d.mid)for(const y of [212,245,278]){
      d.t.pipe(cinder,[u,y-1.84,a],[u,y+1.84,a],5.17,steps(d))
      if(d.fine)d.t.pipe(nickel,[u,y-.57,a],[u,y+.57,a],5.38,steps(d))
    }
  }
  // The stack has a local steel saddle for the optical cage.
  seat(d,cinder,[1178.72,1189.28,491.73,497.23,-467,-462.7],1.37)
  warning(d,x,-464.41,496.79,13.73,1.36)
}

function separator(d:Yard) {
  const x=1370,z=-466,n=d.fine?36:d.mid?28:20
  const ring=stages(d,x,z,n)
  ring(scale,[56.73,38],[69.4,38],[83.4,24],[117,24])
  ring(iron,[117,24],[135,42],[252.23,42],[262.23,32])
  ring(header,[262.23,32],[323.87,32],[328,27.87])
  ring(liner,[328,27.87],[331,27.87],[336,22.87],[336,0])
  // A tangential vane separator. Several broad removable sheets cover
  // only the dirty side. A tall clear space separates the two vessels.
  for(const s of [-1,1]){
    const a=x+s*51
    seat(d,cinder,[a-11.4,a+11.4,56.82,84.7,z-32,z+32],6.18)
    pier(d,residue,[a-8.71,a+8.71,84.22,269.93,z-25.26,z+25.26],3.08,1.12)
    const p=x+s*35
    for(const y of [156,240]){
      seat(d,iron,[p-14,p+14,y-5.29,y+5.29,z-18,z+18],3.71)
    }
    const q=x+s*26
    const path:[number,number][]=[[q-17,180],[q+17,180],[q+17,226],[q+7,236],[q-17,236]]
    web(d,s>0?oxide:header,path,z+13,z+39.4)
    screen(d,q,207.47,27.72,39.37,z+39.11,z+44.69,iron)
  }
  ring(oxide,[259.61,32.72],[259.61,37.63],[266.11,37.63],[266.11,31.72])
  // Cross-flow discharge slot above the separator. The glow comes
  // through two rows of offset fins in front of a recessed heat liner.
  seat(d,cinder,[1337.31,1402.69,333.74,342.88,-491,-441],6.46)
  seat(d,trench,[1343.62,1396.38,342.49,368.82,-481,-450],4.62)
  coat(d,glowing,[1348,1392,349.27,356.64,-450.43,-449.68])
  seat(d,caliche,[1339,1401,367.94,373.89,-490.2,-442.12],6.48)
  for(let i=0;i<7;i++){
    const t=x+(i-3)*7.03
    coat(d,i===3?oxide:iron,[t-1.54,t+1.54,342.14,369.7,-451.12,-443.68],1.19)
  }
}

export function wet(d:Yard) {
  plinth(d)
  scrubber(d)
  separator(d)
}
