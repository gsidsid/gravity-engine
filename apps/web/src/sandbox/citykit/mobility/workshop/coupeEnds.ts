import { type Car, seal, iron, steel, sides } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { press } from '../motor/pressingDie'
import { black } from '../motor/die'
import { orbit, cast } from './marqueShell'
import { coal } from './shop'
import { valance } from './gtValance'
import { optics } from './coupeOptics'
import { lid } from './coupeReturns'
import { ease } from './gtPlan'
const brow=metal.satin(0x3c474c),faceplate=metal.satin(0x263034)

const sink=metal.carbon(0x101618), matrix=metal.satin(0x404645)
const foil=metal.turned(0x75776d),ash=metal.carbon(0x22272a)

// Central charge-air opening. The pressing dies back onto an inset
// core. The die line on each side of the mouth transfers straight to
// the bridge under its lamp. Leave the centre line dead level.
function mouth(b:Car,q:number){
  const {mid,fine,t}=b
  const front=(x:number,y:number,z:number):V=>[q*x,y,z]
  const lip=[
    [0,.221],[.283,.221],[.344,.221],[.373,.226],
    [.395,.241],[.404,.256],[.411,.282],[.439,.397],
    [.439,.418],[.432,.428],[.412,.439],[.378,.441],[0,.441],
  ]
  const path=fine?lip:lip.filter((_,i)=>(mid?[0,2,3,4,6,7,9,10,12]:[0,2,4,7,9,10,12]).includes(i))
  // The evaporator mounts to one vertical frame. Seat the fin roots
  // through its face instead of fanning the plate across the rails.
  const back=2.1245
  const throat=path.map(([x,y])=>{
    const upper=ease((y-.286)/.118)
    const p=(u:number,v:number,z:number)=>front(x*u,.332+(y-.332)*v,z-.035*x*x)
    const floor=.332+.841*(y-.332)
    return [p(1.221,1.572,2.072),p(1.123,1.401,2.154),
      p(1.048,1.189,2.179),p(1.027,1.094,2.185+upper*.004),
      p(1,1,2.184+upper*.004),p(.988,.963,2.181+upper*.003),
      p(.965,.919,2.159),p(.946,.891,2.143),front(x*.923,floor,back)]
  })
  if(mid){
    press(b,b.ink,throat,q,0,3)
    press(b,faceplate,throat,q,3,4)
    press(b,brow,throat,q,4,5)
    press(b,ash,throat,q,5,6)
    press(b,sink,throat,q,6,8)
  }else{
    const stock=throat.map(v=>[v[0],v[3],v[5],v[8]])
    press(b,b.ink,stock,q,0,1)
    press(b,iron,stock,q,1,3)
  }
  const base=front(0,.334,back)
  for(let j=1;j<throat.length;j++)t.face([base,throat[j-1][8],throat[j][8]],seal,[0,0,1])

  // A shutter is 47 mm deep but its tightly radiused forward edge is
  // only 5 mm high. Stagger the three noses. The middle leaf turns
  // under the sensor with one satin strike on its leading arris.
  for(const [i,h] of (mid?[.264,.32,.376]:[.282,.368]).entries()){
    const span=.403+.238*(h-.253)
    const section=(u:number)=>{
      const x=span*u,head=(mid&&i===1?2.166:2.156)-.008*u*u
      const p=(dy:number,z:number)=>front(x,h+dy,z)
      return [p(-.012,2.108),p(-.0067,head-.0035),p(-.004,head),
        p(-.001,head-.0004),p(.0018,head-.005),p(.006,2.113)]
    }
    const rows=(fine?[0,.614,.807,1]:mid?[0,.71,1]:[0,1]).map(section)
    if(fine){
      press(b,sink,rows,q,0,1)
      press(b,brow,rows,q,1,2)
      press(b,i===1?foil:matrix,rows,q,2,3)
      press(b,iron,rows,q,3,4)
      press(b,ash,rows,q,4)
    }else{
      const short=rows.map(v=>[v[0],v[2],v[3],v[5]])
      press(b,sink,short,q,0,1)
      press(b,i===1?foil:brow,short,q,1,2)
      press(b,ash,short,q,2)
    }
  }
  if(mid){
    // Folded condenser cores sit behind the shutters. Their returns
    // finish on the dark radiator face, clear of the leading edge.
    const count=fine?22:7
    for(let i=0;i<count;i++){
      const x=(i+.5)*.377/count
      const fin=(h:number,d:number)=>{
        const a=x+(h-.32)*.031
        return [front(a-.006,h,d-.005),front(a-.0014,h,d+.0047),
          front(a+.006,h,d-.005)]
      }
      const rows=[fin(.235,2.1228),fin(.428,2.125)]
      press(b,i%4===1?matrix:brow,rows,-q,0,1)
      press(b,ash,rows,-q,1,2)
    }
    // The sensor box is recessed behind the upper lip. A curved
    // shoulder keeps the upper blade free to swing past the boot.
    const mount=(x:number)=>{
      const p=(y:number,d:number)=>front(x,y,d-.004*(x/.074)**2)
      return [p(.37,2.11),p(.378,2.154),p(.384,2.162),p(.407,2.162),
        p(.413,2.169),p(.423,2.142),p(.437,2.112)]
    }
    const cover=fine?[mount(0),mount(.053),mount(.064)]:[mount(0),mount(.064)]
    press(b,iron,cover,q,0,2)
    press(b,orbit,cover,q,2,3)
    press(b,faceplate,cover,q,3)
    t.face(cover.at(-1)!,seal,[q,0,0])
  }
  bridge(b,q)
  curtain(b,q)
}

