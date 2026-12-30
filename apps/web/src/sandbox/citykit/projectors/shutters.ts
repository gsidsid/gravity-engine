import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Gauge, sides } from './plan'
import { type Shop, black, cast, frame, nickel, plate, window } from './shop'

const copper=metal.satin(0x987468)
const mirror=metal.glass(0x352b31)
const tyre=metal.elastic(0x171a1c)
const rail=metal.satin(0x626b69)
const heat=metal.ceramic(0xb7aa91)

// The narrowest chord belongs to the bearer. Positive offsets recess
// the whole fitting behind that face. Bottom and top are heights above
// the return, measured in metres. The back always enters its mounting.
function bay(q:Shop,section:Gauge,top:number,D:number,i:number) {
  const [y,r,,k]=section,cut=i%2
  const R=cut?(2*r-k)*Math.SQRT1_2:r
  const W=(cut?k*Math.SQRT2:2*(r-k))-.863
  const H=top-y
  const f=frame(q,i*Math.PI/4,0,y)
  const sheet=(m:Coating,x:number,w:number,a:number,b:number,front:number,back:number)=>
    f.box(m,x,(a+b)*.5,R-(front+back)*.5,w,b-a,back-front)
  const left=i<4?-1:1
  // A recessed weather seal and two end jambs give a real shadow line
  // across the deck, including the masked corners of the assembly.
  sheet(black,0,W-.093,.084,H-.11,D-.141,D+.069)
  for(const s of sides)sheet(q.m.armour,s*(W*.5-.27),.477,.112,H-.138,.075,D+.039)
  return {sheet,W,H,D,left}
}
type Bay=ReturnType<typeof bay>

// Hinged transfer hatch for a sealed arc tube. The amber reflection is
// copper behind smoke glass. There are no new lights near the aperture.
function cleanRoom(q:Shop,{sheet,W,H,D,left}:Bay){
  const a=left*W*.281
  sheet(copper,0,W,.041,.348,.053,D+.061)
  sheet(q.m.jacket,0,W-.112,H-.428,H-.041,.027,D+.078)
  sheet(mirror,0,W-1.047,.316,H-.349,D-.246,D-.093)
  sheet(q.m.stanchion,a,W*.236,.244,H-.218,.211,D-.185)
  sheet(q.m.jacket,a,W*.21,.348,H-.271,.103,.268)
  if(!q.lod)return
  const trim=a-left*W*.099
  sheet(copper,trim,.145,.322,H-.311,.05,.223)
  sheet(tyre,a,W*.137,.969,1.63,.065,.146)
  sheet(copper,a,.114,.341,H-.364,.039,.126)
  for(let j=0;j<5;j++){
    const x=left*W*(-.392+j*.13)
    sheet(j===0?nickel:copper,x,j===0?.263:.148,.257,H-.315,.18,D-.191)
    if(q.fine)sheet(q.m.armour,x,.083,.517,H-.553,.124,.207)
  }
  if(q.fine)for(const s of sides)
    sheet(heat,a+s*.359,.338,.608,.721,.026,.147)
}

// A deeply hooded shutter returns into a protected inspection slit.
// Keep the two ram housings unequal to leave room for the service hatch.
function shield(q:Shop,{sheet,W,H,D,left}:Bay) {
  const x=left*W*.246, lock=-left*W*.178
  sheet(cast,0,W-.058,.014,.533,.114,D+.084)
  sheet(q.m.stanchion,0,W,H-.909,H-.012,.015,D+.067)
  sheet(q.m.lining,x,W*.357,.453,H-.532,.375,D-.083)
  sheet(window,lock,W*.454,1.53,H-1.32,.557,D-.071)
  sheet(q.m.armour,lock,W*.445,.436,1.835,.169,D-.063)
  sheet(plate,lock,W*.471,H-1.581,H-.843,.049,D-.252)
  for(const s of sides)sheet(q.m.jacket,x+s*.136*W,.763,.284,H-.542,.116,.617)
  if(!q.lod)return
  sheet(q.m.stanchion,x,W*.187,.619,3.237,.261,.508)
  sheet(black,x,W*.164,.992,1.784,.194,.395)
  sheet(q.m.band,x-left*.061*W,.294,2.067,2.994,.14,.384)
  for(let j=-1;j<=1;j++){
    sheet(rail,lock+j*W*.102,.223,1.662,H-1.38,.282,.701)
    if(q.fine)sheet(cast,lock+j*W*.108,.764,.897,1.536,.093,.29)
  }
  if(q.fine)for(const s of sides){
    sheet(tyre,x+s*.136*W,.419,.798,2.939,.071,.192)
    sheet(nickel,x+s*.136*W,.163,1.634,2.271,.046,.135)
  }
}

