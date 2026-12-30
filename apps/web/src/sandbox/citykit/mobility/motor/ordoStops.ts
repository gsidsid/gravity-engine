import { brake } from '../../../motorpool/shop'
import { type Car, iron, seal, steel } from '../../../urban/fleet/schedule'
import { type V, type Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { black, obsidian, red, sheet } from './die'
import { press } from './pressingDie'

const smoked=metal.glass(0x371820),alloy=metal.satin(0x8a8278)
const glass=metal.glass(0x252c32),opal=metal.glass(0x93918b)

// The guide under the lifting handle and the guide in the fixed
// quarter stay on the same two planes. Only the folded frame turns
// the corner. A separate, higher side repeater has its own aperture.
// Each section describes the width, setback and end roll of the case.
const stations=[
  [.279,.126,.032],[.281,.061,.022],[.288,.025,.009],
  [.304,.009,.002],[.322,.005,0],[.333,.005,0],
  [.617,.005,0],[.624,.005,0],[.637,.005,0],
  [.796,.005,0],[.805,.006,0],[.814,.008,0],
  [.831,.017,.001],[.85,.037,.004],[.871,.071,.009],
  [.883,.104,.014],[.887,.138,.024],
]
export function stopMask(b:Car,q:number){
  const {mid,fine,nose}=b
  const route=stations.filter((_,i)=>fine||!(mid?[2,11,15]:[1,3,4,11,13,15]).includes(i))
  const rows=route.map(([x,d,k])=>{
    const p=(y:number,z:number):V=>[x*q,.675+(y-.675)*(1-k*3.31),d+z-nose]
    // The bottom guide shares its centre line with the road spill.
    // Bring the lower weather lip down with it. Keep the top guide
    // and the reversing lens on the hatch release datum.
    return [
      p(.535,.133),p(.54,.035),p(.543,.019),p(.547,.011),
      p(.551,.008),p(.554,.003),p(.557,.001),p(.56,.002),
      p(.566,.009),p(.573,.01),p(.577,.004),
      p(b.beam-.013,0),p(b.beam+.013,0),p(.612,.004),p(.618,.008),
      p(.633,.009),p(.651,.012),p(.706,.012),
      p(.711,.008),p(.72,.009),p(.724,.004),p(.727,0),
      p(.745,0),p(.749,.004),p(.754,.009),p(.761,.006),
      p(.766,.002),p(.772,.002),p(.778,.009),p(.784,.019),
      p(.793,.033),p(.798,.123),
    ]
  })
  const edge=(x:number)=>route.findIndex(v=>v[0]===x)
  const left=edge(.333),gap=edge(.617),end=edge(.805)
  const coat=(m:Coating,lo:number,hi:number,r=rows)=>press(b,m,r,-q,lo,hi)
  // The tailgate seal continues between the two independent castings.
  // Reflective edges finish on the rubber; there is no strip over it.
  for(const j of [11,21])for(let i=0;i<rows.length-1;i++){
    const a=rows[i],c=rows[i+1]
    if(i<left||i>=end||mid&&i===gap){
      sheet(b,i===gap?seal:smoked,a[j],c[j],c[j+1],a[j+1],[0,0,-1])
      continue
    }
    const turn=j===11&&route[i][0]>=.637
    const dx=c[j][0]-a[j][0],dz=c[j][2]-a[j][2]
    b.rig.skin(turn?0xffaa29:0xfb301c,[a[j],c[j],c[j+1],a[j+1]],
      [q*dz,0,-q*dx],turn?9:brake)
  }
  if(!mid){
    const low=rows.map(r=>[r[0],r[3],r[6],r[11],r[12],r[21],r[22],r[27],r[31]])
    coat(b.ink,0,1,low);coat(black,1,3,low)
    coat(smoked,4,5,low);coat(black,6,7,low);coat(b.ink,7,8,low)
  }else{
    for(const [l,r] of [[0,gap],[gap+1,rows.length-1]]){
      const part=rows.slice(l,r+1)
      const face=(m:Coating,a:number,c:number)=>coat(m,a,c,part)
      face(b.ink,0,2);face(seal,2,5);face(alloy,5,7)
      face(black,7,9);face(smoked,9,11)
      face(glass,12,14);face(iron,14,16)
      face(black,17,19);face(red,19,21)
      face(smoked,22,24);face(black,24,26);face(alloy,26,27)
      face(seal,27,29);face(b.ink,29,31)
    }
    const split=rows.slice(gap,gap+2)
    coat(seal,0,11,split);coat(seal,12,21,split);coat(seal,22,31,split)
    // Leave two actual recesses in the mid-band. Each of the new
    // pressed lenses starts at the same shoulder as its neighbours.
    coat(black,16,17,rows.slice(0,left+1))
    coat(black,16,17,rows.slice(gap+1,gap+3))
    coat(black,16,17,rows.slice(edge(.796)))
    const row=(x:number,d:number):V[]=>[
      [q*x,.651,.017-nose],[q*x,.656,d-nose],
      [q*x,.701,d-nose],[q*x,.706,.017-nose],
    ]
    const reverse=[row(.333,.017),row(.358,.017),row(.368,.008),row(.496,.008),
      row(.506,.017),row(.617,.017)]
    coat(glass,0,3,reverse.slice(0,2));coat(alloy,0,3,reverse.slice(1,3))
    coat(opal,0,3,reverse.slice(2,4));coat(steel,0,3,reverse.slice(3,5))
    coat(smoked,0,3,reverse.slice(4))
    // Fluted ruby corner reflector. Four local ridges break up the
    // grazing highlight while the signal guides above and below remain flat.
    const count=fine?4:2
    for(let i=0;i<count;i++){
      const u=(k:number)=>.637+(.796-.637)*(i+k)/count
      const cell=[row(u(0),.017),row(u(.184),.017),row(u(.371),.007),
        row(u(.604),.007),row(u(.925),.017),row(u(1),.017)]
      for(const [j,m] of [black,smoked,red,smoked,black].entries())coat(m,0,3,cell.slice(j,j+2))
    }
  }
  marker(b,q)
}

// The shell of the corner return lands in the high shoulder over
// the fuel socket. Its underside stays painted down to the bumper.
// A red pilot visible from the side sits above the rear stop lens.
function marker(b:Car,q:number){
  // Outer and concealed stations are paired across the fold. Turn the
  // nose of the pilot *into* the corner pressing. Otherwise in a square
  // rear view a stripe of daylight shows through the back of the lens.
  const path=[
    [.122,.76,.191,.74],[.094,.813,.174,.75],
    [.084,.845,.161,.767],[.086,.87,.153,.789],
    [.096,.895,.148,.811],[.12,.921,.149,.828],
    [.148,.94,.155,.842],[.164,.95,.169,.852],
    [.201,.956],[.269,.954],[.307,.948],[.328,.941],[.334,.932],[.346,.894],
  ]
  const route=path.filter((_,i)=>b.mid||![1,3,5,7,9,12].includes(i))
  const rows=route.map(([z,w,d=z,u=w-.098])=>{
    const p=(x:number,y:number):V=>[q*(w+x*(w-u)/.098),y,z+x*(z-d)/.098-b.nose]
    return [p(-.098,.641),p(-.051,.699),p(-.026,.747),p(-.009,.77),
      p(-.006,.776),p(-.009,.788),p(-.005,.792),p(-.004,.799),
      p(-.007,.803),p(-.001,.811),p(-.001,.829),p(-.006,.835),
      p(-.005,.841),p(-.004,.844),p(-.011,.852),p(-.031,.859),p(-.092,.868)]
  })
  if(b.mid){
    press(b,b.ink,rows,-q,0,4)
    press(b,seal,rows,-q,4,6);press(b,black,rows,-q,6,8)
    press(b,smoked,rows,-q,8,9);press(b,red,rows,-q,10,11)
    press(b,obsidian,rows,-q,11,12);press(b,alloy,rows,-q,12,13)
    press(b,seal,rows,-q,13,14);press(b,b.ink,rows,-q,14,16)
  }else{
    const low=rows.map(r=>[r[0],r[4],r[9],r[10],r[13],r[16]])
    press(b,b.ink,low,-q,0,1);press(b,black,low,-q,1,2)
    press(b,black,low,-q,3,4);press(b,b.ink,low,-q,4,5)
  }
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],c=rows[i]
    const out:V=[q*(c[9][2]-a[9][2]),0,a[9][0]*q-c[9][0]*q]
    if(route[i][1]<=.895||i===rows.length-1)
      sheet(b,smoked,a[9],c[9],c[10],a[10],out)
    else b.rig.skin(0xfb301c,[a[9],c[9],c[10],a[10]],out,brake)
  }
}
