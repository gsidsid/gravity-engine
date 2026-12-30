import { Inlay,type Plan } from '../../frontage/inlay'
import { type V,Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { cityPost } from '../merchants/postal'
import { type Hall,steel,seal,lock,label } from './postCase'
import { hallFloor } from './postSurvey'

const strip=(a:number,b:number,l:number,r:number):Plan[]=>[[a,l],[b,l],[b,r],[a,r]]

// A single inlaid finish keeps the counter queue, gridded doormat and
// pallet crossing on a common datum. All marks replace the surface they
// occupy. The walking surface itself closes each face of the slab.
export function terrazzo(h:Hall){
  const {t,ice,dry,tile,fine,casework}=h
  const y=hallFloor,outline=strip(6.25,31.26,36.94,44.31)
  const deck=new Inlay(outline,0)
  const palette=[tile,metal.footway(ice?0x778084:dry?0x836756:0x73796c),
    metal.footway(ice?0x616c76:dry?0x6f594c:0x636d64),
    metal.grate(ice?0x34444d:dry?0x443b31:0x363733),
    metal.tactile(ice?0xc39f53:dry?0xc5a365:0xab9a6c),
    metal.footway(ice?0x4b5965:dry?0x5a4f43:0x48514d)]
  deck.cut(strip(6.915,19.538,37.58,43.649),1)
  deck.cut(strip(11.9,18.952,39.29,42.354),2)
  deck.cut(strip(9.386,12.626,42.564,44.305),3)
  deck.cut(strip(20.407,31.245,39.083,41.613),5)
  if(fine){
    for(let i=0;i<10;i++){
      const x=7.328+i*1.214
      deck.cut(strip(x,x+.024,37.58,43.646),0)
    }
    for(const z of [37.948,39.323,40.698,42.073,43.448])
      deck.cut(strip(6.919,19.535,z,z+.023),0)
    for(let i=0;i<7;i++){
      const z=42.749+i*.226
      deck.cut(strip(9.553,12.437,z,z+.048),5)
    }
    for(const x of [13.316,15.656,17.207]) {
      deck.cut(strip(x-.432,x+.432,41.884,42.016),4)
      deck.cut(strip(x-.42,x+.42,41.913,41.987),5)
    }
    for(const s of [-1,1]){
      const z=40.25+s*1.154
      for(let i=0;i<8;i++){
        const x=20.638+i*1.346
        deck.cut(strip(x,x+.735,z,z+.091),4)
      }
    }
  }
  for(const {points,color} of deck.cells)
    t.face(points.map(([x,z]):V=>[x,y,z]),palette[color],Y)
  for(let j=0;j<4;j++){
    const [x,z]=outline[j],[a,b]=outline[(j+1)%4]
    t.face([[x,.014,z],[a,.014,b],[a,y,b],[x,y,z]],casework,[b-z,0,x-a])
  }
}

const red=metal.enamel(0x8c331f)

// The divider at the public end of the desk carries an emergency panel
// and a fire cylinder away from the line of travel. Its service seal,
// coiled hose and pressure dial are only fitted in the close drawing.
function fire(h:Hall) {
  const {box,t,p,fine,trim}=h
  const z=42.418
  box(p.rib,19.838,1.247,z,.153,2.087,1.017)
  box(lock,19.749,1.216,z,.079,1.821,.896)
  box(red,19.677,2.028,z,.13,.309,.911)
  box(label,19.605,2.033,z,.047,.181,.052)
  box(label,19.603,2.032,z,.048,.061,.182)
  box(steel,19.529,.423,z,.459,.086,.612)
  const x=19.509
  t.turn(red,[x,.461,z],[[0,0],[0,.135],[.056,.153],[.811,.153],[.89,.126],[.931,.058],[.963,.058],[.963,0]],
    fine?22:10,[Y,[0,0,1],[1,0,0]])
  for(const a of [.66,1.202])box(steel,19.654,a,z,.174,.076,.327,.018)
  box(seal,x,1.466,z,.096,.142,.128)
  box(red,x,1.53,z+.094,.109,.038,.258,.01)
  if(!fine)return
  t.pipe(trim,[x,1.461,z],[x-.129,1.461,z],.077,16)
  t.pipe(label,[x-.124,1.461,z],[x-.141,1.461,z],.058,16)
  t.beam(lock,[x-.143,1.461,z],[x-.143,1.493,z+.024],.009,.011)
  t.turn(label,[x,.923,z],[[0,.152],[0,.155],[.151,.155],[.151,.152]],
    18,[Y,[0,0,1],[1,0,0]])
  const line:V[]=[[x,1.465,z-.047],[x,1.483,z-.23],[x,1.418,z-.289],[x,.743,z-.288],[x,.675,z-.165]]
  for(let j=1;j<line.length;j++)t.pipe(seal,line[j-1],line[j],.026,7)
  t.pipe(steel,line[2],[x,1.338,z-.289],.039,9)
}

export function fitting(h:Hall) {
  if(!h.mid)return
  const {t,p,casework,field,box,trim,fine,smoked,ice,dry,ink}=h
  // Closing strip above the desk conceals the low-voltage bus. An
  // insulated plenum replaces it in Frost, with external tap-off collars.
  box(p.rib,13.421,3.487,37.323,13.245,.417,.254)
  box(trim,13.358,3.675,37.444,13.028,.061,.097)
  for(const x of [7.289,12.512,18.824]){
    box(casework,x,3.005,37.291,.273,2.358,.166)
    box(trim,x,3.493,37.456,.322,.497,.087)
  }
  box(lock,13.772,.236,37.278,14.391,.201,.137)
  box(p.rib,19.836,3.487,42.133,.19,.389,3.802)
  box(casework,19.86,.26,42.146,.157,.238,3.827)
  box(field,19.837,2.849,41.977,.128,.631,3.257)
  box(smoked,19.829,1.53,41.031,.167,1.364,1.269)
  box(ink,19.734,1.923,41.021,.046,.074,.929)
  fire(h)
  // A lower mail slot stays available when the hall is closed.
  box(casework,7.783,1.633,44.397,2.201,2.064,.202,.045)
  box(field,7.783,1.743,44.492,2.024,1.734,.102)
  box(lock,7.783,1.48,44.549,1.471,.362,.079)
  box(trim,7.783,1.582,44.605,1.387,.098,.132)
  box(seal,7.783,.679,44.514,1.861,.113,.117)
  box(trim,7.783,2.661,44.487,2.142,.098,.437)
  if(!fine)return
  cityPost(h.g,h.theme,h.level,7.773,2.153,44.543,.898,.508,'seal')
  for(const a of [-1,1]){
    const u=7.783+a*.767
    box(trim,u,1.482,44.565,.109,.332,.077,.019)
    t.pipe(steel,[u,1.582,44.59],[u,1.582,44.619],.039,9)
    h.front(ink,7.783+a*.319,1.399,44.603,.28,.016)
  }
  h.front(steel,7.781,1.047,44.557,.939,.074)
  for(const x of [7.339,8.221])box(steel,x,1.318,44.571,.053,.213,.077)
  for(let i=0;i<5;i++)box(i===1?ink:trim,19.748,1.682-i*.131,41.031,.037,.039,.83-i*.095)
  // This end of the queue shows the current number instead of
  // repeating the locker instructions on the opposite wall.
  box(lock,19.765,2.847,41.984,.087,.493,2.817)
  for(let j=0;j<5;j++){
    box(j>=2?casework:ink,19.709,2.829,41.162+.265*j,.04,.254,.173)
    box(steel,19.723,2.851,41.048+.265*j,.047,.338,.018)
  }
  for(let j=0;j<3;j++)box(j===0?ink:trim,19.703,2.838+j*.068,42.79,.053,.033,.626-.12*j)
  // Folding work shelf, pigeon holes and routing trays placed beyond
  // the rear operator, out of the staff-to-pallet crossing.
  box(trim,15.636,1.021,37.538,5.317,.08,.72,.024)
  box(casework,15.611,.574,37.385,5.18,.871,.373)
  for(const s of [-1,1]){
    const u=15.668+s*1.798
    box(s>0?steel:p.rib,u,1.218,37.438,1.241,.398,.425)
    for(let j=0;j<3;j++)h.front(lock,u,1.112+.103*j,37.659,1.132,.061)
  }
  for(const x of [7.873,11.471,16.521]){
    box(lock,x,3.475,37.45,1.921,.267,.101)
    for(let j=0;j<3;j++)box(ice?trim:dry?steel:p.rib,x,3.382+j*.092,37.505,1.824,.028,.079)
  }
  for(const z of [40.442,43.488])box(trim,19.721,3.446,z,.119,.454,.144)
  for(const z of [37.873,39.582,41.307,43.181])
    box(p.frame,13.193,4.144,z,13.397,.103,.126)
}

function dock(h:Hall) {
  const {box,t,p,trim,ink,field,casework,ice,dry,fine}=h
  const z=40.25
  // Shutter interlock and signal stack under a cantilevered canopy.
  box(casework,31.299,1.651,42.197,.142,.681,.448)
  for(let i=0;i<3;i++)box(i===0?ink:i===1?red:seal,31.386,1.469+i*.173,42.197,.049,.094,.297)
  for(const s of [-1,1]){
    const u=z+s*1.739
    box(p.frame,31.738,3.86,u,1.103,.268,.183)
    t.beam(trim,[31.194,3.233,u],[31.972,3.898,u],.127,.122)
  }
  if(ice){
    box(p.shell,31.749,3.804,z,1.123,.554,3.314,.079)
    box(lock,31.986,3.511,z,.453,.062,3.117)
    for(const a of [-1,1])box(steel,31.994+a*.172,3.477,z,.064,.037,3.084)
  }else if(dry){
    const n=fine?7:4
    for(let i=0;i<n;i++)
      box(trim,31.322+i*.904/(n-1),3.926,z,.094,.263,3.546)
  }else{
    box(field,31.762,3.957,z,1.144,.195,3.412)
    box(trim,32.297,3.94,z,.144,.242,3.75)
    t.pipe(trim,[31.368,.113,37.533],[31.368,3.923,37.533],.084,fine?14:8)
    t.pipe(trim,[31.368,3.906,37.51],[31.368,3.906,38.799],.077,fine?14:8)
    for(const y of [.424,2.184,3.584])box(p.frame,31.283,y,37.54,.254,.159,.229)
  }
  if(!fine)return
  box(lock,31.619,3.544,z,.247,.223,2.066)
  box(ink,31.599,3.445,z,.143,.061,1.883)
  for(const s of [-1,1]){
    const a=z+s*.718
    box(casework,31.584,3.708,a,.119,.347,.17)
  }
}

export function rainScreen(h:Hall){
  if(!h.mid)return
  const {t,box,p,field,trim,casework,fine,ice,dry}=h
  dock(h)
  // Front roof is a separate fascia, trimmed at every structural joint.
  for(const x of [7.089,9.24,12.79,18.818,25.09,29.648]){
    t.beam(casework,[x,3.319,44.281],[x,4.177,45.139],.144,.155)
    box(trim,x,4.158,45.158,.283,.176,.358)
  }
  for(const x of ice?[6.552,19.984,30.601]:dry?[6.513,19.936,30.632]:[6.551,19.986,30.682])
    box(p.frame,x,.311,44.432,.638,.487,.618,.061)
  if(ice){
    box(p.rib,16.541,3.584,44.89,6.717,.458,.786,.072)
    for(const x of [13.971,16.507,19.082]){
      box(p.shell,x,3.321,44.881,1.686,.094,.613)
      if(fine)for(let j=0;j<3;j++)box(seal,x,3.263,44.684+j*.19,1.579,.033,.061)
    }
    for(const x of [6.552,19.984,30.601]){
      box(p.shell,x,2.012,44.591,.462,3.876,.679,.079)
      box(trim,x,1.208,44.738,.601,1.684,.426,.039)
    }
  }else if(dry){
    for(let k=0;k<3;k++){
      const z=44.576+k*.403
      box(trim,16.151,3.617-k*.129,z,6.713,.133,.319)
      for(const x of [13.056,19.298])box(casework,x,3.812-k*.067,z,.078,.814,.129)
    }
    for(const x of [6.513,19.936,30.632]){
      box(field,x,1.988,44.539,.253,3.771,.452)
      box(casework,x,3.474,44.793,.146,.659,.719)
      t.beam(p.frame,[x,3.047,44.584],[x,3.83,45.367],.119,.127)
      box(p.rib,x,4.011,45.367,.199,.408,.191)
    }
  }else{
    box(field,16.521,3.631,44.926,6.273,.215,.643)
    box(trim,16.512,3.558,45.254,6.331,.11,.093)
    for(const x of [6.551,19.986,30.682]){
      box(p.frame,x,2.01,44.631,.218,3.819,.327)
      t.pipe(trim,[x,0.029,44.931],[x,3.941,44.931],.089,fine?16:8)
      for(const y of [.326,1.47,3.683])box(casework,x,y,44.79,.33,.138,.378)
    }
  }
}
