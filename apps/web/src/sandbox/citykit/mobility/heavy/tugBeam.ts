import { projectorFace } from '../motor/lowOptic'
import { type V, Z } from '../../../vessel/geometry'
import { type Car, lamps, sides, steel, iron, seal, alloy } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { diode } from '../../../motorpool/shop'
import { press } from '../motor/pressingDie'
import { type Section, oil, hydraulic, front, insert, pin, grit, shell } from './form'

const lip=metal.satin(0x565e5e), pot=metal.carbon(0x24292c)
const lens=metal.satin(0x364958), recovery=metal.enamel(0x975232)

// The same bolt pattern fits the tractor and the electrical line tender.
// The lower tread is structural. The projecting top member takes a shunt
// before either of the two serviceable glass projector cartridges does.
function cassette(b:Car,s:number) {
  const {t,mid,fine,rig}=b
  const [x,y,z]=lamps[b.model]
  const at=(u:number,v:number,d:number):V=>[s*(x+u),y+v,z-d]
  // Envelope runs from the offset bolster to the wheel return. All
  // stations below the stepped brow sit ahead of the steering sweep.
  const cradle:Section[]=[
    [2.953,.329,.534,.827,.053,.032,s*.759],
    [3.026,.353,.514,.839,.054,.038,s*.752],
    [3.098,.311,.519,.822,.043,.024,s*.734],
    [3.123,.284,.532,.803,.038,.021,s*.726],
  ]
  if(!fine)cradle.splice(2,1)
  shell(b,iron,cradle,[0,0,0],front,[grit,grit,lip,iron,lip,iron,lip,grit])
  // The gasket returns into the dark pressing instead of sitting on
  // the lens. The four outward-facing flats take the captive screws.
  const race=(a:number,c:number,k:number,d:number)=>{
    const p=(u:number,v:number)=>at(u,v-.016,d)
    const loop=[p(-a+k,-c),p(-a,-c+k),p(-a,c-k),p(-a+k,c),
      p(a-k,c),p(a,c-k),p(a,-c+k),p(a-k,-c)]
    loop.push(loop[0])
    return loop
  }
  const root=race(.278,.133,.029,.118)
  const rim=race(.268,.122,.028,.013)
  const cut=race(.231,.096,.017,.011)
  const recess=race(.225,.09,.015,.075)
  press(b,lip,mid?[root,race(.274,.129,.031,.026),rim]:[root,rim],s)
  press(b,iron,[rim,cut],s)
  press(b,seal,[cut,recess],s)
  t.face(recess.slice(0,8),pot,Z)

  // Blue-black reflector behind a bright field stop. The reflector cone
  // is open at the front. Its centre is driven by the actual lamp bus.
  for(const u of [-.131,.044]){
    const p=at(u,-.058,.075)
    const n=fine?16:mid?11:6,r=mid?.012:.019
    if(mid){
      t.turn(lip,p,[[-.008,.042],[.050,.042],[.055,.038],[.055,.034],[.044,.032]],n,front)
      // Register the cone directly on the turned bore and let the
      // glass stop on its wall. The aperture uses the same edge loop.
      t.turn(fine?alloy:steel,p,[[.044,.032],[.016,.021]],n,front)
      t.turn(lens,p,[[.012,.0218],[.041,.023],[.046,.018],[.048,r]],n,front)
    }else t.turn(lens,p,[[-.006,r],[.019,r]],n,front)
    const glow=Array.from({length:n},(_,j)=>{
      const a=2*Math.PI*j/n
      return at(u+r*Math.cos(a),-.058+r*Math.sin(a),mid?.027:.056)
    })
    projectorFace(b,glow)
  }
  // A straight service strip bridges both reflectors at the surveyed
  // beam origin. The separate outboard indicator is replaceable.
  function strip(u:number,v:number,w:number,h:number,turn:boolean) {
    const a=w*.5,c=h*.5,k=turn?.007:.006
    const plan=[[-a+k,-c],[-a,-c+k],[-a,c-k],[-a+k,c],
      [a-k,c],[a,c-k],[a,-c+k],[a-k,-c]]
    const section=(d:number,scale:number)=>{
      const edge=plan.map(([x,y])=>at(u+x*scale,v+y*scale,d))
      edge.push(edge[0])
      return edge
    }
    const root=section(.078,1.022),bead=section(.008,1.022),face=section(0,1)
    if(mid)press(b,turn?pot:hydraulic,[root,bead],s)
    press(b,turn?lip:steel,[mid?bead:root,face],s)
    rig.skin(turn?0xffac44:0xd4e9fa,face.slice(0,8),Z,turn?9:diode)
  }
  strip(-.049,.008,.303,.034,false)
  strip(.183,-.011,.044,.112,true)
  if(mid){
    t.box(grit,at(.138,-.014,.047),[.015,.157,.063])
    // The heat sink spans the gap between the optical cartridges.
    for(const v of [-.074,-.044])t.box(hydraulic,at(-.043,v,.054),[.066,.008,.047])
    if(fine){
      for(const q of sides)for(const v of [-.091,.059])
        pin(b,at(q*.248,v,.012),front,.008,steel)
      t.box(seal,at(-.052,.056,.051),[.319,.009,.052])
    }
  }
}

