import { type Car, iron, sides, seal, steel } from '../../../urban/fleet/schedule'
import { type V, Y, Z, X } from '../../../vessel/geometry'
import { formedTube, metal } from '../../../port/metalwork'
import { amber, end, flank, front, grit, hydraulic, insert, oil, pin, shell, top } from './form'

const sand=metal.grit(0x6d5943),rim=metal.turned(0x9a9790)
const grille=metal.grate(0x454846)

// The casting under a fifth wheel is loaded at the two trunnions.
// Its long feet land on the carrier, across the tandem axle centre.
// A tapered plate behind each horn resists the reverse coupling load.
export function fifthSupports(b:Car) {
  const {t,fine,mid}=b
  const z=-1.57
  for(const s of sides){
    const f=flank(s),x=.511*s
    const foot:V=[x,0,z]
    shell(b,iron,[
      [1.067,.126,-.568,.54,.064,.073],
      [1.112,.149,-.536,.513,.061,.073],
      [1.149,.143,-.497,.466,.082,.098],
    ],foot,top)
    shell(b,hydraulic,[
      [1.116,.088,-.399,.419,.033,.041],
      [1.164,.106,-.309,.311,.042,.033],
      [1.27,.084,-.149,.149,.027,.028],
      [1.298,.063,-.072,.072,.02,.021],
    ],foot,top)
    if(!mid)continue
    for(const q of sides){
      const v=z+q*.312
      t.beam(steel,[s*.609,1.141,v],[s*.612,1.238,z+q*.083],.053,.041,.007)
      t.pipe(iron,[s*.564,1.139,v],[s*.564,1.16,v],.034,9)
      if(fine)pin(b,[s*.564,1.16,v],top,.021)
    }
    // Lock position can be read from either side. The driver side also
    // carries the draw release with a forged return spring and safety dog.
    insert(b,seal,[s*.661,1.11,z-.18],f,.424,.069,.012,.06,.005)
    insert(b,b.livery,[s*.663,1.11,z-.179],f,.392,.042,.007,.023)
    if(fine)for(let j=-2;j<=2;j++)
      t.box(j===1?amber:iron,[s*.664,1.104,z-.18+j*.072],[.009,.027,.016])
    t.pipe(iron,[s*.691,1.206,z+.078],[s*.731,1.206,z+.078],.047,12)
    pin(b,[s*.731,1.206,z+.078],f,.022)
    if(s>0)continue
    t.pipe(hydraulic,[-.431,1.233,z+.207],[-.898,1.233,z+.207],.0185,9)
    formedTube(t,amber,[[-.883,1.233,z+.207],[-.979,1.233,z+.207],
      [-.979,1.225,z+.345],[-.894,1.225,z+.345]],.021,.029,9)
    t.pipe(steel,[-.902,1.225,z+.345],[-.495,1.225,z+.345],.018,9)
    // Swaged sleeves close both open ends of the bent release handle.
    t.pipe(grit,[-.869,1.233,z+.207],[-.91,1.233,z+.207],.028,12,.024)
    t.pipe(grit,[-.879,1.225,z+.345],[-.918,1.225,z+.345],.027,12,.024)
    t.box(iron,[-.637,1.169,z+.314],[.101,.127,.114],.011)
    if(fine)for(let j=0;j<6;j++){
      const v=-.833+j*.029
      t.pipe(grit,[v,1.233,z+.207],[v+.015,1.233,z+.207],.028,8)
    }
  }
  if(!mid)return
  // A fore service walk is slotted for condensate and oil. Bolt it
  // across both stringers below the air lines, clear of the pin sweep.
  for(const s of sides)t.box(iron,[s*.357,.932,-.484],[.086,.168,.512],.018)
  insert(b,grille,[0,1.026,-.508],top,1.063,.39,.057,.065,.009)
  for(const s of sides){
    t.box(steel,[s*.481,1.025,-.508],[.058,.022,.312])
    if(fine)for(const q of sides)pin(b,[s*.479,1.036,-.508+.098*q],top,.012)
  }
  if(fine)for(let j=-4;j<=4;j++)
    t.box(oil,[.097*j,1.028,-.506],[.032,.008,.255])
}

