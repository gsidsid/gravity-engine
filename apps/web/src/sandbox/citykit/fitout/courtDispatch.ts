import { metal } from '../../port/metalwork'
import { Y, Z, X } from '../../vessel/geometry'
import { brass, gun, hands, iron, nickel, oxide, seal, shell, steel } from './supportsKit'
import type { Bay } from './courtBay'

const nickelBlue=metal.turned(0x738e91),bronze=metal.satin(0x97623f)
const paper=metal.cord(0xc2ad8a)
const key=metal.ceramic(0xc7c9bb),wood=metal.grit(0x694d3b)
const sleeve=metal.satin(0x5c625d),jade=metal.enamel(0x48665c)

// A captive key carrier rides a shuttle rail in front of the safe.
// Inactive compartments are locked off by an opaque steel cassette.
// The runner and its motor remain visible behind the narrow guard.
function traveller(r:Bay){
  const {t,at,box,b}=r
  const x=-3.329,cart=-4.054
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
  // Side-closing armour and a pair of exposed keystone pockets. The
  // pocket behind the carriage is open, leaving room for its fingers.
  for(const [a,w] of [[-5.34,.913],[-2.714,.983],[-1.529,1.316]]){
    box(b.dry?iron:skin,a,1.821,-.821,w,1.261,.081)
    box(steel,a,2.421,-.778,w-.081,.053,.046)
    box(iron,a+.081,1.659,-.768,w*.544,.112,.048)
    box(brass,a+.146,1.634,-.733,.136,.038,.046)
  }
  for(const a of [-4.662,-3.608]){
    box(seal,a,1.925,-.772,.354,.608,.129)
    box(nickel,a,1.895,-.692,.292,.478,.062)
    box(gun,a,1.943,-.662,.241,.29,.057)
    box(key,a,1.889,-.632,.157,.057,.042)
  }
  for(const y of [1.228,2.388]){
    box(iron,x,y,-.401,5.409,.159,.226)
    box(nickelBlue,x,y+.021,-.292,5.244,.073,.058)
    box(brass,x+.092,y-.037,-.277,4.917,.026,.046)
  }
  r.panel(shell,cart,1.802,-.231,.495,1.369,.212,.052)
  box(steel,cart,1.823,-.124,.179,1.194,.059)
  const u=cart+.027
  for(const y of [1.359,2.331]){
    box(iron,u,y,-.227,.628,.204,.352)
    box(brass,u,y,-.037,.311,.077,.059)
  }
  // Sliding keeper with two opposing jaws, a cream polymer key tube
  // and a through axle. The tube docks by the metal rings at each end.
  box(steel,u,1.826,-.093,.597,.319,.218)
  box(iron,u,1.797,.018,.433,.479,.142)
  const a=u+.073
  t.pipe(key,at(a,1.53,.123),at(a,2.191,.123),.112,10)
  for(const y of [1.629,2.092]){
    box(gun,a-.112,y,.062,.376,.091,.151)
    t.pipe(sleeve,at(a,y-.069,.123),at(a,y+.061,.123),.139,11)
    box(brass,a+.14,y+.007,.102,.066,.101,.183)
  }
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
  box(gun,x,1.887,-.332,2.804,.841,.422)
  box(skin,x-.112,1.878,-.114,2.149,.658,.126)
  box(seal,x-.064,1.579,-.018,2.234,.131,.157)
  box(steel,x,1.436,-.334,2.78,.115,.719)
  box(iron,x,1.204,-.864,2.899,.447,.118)
  box(gun,x-.34,1.101,-.189,1.222,.048,1.143)
  for(const s of hands)box(nickel,x-.34+s*.583,1.147,-.196,.064,.096,1.098)
  box(brass,x-.342,1.165,-.694,1.124,.13,.107)
  box(steel,x-.334,1.144,.349,1.182,.066,.094)
  box(paper,x-.524,1.134,-.156,.428,.029,.247)
  box(bronze,x-.515,1.158,-.106,.221,.025,.026)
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
  if(b.dry){
    for(let j=0;j<4;j++)box(steel,x,2.568+j*.058,.084,1.787,.029,.04)
    box(oxide,x,2.797,.131,1.977,.089,.163)
  }else{
    for(let j=0;j<7;j++)box(j===4?brass:sleeve,x-.647+j*.209,2.655,.076,.109,.211,.049)
  }
}

export function courtDispatch(r:Bay){
  traveller(r)
  drawer(r)
  chute(r)
}
