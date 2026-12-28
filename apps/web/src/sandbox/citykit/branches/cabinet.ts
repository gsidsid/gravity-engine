import type { Works } from '../../port/kit'
import { captive, metal, milled, press } from '../../port/metalwork'
import { X, Y, Z, type V, type Coating } from '../../vessel/geometry'
import type { Merchant } from '../merchants/shops'
import { finishes } from '../merchants/paint'

const chrome=metal.turned(0xafb1aa),cassette=metal.satin(0x555854),rubber=metal.elastic(0x20221f)
const carbon=metal.carbon(0x191f21),glass=metal.glass(0x142734),deep=metal.glass(0x152020)
const steelBlue=metal.enamel(0x315458)
const datum=metal.optic(0x82bdab),amber=metal.amber(0xc4772c)
const both=[-1,1] as const

// A secure drawers unit, standing control screen and shielded reader.
// Dimensions refer to the active surfaces in bankingRoom. In particular
// the main keyboard is physically below the gaze of the scanner.
export function drawer(g:Works,m:Merchant,x:number,z:number,lod:number){
  const t=g.g,darley=m.name==='Darley',s=darley?1:-1
  const {field,bead,wall,leaf}=finishes(m)
  const at=(u:number,y:number,d:number):V=>[x+s*u,y,z+d]
  function rail(c:Coating,u:number,y:number,d:number,w:number,h:number,depth:number,r=0){
    const p=at(u,y,d-depth/2)
    if(r>0&&lod>1)milled(t,c,p,w,h,depth,r,Math.min(r*.45,.006,depth*.29),3)
    else t.box(c,p,[w,h,depth])
  }
  if(!darley){
    // Lorca's machine is a top-loading night safe. A narrow portrait
    // touch panel is cradled between two porcelain shutters. A courier
    // can still use the larger sprung cassette with gloved hands.
    const ivory=metal.ceramic(0xc8cabb),ink=metal.enamel(0x193734)
    rail(cassette,0,1.239,.885,2.387,2.478,.736)
    rail(field,0,1.37,.996,2.298,2.175,.212,.112)
    rail(carbon,0,.476,1.168,1.92,.704,.243,.058)
    rail(wall,0,1.484,1.201,1.666,1.485,.253,.104)
    rail(ink,0,1.411,1.307,1.429,1.282,.16,.065)
    rail(carbon,-.014,1.461,1.366,.726,.714,.109,.068)
    rail(glass,0,1.426,1.386,.609,.565,.047,.033)
    rail(chrome,.412,1.127,1.421,.116,.135,.138,.031)
    rail(rubber,.412,1.127,1.426,.042,.069,.014,.012)
    rail(leaf,.412,1.074,1.429,.062,.008,.008)
    rail(cassette,0,.862,1.351,1.536,.336,.217,.032)
    rail(steelBlue,0,.898,1.464,1.372,.226,.152,.039)
    rail(rubber,0,.915,1.48,1.184,.143,.084,.016)
    rail(chrome,0,.911,1.493,1.072,.072,.031,.018)
    rail(datum,0,.836,1.495,.594,.016,.034)
    rail(steelBlue,0,2.248,1.569,2.44,.287,.588,.063)
    rail(leaf,0,2.213,1.58,1.999,.112,.056)
    for(const q of both){
      const u=q*.982
      rail(ivory,u,1.36,1.433,.249,1.648,.49,.064)
      rail(wall,q*1.141,.928,1.532,.096,1.215,.652,.025)
      rail(rubber,u,1.787,1.445,.184,.463,.043,.047)
      rail(deep,u,1.786,1.47,.139,.408,.049,.038)
      rail(datum,u,1.832,1.481,.046,.184,.023,.01)
      if(lod>1){
        // Removable roll cages below the safe, fire separation between
        // the two service panels and a scalloped edge on the finger pull.
        rail(bead,q*.383,.438,1.188,.723,.471,.064,.021)
        rail(carbon,q*.383,.557,1.203,.292,.064,.046,.028)
        for(let i=0;i<5;i++)
          rail(i===1?steelBlue:cassette,q*.383,.321+i*.031,1.195,.519,.013,.017)
        for(const y of [.244,.627])captive(t,at(q*.67,y,1.188),.032,false)
        for(let i=0;i<6;i++)
          rail(i<2?bead:carbon,u,1.131+i*.048,1.447,.172,.018,.021)
        rail(cassette,.556*q,1.594,1.338,.196,.473,.059,.043)
        const lens=at(.556*q,1.713,1.336)
        t.turn(rubber,lens,[[-.004,.071],[.014,.071],[.034,.061],[.034,.011]],20,[Z,X,Y])
        t.turn(deep,lens,[[-.008,.046],[.038,.044],[.049,0]],20,[Z,X,Y])
        for(let i=0;i<3;i++)rail(i===0?datum:leaf,.556*q,1.404+.074*i,1.345,.09,.021,.013)
      }
    }
    if(lod>1){
      for(let i=0;i<5;i++){
        rail(i===0?datum:steelBlue,-.08,1.624-.061*i,1.39,.302-.021*i,.012,.006)
        rail(i===1?amber:leaf,.17,1.624-.061*i,1.39,.082,.025,.007)
      }
      rail(wall,0,1.231,1.393,.461,.052,.016,.008)
      rail(datum,.141,1.231,1.396,.114,.018,.009)
      for(let j=-4;j<=4;j++)rail(j===1?datum:carbon,j*.152,2.23,1.587,.089,.017,.011)
      rail(ivory,-.521,1.179,1.412,.209,.164,.134,.025)
      rail(rubber,-.521,1.171,1.418,.146,.023,.016)
      for(let j=0;j<4;j++)rail(cassette,-.574+j*.035,1.201,1.424,.013,.018,.018)
    }
    return
  }
  rail(rubber,0,1.289,.942,2.53,2.578,.878)
  rail(cassette,0,1.352,1.036,2.28,2.426,.139)
  rail(field,0,.406,1.188,1.834,.697,.261,.059)
  rail(carbon,0,1.452,1.209,1.836,1.424,.281,.088)
  // Recessed splayed privacy shields with a lower shoulder for parcels.
  for(const q of both){
    const u=q*1.124
    rail(wall,u,1.175,1.497,.364,2.289,.624,.055)
    rail(bead,u,1.548,1.587,.242,1.362,.146,.041)
    rail(field,q*.901,1.518,1.666,.109,1.182,.494,.025)
    if(lod>1){
      rail(rubber,u,1.659,1.597,.193,.78,.012)
      for(let i=0;i<8;i++)
        rail(q===-1&&i===0?datum:cassette,u,1.361+i*.084,1.618,.133,.039,.038)
      rail(carbon,u,.513,1.512,.201,.411,.03)
      rail(chrome,u,.521,1.519,.171,.329,.018)
      for(const y of [.421,.625])captive(t,at(u,y,1.519),.031,false)
    }
  }
  // Banknote carrier, pneumatic transfer latch, recess and exchange slot.
  rail(cassette,0,.924,1.343,1.705,.347,.17,.039)
  rail(bead,0,.921,1.449,1.079,.228,.133,.056)
  rail(rubber,0,.922,1.46,.954,.151,.037,.027)
  rail(chrome,0,.911,1.493,.872,.047,.048,.011)
  rail(datum,0,1.018,1.455,.769,.016,.009)
  rail(rubber,0,1.388,1.341,.978,.545,.144,.059)
  rail(glass,0,1.363,1.386,.881,.427,.071,.039)
  rail(carbon,.412,1.127,1.404,.173,.082,.222,.025)
  rail(chrome,.412,1.127,1.42,.133,.053,.021,.014)
  rail(deep,.412,1.127,1.426,.107,.025,.011,.006)
  rail(datum,.357,1.163,1.411,.029,.007,.012)
  // The contactless key is a recessed bezel, not a label reading "ATM".
  const lens=at(-.657,1.396,1.209)
  t.turn(chrome,lens,[[-.008,.117],[.024,.117],[.036,.101],[.036,.079]],lod>1?24:12,[Z,X,Y])
  t.turn(deep,lens,[[-.012,0],[-.012,.086],[.014,.094],[.031,.088],[.031,0]],lod>1?24:12,[Z,X,Y])
  rail(field,0,1.96,1.537,1.736,.319,.351,.074)
  rail(rubber,0,1.938,1.557,1.273,.149,.032,.046)
  if(lod<2)return
  for(const q of both){
    const c=at(q*.381,1.94,1.557)
    t.turn(cassette,c,[[-.005,.071],[.018,.071],[.036,.062],[.036,.045]],20,[Z,X,Y])
    t.turn(glass,c,[[.02,.051],[.039,.044],[.046,.029],[.046,0]],20,[Z,X,Y])
    rail(amber,q*.477,1.951,1.568,.025,.021,.015)
    rail(rubber,q*.735,.93,1.366,.173,.082,.046,.025)
    rail(chrome,q*.735,.93,1.369,.135,.025,.009)
    rail(wall,q*.404,.412,1.23,.764,.527,.059,.016)
    rail(cassette,q*.406,.501,1.269,.317,.039,.05,.012)
    for(const e of both)for(const y of [.191,.624])captive(t,at(q*.404+e*.313,y,1.23),.026,false)
  }
  // A sparse account view and four separate backlit soft keys. Dye rather
  // than unattenuated white, so the display does not blow out the metal.
  for(let j=0;j<3;j++){
    rail(j===0?datum:leaf,-.226,1.468-.063*j,1.388,.268-.049*j,.014,.003)
    rail(j===1?datum:cassette,.264,1.467-.064*j,1.388,.128,.023,.003)
  }
  for(let j=0;j<4;j++)
    rail(j===0?datum:bead,(j-1.5)*.198,1.236,1.389,.159,.031,.004)
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
    const q=.664+.057*(i-1),y=1.441+.062*(1.5-j)
    rail(j===3?amber:chrome,q,y,1.247,.046,.054,.047,.008)
    if(i===1&&j===1)rail(carbon,q,y,1.249,.021,.005,.003)
  }
  for(let i=0;i<7;i++)rail(carbon,(i-3)*.047,1.946,1.564,.022,.07,.013)
  const lip=at(-.372,1.108,1.283)
  press(t,chrome,lip,[[-.096,.192,.062,.019],[0,.168,.049,.017],[.005,.161,.04,.016]],3,true)
  rail(rubber,-.372,1.107,1.292,.14,.013,.007)
}
