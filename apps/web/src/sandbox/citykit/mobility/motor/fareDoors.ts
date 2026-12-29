import { type Car, seal, iron, steel, alloy } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { label } from '../../../port/legends'
import { plate } from '../../../urban/fleet/bodyworkShell'
import { type Frame, rib } from './monocoque'
import { press } from './pressingDie'
import { black, mirror, obsidian, panel } from './die'

const redBrass=metal.turned(0xb89869)
const shoe=metal.elastic(0x24272b)

// Recessed cills and deep outer doors. Share the drawing across both
// dies but let the aft die continue up the quarter, across the front
// tangency of the rear wheel. Do not emboss a stripe: the traffic coat
// carries the two depot lines on these enamel faces at 599 and 696 mm.
function outer(b:Car,s:number,f:Frame,aft:boolean){
  const {t,mid,fine}=b
  const z0=aft?-1.013:-.16,z1=aft?-.171:1.004
  const top0=aft?-1.312:-.16,top1=aft?-.171:1.213
  const from=(a:number,u:number,k:number)=>a+(u-a)*k
  const section=(k:number,gap=0)=>{
    const foot=from(z0,z1,k)
    const post=from(top0,top1,k)
    const [,,,edge,h,w,y]=rib(f,post)
    const toe=.902-.046*Math.pow(foot,4)
    const base=.914-.029*Math.pow(foot,4)
    const flank=.925-.009*foot*foot
    const p=(x:number,y:number,u=0):V=>[s*(x-gap),y,from(foot,post,u)]
    const below=p(toe-.074,.304)
    // The aft ceramic reader is let into a true flat on the door,
    // well below the dark depot stripe. Leading swage dies into the
    // shoulder under compression at both ends of the long door.
    const face=aft?.93:.927-.008*foot*foot
    const high=p(w-.006,y-.009,1)
    return [
      below,p(toe,.315),p(base,.335),
      p(base+.003,.363),p(base-.013,.377),
      p(base-.015,.419),p(flank-.011,.437),
      p(face,.467),p(face,.567,.039),
      p(flank,.59,.093),p(flank+.002,.679,.334),
      p(edge+.011,h-.023,.975),p(edge+.005,h-.004,1),
      p(edge-.017,h+.019,1),high,
    ]
  }
  const course=fine?[0,.027,.114,.315,.509,.684,.871,.961,1]:
    mid?[0,.057,.276,.622,.938,1]:[0,.502,1]
  const skin=course.map(k=>section(k))
  // Beyond a city block merge only the narrow hem and grip channels.
  if(!mid){
    const rails=skin.map(row=>[row[0],row[2],row[6],row[8],row[11],row[13],row[14]])
    press(b,iron,rails,-s,0,1)
    press(b,b.ink,rails,-s,1,6)
    return
  }
  // Hem the metal around the two end flanges. The visible gap stays
  // black on approach and spans only 11 mm at the execution drawing.
  const land=[section(0,.049),section(1,.049)]
  for(const i of [0,1]){
    const row=skin[i?skin.length-1:0]
    press(b,seal,i?[row,land[i]]:[land[i],row],-s)
  }
  press(b,shoe,skin,-s,0,2)
  press(b,iron,skin,-s,2,4)
  press(b,b.ink,skin,-s,4,7)
  press(b,b.ink,skin,-s,7,11)
  press(b,b.ink,skin,-s,11,13)
  press(b,black,skin,-s,13,14)
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const z=aft?-.749:.064
  // Short palm release with a separate spring clevis and a finger
  // undercut. One visible key lock on the driver's entry.
  const y=aft?.727:.718
  const at=(x:number,h:number,v:number)=>p(x,y+h,z+v)
  const grip=[-.111,-.093,-.068,.061,.091,.112].map((v,i)=>{
    const d=i===2||i===3?.962:i===1||i===4?.953:.941
    return [at(.929,-.005,v),at(d-.003,-.007,v),at(d,.006,v),
      at(d-.005,.015,v),at(.923,.014,v)]
  })
  t.beam(black,at(.912,0,-.126),at(.913,0,.129),.058,.053,.012)
  press(b,fine?alloy:steel,grip,-s)
  if(aft){
    // Public identification retains the public route artwork, but the
    // shallow flush holder terminates as a folded metal edge.
    plate(b,label.transit,p(.933,.518,-.55),.411,.081,.195,[0,0,-s])
    t.box(iron,p(.922,.517,-.278),[.034,.087,.084],.011)
    t.box(obsidian,p(.938,.517,-.277),[.013,.067,.058],.005)
    if(fine){
      t.pipe(redBrass,p(.938,.518,-.277),p(.946,.518,-.277),.017,14)
      t.pipe(black,p(.945,.518,-.277),p(.949,.518,-.277),.011,14)
    }
  }
  if(!fine)return
  if(!aft&&s<0){
    t.pipe(steel,at(.919,0,.111),at(.948,0,.111),.011,10)
    t.pipe(black,at(.947,0,.111),at(.951,0,.111),.006,8)
  }
  // Contrasting contact line underneath the gripping edge and a bright
  // face only on the short end that takes the load of the spring.
  t.beam(panel,at(.935,-.014,-.068),at(.935,-.014,.068),.007,.022)
  t.beam(steel,at(.946,.002,-.092),at(.936,.002,-.081),.021,.013)
}

export function hireSide(b:Car,s:number,f:Frame){
  const {t,mid,fine}=b
  const pt=(x:number,y:number,z:number):V=>[s*x,y,z]
  const sill=(mid?[-1.09,-.995,-.822,-.424,.452,.766,.964,1.074]:[-1.09,-.805,.788,1.072])
    .map(z=>{
      const k=Math.max(0,(Math.abs(z)-.74)/.35)
      const toe=.915-.068*k*k
      const h=.169+.04*k*k
      return [pt(.726,h+.064,z),pt(toe-.033,h,z),pt(toe-.007,h+.015,z),
        pt(toe+.004,h+.036,z),pt(toe,.29,z),pt(toe-.007,.312,z),pt(.806,.331,z)]
    })
  press(b,shoe,sill,-s,0,2)
  press(b,b.ink,sill,-s,2,5)
  press(b,seal,sill,-s,5,6)
  for(const aft of [true,false])outer(b,s,f,aft)
  if(!mid)return
  t.beam(seal,pt(.923,.346,-.163),pt(.923,.713,-.165),.012,.054)
  mirror(b,s,pt(.748,.934,.937),.145)
  if(!fine)return
  // Stainless service pads at the front and rear jacking stations,
  // hemmed over the lower seam with a rubbed sacrificial edge.
  t.beam(iron,pt(.909,.238,-.877),pt(.909,.239,.846),.035,.025,.006)
  for(const z of [-.727,.709]){
    t.beam(steel,pt(.915,.228,z-.087),pt(.915,.228,z+.087),.017,.025,.004)
    for(const h of [-.058,.058])
      t.pipe(panel,pt(.92,.228,z+h),pt(.929,.228,z+h),.005,6)
  }
}
