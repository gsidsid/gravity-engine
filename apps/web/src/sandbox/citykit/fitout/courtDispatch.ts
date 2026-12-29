import { metal } from '../../port/metalwork'
import { Y, Z, X } from '../../vessel/geometry'
import { brass, gun, hands, iron, nickel, oxide, seal, shell, steel } from './supportsKit'
import { carousel, collection, locker, pickup } from './passKeys'
import type { Bay } from './courtBay'

const nickelBlue=metal.turned(0x738e91),bronze=metal.satin(0x97623f)
const key=metal.ceramic(0xc7c9bb),wood=metal.grit(0x694d3b)
const sleeve=metal.satin(0x5c625d),jade=metal.enamel(0x48665c)

// A captive key carrier rides a shuttle rail in front of the safe.
// Inactive compartments are locked off by an opaque steel cassette.
// The runner and its motor remain visible behind the narrow guard.
function traveller(r:Bay){
  const {t,at,box,b}=r
  const x=-3.329
  const skin=b.dry?bronze:b.ice?nickelBlue:jade
  box(iron,-3.244,.731,-.512,5.673,.573,1.118)
  box(skin,x,.693,.069,5.306,.317,.072)
  box(steel,x,.985,-.527,5.624,.124,1.236)
  box(sleeve,x,2.981,-.512,5.595,.641,1.231)
  box(gun,x,2.784,.082,5.39,.166,.153)
  box(skin,x,3.009,.093,5.219,.221,.109)
  for(const s of hands){
    const a=x+s*2.681
    box(iron,a,1.828,-.546,.182,1.866,1.244)
    box(skin,a,1.865,.071,.234,1.984,.129)
    box(nickel,a,1.845,.14,.039,1.763,.04)
  }
  box(gun,x,1.803,-.992,5.339,1.587,.331)
  carousel(locker(r))
  for(const a of [x-1.817,x+.71,x+2.204]){
    box(iron,a,1.011,.216,.061,.106,.411)
    box(steel,a,1.281,.388,.053,.591,.041)
  }
  t.pipe(sleeve,at(x-2.734,1.552,.377),at(x+2.736,1.552,.377),.032,7)
  box(nickelBlue,x,1.106,.373,5.364,.056,.077)
  if(b.ice){
    // Frost installations put the trace heater and its return elbow
    // behind the guard, on the underside of the travelling head.
    box(gun,x,2.703,.179,5.501,.074,.19)
    for(const k of hands)box(nickel,x+k*2.632,2.678,.247,.126,.134,.075)
    t.pipe(bronze,at(x-2.638,2.684,.288),at(x+2.638,2.684,.288),.027,7)
  }
}

function drawer(r:Bay){
  const {b,at,t,box}=r
  const x=1.588
  const skin=b.ice?steel:b.dry?oxide:shell
  box(skin,2.726,.73,-.518,6.418,.562,1.147)
  box(seal,x,.965,-.38,3.109,.181,1.24)
  r.shoe(steel,x,-.302,3.062,1.454,1.022,1.091,.076)
  box(iron,x,2.759,-.497,3.083,.986,1.211)
  box(brass,x,2.435,.104,2.912,.111,.073)
  box(wood,x,2.787,.093,2.764,.456,.067)
  box(nickel,x,2.892,.126,1.571,.035,.032)
  for(const s of hands){
    const z=x+s*1.448
    box(iron,z,1.923,-.476,.221,2.807,1.241)
    box(nickel,z,1.911,.142,.103,2.39,.089)
  }
  // Through transfer. A recessed dark drawing slot lies below the
  // opaque security screen. The handoff on the public side is a real
  // pan with back, cheeks and a lip, open toward the awaiting customer.
  const k=locker(r)
  pickup(k,x)
  box(steel,x,1.436,-.334,2.78,.115,.719)
  box(iron,x,1.204,-.864,2.899,.447,.118)
  box(gun,x-.34,1.101,-.189,1.222,.048,1.143)
  for(const s of hands)box(nickel,x-.34+s*.583,1.147,-.196,.064,.096,1.098)
  box(brass,x-.342,1.165,-.694,1.124,.13,.107)
  box(steel,x-.334,1.144,.349,1.182,.066,.094)
  collection(k,x)
  // A lipped contact reader and protected receiver on the right.
  const a=x+.83
  t.loft(iron,[[1.077,.237,.228,.037],[1.238,.237,.228,.037],
    [1.326,.135,.218,.042,-.088,0]],at(a,0,.118),[Y,Z,X])
  box(nickel,a,1.3,.11,.393,.057,.16)
  box(seal,a,1.328,.122,.339,.027,.108)
  box(key,a+.107,1.344,.12,.062,.014,.05)
}

function chute(r:Bay){
  const {box,t,at,b}=r
  const x=4.476
  box(gun,x,1.99,-.541,2.831,2.472,1.142)
  box(b.ice?nickelBlue:b.dry?oxide:jade,x,1.978,.02,2.449,2.135,.08)
  box(iron,x,1.651,.065,1.276,1.083,.063)
  r.panel(steel,x,1.608,.099,1.147,.806,.153,.061)
  box(seal,x,1.717,.174,.873,.214,.048)
  box(nickel,x,1.771,.208,.837,.065,.067)
  r.shoe(iron,x,.223,.947,.202,1.559,1.631,.036)
  t.pipe(bronze,at(x-.379,1.334,.165),at(x-.379,1.334,.227),.069,9)
  for(const s of hands)box(steel,x+s*1.035,1.876,.061,.049,1.851,.047)
  box(seal,x,2.664,.059,1.855,.266,.038)
  const {ridge}=locker(r)
  const rows=b.dry?4:3
  for(let j=0;j<rows;j++)
    ridge(j===0?nickel:sleeve,x,2.583+j*.173/(rows-1),.078,1.742,.037,.036)
  if(b.dry)box(oxide,x,2.797,.131,1.977,.089,.163)
}

export function courtDispatch(r:Bay){
  traveller(r)
  drawer(r)
  chute(r)
}