// A pair of hollow painted buttresses carries the outboard lamp
// brackets down to the front sled. The flanges disappear inside both
// adjacent castings. A short bleed slot unloads the brake guide.
function bridge(b:Car,q:number){
  const {fine,mid,t}=b
  // The outside hem stays behind the inboard duct wall even
  // at full steering-side sightlines across the curtain mouth.
  const cut=[
    [.158,.39,.578,2.145,0],[.182,.404,.553,2.179,0],
    [.214,.408,.537,2.193,.08],[.246,.418,.544,2.194,.86],
    [.292,.424,.56,2.191,1],[.399,.449,.596,2.187,1],
    [.433,.453,.608,2.186,.697],[.451,.452,.614,2.187,.043],
    [.474,.435,.632,2.18,0],[.493,.409,.662,2.148,0],
  ]
  const cuts=fine?cut:cut.filter((_,i)=>(mid?[0,2,4,5,7,9]:[0,3,6,9]).includes(i))
  const rows=cuts.map(([y,x,k,d,w])=>{
    const p=(u:number,h:number,lift=0):V=>[q*(x+(k-x)*u),y,d-h-lift*w]
    return [p(-.277,.094),p(-.018,.035),p(.041,.011),p(.113,.002),
      p(.419,0),p(.542,.002),p(.597,.004,.019),p(.701,.006,.017),
      p(.758,.005,.002),p(.823,.006),p(.918,.012),p(1,.026),p(1.114,.086)]
  })
  if(fine){
    press(b,black,rows,-q,0,2)
    press(b,b.ink,rows,-q,2,5)
    press(b,faceplate,rows,-q,5,6)
    press(b,sink,rows,-q,6,7)
    press(b,iron,rows,-q,7,8)
    press(b,b.ink,rows,-q,8,12)
    for(const j of [4,5]){
      const p=rows[j][6]
      const x=p[0]+q*.008,d=p[2]
      t.pipe(steel,[x,p[1],d-.004],[x,p[1],d+.004],.0046,8)
    }
  }else if(mid){
    const face=rows.map(v=>[v[0],v[2],v[4],v[6],v[8],v[10],v[12]])
    press(b,black,face,-q,0,1)
    press(b,b.ink,face,-q,1,2)
    press(b,ash,face,-q,2,4)
    press(b,b.ink,face,-q,4,6)
  }else{
    const rough=rows.map(v=>[v[0],v[4],v[12]])
    press(b,b.ink,rough,-q)
  }
}

