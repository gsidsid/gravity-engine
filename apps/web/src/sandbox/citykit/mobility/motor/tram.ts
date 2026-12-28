import { type Car, sides, iron, steel, alloy, seal } from '../../../urban/fleet/schedule'
import { Z, X, Y, type V } from '../../../vessel/geometry'
import { label } from '../../../port/legends'
import { plate } from '../../../urban/fleet/bodyworkShell'
import { type Frame,monocoque } from './monocoque'
import { glasshouse, type Post } from './glasshouse'
import { salon } from './salon'
import { signature } from './signature'
import { black, casting, ceramic, cheek, cool, duct, edge, hem, obsidian, orange, panel, red, white } from './die'

// Low-floor electric feeder. A short, sharply chamfered observation cab
// fronts a plumb standing section. Rear traction electronics exhaust up
// through the divided enclosure over the back axle.
export const tramFrame:Frame={
  rear:-2.519,front:2.561,arch:.448,welt:.041,
  ribs:[
    [-2.644,.302,.939,1.004,.887,.899,1.011,0],
    [-2.512,.281,.981,1.08,.914,.956,1.034,.011],
    [-2.369,.273,.975,1.075,.937,.994,1.053,0],
    [-1.879,.273,.975,1.082,.941,1.008,1.041,0],
    [-1.391,.273,.975,1.074,.923,1.011,1.018,0],
    [-1.245,.258,1.009,1.066,.868,1.012,.979,.017],
    [-.882,.22,1.042,1.043,.849,1.012,.957,.042],
    [-.716,.21,1.029,1.029,.843,1.012,.957,.052],
    [.716,.21,1.029,1.029,.843,1.012,.957,.052],
    [.882,.22,1.042,1.043,.849,1.012,.957,.042],
    [1.245,.258,1.009,1.066,.868,1.012,.979,.017],
    [1.391,.273,.975,1.074,.908,1.011,.994,0],
    [1.878,.273,.975,1.082,.924,.986,.994,0],
    [2.369,.273,.975,1.065,.856,.944,.981,0],
    [2.514,.289,.939,1.014,.841,.899,.956,.024],
    [2.632,.327,.879,.94,.828,.774,.941,0],
  ],
}
const posts:Post[]=[
  [-2.519,-2.173,.797,2.13],[-1.978,-1.894,.904,2.21],
  [-.898,-.885,.947,2.274],[0,0,.947,2.274],[.898,.885,.947,2.274],
  [1.966,1.741,.893,2.238],[2.561,2.055,.778,2.154],
]

function cab(b:Car) {
  const {t,mid,fine}=b
  // The aperture under the windscreen hides the defroster plenum.
  casting(b,1,b.ink,[
    [.435,1.773,.911,.177,.071],[.266,1.943,.891,.162,.067],
    [.109,1.807,.858,.145,.059],[.036,1.479,.83,.089,.034],
  ])
  casting(b,1,black,[[.338,.783,.674,.186,.061],[.054,.718,.664,.142,.053]])
  if(mid) {
    casting(b,1,obsidian,[[.085,.514,.667,.097,.033],[.034,.471,.671,.068,.023]])
    for(const q of sides) {
      t.pipe(steel,[q*.291,.668,2.833],[q*.291,.668,2.873],.038,fine?16:8)
      t.pipe(black,[q*.291,.668,2.866],[q*.291,.668,2.882],.026,12)
    }
  }
  duct(b,1,[[-.662,.451],[-.531,.32],[.531,.32],[.662,.451],[.341,.559],[-.341,.559]],edge,4)
  for(const s of sides){
    casting(b,1,b.accent,[
      [.403,.263,.476,.314,.089,s*.86],[.216,.288,.436,.293,.089,s*.893],
      [.057,.239,.387,.196,.069,s*.797],
    ])
    if(mid){
      t.box(black,[s*.793,.403,2.829],[.192,.103,.062],.021)
      t.box(steel,[s*.795,.414,2.859],[.112,.036,.027],.008)
    }
    // Wrap-around impact posts overlap the vent window. The slim
    // survey camera retracts into a shield clear of the door leaves.
    const a:V=[s*.907,.932,2.494],c:V=[s*.809,2.171,2.087]
    hem(b,b.ink,[[s*.966,.487,2.648],a,c,[s*.898,2.248,1.731]],.106,.129)
    if(!mid)continue
    t.beam(iron,[s*.862,1.743,2.226],[s*1.004,1.794,2.133],.063,.071)
    t.box(black,[s*1.013,1.806,2.107],[.132,.164,.211],.039)
    t.pipe(obsidian,[s*1.016,1.803,2.033],[s*1.016,1.803,1.993],.044,12)
  }
  // Destination blind, with a dedicated rain visor proud of the glass.
  t.box(iron,[0,2.103,2.127],[1.403,.223,.174],mid?.031:0)
  t.box(black,[0,2.106,2.219],[1.32,.163,.055],mid?.017:0)
  if(mid){
    plate(b,label.transit,[0,2.109,2.251],.652,.141,.81,[1,0,0])
    for(const s of sides)t.box(cool,[s*.513,2.115,2.249],[.138,.024,.011])
  }
}

