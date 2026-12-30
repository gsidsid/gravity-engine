import { type Car, lamps, sides, iron, seal, rear, steel } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { brake } from '../../../motorpool/shop'
import { press } from '../motor/pressingDie'
import { aft } from './pintleKit'
import { grit, hydraulic, oil, insert, pin } from './form'

const jacket=metal.elastic(0x222528), comp=metal.elastic(0x181a1c)
const lens=metal.enamel(0x5c1615), red=metal.enamel(0x81271e)
const amber=metal.enamel(0x97502b), rib=metal.satin(0x495157)
const diffuser=metal.satin(0x484744)

// Twins at the loading end have an unbroken stop line, an independent
// cut-down foot and a dark band of serviceable reflector between them.
// The top of the cartridge carries the glass. It is behind the dock
// pads and is changed without removing the two high air connectors.
export function dockLamp(b:Car,s:number){
  const {mid,fine,rig,t}=b
  const [x,h,,z]=lamps[b.model]
  const at=(u:number,v:number,d:number):V=>[s*(x+u),h+v,z+d]
  const race=(l:number,r:number,y:number,c:number,k:number,d:number)=>{
    const a=[at(l+k,y,d),at(l,y+k,d),at(l,c-k,d),at(l+k,c,d),
      at(r-k,c,d),at(r,c-k,d),at(r,y+k,d),at(r-k,y,d)]
    a.push(a[0])
    return a
  }
  const weld=race(-.316,.353,-.164,.158,.054,.241)
  const nose=race(-.303,.297,-.135,.125,.033,.034)
  const lip=race(-.281,.27,-.126,.108,.029,.01)
  const mouth=race(-.25,.24,-.11,.085,.018,.008)
  const back=race(-.246,.234,-.105,.08,.016,.056)
  if(mid){
    const heel=race(-.323,.372,-.163,.154,.062,.171)
    const outside=race(-.307,.328,-.143,.14,.045,.076)
    press(b,iron,fine?[weld,heel,outside,nose]:[weld,heel,nose],-s)
    press(b,rib,[nose,lip],-s)
  }else press(b,iron,[weld,nose,lip],-s)
  press(b,jacket,[lip,mouth],-s)
  press(b,seal,[mouth,back],-s)
  t.face(back.slice(0,8),oil,rear)

  function beam(u:number,y:number,w:number,height:number,signal=false){
    const a=.5*w,c=.5*height,k=Math.min(.007,c*.36)
    const ring=(e:number,d:number)=>race(u-a-e,u+a+e,y-c-e,y+c+e,k+.54*e,d)
    const base=ring(.006,.061),face=ring(0,0)
    if(mid){
      const roll=ring(.005,.008)
      press(b,signal?diffuser:seal,[base,roll],-s)
      press(b,signal?amber:red,[roll,face],-s)
    }else press(b,signal?amber:red,[base,face],-s)
    rig.skin(signal?0xffa037:0xfc3021,face.slice(0,8),rear,signal?9:brake)
  }
  beam(-.036,.001,.371,.047)
  beam(.035,-.082,.215,.018)
  beam(.191,-.011,.041,.142,true)

  if(!mid)return
  // Passive lens bars retain a red return on the parked bodies. The
  // depth stop behind the lower guide is a continuous black reveal.
  t.box(lens,at(-.034,.052,.032),[.374,.024,.055])
  t.box(iron,at(-.155,-.078,.037),[.128,.035,.047])
  t.box(diffuser,at(-.157,-.077,.018),[.098,.021,.023])
  if(fine){
    for(const v of [-.086,.053]){
      t.pipe(steel,at(-.265,v,.014),at(-.265,v,.006),.007,6,.0057)
      t.pipe(rib,at(.255,v,.014),at(.255,v,.006),.007,6,.0057)
    }
    for(const u of [-.183,-.15,-.117])
      t.box(rib,at(u,-.077,.007),[.005,.0215,.005])
    // An unpowered louvred shield prevents red side bleed.
    t.box(iron,at(.153,-.05,.033),[.006,.045,.053])
  }
}

function pads(b:Car,s:number){
  const {t,mid,fine}=b
  const x=.856*s
  const p=(u:number,h:number,d:number):V=>[x+s*u,h,-d]
  // Laminated rubber block on the steel end fitting. Its strike face
  // stands four millimetres beyond the protected strip of stop glass.
  if(!mid){
    insert(b,jacket,p(0,.409,3.219),aft,.297,.214,.029,.133)
    return
  }
  insert(b,iron,p(.006,.412,3.168),aft,.338,.233,.022,.104)
  insert(b,comp,p(0,.409,3.201),aft,.292,.205,.029,.063,fine?.012:0)
  for(const u of [-.092,0,.092]){
    const row=(x:number,h:number):V[]=>[
      p(x,.341,3.195),p(x,.358,h),p(x,.463,h),p(x,.477,3.195),
    ]
    const r=[row(u-.035,3.211),row(u-.028,3.219),row(u+.028,3.219),row(u+.035,3.211)]
    if(!fine){r.splice(2,1);r[2]=row(u+.035,3.219)}
    press(b,jacket,r,-s)
    for(const i of [0,r.length-1])t.face(r[i],comp,[s*(i?1:-1),0,0])
  }
  // A hinged face gives the driver access to the dock coupler key
  // without withdrawing the rear number tray or the buffer brackets.
  const lock:V=[s*.475,.413,-3.173]
  insert(b,seal,lock,aft,.334,.159,.018,.064)
  insert(b,hydraulic,[s*.475,.418,-3.182],aft,.31,.136,.013,.023)
  t.box(iron,[s*.475,.437,-3.187],[.118,.046,.018])
  if(fine)t.box(steel,[s*.475,.443,-3.194],[.092,.014,.013])
  t.pipe(iron,[s*.354,.349,-3.18],[s*.596,.349,-3.18],.014,fine?10:6)
  if(fine){
    for(const q of sides){
      const hinge=s*(.475+q*.092)
      t.box(iron,[hinge,.352,-3.162],[.032,.051,.048])
      pin(b,[s*(.475+q*.129),.448,-3.182],aft,.01,rib)
    }
  }
}

export function dockSill(b:Car) {
  const {t,mid}=b
  // A formed section between the loading buffers. There is no upward
  // step in the plate seat, so all three levels retain the registration
  // projection and the same articulated hitch and trailer envelope.
  const section=(x:number,shift:number)=>{
    const p=(h:number,z:number):V=>[x,h,-z+shift]
    const row=[p(.307,3.039),p(.286,3.066),p(.287,3.127),
      p(.314,3.153),p(.517,3.153),p(.541,3.136),p(.551,3.053),p(.534,3.026)]
    if(!mid){row.splice(5,1);row.splice(1,1)}
    row.push(row[0])
    return row
  }
  const half=(s:number)=>{
    const r=[section(1.056*s,.077),section(1.032*s,.05),section(.964*s,.018),section(.817*s,0)]
    if(!mid)r.splice(1,1)
    return r
  }
  const rows=half(-1).concat(half(1).reverse())
  const start=mid?3:2
  press(b,grit,rows,-1,0,start)
  press(b,hydraulic,rows,-1,start,start+1)
  press(b,iron,rows,-1,start+1)
  for(const i of [0,rows.length-1])
    t.face(rows[i].slice(0,-1),iron,[i?1:-1,0,0])
  for(const s of sides)pads(b,s)
}
