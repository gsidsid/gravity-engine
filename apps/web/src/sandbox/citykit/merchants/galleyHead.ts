import type { Works } from '../../port/kit'
import { metal, formedTube } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { type Bench, bench, soot, edge, seal, pair, diffuser } from '../tenants/workbench'
import { signature } from './lettering'
import { diecut } from './diecut'
import type { Merchant } from './shops'

const copper=metal.turned(0xb87547),blue=metal.enamel(0x172738)
const tin=metal.satin(0x686e6e),glass=metal.ceramic(0x9badac),sealant=metal.elastic(0x2a2721)
const bond=metal.satin(0x494543),brass=metal.satin(0x977243),canvas=metal.grit(0xad7844)
const red=metal.grit(0x7a3822),pumice=metal.grit(0x7a5b3b),ochre=metal.grit(0xcaa36a)
const warm=metal.optic(0xe6a861),cold=metal.optic(0x95d7e4)
const rear:V=[0,0,-1]

// Rear fibre-insulated ducts are oval against the wall. A rectangular
// sheet shroud turns into two independent rolled chimney outlets above
// the eave. Steam and condensate have different pipe gauges and boots.
function risers(b:Bench){
  const {at,t,box,pan,fine,lod,bolt}=b
  const n=fine?22:lod?14:8
  box(soot,1.31,4.021,.017,1.202,1.137,.084)
  pan(tin,1.31,3.674,.056,1.361,.272,.127,.042)
  box(blue,1.31,3.708,.119,1.229,.093,.019)
  for(const s of pair){
    const x=1.31+s*.297,r=s<0?.119:.086
    const y=s<0?6.122:5.903
    // The boot is sunk into the weather face. Above the roof the entire
    // cross-section is exposed to the skyline.
    t.pipe(s<0?copper:tin,at(x,3.759,.025),at(x,y-.068,.025),r,n)
    t.pipe(seal,at(x,y-.103,.025),at(x,y-.027,.025),r*.93,n)
    t.pipe(edge,at(x,y-.038,.025),at(x,y+.012,.025),r+.009,n)
    t.pipe(soot,at(x,y+.007,.025),at(x,y+.024,.025),r*.81,n)
    const c=s<0?4.546:4.667
    const skin=s<0?blue:glass
    t.pipe(skin,at(x,c-.289,.027),at(x,c+.271,.027),r+.006,n)
    for(const j of [3.841,c-.271,c+.266,5.037,y-.197]){
      t.pipe(j===5.037?tin:copper,at(x,j-.022,.026),at(x,j+.026,.026),r+.013,n)
      if(fine)box(seal,x,j,.034+r,.038,.061,.019)
    }
    box(rail,x,5.447,.016,r*2+.124,.614,.254)
    box(skin,x,5.49,.099,r*2+.086,.34,.093)
    if(lod){
      for(let i=0;i<3;i++)box(s<0?copper:tin,x,5.415+i*.076,.139,r*1.76,.031,.038)
      box(soot,x,4.107,.117,.121,.169,.043)
      box(s<0?warm:cold,x,4.13,.142,.039,.087,.018)
    }
  }
  box(copper,1.292,5.105,.079,1.078,.061,.121)
  box(rail,1.292,4.93,.059,1.094,.073,.147)
  if(lod){
    for(const s of pair){
      const x=1.292+s*.491
      box(edge,x,5.023,.087,.092,.284,.115)
      bolt(x,5.11,.1445,.013)
      bolt(x,4.927,.1445,.012)
    }
    formedTube(t,copper,[at(1.873,3.778,.084),at(1.873,4.547,.084),at(1.636,4.547,.084)],
      .023,.052,n)
    box(seal,1.863,4.103,.058,.086,.095,.103)
  }
}
const rail=metal.carbon(0x253235)

