import { tractorRack } from './pressworkCargo'
import { chargeCover, plant } from './drawbarTow'
import { fifthSupports } from './service'
import { towKit } from './depot'
import { reversing } from '../motor/screenKit'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { formedTube } from '../../../port/metalwork'
import { type Car, sides, iron, alloy, steel, seal } from '../../../urban/fleet/schedule'
import { amber, copper, end, flank, front, grit, hydraulic, insert, oil, pin, rivet, shell, top, vent } from './form'

// Two independent cheek forgings lead a kingpin into the central
// recess. A shouldered locking pin turns below the skid surfaces.
function hitch(b:Car) {
  const {t,mid,fine}=b
  const z=-1.57
  shell(b,iron,[
    [-2.458,.56,.906,1.068,.056,.035],
    [-2.223,.651,.92,1.134,.068,.041],
    [-.981,.651,.92,1.134,.068,.041],
    [-.776,.519,.897,1.056,.051,.032],
  ])
  t.pipe(steel,[-.664,1.201,z],[.664,1.201,z],.095,mid?16:8)
  t.turn(seal,[0,0,z],[[1.151,0],[1.151,.238],[1.255,.253],[1.282,.227],[1.282,0]],mid?24:10,[Y,Z,X])
  t.pipe(rivet,[0,1.272,z],[0,1.321,z],.116,mid?16:8)
  for(const s of sides){
    t.box(grit,[s*.354,1.196,z],[.196,.231,.491],mid?.022:0)
    // Diverging tail, parallel jaws and a truncated nose. Each cheek
    // narrows into its own dovetail on the common rocking shaft.
    const rows:[number,number,number,number][]=[
      [-.769,.381,.572,1.279],[-.426,.195,.711,1.392],[-.102,.122,.711,1.411],
      [.135,.122,.692,1.411],[.385,.027,.586,1.411],[.542,.027,.417,1.387],
    ]
    shell(b,steel,rows.map(([d,a,c,h])=>[z+d,(c-a)*.5,h-.119,h,.019,.023,s*(c+a)*.5]))
    t.pipe(hydraulic,[s*.598,1.201,z],[s*.732,1.201,z],.136,mid?16:8)
    if(mid){
      t.pipe(alloy,[s*.713,1.201,z],[s*.754,1.201,z],.082,12)
      t.beam(amber,[s*.473,1.358,z-.552],[s*.477,1.243,z-.778],.039,.092)
      for(const d of [-.061,.082])pin(b,[s*.544,1.411,z+d],top,.024)
    }
  }
  if(!mid)return
  t.box(iron,[0,1.327,z+.391],[.214,.103,.189],.018)
  // Open throat of the fifth wheel. A replaceable horseshoe in
  // hard steel surrounds the pin but leaves the approach from -Z clear.
  const shoe=(profile:[number,number][],start:number,end:number)=>{
    // Partial revolutions already cap both radial ends. Close only
    // the annular underside, without repeating the first rim point.
    const steps=fine?24:12
    t.turn(hydraulic,[0,0,z],profile,steps,[Y,Z,X],start,end)
    const point=(i:number,[y,r]:[number,number]):V=>{
      const a=start+(end-start)*i/steps
      return [r*Math.sin(a),y,z+r*Math.cos(a)]
    }
    const outer=profile[0],inner=profile.at(-1)!
    for(let i=0;i<steps;i++)t.face([
      point(i,outer),point(i+1,outer),point(i+1,inner),point(i,inner),
    ],grit,[0,-1,0])
  }
  shoe([[1.305,.168],[1.379,.168],[1.393,.151],[1.393,.107],
    [1.363,.089],[1.301,.095]],-2.16,2.16)
  for(const s of sides) {
    t.beam(iron,[s*.116,1.376,z-.096],[s*.242,1.325,z-.535],.045,.041,.006)
    // Lines of lubricant on the sliding cheeks join the replaceable
    // semicircular rub plates over the heavy slew bearing.
    shoe([[1.401,.454],[1.416,.446],[1.416,.279],[1.402,.271]],
      s*1.397-.893,s*1.397+.893)
    t.pipe(hydraulic,[s*.587,1.279,z],[s*.812,1.279,z],.061,mid?12:8)
    t.pipe(rivet,[s*.789,1.279,z],[s*.827,1.279,z],.039,6)
    if(!fine)continue
    for(const d of [.021,.244,.451]){
      t.beam(oil,[s*.274,1.414,z+d*.59-.137],[s*.489,1.411,z+d-.211],.008,.014)
    }
    // Fore-aft arrest rack, individual dogs engage the hitch carriage.
    t.box(hydraulic,[s*.471,1.143,z],[.095,.062,1.204],.008)
    for(let j=-3;j<=3;j++)
      t.box(steel,[s*.467,1.174,z+j*.156],[.135,.041,.083],.006)
    t.beam(steel,[s*.328,1.257,z-.217],[s*.766,1.261,z-.367],.034,.042,.007)
    t.pipe(amber,[s*.732,1.261,z-.356],[s*.848,1.261,z-.396],.039,10)
  }
}

