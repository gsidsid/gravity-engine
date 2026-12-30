import { type V, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { rampX } from './plan'
import { type Yard, iron, sides, steel, nickel } from './yard'

const oxide=metal.enamel(0x844933), zinc=metal.satin(0x829492)
const patina=metal.satin(0x887451), bronze=metal.turned(0x957559)
const shield=metal.ceramic(0xb1bec0), enamel=metal.enamel(0x405b58)
const carbon=metal.carbon(0x33393c), rear=metal.carbon(0x262c31)

// The illuminated strip remains the lowest part of the crosshead.
// Its optical plane is at 3.3845 m. Carry the rolled lip on the outer
// face of the existing channel so no fastener projects into the lens.
function apronRail(b:Yard,z:number) {
  const {t,box,fine,ice,dry}=b
  const trim=ice?shield:dry?patina:zinc, casing=dry?oxide:ice?b.frame:enamel
  t.loft(casing,[
    [-2.241,.111,.078,0,3.548,.182],[-1.839,.079,.083,0,3.497,.221],
    [1.706,.079,.083,0,3.497,.221],[2.219,.102,.081,0,3.542,.179],
  ],[0,0,z],[X,Y,Z])
  for (const s of sides)box(iron,s*2.217,3.546,z+.047,.261,.248,.443)
  if(!fine)return

  box(rear,-.073,3.467,z+.291,3.812,.083,.066)
  box(trim,-.063,3.427,z+.308,3.726,.042,.079)
  for(const s of sides) {
    const x=s*2.214
    box(steel,x,3.498,z+.115,.217,.153,.382)
    box(carbon,x,3.434,z-.02,.164,.066,.489)
    t.pipe(nickel,[x,3.521,z+.298],[x,3.521,z+.344],.047,6)
    // Fold the outer tongue beneath its saddle. Leave a gap between
    // the spring washer and the frame of the inspection strip.
    t.loft(casing,[
      [-.366,.134,.048,0,0,3.545],[-.268,.133,.084,0,0,3.482],
      [.196,.114,.051,0,0,3.461],
    ],[s*2.432,0,z],[Z,X,Y])
    for(const d of [-.144,.128]){
      const p=s*2.435
      t.pipe(zinc,[p,3.425,z+d],[p,3.391,z+d],.034,6)
    }
  }
  // Feed the approach-side relay from the existing offset carrier.
  box(iron,1.792,3.529,z-.219,.731,.182,.264)
  box(b.frame,1.822,3.458,z-.243,.634,.127,.271)
  box(trim,1.971,3.446,z-.261,.132,.081,.308)
}

// A single transverse transfer shoe, offset from the sprinkler run.
// The front intake sits over the middle of the drawing, never on a
// valve, nozzle or existing service tray. Each climate uses one system.
function pendant(b:Yard,z:number,p:number) {
  const {t,box,ice,dry,fine}=b
  const end=z-.446*p, m=(z+end)*.5,d=z-end
  const main=ice?shield:dry?patina:zinc
  box(b.frame,.291,3.596,end,3.516,.141,.298)
  box(iron,ice?.118:dry?-.533:.496,3.523,end,.946,.24,.541)
  box(dry?carbon:main,.139,3.557,m,.487,.193,d-.144)
  if(!fine)return

  box(carbon,.22,3.503,end,3.33,.082,.351)
  for(const s of sides){
    const x=s<0?-1.318:1.81
    box(iron,x,3.559,end,.397,.209,.401)
    box(steel,x,3.456,end,.344,.074,.428)
    t.pipe(nickel,[x,3.432,end],[x,3.401,end],.044,6)
  }
  if(dry){
    // Split draw box for the dry riser monitor. The side loom runs
    // straight through the first saddle and plugs into a recessed
    // end fitting. A darker cover shelters the underside of the box.
    box(oxide,-.532,3.482,end,.881,.143,.572)
    box(rear,-.569,3.411,end,.613,.042,.383)
    box(steel,-.534,3.397,end+.012,.447,.023,.246)
    for(const s of sides){
      const x=-.478+s*.116
      t.turn(s<0?patina:carbon,[x,3.551,m],[[.169-d*.5,.064],[d*.5-.133,.064]],8,[Z,X,Y])
      t.pipe(zinc,[x,3.551,end+.184],[x,3.551,end+.357],.087,8)
    }
    for(const k of [.261,.691]){
      const a=z-k*d
      box(iron,-.302,3.479,a,.972,.074,.129)
      box(steel,-.702,3.553,a,.098,.214,.113)
    }
    box(zinc,.302,3.489,m,.172,.082,d-.311)
  }else if(ice){
    // Split heater feed. The cool seam in the middle is accessible
    // from the underside without taking down the adjacent air pipe.
    box(zinc,.131,3.421,end,.868,.059,.618)
    for(const s of sides) {
      const x=.151+s*.357
      box(b.frame,x,3.554,m,.229,.148,d-.258)
      box(shield,x,3.485,m,.137,.058,d-.292)
      const q=m+s*.168*d
      box(iron,x,3.521,q,.302,.198,.291)
      box(b.paint,x,3.462,q,.334,.049,.088)
      t.pipe(steel,[x,3.447,q],[x,3.396,q],.046,6)
    }
    box(carbon,.087,3.411,end,.618,.047,.172)
    for(const k of [-.237,.262])
      box(iron,.149,3.472,m+k*d,1.043,.06,.127)
  }else{
    // Wet location. Turn a shallow drain back into a collector with
    // an underslung screen. The outlet clears the cable tray behind.
    box(enamel,.51,3.476,end,.912,.139,.595)
    box(rear,.537,3.423,end,.679,.049,.432)
    for(const x of [.323,.441,.559,.677])box(zinc,x,3.412,end,.047,.039,.383)
    for(const s of sides)box(steel,.14+.232*s,3.483,m,.086,.061,d-.241)
    t.turn(bronze,[.565,3.56,m],[[.182-d*.5,.079],[d*.5-.14,.079]],8,[Z,X,Y])
    for(const a of [.136,.722]){
      const u=z-a*d
      box(iron,.317,3.474,u,.919,.063,.109)
      t.pipe(steel,[.565,3.56,u-.043],[.565,3.56,u+.055],.104,8)
    }
  }
}

// Recess at the open shutter. The brake and both clip-on shields fit
// over the bumper posts, inside the two existing padded side reveals.
// Even at the inner edge they remain above the full 3.5 m road gauge.
function gateShoes(b:Yard) {
  const {v,t,box,fine,dry,ice}=b
  const skin=dry?oxide:ice?shield:enamel
  for(const s of sides) {
    const x=rampX+s*3.149
    const hand:V=[s,0,0]
    t.loft(b.frame,[
      [2.408,.087,.167,0,4.337,-1.841],
      [3.137,.111,.233,0,4.259,-1.822],
      [3.446,.143,.247,0,4.218,-1.853],
    ],[rampX,0,v],[hand,Y,Z])
    if(!fine)continue
    box(iron,x,4.253,v-1.819,.341,.148,.609)
    box(skin,x,4.181,v-1.834,.375,.093,.628)
    box(steel,x,4.126,v-1.828,.196,.041,.571)
    for(const q of [1.624,2.018])
      t.pipe(nickel,[x,4.116,v-q],[x,4.076,v-q],.047,6)
    const u=rampX+s*.602
    box(iron,u,4.331,v-1.763,.299,.179,.489)
    box(zinc,u,4.238,v-1.779,.271,.061,.503)
  }
  if(!fine)return
  box(carbon,rampX,4.287,v-1.727,1.694,.146,.105)
  box(skin,rampX,4.258,v-1.658,.847,.118,.132)
  box(rear,rampX,4.199,v-1.668,.703,.043,.093)
}

export function spanApron(b:Yard) {
  if(!b.mid)return
  const z=b.v-1.32
  apronRail(b,z)
  pendant(b,z,(2*b.v-2.64)/4)
  gateShoes(b)
}