function yori(b:Bench,m:Merchant){
  const {at,box,pan,bolt,lod,g,fine}=b
  risers(b)
  // A blue-green opal insert hides the hot inspection shutters. Only
  // the oblique lens is luminous. The dark cut appears in silhouette.
  box(tin,-.664,4.162,.019,2.553,1.263,.091)
  pan(blue,-.646,4.267,.061,2.383,.834,.063,.031)
  box(gasket,-.612,3.667,.067,2.451,.214,.097)
  const count=lod?17:9
  for(let j=0;j<count;j++){
    const x=-1.734+2.22*j/(count-1)
    box(j===3?copper:edge,x,3.674,.101,.064,.117,.068)
  }
  box(copper,-.663,4.724,.077,2.674,.094,.133)
  box(edge,-.631,3.851,.088,2.592,.045,.082)
  diecut(b,metal.optic(0x39796a),glass,.107,.081,
    [-1.758,4.571,-1.757,4.169,-1.398,3.925,.108,3.927,.424,4.243,.426,4.572])
  for(const s of pair){
    const x=-.644+s*1.17
    box(glass,x,4.331,.064,.108,.672,.146)
    if(fine)for(const d of pair)bolt(x,4.326+d*.246,.137,.016)
  }
  signature(g,m,at(-.654,4.261,.133),1.661,.531,.033,lod,'name',rear,soot)
  // The illuminated cassette crosses the cold side of the roof only.
  box(rail,-.734,5.219,.063,3.178,.317,.129)
  box(copper,-.713,5.092,.105,3.146,.058,.067)
  box(tin,-.767,5.241,.121,2.852,.148,.036)
  if(lod){
    for(let j=0;j<6;j++)box(j===0?cold:seal,-1.849+j*.22,5.232,.143,.136,.057,.024)
    box(soot,-.033,5.257,.145,1.149,.071,.016)
    for(const s of pair)bolt(-.734+s*1.433,5.265,.127)
  }
}
const gasket=metal.elastic(0x151b20)