// A raised auxiliary engine beside the operator cell leaves an actual
// service trench behind it. The grille and return duct face outboard.
function power(b:Car){
  const {t,mid,theme,fine}=b
  const x=.711
  if(mid)plant(b)
  else shell(b,b.accent,[
    [.688,.249,1.084,1.41,.064,.062,x],
    [.958,.378,1.011,1.591,.073,.111,x],
    [2.431,.378,1.011,1.591,.073,.111,x],
    [2.753,.337,1.037,1.516,.06,.071,x],
    [2.994,.271,1.084,1.351,.039,.048,x],
  ])
  vent(b,[1.12,1.296,1.722],flank(1),1.134,.302,6)
  insert(b,iron,[x,1.223,3.027],front,.419,.185,.04,.057,.013)
  if(theme==='ice'){
    insert(b,b.livery,[x,1.647,1.736],top,.525,1.346,.079,.098,.028)
    if(mid)for(let j=0;j<5;j++)t.box(steel,[x,1.647,1.232+j*.237],[.461,.026,.043],.006)
  } else if(theme==='badlands'){
    t.turn(grit,[x,0,1.292],[[1.555,0],[1.555,.212],[1.756,.212],[1.801,.172],
      [1.855,.172],[1.868,.244],[1.922,.244],[1.922,0]],mid?24:12,[Y,Z,X])
    if(mid)for(const h of [1.612,1.735])t.pipe(steel,[x,h,1.292],[x,h+.034,1.292],.219,16)
  } else {
    t.pipe(hydraulic,[x,1.645,1.137],[x,1.645,2.226],.166,mid?22:10)
    if(mid)for(const z of [1.344,2.011])t.pipe(steel,[x,1.645,z-.02],[x,1.645,z+.02],.173,20)
  }
  if(fine)for(const s of sides)pin(b,[x+s*.138,1.223,3.027],front,.021)
}