// The municipal cab has a gutter-mounted screen guard and filter
// access. Its two dirt guards pivot up out of the nozzle's path.
export function sweepService(b:Car){
  const {t,mid,fine}=b
  if(!mid)return
  shell(b,iron,[
    [1.729,.746,1.984,2.11,.021,.029,.023],
    [1.842,.719,2.015,2.1,.023,.024,.023],
    [1.912,.626,2.051,2.087,.009,.012,.023],
  ])
  insert(b,b.accent,[.023,2.062,1.918],front,1.213,.029,.01,.031)
  const gritCoat=b.theme==='badlands'?sand:grit
  for(const s of sides){
    const f=flank(s)
    t.beam(steel,[s*.712+.023,2.057,1.746],[s*.62+.023,2.047,1.899],.042,.026,.006)
    insert(b,amber,[s*.466+.023,2.063,1.923],front,.139,.021,.005,.021)
    // Removable deflectors keep debris away from the rotating brush
    // mounts. The soil collector drops behind the front tyre.
    const x=s*.882
    shell(b,iron,[
      [.618,.082,.287,.759,.04,.028,x],
      [.652,.084,.243,.778,.034,.031,x],
      [.676,.063,.269,.692,.029,.036,x],
    ])
    t.box(oil,[s*.813,.298,.61],[.279,.131,.033],.012)
    insert(b,gritCoat,[s*.981,.513,.643],f,.092,.369,.018,.061,.006)
    pin(b,[s*.981,.651,.642],f,.017)
    const hose:V[]=[[s*.744,.916,1.969],[s*.857,.916,1.913],
      [s*.939,.771,1.892],[s*.971,.644,1.852],[s*.97,.565,1.844]]
    formedTube(t,hydraulic,hose,.026,.044,fine?11:7)
    t.pipe(steel,[s*.971,.575,1.844],[s*.971,.513,1.844],.049,10)
    t.pipe(amber,[s*.971,.528,1.844],[s*.971,.47,1.852],.034,10,.026)
    // A short wear strip sacrificially takes most of the front spray.
    insert(b,gritCoat,[s*.984,.531,1.847],f,.121,.23,.021,.068,.008)
    if(fine){
      t.pipe(oil,[s*.971,.477,1.851],[s*.971,.46,1.853],.021,10)
      for(const q of sides)pin(b,[s*.984,.531+q*.083,1.846],f,.011)
      t.pipe(rim,[s*.892,.648,.646],[s*.948,.648,.646],.035,9)
    }
  }
  // Pressure clock, oil guard and recoil shoe on the front manifold.
  const x=.123
  insert(b,iron,[x,.382,2.057],front,.385,.099,.016,.06,.006)
  insert(b,grille,[x,.386,2.062],front,.319,.062,.014,.018)
  t.pipe(steel,[x,.387,2.05],[x,.387,2.065],.039,12)
  t.pipe(oil,[x,.387,2.061],[x,.387,2.068],.029,12)
  if(fine)t.beam(b.livery,[x-.011,.373,2.0668],[x+.015,.4,2.0668],.003,.004)
}

// A hinged ladder lands under the reefer's high cab, forward of the
// compressor panel and aft of the front steering cone. Each tread
// returns under the two uprights. The lower one is a suspended toe.
export function reeferSteps(b:Car,s:number) {
  const {mid,t,fine}=b
  if(!mid)return
  const f=flank(s)
  for(const v of [1.018,1.342]){
    t.beam(iron,[s*1.072,.365,v],[s*1.05,1.125,v],.052,.069,.009)
    t.beam(hydraulic,[s*1.055,1.09,v],[s*.851,1.178,v],.072,.056,.006)
    t.beam(steel,[s*1.068,.404,v],[s*.897,.414,v],.054,.069)
    if(fine)for(const y of [.432,.782]){
      insert(b,seal,[s*1.101,y,v],f,.091,.076,.017,.039,.004)
      pin(b,[s*1.101,y,v],f,.016)
    }
  }
  for(let j=0;j<3;j++){
    const y=.482+j*.258,x=1.099-j*.019
    insert(b,grille,[s*x,y,1.183],top,.157,.442,.029,.039,.007)
    t.box(j===0?amber:iron,[s*(x+.071),y-.026,1.183],[.026,.042,.39],.006)
    if(fine)for(let k=-2;k<=2;k++)
      t.box(steel,[s*x,y+.002,1.183+k*.069],[.112,.008,.025])
  }
  // Bonded supports break up the refrigeration fairing and let
  // a crumpled corner be replaced without taking off the entire roof.
  const rear=end(-1)
  const p:V=[s*.868,2.409,1.654]
  t.loft(steel,[[-.099,.064,.052,.013],[.083,.055,.044,.016]],p,[Z,X,Y])
  insert(b,oil,[s*.868,2.409,1.55],rear,.084,.071,.009,.044)
  if(fine)pin(b,[s*.868,2.463,1.649],top,.018)
}
