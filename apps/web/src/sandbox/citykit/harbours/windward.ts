import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { cast, intake, jamb, lamp, rooms, screw, slab, weld } from '../fabric/armour'
import { inland, returnWall } from './reveal'
import { lining, pilaster, stack } from './tracery'
import { X, Y, Z } from '../../vessel/geometry'
import { placard } from './carrierStop'
import { exchangeWalk, extractionWalk, freightWalk } from './alpineTransitEdge'
import { airWatch, runoff, waybill } from './alpineTransitCrown'

const stone=metal.grit(0x858780)
const carbon=metal.carbon(0x353a3d)
const satin=metal.satin(0x706d61)
const copper=metal.turned(0xb08258)
const teal=metal.enamel(0x30554d)
const pilot=metal.optic(0xfeb276)
const shale=metal.grit(0x606866)

// Twin impellers and a full-size plenum behind square, mitred weather
// returns. The intake sits in shadow, far behind the leading sill.
// Fan blades are machined parts. Only their pitch uses a free angle.
function blower(d:Yard,x:number,y:number,c:number){
  const {t,box,mid,fine}=d
  const n=fine?32:mid?24:14
  slab(d,[x,y,111,112,15],-.61,2.35,ink,.82)
  jamb(d,[x,y,110,110,14],2.23,12.51,6.27,shale)
  t.turn(satin,[x,y,0],[[1.8,47.52],[7,47.52],[9.86,44.66],[9.86,42.61],[8.12,40.87],[2.11,40.87]],n,[Z,X,Y])
  t.turn(rib,[x,y,0],[[2,0],[2,13.12],[7,13.12],[9.3,10.82],[9.3,0]],n,[Z,X,Y])
  t.pipe(copper,[x,y,9],[x,y,10.1],5.7,n)
  for(let i=0;i<10;i++){
    const a=c*Math.PI*i*.2,u=Math.cos(a),v=Math.sin(a)
    t.box(i===3?d.service:weld,[x+u*26.61,y+v*26.61,4.78],[29.04,6.28,1.46],.39,
      [[u,v,0],[-v*.8,u*.8,c*.6],[v*c*.6,-u*c*.6,.8]])
    if(!mid)continue
    t.pipe(i===1?pilot:satin,[x+u*45.5,y+v*45.5,8.69],[x+u*45.5,y+v*45.5,10.68],1.41,8)
  }
  if(mid)for(let i=-4;i<=4;i++){
    const w=Math.sqrt(44.97**2-(i*9.41)**2)
    box(i===0?d.lip:rib,x,y+i*9.41,10.83,2*w,1.6,2.47)
  }
  for(const s of sides){
    box(cast,x+s*28,y-51.13,14.51,27,4.21,1.66)
    box(s<0?d.dim:pilot,x+s*28,y-51.08,15.31,19.1,1.64,.57)
    if(fine)for(let j=-4;j<=4;j++)screw(d,x+s*52.17,y+j*10.61,14.74,.81)
  }
}

// Bleed station facing the mountains. The stair inside the return is
// shielded by a second wall. Only the service landings see the valley.
export function intakeHouse(parent:Yard){
  extractionWalk(parent)
  airWatch(parent)
  const d=inland(parent,-13,-1011)
  const {mid,box,fine,t}=d
  for(const s of sides){
    blower(d,s*64,223,s)
    pilaster(d,s*137.11,.1,139,296,18.54,14.8,d.hull)
    // Above the drain run is a two-level strip of occupied rooms.
    const x=s*271.4
    slab(d,[x,226,236,87,[18,18,7,7]],-1.73,4.87,teal,1.68)
    jamb(d,[x,226,232,83,[16,16,5,5]],4.62,11.19,6.7,stone)
    stack(d,x,4.81,193,259,208,3,s<0?3:6)
    box(weld,x,189,14,223,3.27,8.7)
    box(ink,x,176,4.47,217,19,11.15,1.75)
    for(let i=-2;i<=2;i++){
      box(i===s?copper:shale,x+i*42,177,10.15,40,15,5.14,1.63)
      if(mid){
        box(carbon,x+i*42,176.49,12.76,35.93,9.74,.98)
        box(i%2?d.dim:lamp,x+i*42,179,13.24,27,1.49,.46)
      }
    }
    for(const h of [149,157]){
      t.pipe(h===149?cast:copper,[s*3,h,4.43],[s*395,h,4.43],3.6,mid?12:8)
      for(let i=0;i<7;i++){
        const u=s*(19+i*60.61)
        box(rib,u,h,2.83,6.62,7.81,9.28)
        if(fine)box(zinc,u,h,7.62,4.36,1.89,2.67)
      }
    }
    box(d.service,s*403.2,218,.84,27.6,157,11,.94)
    for(let i=0;i<6;i++){
      const y=152.73+i*25.24
      box(i===3?copper:d.hull,s*403.2,y,8,24,22.44,5.91,.93)
      box(i%2?d.light:ink,s*403.2,y-2.1,11,13.82,5.7,.73)
    }
  }
  for(let i=-2;i<=2;i++){
    const x=i*147
    const a=[0,1,2,1,0][i+2]
    box(a?carbon:d.spine,x,287,2.88,141,12.28,14.21,1.33)
    if(i===0)placard(d,'EXTRACT',0,287,10.006,85,9.97)
    else if(mid)for(const s of sides)box(i===s?d.dim:satin,x+s*33,288,10.11,58,3.96,.93)
  }
}