function lines(b:Car){
  const {t,mid,fine}=b
  // The couplings remain on the tractor with the trailer absent.
  t.box(iron,[0,1.011,.471],[1.441,.258,.307],mid?.034:0)
  for(const s of sides){
    const x=s*.298
    const path:V[]=[[x,1.355,.918],[x,1.355,.534],[s*.451,1.508,.334],
      [s*.451,1.508,.074],[x,1.349,-.118],[x,1.128,-.118]]
    t.box(iron,[x,1.195,.711],[.227,.438,.326],mid?.014:0)
    t.pipe(copper,[x,1.355,.521],[x,1.355,.583],.066,mid?12:8)
    t.box(steel,[x,1.078,-.097],[.264,.214,.214],mid?.021:0)
    t.beam(iron,[x,.892,.303],[x,1.091,-.161],.084,.11)
    formedTube(t,s>0?amber:seal,path,.039,.093,mid?12:7)
    t.pipe(copper,[x,1.157,-.118],[x,1.267,-.118],.063,mid?14:8)
    if(!mid)continue
    // Coupler covers at the rear of a sprung connection rack. A
    // spare electric lead returns to the bulkhead below each air hose.
    t.box(grit,[x,1.203,.529],[.193,.245,.101],.022)
    t.pipe(rivet,[x,1.209,.509],[x,1.209,.427],.057,14)
    t.pipe(oil,[x,1.209,.435],[x,1.209,.391],.043,14)
    formedTube(t,seal,[[x,1.209,.402],[s*.299,1.209,.321],
      [s*.174,1.295,.26],[s*.174,1.342,-.036],
      [s*.229,1.296,-.123],[s*.231,1.159,-.124]],.021,.044,9)
    if(fine) {
      t.pipe(hydraulic,[x,1.076,-.171],[x,1.076,-.248],.07,14)
      t.pipe(s<0?amber:copper,[x,1.076,-.227],[x,1.076,-.274],.044,10)
      t.box(iron,[s*.342,1.139,-.231],[.11,.036,.097],.006)
    }
    for(let i=0;i<5;i++){
      const z=.117+i*.046
      t.pipe(iron,[s*.451,1.508,z],[s*.451,1.508,z+.016],.044,fine?12:8)
    }
  }
}

export function tractor(b:Car){
  reversing(b,-.293,1.019,-3.161)
  towKit(b)
  const {t,mid,fine}=b
  hitch(b)
  tractorRack(b)
  fifthSupports(b)
  power(b)
  lines(b)
  for(const s of sides){
    const f=flank(s)
    // Battery sled and non-slip boarding step in the long wheel gap.
    if(mid)chargeCover(b,s)
    else shell(b,iron,[
      [-.294,.261,.39,.814,.051,.036,s*.75],
      [-.181,.327,.325,.876,.083,.064,s*.75],
      [1.168,.327,.325,.876,.083,.064,s*.75],
      [1.311,.231,.442,.839,.044,.055,s*.75],
    ])
    t.box(hydraulic,[s*.43,.589,.552],[.249,.349,1.279],mid?.027:0)
    if(!mid)insert(b,b.ink,[1.101*s,.612,.525],f,1.163,.372,.063,.059,.014)
    insert(b,grit,[s*.861,.934,.716],top,.498,1.284,.088,.099,.018)
    t.box(b.accent,[s*.786,.371,-2.868],[.423,.149,.193],mid?.019:0)
    if(mid){
      for(let j=0;j<8;j++)t.box(steel,[s*.861,.935,.202+.143*j],[.357,.014,.046],fine?.003:0)
      for(const q of sides){
        const z=.512+q*.444
        insert(b,steel,[s*1.113,.608,z],f,.062,.307,.012,.038,.005)
        if(fine)for(const u of sides)pin(b,[s*1.113,.608+.109*u,z],f,.012)
      }
      insert(b,oil,[s*1.116,.644,.414],f,.389,.186,.027,.03,.008)
      insert(b,b.accent,[s*1.123,.656,.417],f,.34,.139,.022,.018,.006)
      for(const z of [.298,.537])pin(b,[s*1.123,.675,z],f,.015)
      insert(b,amber,[s*1.119,.662,.804],f,.082,.151,.016,.047,.007)
      for(const z of [-2.233,-1.013]){
        t.box(iron,[s*.894,1.052,z],[.213,.051,.321],.011)
        t.box(b.livery,[s*.92,1.079,z],[.104,.019,.229])
      }
    }
  }
  if(fine){
    const back=end(-1)
    insert(b,iron,[-.471,1.149,.735],back,.62,.114,.019,.137,.013)
    for(const s of sides)pin(b,[-.471+s*.211,1.149,.735],back,.017)
  }
}