// A horizontal jaw pair with through pin. Only the wear bush takes
// warning enamel. The gap remains open for the eye of a tow bar.
function receiver(b:Car,s:number) {
  const {t,mid,fine}=b
  const x=s*.807
  const jaws:Section[]=[
    [2.984,.191,.794,1.099,.036,.054,x],
    [3.074,.173,.799,1.074,.042,.052,x],
    [3.136,.141,.812,1.012,.024,.033,x],
    [3.152,.128,.824,.995,.022,.027,x],
  ]
  if(!fine)jaws.splice(2,1)
  shell(b,grit,jaws)
  insert(b,oil,[x,.904,3.161],front,.228,.129,.018,.038)
  for(const a of [-1,1]){
    const h=.903+.059*a
    const cheek:Section[]=[
      [3.139,.119,h-.023,h+.023,.009,.012,x],
      [3.184,.099,h-.02,h+.02,.011,.01,x],
      [3.211,.069,h-.014,h+.016,.008,.007,x],
    ]
    if(!fine)cheek.splice(1,1)
    shell(b,lip,cheek)
  }
  const z=3.184
  t.pipe(fine?steel:recovery,[x,.824,z],[x,.987,z],.021,mid?12:7)
  if(!mid)return
  t.pipe(recovery,[x,.973,z],[x,.994,z],.028,fine?14:9)
  t.box(iron,[x,.828,z],[.084,.014,.029])
  if(fine) {
    t.pipe(iron,[x,.99,z],[x,1.002,z],.013,8)
    for(const q of sides)pin(b,[x+.093*q,.902,3.161],front,.012,lip)
  }
}

export function tugBeam(b:Car) {
  const {t,mid,fine}=b
  for(const s of sides){
    cassette(b,s)
    receiver(b,s)
    const p=(x:number,y:number,z:number):V=>[s*x,y,z]
    // The outboard guard folds back into the crash beam. The upper
    // corner steps back before the end of the driver's step or cooler.
    const section=(x:number,z:number,drop:number)=>{
      const point=(y:number,d:number)=>p(x,y-drop,z-d)
      const row=[point(.774,.158),point(.783,.042),point(.796,.009),point(.813,0),
        point(.836,.004),point(.847,.019),point(.851,.072),point(.854,.161)]
      row.push(row[0])
      return row
    }
    const rows=[section(.413,3.166,.009),section(.512,3.201,0),section(.97,3.201,0),
      section(1.041,3.178,.003),section(1.111,3.109,.018)]
    if(!mid)rows.splice(1,1)
    if(!fine)rows.splice(rows.length-2,1)
    press(b,grit,rows,s,0,2)
    press(b,b.ink,rows,s,2,6)
    press(b,iron,rows,s,6)
    for(const q of [0,rows.length-1])
      t.face(rows[q].slice(0,-1),iron,[q?s:-s,0,0])
    if(!mid)continue
    t.box(seal,p(.883,.507,3.191),[.167,.042,.045],.006)
    t.beam(hydraulic,p(.79,.338,3.198),p(.948,.361,3.174),.017,.032)
    if(fine){
      t.beam(lip,p(.975,.568,3.184),p(1.057,.587,3.081),.024,.031,.004)
      for(let i=0;i<4;i++){
        const a=.817+i*.037
        t.box(grit,p(a,.496,3.211),[.016,.031,.012])
      }
    }
  }
  // A serrated toe plate below the serial badge, between the jack points.
  if(mid){
    insert(b,grit,[0,.383,3.211],front,.918,.084,.021,.023)
    insert(b,seal,[0,.386,3.213],front,.853,.058,.011,.017)
    const n=fine?12:7
    for(let j=0;j<n;j++){
      const x=(j-(n-1)*.5)*.788/n
      t.box(lip,[x,.382,3.214],[.632/n,.017,.007])
    }
    for(const s of sides){
      insert(b,iron,[s*.581,.414,3.212],front,.163,.097,.016,.044)
      if(fine)for(const q of sides)pin(b,[s*.581+q*.047,.414,3.212],front,.011,steel)
    }
  }
}
