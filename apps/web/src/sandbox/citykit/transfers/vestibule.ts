import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { label } from '../../port/legends'
import { cast, lamp, legend, pad, slab } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { call, doors, frost, glass, jade, lineboard, ribbon, routes, shade, sign, slip } from './finishes'

// Three service positions at the staffed counter, two self-service
// machines opposite. The middle 5.6 m stay free from the kerb to the lift.
function tickets(d:Yard) {
  const {box,mid,fine}=d
  pad(d,-7.51,4.362,6.19,5.392,0,.293,.439,shade,.067)
  pad(d,-7.51,6.414,6.133,1.179,.172,1.068,.217,d.service,.043)
  pad(d,-7.51,6.449,6.393,1.207,1.009,1.171,.191,frost,.034)
  for(const s of sides)box(rib,-7.51+2.878*s,2.025,4.86,.283,3.598,3.416)
  pad(d,-7.51,4.878,6.443,4.661,3.536,4.098,.48,d.alum,.081)
  box(ink,-7.51,3.829,7.182,4.316,.413,.118)
  legend(d,'TICKETS',-7.51,3.829,7.26,3.417,.274,jade)
  for(const x of [6.181,8.961]){
    pad(d,x,5.87,2.18,1.607,0,2.58,.213,d.spine,.084)
    slab(d,[x,1.529,1.83,1.552,.181],6.57,6.764,shade,.051)
    box(glass,x,1.794,6.771,1.489,.869,.141)
    box(jade,x,2.376,6.656,1.753,.14,.147)
    if(!mid)continue
    box(d.lip,x,1.078,6.859,1.57,.296,.395)
    box(ink,x,1.136,7.03,1.177,.074,.097)
    box(frost,x-.286,1.896,6.841,.628,.081,.038)
    if(fine){
      for(let i=-2;i<=2;i++)box(i===2?lamp:d.lip,x+i*.264,1.514,6.846,.217,.11,.042)
      for(let i=0;i<3;i++)box(rib,x,.356+.074*i,6.674,1.332,.035,.068)
    }
  }
  if(!mid)return
  box(lamp,-7.51,3.524,6.424,5.242,.128,.417)
  for(const x of [-9.346,-7.51,-5.674]){
    box(d.lip,x,1.274,6.625,.511,.261,.491,.066)
    box(ink,x,1.367,6.846,.441,.139,.089)
    box(jade,x,1.393,6.884,.246,.038,.043)
    if(fine){
      box(cast,x,1.559,6.107,.091,.894,.091)
      slab(d,[x,1.883,.793,.521,.037],6.053,6.213,shade,.033)
      box(d.sheen,x,1.883,6.212,.727,.449,.04)
    }
  }
  for(const s of sides)box(glass,-7.51+s*.918,2.329,6.16,.046,2.424,.952)
}

function lobby(d:Yard) {
  const {box,mid,fine}=d
  for(const s of sides){
    doors(d,s*1.793,-9.3)
    call(d,s*3.492,-9.3)
    ribbon(returnWall(d,-s*11.2,-.641,s<0?-1:1),0,3.87,0,11.5,3.127)
    box(d.service,s*5.83,3.789,-9.27,1.631,7.469,.724)
    box(jade,s*5.83,4.852,-8.903,.169,3.173,.132)
    if(!mid)continue
    sign(d,s*5.83,1.52,-8.908,1.347,label.lift)
    for(const x of [4.61,9.12]){
      box(rib,s*x,8.284,2.87,.719,.474,22.26)
      for(let j=0;j<5;j++)box(j%3?lamp:jade,s*x,8.061,-5.044+3.912*j,.361,.154,3.47)
    }
    if(fine)for(const j of [-1,1]){
      box(ink,s*8.367,2.06+j*.717,-9.282,3.18,.927,.267)
      box(d.sheen,s*8.367,2.06+j*.717,-9.152,2.996,.802,.125)
    }
  }
  lineboard(d,0,3.57,-9.3,'CITY LIFTS')
  tickets(d)
  if(!mid)return
  const z=11.837
  box(shade,0,6.211,z,6.482,.786,.353)
  sign(d,-1.591,6.211,z+.176,2.457,label.lift)
  sign(d,1.591,6.211,z+.176,2.457,label.transit)
  for(const s of sides){
    box(d.lip,s*2.718,7.503,z,.128,2.061,.127)
    if(fine)box(zinc,s*2.718,7.918,z,.217,.112,.262)
  }
}

