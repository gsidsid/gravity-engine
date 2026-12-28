import { type V, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { brass, carbon, fore, glass, joint, lip, pair, steel, type Vessel } from './exhibit'
import { blanket, graphite, nickel, oxide, seam, soot, tool } from './yardTooling'

const blue=metal.enamel(0x384b51)
const boot=metal.elastic(0x192426)
const alloy=metal.satin(0x788683)

/** Receiver pressure hull. A scuffed drain gutter follows each keel,
 * interrupted at the engine break and forward of the existing pickup.
 * Covers lie on the true tapered flats behind the sounding plates. */
export function sounderDrive(p:Vessel,k:number){
  const {t,detail}=p
  const n:V=[k,0,0]
  const cheek=seam(p,[12.45*k,5.454,-18.47],[12.77*k,5.454,-11.23],Y,n)
  // The bottom edge of this heat shield is above the inclined receiver.
  // Its two clamps and the accessible pump sit behind the fin root.
  cheek.pad(boot,-1.372,0,4.214,1.509,-.06,.092,.213)
  cheek.pad(blue,-1.366,.008,4.004,1.389,.053,.145,.196)
  cheek.pad(steel,-3.293,.013,.258,1.714,-.22,.221,.118)
  cheek.pad(p.accent,-3.296,.107,.134,.93,.198,.259)
  cheek.pad(soot,-.107,-.019,.93,1.161,.114,.189,.149)
  if(detail){
    blanket(cheek,-2.168,.014,1.754,1.11,.141,5,3,p.theme==='badlands')
    cheek.grille(-.107,.141,.707,.621,.184,5,oxide)
    cheek.pad(alloy,-.113,-.404,.612,.157,.175,.218)
    cheek.pad(lip,-.931,.033,.413,1.238,.121,.187,.105)
    cheek.pad(boot,-.927,-.035,.251,.758,.167,.208)
    cheek.pad(brass,-.93,.096,.157,.392,.199,.261)
    for(const h of pair){
      cheek.bolt(-.926,h*.526,.187)
      cheek.bolt(-3.304,h*.691,.221)
      cheek.pad(h<0?oxide:lip,-2.147,h*.626,1.699,.065,.125,.177)
    }
  }
  const knuckle=seam(p,[k*11.845,3.945,-18.47],[k*12.055,3.305,-11.23],[k,1,0],[k,-1,0])
  knuckle.pad(soot,-.129,.004,6.614,1.453,-.071,.069,.272)
  for(let i=0;i<3;i++){
    const z=-2.351+i*2.218
    knuckle.pad(i===0?oxide:blue,z,.007,2.127,1.278,.043,.122,.151)
    if(detail){
      knuckle.pad(i?carbon:boot,z,.062,1.812,.794,.107,.161,.096)
      const count=i===1?4:2
      const step=1.648/count
      for(let j=0;j<count;j++){
        const u=z+(j-(count-1)*.5)*step
        knuckle.pad(i===1?alloy:glass,u,.068,step-.049,.567,.137,.188,.077)
        if(detail>1){
          knuckle.pad(j===0?brass:joint,u,.09,step-.132,.132,.176,.217)
          knuckle.bolt(u,.279,.188,.039)
        }
      }
      knuckle.pad(lip,z,-.471,1.711,.056,.114,.159)
    }
  }
  // Staggered through-keel receiver feed. Above it the removable sensor
  // bank carries an external sapphire calibration standard and a duct.
  const side=tool(p,[k*12.77,5.813,0],Z,Y,n)
  side.pad(boot,.219,0,4.022,.483,-.041,.068,.121)
  side.pad(steel,.21,.009,3.856,.339,.056,.113,.073)
  side.pad(carbon,.709,.012,2.463,.224,.094,.149)
  if(detail){
    side.pad(glass,.741,.02,2.2,.138,.133,.178)
    side.pad(brass,-1.166,.022,.647,.208,.101,.153)
    for(const q of pair){
      side.pad(alloy,.684+q*.894,.008,.122,.259,.122,.195)
      side.bolt(.684+q*.894,.009,.195,.036)
    }
  }
  // The flow straightener terminates inside the rear fin casting. The
  // throat remains dark behind the lip and the bridge between the scoops.
  const tail=tool(p,[k*10.318,10.31,-19.08],[1,0,0],Y,[0,0,-1])
  tail.pad(boot,0,0,.718,2.346,-.129,.058,.163)
  tail.pad(steel,0,.031,.608,2.182,.04,.123,.141)
  tail.pad(graphite,0,.014,.499,1.961,.108,.149,.113)
  if(detail)for(let i=0;i<6;i++){
    tail.pad(i===5?p.accent:lip,0,-.719+.291*i,.42,.107,.137,.193)
  }
  if(detail>1){
    for(const q of pair){
      const x=k*(10.316+.88*q)
      t.beam(oxide,[x,8.922,-18.439],[x,9.993,-16.51],.122,.183)
    }
  }
}

/** A detachable sampler hangs from a folded torque box. Its hardpoint
 * takes the torsion at a pair of lower webs, not just the coloured rail. */
export function towBody(p:Vessel,k:number){
  const {t,detail,theme}=p,x=16.194*k
  const n:V=[k,0,0]
  const skirt=seam(p,[16.9085*k,5.5645,-13.48],[16.9085*k,5.5645,-8.57],[k,1,0],[k,-1,0])
  skirt.pad(boot,.033,.004,4.643,1.119,-.053,.057,.121)
  const runs=theme==='ice'?2:theme==='badlands'?4:3
  const pitch=4.476/runs
  for(let i=0;i<runs;i++){
    const c=.031+pitch*(i-(runs-1)*.5)
    skirt.pad(i?alloy:p.accent,c,.017,pitch-.052,.959,.037,.132,.151)
    if(detail){
      if(theme==='badlands')skirt.grille(c,.037,pitch-.198,.616,.128,5,oxide)
      else if(theme==='ice')blanket(skirt,c,.024,pitch-.187,.768,.128,5,2)
      else{
        skirt.pad(boot,c,.023,pitch-.271,.587,.112,.163,.09)
        skirt.pad(steel,c,-.057,pitch-.456,.199,.142,.19)
        skirt.pad(glass,c,.133,pitch-.57,.101,.146,.201)
      }
      for(const q of pair)skirt.bolt(c+q*(pitch*.5-.161),-.354,.132,.037)
    }
  }
  const tail=tool(p,[x,6.401,-15.45],[1,0,0],Y,[0,0,-1])
  t.loft(steel,[[-15.728,.4,.641,.202],[-15.371,.539,.775,.347]],[x,6.401,0],fore)
  tail.pad(boot,0,.012,.668,1.079,.252,.324,.129)
  tail.pad(glass,.0,.103,.514,.653,.299,.354,.143)
  if(detail){
    for(const j of pair)tail.pad(j>0?nickel:brass,j*.14,-.324,.171,.111,.313,.369)
    for(const j of pair)tail.pad(blue,j*.213,.054,.074,.701,.348,.392)
  }
  for(const [i,z] of [-11.839,-9.761].entries()){
    // The underside is intentionally stepped down from the fin root.
    // These struts feed into the battery can and retain its lower skid.
    const a:V=[k*12.126,4.904,z+1.363],b:V=[k*15.996,5.293,z]
    t.beam(i?steel:blue,a,b,.433,.598,.098)
    t.beam(boot,[k*15.261,5.237,z+.27],[k*16.449,5.025,z],.304,.519,.077)
    t.beam(nickel,[k*15.83,5.044,z],[k*16.573,5.117,z],.133,.291)
    if(detail)t.pipe(i?brass:lip,[k*12.097,4.756,z+1.361],[k*15.817,5.027,z],.094,8)
  }
  const flank=tool(p,[17.342*k,6.401,-11.02],Z,Y,n)
  for(const q of pair){
    flank.pad(boot,.177+q*1.041,-.153,1.391,.199,-.018,.042)
    flank.pad(q===1?p.accent:lip,.16+q*1.041,-.161,1.083,.112,.029,.071)
  }
}