// The counterweight of the eastern truss. A single horizontal extraction
// slot runs to the western elevator. Through-service ducts turn into it
// at the three pressure breaks rather than ending against a blank wall.
export function exchangeReturn(parent:Yard){
  exchangeWalk(parent)
  runoff(parent)
  const d=inland(parent,900,-878)
  const {t,box,mid,fine}=d
  const level=226.5
  slab(d,[0,level,632,53,8],-.71,4.83,cast,1.18)
  jamb(d,[0,level,628,49,7],4.46,11.89,5.11,stone)
  for(let k=-2;k<=2;k++){
    const x=k*119.33
    if(k===2||k===-1){
      intake(d,x,level,5.08,114,29,11,d.spine)
    }else{
      for(const s of sides){
        box(teal,x,level+s*7.71,5.36,115,13.41,2.47)
        rooms(d,x,level+s*7.71,6.98,106,8.92,38+k+s)
      }
      box(ink,x,level,8.62,118,1.64,9.37)
    }
    if(mid)for(const s of sides)box(d.lip,x+s*58.11,level,9.31,1.37,45,13.07)
  }
  for(const s of sides){
    const x=s*319.8
    pilaster(d,x,0,198,328,23.61,18,d.spine)
    box(carbon,x,297,15.68,16.27,44.7,7.95,1.7)
    box(s===-1?pilot:d.light,x,297,19.62,4.33,31.2,1.55)
  }
  for(let i=0;i<3;i++){
    const x=-209+i*209
    slab(d,[x,287,198,55,12],-.37,3.61,rib,1.72)
    for(const s of sides){
      const y=287+s*10.88
      t.pipe(i===0?teal:s===1?copper:satin,[x-94,y,7.42],[x+94,y,7.42],7.71,mid?12:8)
      for(let j=-2;j<=2;j++){
        const u=x+j*42.2
        t.pipe(j===0?d.service:carbon,[u-3.8,y,7.42],[u+3.8,y,7.42],9.32,mid?14:8)
        if(fine)box(d.lip,u,y,16.63,4.81,9.12,1.95)
      }
    }
    box(d.service,x,287,9.22,13.52,58,20.94,1.26)
    box(i===2?pilot:d.dim,x,287,19.59,5,23,2.13)
    if(mid)for(const s of sides)box(ink,x+s*42,263.72,3.64,51.3,4.57,1.7)
  }
  const face=returnWall(parent,540,-788,-1)
  intake(face,0,263,.084,109,53,13)
}

// Fire-rated risers on the inland face of the customs stack.
export function inspectionBack(parent:Yard){
  const d=inland(parent,1095,-381)
  const {box,mid,t}=d
  slab(d,[0,438,179,214,18],-.53,4.53,carbon,1.71)
  jamb(d,[0,438,176,211,17],4.25,10.63,10.36,shale)
  for(const s of sides){
    const x=53.7*s
    box(d.service,x,440,4.57,32.11,182,4.62,1.88)
    for(let i=0;i<7;i++){
      const h=368.23+23.38*i
      box(i===5?teal:d.hull,x,h,7.11,29.26,21.74,3.53,1.11)
      box(ink,x,h+3.08,9.2,21,7.21,2.84)
      if(mid)box(i%3?weld:lamp,x,h+2.92,10.74,16.21,2.52,.36)
    }
    t.pipe(s>0?teal:copper,[s*26,349,6.87],[s*26,525,6.87],5.17,mid?14:8)
    for(let k=0;k<5;k++)box(cast,s*26,363+k*37,6.19,14.44,4.39,14.76)
  }
  box(ink,0,438,5.82,30,181,5.14,1.09)
  for(let k=-3;k<=3;k++){
    box(k===-2?pilot:d.light,0,438+k*24.9,8.51,4.44,18.41,1.78)
  }
}

// A sand trap with folding metal grilles on the stop end of the slip.
// Retain a broad solid wall around the pressure door. The middle bay is
// a full-depth panel backed by a two-storey mechanical observation room.
export function carrierBack(parent:Yard){
  freightWalk(parent)
  waybill(parent)
  const d=inland(parent,-990,-1193)
  const {box,mid,t}=d
  slab(d,[0,248,521,193,[31,31,13,13]],-.71,6.84,carbon,1.53)
  jamb(d,[0,248,515,187,[29,29,11,11]],6.62,16.33,11.71,shale)
  jamb(d,[0,248,488,161,[23,23,6,6]],6.56,8.87,6.63,teal)
  for(let j=-1;j<=1;j++){
    const u=j*154.62
    lining(d,u,216.4,6.58,150.34,49.17,4,stone,j+6)
    intake(d,u,263,6.91,147.11,36.51,13)
  }
  for(const s of sides){
    stack(d,s*114,6.59,288,317,223,2,s<0?2:8)
    pilaster(d,s*274.33,-.11,142,359,28.2,19.1,stone,1,true)
    for(const e of sides){
      const u=s*(335+11*e)
      t.pipe(e===s?teal:satin,[u,147,4.1],[u,357,4.1],8.28,mid?16:8)
      for(let i=0;i<6;i++){
        const y=163.1+i*36
        box(d.service,u,y,5.31,21.16,5.97,14.93)
        box(i===2?pilot:weld,u,y,12.78,13.77,2.71,1.47)
      }
    }
    slab(d,[s*127,181,179,14,4],6.42,13.87,rib,.66)
    placard(d,s<0?'WEST':'FREIGHT',s*127,181,13.893,113,12.66)
  }
}
