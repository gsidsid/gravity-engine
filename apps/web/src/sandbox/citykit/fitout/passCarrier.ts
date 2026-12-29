import { metal } from '../../port/metalwork'
import { Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { vertical } from '../merchants/diningRoom'
import { hands, brass, nickel, gun, steel, iron, seal } from './supportsKit'
import type { Bay } from './courtBay'

const kraft=metal.grit(0xc2986b),paper=metal.grit(0xb4b39d)
const marker=metal.enamel(0xb35835),ink=metal.carbon(0x191c21)
const china=metal.ceramic(0xd7c499),moss=metal.ceramic(0x627864)
const stove=metal.carbon(0x2b3231),bronze=metal.satin(0x806443)
const rib=metal.satin(0x757779),blind=metal.elastic(0x282c29)

// The delivery hatch is recessed behind the two jambs. One tray is
// within reach and one is held behind the shutter stop on runners.
export function carrier(r:Bay){
  const {box,t,at,b}=r
  const x=1.261
  const trim=b.ice?steel:b.dry?bronze:gun
  box(stove,x,1.666,-1.061,1.748,1.237,.129)
  box(blind,x,1.648,-.981,1.541,1.048,.058)
  box(trim,x,2.19,-.691,1.789,.176,.714)
  box(seal,x,2.109,-.543,1.556,.076,.333)
  box(nickel,x,2.15,-.332,1.684,.056,.069)
  for(const s of hands){
    const a=x+.809*s
    box(trim,a,1.572,-.726,.136,1.147,.715)
    box(steel,a,1.578,-.366,.071,1.124,.064)
    box(iron,a,1.062,-.63,.17,.134,.816)
    box(nickel,a-.057*s,1.699,-.415,.044,.691,.053)
  }
  // A screen is folded into the cable reel. Its brass finger bar
  // covers the rollers; the insulated panel divides the two shelves.
  for(let j=0;j<3;j++)box(rib,x,2.064-j*.049,-.79,1.498,.034,.329)
  box(brass,x,1.925,-.774,1.524,.048,.386)
  box(stove,x,1.484,-.646,1.565,.119,.673)
  box(rib,x,1.52,-.305,1.52,.069,.065)
  for(let j=0;j<2;j++){
    const h=j?1.547:1.082,z=j?-.576:-.225
    box(seal,x,h-.027,j?-.624:-.439,1.564,.067,j?.67:1.094)
    for(const s of hands){
      box(bronze,x+s*.625,h+.008,z-.094,.066,.066,j?.61:.876)
      box(steel,x+s*.706,h+.035,z-.048,.105,.118,j?.702:.973)
    }
    r.shoe(j?iron:rib,x,z,1.285,.746,h+.021,h+.063,.031)
    box(j?nickel:gun,x,h+.087,z+.368,1.241,.076,.029)
    for(const s of hands)box(steel,x+s*.62,h+.081,z,.041,.089,.671)
    if(j){
      // A narrow silvered tray in front of the insulated curtain.
      box(moss,x+.134,h+.124,z-.045,.782,.143,.496)
      box(steel,x+.123,h+.183,z-.036,.831,.038,.518)
      box(kraft,x+.111,h+.203,z-.043,.135,.027,.536)
    }
  }
  // Nesting crockery. Give the top dish a proper inner well and
  // retain a sliver of dark space between rolled ceramic lips.
  const atPlate=at(x-.249,1.139,-.175)
  t.turn(b.ice?moss:china,atPlate,[
    [0,.137],[.053,.204],[.066,.204],[.068,.174],[.108,.203],[.123,.203],
    [.125,.171],[.166,.205],[.179,.203],[.179,.187],[.149,.139],[.145,0],
  ],16,vertical)
  box(kraft,x+.287,1.194,-.218,.392,.117,.49)
  box(paper,x+.277,1.251,-.222,.319,.039,.446)
  box(bronze,x+.281,1.264,-.245,.366,.034,.085)
  // Motor and cable retraction controls are on the non-food side.
  box(iron,x-.012,2.207,-.312,.714,.113,.072)
  box(brass,x+.17,2.206,-.278,.187,.071,.044)
  box(ink,x-.098,2.208,-.267,.238,.059,.052)
}

// A narrow thermal slip feed mounted to the upright between the
// return and warming wells. The queue identifier and timestamp rule
// project on the folded stock. There is no flat menu or floating text.
export function docket(r:Bay){
  const {t,at,box,b}=r
  const x=2.499
  box(iron,x,1.69,-1.014,.599,1.208,.196)
  box(steel,x,2.033,-.692,.471,.283,.697)
  r.panel(gun,x,2.028,-.339,.512,.313,.142,.032)
  box(nickel,x,1.967,-.265,.415,.036,.04)
  box(seal,x,1.993,-.253,.372,.028,.038)
  const card=b.ice?paper:kraft
  box(card,x,1.823,-.225,.269,.362,.028)
  box(marker,x,1.898,-.208,.238,.021,.009)
  castText(t,b.ice?'ice':b.dry?'badlands':'alpine',b.ice?'24':b.dry?'17':'41',.153,.075,
    ink,Z,(u,v,w)=>at(x+u,1.835+v,-.207+w),.005,ink,true)
  let a=x-.098
  for(const w of [.011,.006,.019,.014,.027,.008,.006,.015]){
    box(ink,a+w*.5,1.755,-.209,w,.047,.008)
    a+=w+.012
  }
  t.face([at(x-.134,1.653,-.214),at(x+.134,1.653,-.214),
    at(x+.134,1.601,-.169),at(x-.134,1.601,-.169)],card,Z)
  box(nickel,x+.167,2.077,-.255,.092,.069,.054)
  // Gloved reset lever at the bottom of the case.
  box(iron,x,1.342,-.753,.396,.51,.498)
  r.panel(steel,x,1.369,-.497,.315,.23,.083,.027)
  box(seal,x,1.365,-.453,.181,.099,.057)
  box(marker,x-.011,1.358,-.397,.121,.072,.088)
}