// Splitter-fed brake duct. The narrow outer exit pulls air past the
// leading tyre edge. Inboard of its turning vane the heat exchanger
// and its slanted vanes are set further forward to take ram pressure.
function curtain(b:Car,q:number){
  const {mid,fine,t}=b
  const d=(x:number)=>2.193-.042*ease((x-.594)/.194)-.033*ease((x-.738)/.099)
  const at=(x:number,y:number,k:number):V=>[q*x,y,d(x)+k]
  const outline=[
    [.555,.207],[.605,.207],[.724,.215],[.763,.221],[.779,.234],
    [.788,.259],[.819,.422],[.819,.45],[.811,.464],[.793,.472],
    [.738,.476],[.656,.478],[.645,.474],[.638,.462],[.562,.239],
  ]
  const cuts=fine?outline:outline.filter((_,i)=>![1,3,5,7,9,10,12].includes(i))
  const rim=cuts.map(([x,y])=>{
    const p=(r:number,z:number)=>at(.702+r*(x-.702),.343+r*(y-.343),z)
    const root:V=[q*(.678+(x-.702)*.872),.348+(y-.343)*1.168,1.998]
    return [root,p(1.135,-.028),p(1.062,-.006),p(1.012,-.001),
      p(1,-.002),p(.972,-.009),p(.898,-.034),p(.879,-.049)]
  })
  rim.push(rim[0])
  if(mid){
    press(b,b.ink,rim,q,0,3)
    press(b,faceplate,rim,q,3,4)
    press(b,iron,rim,q,4,6)
    press(b,seal,rim,q,6,7)
  }else{
    const stock=rim.map(v=>[v[0],v[3],v[7]])
    press(b,b.ink,stock,q,0,1)
    press(b,seal,stock,q,1,2)
  }
  const well=at(.708,.342,-.054)
  for(let i=1;i<rim.length;i++)t.face([rim[i-1][7],rim[i][7],well],seal,[q*.46,0,1])
  // A tall turning vane and two setback guide blades form a bell
  // mouth, open at the outside edge. The leading shoulder is backed
  // by the actual intake. Both short blades die inside the end lips.
  const blade=(ratio:number)=>{
    const shift=ratio===0?.019:ratio===1?-.008:-.034
    const row=(u:number)=>{
      const x=.699-.04*ratio+.074*u+.0055*Math.sin(u*Math.PI)
      const y=.214+.256*u
      const p=(r:number,k:number)=>at(x+r,y,k+shift)
      return [p(-.021,-.094),p(-.011,-.027),p(-.004,-.013),p(.002,-.011),
        p(.007,-.015),p(.013,-.052),p(.019,-.095)]
    }
    const rows=(fine?(ratio?[0,.317,.662,1]:[0,.126,.443,.831,1]):[0,1]).map(row)
    if(fine){
      press(b,sink,rows,-q,0,2)
      press(b,ratio?matrix:foil,rows,-q,2,3)
      press(b,ratio?ash:faceplate,rows,-q,3,5)
      press(b,sink,rows,-q,5)
      for(const j of [0,rows.length-1])t.face(rows[j],seal,[0,j?1:-1,0])
    }else{
      const ribbon=rows.map(v=>[v[0],v[2],v[3],v[6]])
      press(b,sink,ribbon,-q,0,1)
      press(b,ratio?brow:iron,ribbon,-q,1,2)
      press(b,black,ribbon,-q,2)
      for(const j of [0,1])t.face(ribbon[j],seal,[0,j?1:-1,0])
    }
  }
  blade(0)
  if(mid)blade(1)
  if(fine)blade(2)
}

// Pressure splitter with a raised middle and a downward kick at each
// corner. The two end fences turn back to the wheel instead of extending
// the entire front of the car with a flat lip.
function splitter(b:Car,q:number){
  const marks=[
    [0,2.195,.143,0],[.179,2.194,.143,0],[.375,2.193,.142,0],
    [.489,2.19,.14,.02],[.55,2.188,.136,.04],[.669,2.181,.135,.086],
    [.749,2.164,.137,.19],[.787,2.144,.139,.312],
    [.825,2.109,.143,.484],[.849,2.068,.148,.714],
    [.858,2.016,.159,.963],[.854,1.972,.174,1],
  ]
  const rows=(b.fine?marks:marks.filter((_,i)=>![1,4,7,10].includes(i))).map(([x,z,y,h])=>{
    const a=h*Math.PI*.5
    const p=(k:number,j:number):V=>[q*(x-k*Math.sin(a)),y+j,z-k*Math.cos(a)]
    return [p(.139,.009),p(.041,.001),p(.009,0),p(.001,.004),p(0,.012),
      p(.004,.016),p(.026,.018),p(.085,.027),p(.123,.078)]
  })
  if(b.mid){
    press(b,black,rows,q,0,3)
    press(b,brow,rows,q,3,5)
    press(b,sink,rows,q,5,6)
    press(b,faceplate,rows,q,6,7)
    press(b,b.ink,rows,q,7,8)
  }else{
    const cold=rows.map(a=>[a[0],a[2],a[5],a[8]])
    press(b,black,cold,q,0,2)
    press(b,iron,cold,q,2,3)
  }
  const tip=rows.at(-1)!
  for(let i=1;i<tip.length-1;i++)b.t.face([tip[0],tip[i],tip[i+1]],coal,[0,0,-1])
  if(!b.mid)return
  const wall=(x:number,z:number,h:number,height:number,a:number)=>{
    const p=(k:number,y:number):V=>[q*(x-k*Math.cos(a)),h+y,z-k*Math.sin(a)]
    return [p(.002,0),p(0,height-.003),p(.003,height),p(.007,height),p(.012,0)]
  }
  const fence=[wall(.766,2.138,.15,.013,.52),wall(.809,2.103,.155,.035,.37),
    wall(.832,2.047,.157,.059,.16),wall(.835,2.003,.17,.035,.018),wall(.833,1.985,.173,.012,0)]
  press(b,cast,fence,q,0,2)
  press(b,brow,fence,q,2,3)
  press(b,black,fence,q,3,4)
  for(const i of [0,4])b.t.face(fence[i],seal,[0,0,i?-1:1])
}

export function coupeEnds(b:Car,q:number,shell:{back:V[],front:V[]}){
  for(const s of sides){
    lid(b,q,s,s>0?shell.front:shell.back)
    if(s>0)splitter(b,q)
    optics(b,s,q)
  }
  mouth(b,q)
  valance(b,q)
}
