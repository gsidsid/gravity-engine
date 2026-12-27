/** Indexers for four-way pneumatic switches. All four couplers and the
 * through bypass belong to the station casting in manifolds.ts. */
import { type V, add } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, upright, line, gasket } from '../stock.ts'
import {
  aft, bearing, bolt, braid, bronzePatina, clip, cubic, iron, pinhead, scuff,
  side, slip, stamp, table, tag, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, copperOxide, rust, salt } from '../aging.ts'

/** Open roller chain. Tangents and wrap angles come from the two pitch
 * radii. Equal steps along the closed path keep the joining link on pitch. */
export function chainDrive(a:Stock){
  const {g,m,cut,fine}=a
  const big=.555,small=.114,x=.671,z=.129,L=Math.hypot(x,z),slope=Math.atan2(z,x)
  const arc=Math.acos((big-small)/L),span=L*Math.sin(arc)
  const turn=big*2*(Math.PI-arc),length=turn+2*span+small*2*arc
  const seat:V=[0,4.307,0],worm:V=[x,seat[1],z]
  g.box(iron,[x,4.128,z],[.331,.196,.332],cut)
  g.band(iron,seat,-.119,-.063,.574,.396,.011,16,upright)
  g.band(zinc,seat,-.092,.024,.539,.415,.007,fine?32:16,upright)
  g.band(m.tread,worm,-.11,.093,.096,0,.007,12,upright)
  g.band(bluing,worm,-.044,.037,.108,.068,.006,10,upright)
  g.band(iron,seat,.018,.039,.436,.152,.007,16,upright)
  const at=(d:number):V=>{
    const polar=(p:V,r:number,t:number):V=>add(p,[r*Math.cos(slope+t),0,r*Math.sin(slope+t)])
    const run=(k:number,t:number):V=>[k*x+Math.cos(slope+t)*(big+(small-big)*k),seat[1],
      k*z+Math.sin(slope+t)*(big+(small-big)*k)]
    if(d<turn)return polar(seat,big,arc+d/big)
    if(d<turn+span)return run((d-turn)/span,-arc)
    if(d<length-span)return polar(worm,small,-arc+(d-turn-span)/small)
    return run((length-d)/span,arc)
  }
  const count=fine?44:26
  const points=Array.from({length:count},(_,j)=>at(j*length/count))
  for(let i=0;i<count;i++){
    const p=points[i],q=points[(i+1)%count]
    if(!fine){g.beam(i%2?bluing:iron,p,q,i%2?.076:.064,.047);continue}
    g.band(i===4?bronzePatina:scuff,p,-.046,.046,.029,0,0,7,upright)
    for(const s of signs){
      const y=.031*s*(i%2?1.24:.96)
      g.box(i%2?iron:m.tread,add(p,[0,y,0]),[.049,.016,.048])
      g.beam(i%2?bluing:m.trim,add(p,[0,y,0]),add(q,[0,y,0]),.012,.041)
    }
  }
  // Route dial is keyed to the output spindle, clear of the chain and
  // visible through the gap between the bridge and the bearing.
  const hub:V=[0,4.596,0]
  g.band(m.trim,hub,-.034,.023,.291,.082,.008,16,upright)
  g.beam(iron,[0,4.64,-.033],[.046,4.632,.355],.043,.064,cut*.35)
  if(fine) {
    for(const s of signs){
      bolt(a,[.23*s,4.619,0],table,.028)
      g.box(m.frame,[s*.526,3.716,.074],[.15,.241,.297],.022)
    }
    stamp(a,m.inlay,[x,4.113,.313],front,clip(.273,.167,.023),.049,.009)
    tag(a,[x,4.117,.318],front,.21,'pressure')
    bleed(a,[x-.108,4.163,.313],front,.029,.102,m.inlay,rust)
  }
}

export function heatedRack(a:Stock){
  const {g,m,cut,fine}=a
  // The two solenoids drive through one sealed rack. A guarded bight
  // connects the moving core to the ambient frost sensor.
  g.band(iron,[0,4.941,.058],-.491,.496,.091,0,cut*.6,12)
  g.box(m.inlay,[0,4.94,.069],[.437,.216,.239],cut)
  const head:V=[0,4.942,.219]
  stamp(a,bluing,head,front,clip(.371,.168,.029),.071,.009)
  g.box(m.glass,[0,4.943,.228],[.256,.073,.031],cut*.37)
  if(fine){
    g.box(m.signal,[-.059,4.943,.245],[.081,.019,.009])
    for(const s of signs){
      pinhead(a,[.152*s,4.948,.219],front,.013)
      braid(a,cubic([.127*s,4.931,.15],[.176*s,5.173,.268],
        [.452*s,5.039,.456],[.592*s,4.812,.487]),.026,bitumen)
    }
  }
  for(const s of signs){
    const b=s>0?front:aft
    // Removable insulated throat, separate from both electrical boxes.
    g.loft(m.inlay,[[.351,.355,.369,.095],[.551,.339,.336,.089],
      [.729,.272,.269,.092]],[0,3.95,0],b)
    g.band(m.frame,[0,3.931,0],.692,.752,.316,.208,.008,12,b)
    for(const j of signs){
      const x=.252*j
      g.beam(m.panel,[x,4.258,.411*s],[x,4.131,.729*s],.086,.083,cut*.42)
      g.box(m.frame,[x,3.739,.547*s],[.109,.128,.247],cut*.49)
      if(fine){
        bolt(a,[x,4.119,.756*s],b,.021)
        g.pipe(slip,[.328*j,4.177,.534*s],[.333*j,3.814,.541*s],.021,8)
        stamp(a,m.panel,[.347*j,3.945,.552*s],side(j),clip(.193,.289,.038),.059,.008)
        bleed(a,[.347*j,4.03,.58*s],side(j),.045,.148,m.panel,salt)
      }
    }
  }
}

export function manualIndex(a:Stock){
  const {g,m,cut,fine}=a
  const c:V=[0,3.931,0]
  // Split iron top plate with four detents. A pawl and stop handle sit
  // above the two interlocked capture shoes on the branch tubes.
  g.band(m.frame,c,.37,.418,.458,.194,.008,16,upright)
  g.band(zinc,c,.402,.443,.253,.124,.009,16,upright)
  for(const j of signs){
    const b=j>0?front:aft
    g.band(m.panel,c,.51,.652,.296,.217,.011,16,b)
    g.band(iron,c,.631,.694,.319,.246,.007,12,b)
    const pawl:V=[.081*j,4.218,.554*j]
    g.box(m.frame,pawl,[.233,.212,.188],cut)
    g.beam(zinc,pawl,[0,4.412,.347*j],.067,.061,cut*.41)
    g.pipe(slip,[0,4.31,.357*j],[0,4.497,.357*j],.032,10)
    if(fine){
      bearing(a,add(pawl,[0,0,.091*j]),b,.066,scuff,12)
      g.band(m.tread,[0,4.472,.357*j],-.047,.058,.058,0,.007,8,upright)
      line(a,copperOxide,[[.094*j,4.229,.597*j],[.336*j,4.287,.582*j],
        [.436*j,4.235,.374*j],[.59*j,4.228,.175*j]],.019,.056)
      g.band(gasket,c,.438,.493,.261,.211,.007,12,b)
    }
    if(!fine)continue
    for(const k of signs)bolt(a,[.252*k,4.349,.281*j],table,.032)
  }
}
