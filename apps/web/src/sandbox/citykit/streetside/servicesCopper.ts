import { agency } from '../merchants/agency'
import { formedTube, metal } from '../../port/metalwork'
import { balerOutline, dispatchOutline, rotorOutline } from './servicesMid.ts'
import { X, Y, Z } from '../../vessel/geometry'
import { commutator, pneumatics, pressHead } from './servicesCopperTrim.ts'
import { type Shop, bronze, chrome, cutout, dial, ember, frame, gasket,
  hands, hose, iron, paper, pilot, red, safety, shoe, zinc } from './servicesKit.ts'

const brick=metal.enamel(0x784331), salt=metal.ceramic(0xc4b599)
const umber=metal.carbon(0x524035), sand=metal.enamel(0xb1804f)
const oil=metal.satin(0x534b42), green=metal.enamel(0x2e534e)
const dust=metal.grit(0x987756), cast=metal.satin(0x947454)

// Dust-rated rotary converter. Its end cover, coupling and outboard
// bearing can come off through the open end of the two-legged sun hood.
export function rotor(a:Shop){
  const {t,fine,box,cover,label,grille,pull,bolt}=a
  box(dust,-.039,.068,-.019,3.327,.136,1.523)
  box(iron,-.034,.238,-.065,3.197,.273,1.089)
  box(umber,-1.059,1.087,-.113,1.041,1.466,1.204)
  cover(brick,-1.064,1.103,.571,.965,1.324,.131,.062)
  box(sand,-1.039,1.841,-.107,1.163,.126,1.28)
  label('480 V',-1.249,1.584,.571,.403,.126)
  cutout(a,-1.227,1.145,.571)
  grille(-1.054,.702,.571,.744,.243,4,zinc)
  const y=1.069,z=-.09
  t.pipe(oil,[-.513,y,z],[1.367,y,z],.581,fine?26:10)
  t.pipe(cast,[1.286,y,z],[1.524,y,z],.507,fine?26:10,.439)
  t.pipe(iron,[1.488,y,z],[1.635,y,z],.226,fine?18:7)
  for(const x of [-.161,1.125]){
    box(frame,x,.442,-.122,.294,.318,.94)
    t.pipe(brick,[x-.086,y,z],[x+.086,y,z],.634,fine?24:9)
  }
  // The outboard half of the screen clears the service end.
  for(const x of [-.521,1.204])box(iron,x,1.169,-.666,.117,1.842,.165)
  box(sand,.276,2.036,-.02,2.766,.126,1.574)
  box(brick,.29,1.974,.723,2.831,.145,.121)
  if(!fine)return rotorOutline(a)
  // Rib pack and through bolts on the motor casting.
  for(let i=0;i<9;i++){
    const x=.038+i*.117
    t.pipe(umber,[x-.014,y,z],[x+.014,y,z],.611,18)
  }
  for(let j=0;j<8;j++){
    const q=(j+.5)*Math.PI/4,dy=Math.cos(q)*.35,dz=Math.sin(q)*.35
    t.pipe(chrome,[1.503,y+dy,z+dz],[1.562,y+dy,z+dz],.032,6)
  }
  box(gasket,.459,1.101,.524,1.141,.254,.103)
  box(zinc,.466,1.105,.577,1.171,.099,.03)
  for(const x of [-.044,.962])bolt(x,1.105,.592,.023)
  box(iron,.469,.304,.542,1.879,.108,.209)
  box(brick,.479,.296,.649,1.572,.083,.038)
  for(let i=0;i<6;i++){
    const x=-.86+i*.469
    box(cast,x,2.107,-.034,.068,.057,1.471)
    box(iron,x,1.976,.779,.064,.066,.035)
    bolt(x,1.976,.7965,.013)
  }
  for(const x of [-.521,1.204])
    t.beam(oil,[x,1.624,-.609],[x,2.011,-.222],.096,.098)
  // Braided conduit enters the drive low, separate from the switch arm.
  formedTube(t,hose,[[-.668,.99,.502],[-.668,.99,.719],[-.668,.541,.719],[.334,.541,.719],[.334,.541,.083]],.043,.093,8)
  for(const x of [-.313,.141])box(oil,x,.47,.609,.074,.251,.331)
  box(frame,-.876,1.15,.565,.229,.269,.084)
  t.pipe(chrome,[-.876,1.167,.592],[-.876,1.167,.641],.091,13)
  t.pipe(paper,[-.876,1.167,.623],[-.876,1.167,.653],.073,15)
  t.beam(iron,[-.912,1.13,.656],[-.837,1.205,.656],.012,.017)
  pull(-.889,.926,.571,.228)
  box(safety,-1.041,.354,.527,.843,.037,.167)
  box(iron,-1.053,1.172,-.721,.903,1.219,.086)
  for(let i=0;i<6;i++)box(cast,-1.045,.757+.16*i,-.754,.789,.078,.087)
  commutator(a)
}