// Filter trays roll out on two straight rails below the overhead crane.
// The shorter diagonal flats carry end stops instead of more doors.
function track(q:Shop,{sheet,W,H,D,left}:Bay,corner:boolean) {
  sheet(q.m.stanchion,0,W,.052,.578,.043,D+.071)
  // Stop the upper track on the bearing face of each jamb.
  sheet(rail,0,W-.374,H-.446,H-.011,.082,D+.036)
  if(corner){
    sheet(q.m.band,0,W-1.416,.379,H-.355,.168,D-.072)
    for(const s of sides)sheet(cast,s*W*.214,.71,.721,H-.55,.069,.348)
    if(q.lod)sheet(q.m.lining,0,W*.232,1.334,2.713,.101,.247)
    return
  }
  const pitch=(W-1.281)/5
  for(let i=-2;i<=2;i++){
    const x=i*pitch
    sheet(i===left?q.m.stanchion:plate,x,pitch-.34,.416,H-.412,.427,D-.06)
    sheet(i===left?q.m.band:q.m.lining,x,pitch-.764,.846,H-.74,.307,.587)
    if(!q.lod)continue
    sheet(cast,x,pitch-.526,2.656,3.33,.167,.477)
    for(const s of sides){
      const u=x+s*pitch*.273
      sheet(rail,u,.372,.572,2.811,.128,.463)
      if(q.fine)sheet(nickel,u,.11,.812,2.226,.089,.205)
    }
    if(q.fine)for(let k=-1;k<=1;k++)sheet(black,x+k*.651,.397,1.35,1.827,.197,.428)
  }
}

export function lampGallery(q:Shop,section:Gauge,top:number,D:number) {
  for(let i=0;i<8;i++){
    const b=bay(q,section,top,D,i)
    if(q.id==='serevin')cleanRoom(q,b)
    else if(q.id==='vaulsh')shield(q,b)
    else track(q,b,!!(i%2))
  }
}

// Raised access on the shielded machine floor. The vehicle portal,
// landing and pedestrian circulation on the street are independent.
export function serviceLift(q:Shop,section:Gauge,top:number,D:number) {
  const heavy=q.id==='tenrib'
  for(let i=0;i<8;i++){
    if(heavy&&i%2)continue // diagonal tensioner packs already fill these flats
    const {sheet,W,H,left}=bay(q,section,top,D,i)
    const x=left*W*.183,r=-left*W*.269
    sheet(cast,0,W-.066,.02,.481,.064,D+.068)
    // Leave a 165 mm return of the weather seal past the lifting beam.
    sheet(heavy?rail:q.m.armour,0,W-.423,H-.716,H-.024,.028,D+.076)
    sheet(q.m.stanchion,x,W*.512,.293,H-.513,.466,D-.081)
    sheet(heavy?q.m.armour:plate,r,W*.293,.459,H-.436,.231,D-.119)
    sheet(heavy?q.m.band:q.m.lining,r,W*.206,.954,H-.89,.144,.331)
    for(const s of sides){
      sheet(q.m.lining,x+s*W*.211,.835,.286,H-.539,.109,.673)
      if(heavy||q.lod)sheet(rail,x+s*W*.211,.324,.856,H-.841,.038,.248)
    }
    if(!q.lod)continue
    sheet(q.m.lining,x,W*.373,.712,H-.914,.384,.536)
    const n=heavy?5:3
    const pitch=(H-1.938)/n
    for(let j=0;j<n;j++){
      const a=.913+j*pitch
      sheet(heavy?plate:q.m.armour,x,W*.337,a,a+pitch*.762,.232,.471)
      if(q.fine)sheet(black,x,W*.282,a+.072,a+.146,.17,.281)
    }
    sheet(q.m.band,r,W*.189,H-1.512,H-1.021,.096,.189)
    if(q.fine){
      sheet(tyre,r,W*.162,1.153,2.534,.073,.301)
      for(let j=0;j<3;j++)sheet(nickel,r,W*.133,1.379+.397*j,1.518+.397*j,.031,.127)
    }
  }
}