export function vestibule(d:Yard,purpose:number) {
  const {box,mid,fine}=d
  const route=routes[purpose]
  // The heavy inner cheeks carry a lintel, never a wall across the door.
  for(const s of sides){
    const x=s*7.24
    pad(d,x,19.18,7.92,6.18,0,8.54,.58,d.hull,.144)
    box(d.service,s*3.215,2.777,21.918,.73,5.554,.987)
    box(jade,s*3.207,2.653,22.405,.107,4.757,.156)
    ribbon(d,s*7.205,2.86,22.27,6.06,3.671)
    sign(d,s*4.213,1.53,22.462,.869,s<0?label.transit:label.lift)
    if(!mid)continue
    box(d.lip,s*10.68,4.046,22.26,.386,7.809,.836)
    box(ink,s*10.688,4.116,22.671,.274,7.436,.117)
    box(route.paint,s*10.69,4.738,22.732,.147,4.936,.084)
    if(fine)for(let i=0;i<9;i++)box(rib,s*10.69,.836+.766*i,22.763,.336,.092,.119)
  }
  pad(d,0,19.26,22.722,6.802,5.34,8.62,.793,route.paint,.192)
  box(shade,0,6.604,22.572,9.26,1.411,.221)
  lineboard(d,0,6.621,22.6825,'INTERCHANGE')
  box(lamp,0,5.337,21.14,5.31,.223,.764)
  d.g.lamp([0,5.194,21.14],lamp[0],1.86,3.21)
  if(mid){
    for(const s of sides){
      box(shade,s*7.344,6.605,22.611,4.663,.812,.212)
      legend(d,route.name,s*7.344,6.605,22.736,4.296,.387,jade)
    }
  }
  lobby(d)
}

// A second, completely independent security line. A scanner and
// retractable bollards protect the gallery in front of the rear shutter.
export function cargo(d:Yard) {
  const {box,mid,fine}=d
  const x=27.21
  box(d.service,x,4.226,-14.33,7.817,8.452,.623)
  box(slip,x,3.251,-14.032,7.218,6.502,.201)
  for(const s of sides){
    const a=x+3.629*s
    box(ink,a,3.919,16.041,.724,7.838,8.694)
    box(d.lip,a,3.138,20.382,.547,6.276,.381)
    box(lamp,a,4.547,20.579,.349,1.883,.081)
    box(shade,x+3.691*s,3.634,-13.773,.579,7.268,1.262)
    if(!mid)continue
    box(cast,x+s*3.367,6.416,1.911,.383,.317,31.624)
    box(rib,x+s*3.274,2.593,11.831,.439,5.186,1.106)
    sign(d,x+s*3.272,2.355,12.384,.382,label.warning)
    if(fine)for(let i=0;i<8;i++)box(zinc,a,1.477+i*.47,20.573,.417,.039,.047)
  }
  box(d.hull,x,7.269,18.829,7.774,2.478,4.425)
  sign(d,x,7.133,21.041,3.361,label.cargo)
  box(d.feature,x,6.127,20.932,6.439,.346,.36)
  if(!mid)return
  for(let i=1;i<=14;i++)box(i===5?d.feature:d.lip,x,i*.423,-13.924,6.687,.067,.09)
  for(let i=-2;i<=2;i++){
    const p=x+i*1.331
    d.t.pipe(rib,[p,0,13.486],[p,1.134,13.486],.217,12)
    d.t.pipe(d.feature,[p,.905,13.486],[p,1.124,13.486],.237,12)
    d.t.pipe(lamp,[p,1.108,13.486],[p,1.156,13.486],.187,12)
  }
}
