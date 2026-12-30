import { metal } from '../../port/metalwork'
import type { Yard } from '../../urban/admiralty/works'
import { X, Y, Z } from '../../vessel/geometry'
import { coat, pier, seat, seal, trench, web } from '../summits/section'
import { casting } from '../summits/copperCast'
import { hood, screen } from '../summits/duct'
import { caliche, cinder, floor, header, iron, liner, nickel, oxide, pilot, residue, scale, steps } from './scrubberLines'
import { interval } from './plan'

export const recoveryBoxes=[
  interval(1056,1152,-171,92,floor,71),
  interval(1416,1497,-171,92,floor,71),
  interval(1056,1497,-171,92,56,194),
  interval(1066,1266,-171,79,187,245),
  interval(1521,1718,-158,93,floor,25),
  interval(1521,1718,-158,-74,21,71),
]

function bearings(d:Yard) {
  for(const [l,r] of [[1058,1151],[1417,1495]]){
    const x=(l+r)/2
    seat(d,scale,[l,r,floor,16.62,-168,88.74],11.64)
    pier(d,cinder,[l+3,r-3,16.19,68.64,-160,82.11],9.44,2.13,{
      rear:[[29.7,52.1,'return',3.1]],
    })
    screen(d,x,41.48,42.68,32.12,81.72,90.81,iron)
    hood(d,x,7.63,88.74,33.14)
  }
  seat(d,header,[1067,1487,56.86,75.72,-163.81,79.62],14.24)
  // The vessel travels under this bridge. Crane tracks are on the lower
  // flange, above a clear 73 metre passage between two foundation shoes.
  for(const z of [-131,37]){
    seat(d,iron,[1134,1432,56.29,60.36,z-5.41,z+5.41],1.77)
    if(d.mid)seat(d,nickel,[1141,1424,56.09,56.74,z-2.23,z+2.23])
  }
}

// Two counterflow exchangers. Individual flange courses, support
// half-shells and the primary drive are visible behind the open blades.
function exchanger(d:Yard,y:number,upper:boolean) {
  const z=-.26,n=d.fine?40:d.mid?28:20,t=d.t
  t.turn(upper?header:iron,[0,y,z],[[1130,15.66],[1384.22,15.66],[1387.78,12.1],
    [1408.16,12.1],[1410.87,14.81],[1439.58,14.81]],n,[X,Y,Z])
  for(const x of [1179,1278,1376]){
    t.pipe(scale,[x-4.61,y,z],[x+4.61,y,z],18.34,n)
    t.pipe(nickel,[x-2.14,y,z],[x+2.14,y,z],18.76,n)
    if(!d.mid)continue
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,h=y+17*Math.cos(a),v=z+17*Math.sin(a)
      t.pipe(cinder,[x+4.32,h,v],[x+5.41,h,v],.742,12)
    }
  }
  // Short sleeve fins stand proud of the vessel at each end. Leave the
  // central section bare so the diameter and the axis stay readable.
  for(const x of [1226,1327]){
    const count=d.fine?11:d.mid?7:4
    for(let i=0;i<count;i++){
      const v=x+53.46*(i/(count-1)-.5)
      t.pipe(i===0?nickel:residue,[v-1.37,y,z],[v+1.37,y,z],16.94,n)
    }
  }
  if(d.mid)for(const s of [-1,1]){
    const h=y+s*8.51
    t.pipe(s>0?liner:oxide,[1154,h,z+12.56],[1389,h,z+12.56],1.73,steps(d))
  }
}

