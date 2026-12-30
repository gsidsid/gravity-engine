import { type V, X,Y,Z } from '../../vessel/geometry'
import { type Metro, boot, brushed, coal, hands, nickel, safety, steel } from '../../urban/fleet/metroStock'
import { channel, grate, rail, soot } from './expressFixtures'

// An extraction impeller under a removable square mesh. The outer rail
// rests at y+144 mm. The blades stop inside a separate rolled throat.
function exhaust(m:Metro,x:number,y:number,z:number) {
  const { t,mid,fine }=m
  const n=fine?32:mid?20:12,p:V=[x,y,z]
  t.pipe(boot,[x,y-.037,z],[x,y+.019,z],.721,n)
  t.turn(rail,p,[
    [-.017,.714],[.096,.714],[.123,.687],[.123,.624],[.107,.608],[.009,.608],
  ],n,[Y,Z,X])
  t.pipe(steel,[x,y+.008,z],[x,y+.112,z],.172,n)
  if(!mid)return
  for(let j=0;j<7;j++) {
    const r=j*2*Math.PI/7,u=Math.cos(r),v=Math.sin(r)
    // Narrow the roots inside the hub, leaving air all the way out
    // to the lip of each swept blade. The tips clear the 608 mm throat.
    t.loft(nickel,[
      [.132,.031,.037,.006,0,.028],[.325,.028,.074,.009,0,.002],
      [.583,.022,.095,.009,0,-.056],
    ],[x,y+.061,z],[[u,0,v],Y,[-v,0,u]])
  }
  t.pipe(m.trim,[x,y+.087,z],[x,y+.134,z],.127,fine?16:8)
  const count=fine?4:2
  for(let i=-count;i<=count;i++) {
    const u=i*.527/count,w=2*Math.sqrt(.65*.65-u*u)
    t.box(steel,[x+u,y+.127,z],[.032,.025,w])
    if(fine)t.box(soot,[x,y+.101,z+u],[w,.035,.024])
  }
  if(!fine)return
  for(let j=0;j<8;j++){
    const a=(j+.5)*Math.PI*.25,u=x+.663*Math.cos(a),v=z+.663*Math.sin(a)
    t.pipe(brushed,[u,y+.118,v],[u,y+.143,v],.019,6)
  }
}

// The aft cooler occupies the original equipment bay. A strainer lid,
// opposing cable boxes and raised mesh are all below the forward intake.
export function rainBank(m:Metro){
  const { t,mid,fine }=m
  const x=-8.113
  exhaust(m,x,5.293,0)
  for(const s of hands) {
    const z=s*.886
    t.box(m.skin,[x,5.314,z],[1.955,.211,.286])
    if(mid) {
      t.box(grate,[x,5.418,z],[1.729,.031,.197])
      t.box(rail,[x+s*.869,5.354,0],[.215,.167,1.588])
    }
  }
  if(!mid)return
  // The raised monitor is a set of discrete panes seated in a bed of
  // lead flashing. The two folded gutters collect both uphill edges.
  for(const s of hands) {
    const z=s*1.22
    t.box(boot,[0,5.117,z],[12.811,.099,.181])
    t.box(nickel,[0,5.154,z],[12.759,.057,.113])
    channel(m,steel,[0,4.795,s*1.275],[0,0,s],13.694,.182,.254,.042)
    t.box(grate,[0,4.629,s*1.716],[13.37,.092,.301])
    for(let j=-3;j<=3;j++){
      const u=j*2.112
      t.box(m.beamCoat,[u,4.667,s*1.719],[.134,.083,.586])
      t.box(coal,[u,5.169,s*1.109],[.161,.111,.349])
      if(fine) {
        t.pipe(brushed,[u,5.203,s*1.103],[u,5.254,s*1.103],.033,8)
        t.box(boot,[u,4.721,s*1.78],[.056,.063,.251])
      }
    }
    // Spill hose runs into the same gutter, so wash water stays away
    // from the platform side even with the screen held open.
    for (const k of hands) {
      t.pipe(steel,[k*6.774,4.782,s*1.473],[k*6.878,4.663,s*1.978],.059,fine?12:8)
      t.box(m.trim,[k*6.848,4.683,s*1.994],[.286,.193,.217])
    }
    t.box(rail,[8.127,5.413,s*.891],[1.823,.071,.084])
    if(!fine)continue
    for(const u of [-8.818,-7.421,7.312,8.714])
      t.pipe(boot,[u,5.396,s*.916],[u,5.455,s*.916],.026,6)
    for(const u of [-5.276,-3.192,-1.056,1.056,3.192,5.276])
      t.box(rail,[u,4.666,s*1.721],[.049,.037,.302])
  }
}