// Opposed pneumatic dispatch cylinders. The sprung half doors turn
// into the column and the roller beds meet separate receiver catches.
export function dispatch(a:Shop){
  const {t,fine,box,cover,label,bolt}=a
  box(shoe,0,.064,-.05,3.343,.128,1.504)
  box(green,0,.328,-.194,3.259,.454,1.059)
  box(iron,0,1.038,-.594,3.219,1.691,.349)
  box(oil,.009,1.19,-.018,.72,1.616,1.042)
  cover(salt,0,1.362,.572,.659,1.212,.099,.053)
  box(green,0,1.254,.585,.531,.539,.069)
  box(dial,0,1.318,.623,.412,.238,.041)
  box(sand,0,1.952,-.077,3.494,.139,1.496)
  box(brick,0,1.881,.668,3.414,.137,.135)
  agency(a)
  for(const s of hands){
    const x=s*.974
    t.pipe(iron,[x,.445,-.042],[x,1.968,-.042],.487,fine?24:9)
    t.pipe(sand,[x,1.989,-.139],[x,2.269,-.139],.353,fine?22:8,.262)
    t.pipe(gasket,[x,2.212,-.139],[x,2.336,-.139],.247,fine?20:7)
    box(s===1?green:brick,x,.804,.192,1.013,.496,1.13)
    box(zinc,x,1.032,.447,.893,.091,.618)
    box(gasket,x,1.381,.444,.713,.653,.183)
    box(s===1?salt:sand,x,1.641,.544,.806,.178,.122)
    if(!fine){
      // Fold a continuous transfer shoe over the bed. The front roll
      // stays at the actual 1.123 m loading height, including at range.
      const lo=x-.386,hi=x+.386
      t.face([[lo,1.068,.64],[hi,1.068,.64],[hi,1.124,.752],[lo,1.124,.752]],oil,[0,-1,.5])
      t.face([[lo,1.124,.752],[hi,1.124,.752],[hi,1.071,.514],[lo,1.071,.514]],zinc,[0,1,-.223])
      continue
    }
    label(s<0?'SEND':'TAKE',x,1.643,.605,.373,.101)
    for(const k of hands){
      const u=x+k*.403
      box(cast,u,1.292,.445,.096,.519,.278)
      box(chrome,u,1.356,.582,.049,.256,.039)
      bolt(u,1.272,.6015,.014)
      box(iron,u,1.049,.634,.078,.142,.323)
      t.pipe(zinc,[x+k*.239,2.032,-.371],[x+k*.239,2.181,-.371],.038,8)
    }
    for(let j=0;j<4;j++){
      const z=.528+j*.074
      t.pipe(oil,[x-.397,1.091,z],[x+.397,1.091,z],.032,9)
    }
    box(frame,x,.795,.75,.808,.303,.078)
    for(const k of hands)box(iron,x+.354*k,.772,.797,.08,.219,.048)
    box(safety,x,.821,.792,.497,.031,.024)
    box(s===1?pilot:ember,x,1.507,.535,.354,.038,.021)
    // Short shut-off at the back of each receiver.
    t.pipe(green,[x,1.371,-.61],[x,1.371,-.826],.185,15)
    t.pipe(umber,[x,1.371,-.797],[x,1.371,-.866],.127,13)
    box(zinc,s*1.531,1.196,-.663,.121,1.473,.261)
  }
  if(!fine)return dispatchOutline(a)
  box(ember,0,1.363,.6435,.191,.027,.018)
  for(const k of [-1,0,1])box(k?paper:red,.131*k,1.093,.625,.083,.067,.043)
  box(iron,0,1.607,.567,.363,.077,.051)
  box(pilot,0,1.605,.59,.218,.023,.026)
  box(iron,0,.657,.538,.543,.164,.147)
  box(oil,0,.644,.608,.418,.061,.043)
  for(let i=0;i<5;i++)box(cast,0,.209+.124*i,-.761,.523,.057,.104)
  pneumatics(a)
}