function returnBank(b:Car) {
  const {t,mid,fine}=b
  casting(b,-1,black,[
    [.365,1.834,.923,.221,.066],[.186,1.984,.929,.201,.066],
    [.076,1.756,.887,.129,.043],
  ])
  casting(b,-1,b.ink,[[.377,.753,.63,.389,.072],[.116,.696,.649,.294,.066]])
  casting(b,-1,iron,[[.231,.526,.499,.216,.044],[.048,.49,.499,.173,.032]])
  casting(b,-1,b.ink,[[.082,.452,.499,.141,.027],[.029,.437,.499,.133,.021]])
  casting(b,-1,panel,[[.386,1.821,.371,.148,.049],[.082,1.881,.366,.113,.039]])
  for(const s of sides) {
    duct(b,-1,[[.386*s,.693],[.386*s,.543],[.444*s,.494],[.547*s,.694]],black,3,.099)
    casting(b,-1,b.accent,[
      [.375,.211,.578,.546,.073,s*.942],[.176,.181,.555,.522,.059,s*.956],
      [.074,.101,.469,.194,.042,s*.901],
    ])
    const upright:V[]=[[s*.915,.878,-2.612],[s*.938,1.06,-2.529],[s*.816,2.124,-2.207]]
    hem(b,b.ink,upright,.127,.159)
    if(!mid)continue
    t.beam(red,[s*.963,1.095,-2.586],[s*.842,2.058,-2.281],.054,.038,.009)
    t.box(black,[s*.641,.389,-2.811],[.341,.078,.059],.017)
    if(fine) {
      for(const q of sides)t.pipe(alloy,[s*.641+q*.104,.395,-2.833],[s*.641+q*.104,.395,-2.85],.014,6)
      t.box(orange,[s*.981,.687,-2.704],[.087,.119,.069],.011)
    }
  }
  t.box(iron,[0,2.15,-2.199],[1.411,.141,.216],.024)
  t.box(red,[0,2.143,-2.306],[.847,.031,.019])
}

function sliding(b:Car,s:number) {
  const {t,fine,mid}=b
  const x=(d:number)=>s*(b.half-d)
  cheek(b,s,1.054,black,[[-.886,.296],[-.786,.196],[.786,.196],[.886,.296],[.886,.964],[-.886,.964]],.112,.011)
  t.box(steel,[x(.073),.222,0],[.136,.063,1.796],.013)
  for(const q of sides){
    const pos=(z:number,h:number,d:number):V=>[x(d),h,q*z]
    // Glazed sliding leaves. Stiffening frame aligns to the real
    // pillars above the kick panel. Tall stalks guard the push buttons.
    cheek(b,s,1.067,b.ink,[[q*.031,.269],[q*.717,.269],[q*.812,.364],
      [q*.812,.916],[q*.031,.916]],.048,.009)
    hem(b,iron,[pos(.821,.296,.064),pos(.821,.939,.064),pos(.845,2.246,.149)],.058,.067)
    t.box(black,pos(.453,.635,.046),[.037,.353,.529],.012)
    if(mid) {
      t.box(obsidian,pos(.453,.636,.029),[.029,.318,.489],.011)
      t.box(steel,pos(.441,.351,.038),[.016,.021,.607])
      t.pipe(iron,pos(.724,.746,.072),pos(.724,.746,.016),.054,14)
      t.pipe(orange,pos(.724,.746,.021),pos(.724,.746,.009),.032,14)
      t.beam(edge,pos(.062,.959,.095),pos(.062,1.923,.14),.041,.039)
      t.box(iron,pos(1.146,.671,.067),[.051,.296,.329],.024)
      if(fine) for(let i=0;i<5;i++) t.box(steel,pos(1.148,.574+i*.047,.039),[.016,.018,.248])
    }
  }
  if(mid) {
    t.box(black,[x(.044),.595,0],[.049,.683,.069],.014)
    t.box(iron,[x(.113),2.272,0],[.142,.126,2.088],.023)
    t.box(white,[x(.048),2.249,0],[.029,.031,1.749],.009)
    if(fine) for(let i=-5;i<=5;i++)
      t.box(black,[x(.007),.221,.143*i],[.013,.031,.093])
  }
}

function roof(b:Car) {
  const {t,fine,mid}=b
  // Two independent traction cabinets over the axles, leaving a
  // sunken central trough for coolers and service access.
  for(const s of sides) {
    const z=s*1.202
    t.loft(b.ink,[
      [z-.807,.561,.047,.031,0,2.347],[z-.58,.729,.136,.081,0,2.412],
      [z+.56,.729,.136,.081,0,2.412],[z+.761,.579,.069,.041,0,2.363],
    ],[0,0,0],[Z,X,Y])
    t.box(black,[0,2.538,z],[1.186,.067,.914],.026)
    for(const q of sides) {
      const u=q*.343
      t.box(panel,[u,2.573,z],[.422,.054,.721],.019)
      if(mid)for(let j=0;j<5;j++)
        t.box(iron,[u,2.59,z-.254+j*.123],[.335,.017,.048])
    }
    if(!mid)continue
    hem(b,edge,[[s*.787,2.311,-1.709],[s*.813,2.419,-1.573],[s*.813,2.419,1.509],[s*.78,2.297,1.63]],.053,.066)
    if(fine) for(const z of [-1.273,-.237,.338,1.238])
      t.box(ceramic,[s*.808,2.386,z],[.089,.143,.092],.018)
  }
}

export function tram(b:Car) {
  monocoque(b,tramFrame)
  glasshouse(b,tramFrame,posts)
  salon(b)
  for(const s of sides) {
    signature(b,s)
    sliding(b,s)
  }
  cab(b)
  returnBank(b)
  roof(b)
}