function vessel(d:Yard) {
  pier(d,cinder,[1071,1481,75.31,189.27,-162.43,-36.55],12.6,2.16,{
    rear:[[125.61,137.42,'view',64],[141.14,152.44,'office',44]],
    east:[[89.6,131.32,'return',14]],west:[[105.81,148.34,'return',17]],
  })
  pier(d,scale,[1074,1258,188.34,242.29,-158.04,44.48],10.6,1.73,{
    front:[[205,219.76,'view',11],[224.7,234.04,'office',8]],
    rear:[[212.35,232.14,'return',17]],west:[[203.46,223.51,'return',14]],
  })
  // Broad end housings with unequal shoulders. Flat refractory panels
  // surround an aperture wide enough to exchange an entire tube bundle.
  seat(d,header,[1071.31,1157.21,74.64,190.27,-54.73,61.49],7.84)
  seat(d,iron,[1411.92,1483.97,74.29,177.96,-53.46,60.11],8.57)
  seat(d,scale,[1142.17,1441.08,168.42,188.82,-50.43,55.91],4.81)
  coat(d,trench,[1148.26,1415.81,77.34,169.99,-37.61,-34.27],8.54)
  exchanger(d,98.22,false)
  exchanger(d,144.28,true)
  for(const x of [1179,1278,1376]){
    seat(d,iron,[x-7.86,x+7.86,74.87,170.48,-37.12,-12.28],2.82)
    coat(d,cinder,[x-6.74,x+6.74,74.25,170.76,23.71,46.84],4.01)
    coat(d,caliche,[x-4.37,x+4.37,85.27,158.18,46.48,49.82],1.78)
    hood(d,x,153.71,49.82,6.26,false)
    if(!d.mid)continue
    for(const y of [90.62,146.74]){
      coat(d,iron,[x-5.47,x+5.47,y-3.82,y+3.82,49.43,51.47],1.11)
      if(d.fine)for(const j of [-1,1]){
        const u=x+j*2.46
        coat(d,seal,[u-.46,u+.46,y-.93,y+.93,51.24,51.63])
      }
    }
  }
  web(d,residue,[[1071,85.43],[1080,76.43],[1127.73,76.43],[1167.86,116.56],
    [1167.86,173.54],[1156.46,184.94],[1071,184.94]],58.16,77.9)
  // One exposed drive, its bypass flange and the steel capture straps.
  d.t.turn(iron,[1116,140,0],[[77.41,32.46],[81.62,32.46],[86.48,27.6],[86.48,0]],d.fine?44:d.mid?32:24,[Z,X,Y])
  d.t.pipe(trench,[1116,140,86.03],[1116,140,87.73],22.66,steps(d))
  d.t.pipe(nickel,[1116,140,87.21],[1116,140,90.42],14.24,steps(d))
  for(let i=0;i<8;i++){
    const a=i*Math.PI*.25
    const p=1116+18.5*Math.cos(a),q=140+18.5*Math.sin(a)
    d.t.pipe(d.lip,[p,q,87.44],[p,q,88.97],1.71,12)
  }
  casting(d,oxide,1446.67,86.61,167.32,65.03,59.38,74.63,8.9,3.17)
  screen(d,1446.67,127.46,46.16,56.22,74.03,84.2,scale)
  for(const x of [1228.4,1324.3]){
    coat(d,iron,[x-36.84,x+36.84,173.1,181.89,55.52,61.64],2.97)
    hood(d,x,176.72,61.64,50.12)
  }
}

// Covered channels settle pale mineral fines before the clean return.
// The surface between the partitions is dark and recessed, with a screw
// gate at the head of each weir and a narrow bridge for valve access.
function beds(d:Yard) {
  const water=metal.glass(0x243a39)
  seat(d,residue,[1522,1717,floor,3.27,-157,92],7.77)
  seat(d,scale,[1523,1716,2.89,25,-155,-76],5.72)
  pier(d,header,[1526,1713,24.32,65.71,-152.18,-80.22],7.58,1.72,{
    front:[[44.63,57.84,'view',13]],east:[[34.56,49.27,'return',3.4]],
  })
  for(let i=0;i<=4;i++){
    const x=1530+i*44.51
    seat(d,cinder,[x-4,x+4,2.77,19.43,-79.47,83.91],2.21)
    seat(d,caliche,[x-3,x+3,19.08,20.11,-74.87,80.51],1.44)
    if(i===4)break
    seat(d,water,[x+3.74,x+40.86,2.96,10.49,-76.18,78.33])
    seat(d,oxide,[x+1.71,x+42.69,8.37,21.44,-71,-67.17],1.17)
    const a=x+22.21
    seat(d,trench,[a-3.11,a+3.11,20.87,22.78,-72.19,-66.27],.76)
    seat(d,pilot,[a-1.54,a+1.54,22.51,23.12,-70.32,-68.87])
    const count=d.mid?5:3
    for(let j=0;j<count;j++){
      const z=-48.15+j*109.62/(count-1)
      const l=j%2?x+3.66:x+11.86
      seat(d,iron,[l,l+29.22,9.88,13.04,z-1.84,z+1.84],.91)
      if(d.fine)seat(d,nickel,[l+2,l+27.42,12.86,13.34,z-.63,z+.63])
    }
  }
  // The western header receives an independent cross-feed connection.
  seat(d,header,[1523.43,1553.43,3.11,20.83,-62.87,-41.11],3.39)
  seat(d,scale,[1524,1715,3.06,20.48,77.22,88.56],3.38)
  seat(d,caliche,[1525,1714,20.31,21.38,78.78,86.61],2.18)
  seat(d,iron,[1526.82,1712.78,19.92,22.4,-3.17,3.72],1.64)
  if(d.mid)for(let i=0;i<13;i++){
    const x=1531+i*14.65
    coat(d,liner,[x-.71,x+.71,22.12,24.13,2.28,3.34],.37)
  }
  if(d.mid)coat(d,iron,[1530.68,1707.21,23.84,24.47,2.49,3.18])
}

export function recovery(d:Yard) {
  bearings(d)
  vessel(d)
  beds(d)
}