// Above the low case in the dust districts the slab is rebated 132 mm.
// Full-depth triangular stays brace a folding shade. The livery lives
// on two replacement cloths, with the older backing visible at each end.
function sael(b:Bench,m:Merchant){
  const {at,t,box,lod,fine,bolt,wear,g}=b
  const name=-.564
  const count=6
  box(bond,0,4.661,-.127,4.368,.436,.153)
  box(pumice,.081,3.597,-.119,4.119,.452,.107)
  for(let i=0;i<count;i++){
    const x=-1.91+i*.764
    const top=4.778-(i===0?.043:i===4?.094:.014)
    const bottom=3.52-(i===0?.136:i===5?.091:.027)
    const skin=i===5?red:i===0?brass:i===4?pumice:canvas
    box(skin,x,(top+bottom)*.5,-.041,.749,top-bottom,.077)
    box(sealant,x,top-.048,-.008,.699,.029,.032)
    box(bond,x,bottom+.022,-.008,.719,.057,.022)
    if(lod){
      box(ochre,x,bottom+.148,-.005,.747,.047,.016)
      if(fine)for(const s of pair)bolt(x+s*.279,top-.046,.008,.014)
      wear(x,top-.104,-.0025,.674,.127,8,i*2.16)
    }
  }
  // Reused sailcloth with a clipped trailing hem. Brush dye, never a
  // glowing display. Two uneven red mandrels still show at the fold.
  diecut(b,ochre,pumice,.051,-.014,[-2.052,4.571,-1.974,3.907,
    -1.439,3.677,.851,3.741,.964,4.496,.137,4.644])
  diecut(b,red,brass,.062,.047,[-1.809,3.871,-1.418,3.724,.797,3.787,.81,3.846])
  if(fine){
    wear(name,4.515,.051,2.591,.101,43,1.26)
    wear(name+.135,3.882,.051,2.253,.04,19,7.95)
    wear(name-1.24,4.403,.051,.139,.282,6,.73)
  }
  signature(g,m,at(name,4.187,.059),2.151,.575,.012,lod,'name',rear,metal.grit(0x502013))
  const x=1.368
  t.pipe(sealant,at(x,4.14,-.082),at(x,4.14,.043),.462,lod?32:14)
  t.pipe(brass,at(x,4.14,.041),at(x,4.14,.057),.421,lod?32:14)
  signature(g,m,at(x,4.14,.064),.616,.589,.01,lod,'seal',rear,metal.ceramic(0xf0b967))
  // The sunblinds are rolled on housings with an actual axle. Pinched
  // corners and the exposed outer pockets have different wear patterns.
  t.pipe(rail,at(-2.407,4.827,-.037),at(2.403,4.827,-.037),.11,lod?16:9)
  box(ochre,0,4.901,.031,4.765,.106,.197)
  box(brass,0,4.83,.098,4.694,.079,.089)
  for(const s of pair){
    const u=s*2.239
    t.beam(bond,at(u,4.797,.066),at(u,3.363,-.132),.093,.077)
    box(tin,u,4.743,-.06,.177,.282,.235)
    box(seal,u,3.439,-.101,.156,.169,.186)
  }
  // Laced folds replace the grille along the full width of the roof.
  const N=9
  const foot=5.004
  box(soot,0,5.217,.044,4.637,.306,.184)
  for(let j=0;j<N;j++){
    const u=(j-4)*.501
    const h=.339+.036*Math.sin(j*1.96)
    box(j%4===1?red:j>=6?pumice:canvas,u,foot+h*.5,.117,.48,h,.062)
    if(lod)box(brass,u,foot+.046,.143,.446,.029,.026)
  }
  // Slatted shade above the roof. Actual through-gaps separate blades.
  for(const s of pair)box(bond,s*1.783,5.77,-.814,.086,.471,1.128)
  for(let j=0;j<5;j++){
    const a=-1.091+j*.218
    const v=5.872+.059*j
    box(j===0?red:j===3?canvas:pumice,0,v,a,4.487,.067,.18)
    for(const s of pair)box(rail,s*1.779,v-.091,a,.083,.191,.118)
  }
}
// Matsu. A single elongated keeper's banner over the raised flue
// jamb. Its old gold kiln device is bright under a tiny hood light.
function matsu(b:Bench,m:Merchant){
  const {g,at,box,t,lod,wear,bolt}=b
  const x=-1.396
  const scarlet=metal.grit(0xa4361b),black=metal.grit(0x371f17)
  t.pipe(brass,at(-2.103,4.734,.054),at(-.721,4.734,.054),.05,lod?14:8)
  for(const u of [-1.922,-.872]){
    box(black,u,4.712,.018,.109,.217,.089)
    box(rail,u,4.733,.074,.079,.129,.074)
    bolt(u,4.73,.111,.016)
  }
  diecut(b,scarlet,black,.082,.044,[-1.952,4.747,-1.891,3.669,
    -1.513,3.534,-.92,3.612,-.827,4.747],true)
  diecut(b,ochre,pumice,.089,.077,[-1.853,3.723,-1.473,3.622,-.979,3.695,-.978,3.745])
  signature(g,m,at(x,4.196,.108),.868,.804,.035,lod,'seal',rear,metal.satin(0xffbc56))
  wear(x,4.636,.082,.97,.048,12,3.71)
  box(rail,-1.403,4.811,.066,1.357,.094,.119)
  diffuser(b,-1.404,4.796,.124,1.129,metal.optic(0xaf6321))
  box(seal,-.89,3.597,.01,.126,.084,.079)
  const left=-.608,w=2.349
  box(soot,left+w*.5,4.221,.012,w,.655,.068)
  box(brass,left+w*.5,4.558,.034,w+.138,.061,.082)
  for(let j=0;j<6;j++){
    const v=3.971+.093*j
    box(j===2?copper:red,left+w*.5,v,.059,w-.046,.048,.085)
  }
  for(const u of [-.398,.963]){
    box(brass,u,4.188,.07,.062,.737,.094)
    if(lod)for(const y of [3.882,4.489])bolt(u,y,.117)
  }
  box(red,1.943,4.303,.016,.214,.51,.088)
  for(let j=0;j<3;j++)box(brass,1.942,4.217+j*.09,.057,.117,.033,.042)
}

export function galleyHead(g:Works,m:Merchant,lod:number){
  const b=bench(g,m.theme,lod,[0,0,-1.369],rear)
  if(b.ice)yori(b,m)
  else if(b.dry)sael(b,m)
  else matsu(b,m)
}
