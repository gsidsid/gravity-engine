import { X,Y,Z, type V } from '../../vessel/geometry'
import { signs } from '../../motorpool/shop'
import { rail } from './expressFixtures'
import { type Pilot, rim, edge, inside, rubber, sill, ironwork, plate, reveal } from './pilot'

// Drawbar emergency socket. Both clevis ears project forward of the
// elastomer bellows. The pin withdraws down, between the obstacle shoes.
function hitch(p:Pilot){
  const {r,t,line}=p
  reveal(p,0,.965,[
    [11.531,.81,.593,.108,ironwork],
    [11.708,.81,.593,.108,ironwork],
    [11.747,.732,.515,.081,rail],
    [11.747,.541,.344,.049,ironwork],
    [11.656,.541,.344,.049,rubber],
  ])
  t.box(rubber,[0,.966,11.64],[.573,.388,.079])
  for(const s of signs)
    plate(p,rim,0,.965+s*.097,.294,.061,.016,11.669,11.771)
  t.pipe(rail,[0,.829,11.719],[0,1.108,11.719],.045,r.near?12:8)
  if(!r.near)return
  t.pipe(line,[0,1.091,11.719],[0,1.123,11.719],.058,6)
  t.box(sill,[0,.965,11.68],[.373,.063,.027])
  for(const s of signs){
    for(const y of [.825,1.107])
      t.pipe(edge,[s*.31,y,11.734],[s*.31,y,11.772],.028,6)
    t.box(line,[s*.174,.759,11.748],[.072,.036,.018])
  }
}

// Sections fly out of the two compression columns. The mating combs
// resist override at impact. Each of the free ends is bevelled back
// in plan. Full pilot depth is set by the number plate at z=11.784.
function teeth(p:Pilot,s:number){
  const {r,t,ice}=p
  const x:V=[s,0,0]
  const layers=ice?3:2
  plate(p,sill,s*1.17,1.052,1.462,.317,.053,11.575,11.68)
  for(let i=0;i<layers;i++){
    const y=.948+i*.202/(layers-1)
    t.loft(i===layers-1?rim:rail,[
      [.443,.024,.045,.009,0,-.032],
      [.522,.024,.062,.009],
      [1.787,.024,.062,.009],
      [1.913,.024,.038,.009,0,-.036],
    ],[0,y,11.71],[x,Y,Z])
  }
  if(!r.near)return
  for(const u of [.594,1.741]){
    const a=s*u
    t.box(ironwork,[a,1.053,11.699],[.081,.314,.112])
    t.pipe(edge,[a,1.001,11.745],[a,1.001,11.773],.018,6)
    t.pipe(edge,[a,1.101,11.745],[a,1.101,11.773],.018,6)
  }
}

function deicer(p:Pilot,s:number){
  const {r,t,shell}=p
  // Replaceable steel edge and a raised shield ahead of the exposed
  // cocks. Polar sets have a captive fastener at each wear shoe.
  plate(p,rail,s*1.17,.747,1.492,.247,.073,11.541,11.701)
  plate(p,shell,s*1.17,.762,1.421,.163,.052,11.693,11.731)
  t.box(ironwork,[s*1.161,.659,11.728],[1.312,.043,.063])
  if(!r.near)return
  for(const x of [.584,1.131,1.744]){
    t.pipe(sill,[s*x,.781,11.725],[s*x,.781,11.749],.037,10)
    t.pipe(edge,[s*x,.781,11.746],[s*x,.781,11.769],.021,6)
  }
}

function airlines(p:Pilot,s:number){
  const {r,t,sand,line}=p
  const x=s*(sand?1.519:1.213)
  const n=r.near?12:8
  plate(p,ironwork,x,.753,.416,.266,.059,11.601,11.694)
  t.pipe(rim,[x,.754,11.682],[x,.754,11.733],.113,n)
  t.pipe(sand?line:rubber,[x,.754,11.725],[x,.754,11.756],.087,n)
  if(sand){
    // A shock-protected blind plug and slotted cover guard the line
    // strainer from ore grit. The cap keys into two steel tabs.
    plate(p,inside,s*.832,.748,.747,.195,.052,11.62,11.696)
    for(const y of [.721,.781])t.box(rail,[s*.832,y,11.702],[.587,.026,.057])
    if(r.near)for(const q of signs)
      t.box(rail,[x+q*.093,.749,11.741],[.043,.046,.069])
  }else{
    // Wet route air shut-off. Handwheel within the comb envelope,
    // separate hose elbow and a retaining clip at the hanger.
    t.pipe(rail,[s*.609,.754,11.61],[s*.609,.754,11.732],.047,8)
    t.box(line,[s*.71,.754,11.727],[.31,.052,.049])
    if(!r.near)return
    t.pipe(edge,[x,.754,11.751],[x,.754,11.773],.052,6)
    t.pipe(rubber,[s*1.293,.751,11.702],[s*1.673,.751,11.702],.032,10)
    t.box(rim,[s*1.668,.752,11.682],[.069,.137,.113])
    t.pipe(edge,[s*.608,.754,11.741],[s*.608,.754,11.763],.023,6)
  }
}

export function impact(p:Pilot){
  hitch(p)
  for(const s of signs){
    teeth(p,s)
    if(p.ice)deicer(p,s)
    else airlines(p,s)
  }
}