// Rear-fed paper and metal baler. The two hydraulic rams sit under one
// keeper. A sliding throat guard keeps the dies behind the intake lip.
export function baler(a:Shop){
  const {t,fine,box,cover,grille,label,bolt}=a
  box(dust,-.028,.079,-.009,3.447,.158,1.661)
  box(iron,.015,.281,-.021,3.288,.283,1.437)
  box(brick,-.39,.806,-.051,2.351,.827,1.282)
  box(gasket,-.392,1.345,-.121,2.094,.47,1.078)
  box(umber,-.401,1.707,-.022,2.093,.369,1.375)
  box(sand,-.393,1.725,.649,2.017,.304,.135)
  label('SCRAP',-.693,1.733,.7165,.542,.128)
  box(oil,1.245,.927,-.07,.747,1.127,1.356)
  cover(green,1.244,1.027,.674,.672,.876,.109,.058)
  grille(1.237,.871,.674,.527,.211,5,iron)
  box(safety,1.241,1.287,.676,.486,.168,.053)
  t.pipe(red,[1.234,1.279,.683],[1.234,1.279,.784],.066,fine?14:6)
  box(brick,-.385,2.546,-.079,2.139,.212,1.033)
  for(const s of hands){
    const x=-.386+s*.618,u=-.397+s*1.103
    box(brick,u,1.425,-.277,.238,2.117,.812)
    t.pipe(frame,[x,2.089,-.029],[x,2.517,-.029],.229,fine?19:8)
    t.pipe(chrome,[x,1.846,-.029],[x,2.167,-.029],.118,fine?17:7)
    box(iron,u,1.059,.434,.188,1.329,.518)
    if(!fine)continue
    for(const y of [2.141,2.401])
      t.pipe(cast,[x,y-.042,-.029],[x,y+.042,-.029],.262,18)
    t.pipe(iron,[x,1.874,-.029],[x,1.968,-.029],.204,15)
    box(zinc,u,1.113,.661,.112,1.118,.104)
    for(const y of [.663,1.066,1.549])bolt(u,y,.713,.031)
    box(bronze,x,2.569,.425,.282,.109,.082)
    bolt(x,2.569,.466,.032)
    box(iron,x,.247,.713,.356,.158,.082)
    box(umber,u,1.153,-.649,.136,1.492,.161)
  }
  box(cast,-.41,1.186,.555,1.965,.096,.413)
  if(!fine)return balerOutline(a)
  for(let j=0;j<7;j++){
    const x=-1.139+j*.246
    box(iron,x,.788,.611,.113,.557,.128)
    box(sand,x,.571,.682,.086,.062,.037)
    box(zinc,x,1.451,.439,.121,.154,.079)
    box(soiled,x,1.199,.738,.17,.068,.087)
  }
  box(iron,-.414,1.512,.532,1.881,.084,.297)
  box(safety,-.398,1.478,.668,1.743,.063,.072)
  box(iron,1.245,1.61,-.285,.527,.39,.637)
  t.pipe(zinc,[1.245,1.686,-.306],[1.245,1.881,-.306],.152,14)
  for(const s of hands){
    const x=1.243+s*.124,z=-.086+s*.083
    formedTube(t,hose,[[x,1.757,z],[x,2.259,z],[.291,2.259,z]],.036,.134,8)
  }
  box(iron,1.235,1.109,.676,.416,.102,.069)
  for(let i=0;i<3;i++)box(i?gasket:ember,1.125+.11*i,1.108,.71,.086,.039,.021)
  t.pipe(brick,[1.232,.787,-.607],[1.232,.787,-.823],.256,18)
  t.turn(iron,[1.232,.787,-.786],[[-.021,.181],[-.067,.181],[-.067,.223],[-.053,.268],[-.021,.268]],16,[Z,X,Y])
  pressHead(a)
}
const soiled=metal.satin(0x6c6151)