// Four pressure doors alternate hinge directions along an insulated
// manifold. The smaller central lid is the accessible bleed cartridge.
export function coldBank(m:Metro) {
  const { t,mid,fine }=m
  if(!mid)return
  for(const s of hands) {
    const z=s*2.236
    channel(m,rail,[0,4.674,z],[0,0,s],17.784,.198,.119,.032)
    for(const q of hands) {
      // Square returns protect the exposed end of each steam main.
      const x=q*8.924
      t.box(m.beamCoat,[x,4.793,s*1.91],[.243,.407,.427])
      t.pipe(nickel,[x,4.792,s*2.071],[x,4.793,s*2.163],.108,fine?14:8)
      t.box(boot,[x,4.692,s*2.174],[.126,.293,.224])
      t.box(m.stripe,[q*5.254,4.634,s*2.212],[1.214,.143,.137])
      t.box(coal,[q*1.631,4.671,s*2.214],[.211,.193,.149])
      t.pipe(steel,[q*1.631,4.732,s*2.262],[q*1.554,4.784,s*2.045],.066,fine?12:8)
    }
  }
  for(let j=-2;j<=2;j++){
    const x=3.511*j,h=j%2===0?1:-1
    // Folded stop at the lip. The exposed doubled thickness sits below
    // the existing nickel closures, including the inside of the bend.
    t.box(rail,[x+h*1.477,5.604,0],[.146,.073,2.331])
    if(!j) {
      t.box(boot,[x,5.606,0],[2.203,.052,1.146])
      t.box(grate,[x,5.63,0],[2.106,.048,1.041])
      t.box(m.stripe,[x-.711,5.652,0],[.386,.024,.921])
      t.box(rail,[x+.027,5.649,0],[.069,.037,1.113])
    }else {
      t.box(boot,[x,5.614,.006],[2.429,.041,.133])
      t.box(brushed,[x,5.633,.012],[2.26,.032,.052])
    }
    for(const s of hands) {
      const u=x-h*1.407
      t.box(coal,[u,5.586,s*.529],[.196,.131,.441])
      t.pipe(nickel,[u,5.608,s*.381],[u,5.608,s*.674],.054,fine?10:6)
      if(!fine)continue
      t.pipe(steel,[x+h*1.466,5.621,s*.763],[x+h*1.466,5.66,s*.763],.043,8)
      t.box(m.skin,[u,5.639,s*.513],[.102,.041,.113])
    }
  }
}


// Copper draws clean air through a coarse, washable screen ahead of the
// two longitudinal dust banks. Walk boards stay clear of their lift eyes.
export function dustBank(m:Metro){
  const {t,mid,fine}=m
  t.box(soot,[.311,4.874,0],[2.226,.621,2.485])
  t.box(m.skin,[.315,5.211,0],[2.082,.252,2.404])
  exhaust(m,.321,5.359,-.227)
  if(!mid)return
  t.box(coal,[.302,5.303,.847],[1.932,.293,.467])
  t.box(grate,[.305,5.449,.845],[1.796,.036,.351])
  for(const s of hands) {
    const x=s*4.893,z=s*.317,w=s>0?3.31:3.957
    const middle=s<0?x+w:x-w
    // Narrow ladders along the outside, deep lapped flanges on the
    // filter lids, compression couplings on the return manifold.
    t.box(grate,[x,4.71,s*1.926],[2*w-.296,.134,.446])
    channel(m,steel,[x,4.682,s*2.164],[0,0,s],2*w-.285,.207,.134,.031)
    t.box(rail,[middle,4.784,z-s*1.627],[.244,.481,.647])
    t.pipe(steel,[middle,4.828,z-s*1.64],[middle-s*.382,4.88,-s*1.038],.133,fine?16:9)
    t.box(rail,[x,5.612,z+s*.911],[2*w-.933,.032,.06])
    for(const q of hands) {
      const a=x+q*(w-.554)*.76
      const u=z-s*1.63
      t.turn(nickel,[a,4.823,u],[
        [-.121,.246],[-.121,.288],[-.069,.291],[-.052,.272],
        [.051,.272],[.069,.291],[.122,.288],[.122,.245],
      ],fine?18:10,[X,Y,Z])
      t.box(rail,[a,4.772,s*1.903],[.133,.093,.516])
      if(!fine)continue
      t.box(boot,[a,5.089,u],[.14,.114,.123])
      t.pipe(brushed,[a,5.131,u],[a,5.171,u],.033,6)
      t.box(safety,[a,4.793,s*2.024],[.108,.072,.094])
    }
    if(!fine)continue
    for(let j=-2;j<=2;j++){
      const u=x+(w-.554)*j*.5
      t.box(rail,[u,5.592,z-s*1.017],[.222,.084,.143])
      t.box(boot,[u,5.631,z-s*1.032],[.114,.025,.094])
    }
  }
}
