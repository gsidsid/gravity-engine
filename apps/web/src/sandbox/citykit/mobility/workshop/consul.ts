import type { Car } from '../../../urban/fleet/schedule'
import { sides,steel,iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { type Frame } from '../motor/monocoque'
import { glasshouse,type Post } from '../motor/glasshouse'
import { mix } from '../motor/die'
import { press,roll } from '../motor/pressingDie'
import { flank } from '../heavy/form'
import { silver,paint,orbit } from './marqueShell'
import { consulPress } from './consulPress'
import { consulTrim } from './consulTrim'
import { consulRails,consulInk,consulLine } from './consulPlan'
import { consulEnds } from './consulEnds'
import { consulRoof } from './consulRoof'
import { consulWheels } from './consulHub'

// The shoulders stay high and parallel across the rear compartment.
// A long private door ends ahead of the rear wheel, with the glazing
// continuing into a separate quarter light over the toe of the well.
const ink=paint(consulInk,.203),inlay=paint(consulLine,.292)
const frame:Frame={
  rear:-2.069,front:1.331,arch:.449,welt:.031,
  ribs:[
    [-2.624,.248,.934,.947,.868,.845,.962,0],
    [-2.491,.221,.962,1.006,.916,.889,.993,.01],
    [-2.278,.202,.979,1.028,.949,.898,1.018,0],
    [-2.069,.192,.995,1.041,.967,.902,1.035,0],
    [-1.88,.187,.998,1.052,.974,.911,1.029,0],
    [-1.487,.181,1,1.049,.951,.914,1.003,0],
    [-1.336,.179,1.002,1.041,.942,.909,.998,.009],
    [-1.018,.178,1.003,1.036,.931,.904,.988,.021],
    [-.394,.176,1.005,1.034,.916,.903,.982,.027],
    [.144,.176,1.005,1.034,.909,.902,.975,.028],
    [.773,.178,1.004,1.036,.906,.895,.966,.022],
    [1.211,.182,1.002,1.04,.909,.887,.961,.008],
    [1.331,.187,.998,1.043,.912,.883,.962,0],
    [1.612,.191,.997,1.045,.916,.88,.964,0],
    [1.88,.197,.992,1.049,.918,.877,.966,0],
    [2.234,.202,.982,1.034,.886,.863,.94,0],
    [2.464,.213,.963,1.007,.844,.848,.909,.008],
    [2.616,.247,.941,.961,.797,.787,.863,0],
  ],
}
const posts:Post[]=consulRails.map(([foot,,,z,y,x])=>[foot,z,x,y])

// The broad blind section between backlight and fixed quarter window
// has a folded metal return. A licensed carrier's two-part orbital seal
// is let into the C pillar without a placard covering the glazing.
function quarter(b:Car,s:number){
  const {t,mid,fine}=b
  const point=(j:number,v:number):V=>{
    const [z,y,x,w,h,a]=consulRails[j]
    return mix([s*x,y,z],[s*a,h,w],v)
  }
  const at=(u:number,v:number,d:number):V=>{
    const p=mix(point(0,v),point(1,v),u)
    return [p[0]+s*d,p[1],p[2]]
  }
  const rows=[-.022,.098,.757,.943,.995].map(u=>{
    const row=[at(u,-.011,-.052),at(u,-.006,.01),at(u,.082,.016),
      at(u,.815,.019),at(u,.953,.013),at(u,1.014,-.009),at(u,.957,-.05)]
    return [...row,row[0]]
  })
  press(b,ink,rows,-s,0,4)
  press(b,inlay,rows,-s,4,5)
  press(b,iron,rows,-s,5,7)
  for(const i of [0,rows.length-1]){
    const origin=at(i?.995:-.022,.519,-.019)
    for(let k=0;k<7;k++)t.face([origin,rows[i][k],rows[i][k+1]],iron,[0,0,i?1:-1])
  }
  if(!mid)return
  const plane=flank(s)
  const p=at(.641,.419,.032)
  t.band(inlay,p,-.047,.005,.059,.049,.001,fine?20:12,plane)
  t.pipe(orbit,[p[0]-s*.042,p[1],p[2]],p,.052,fine?20:12)
  if(fine){
    const m=(dx:number,dz:number):V=>[p[0]+s*.001,p[1]+dx,p[2]+s*dz]
    t.beam(silver,m(-.029,-.021),m(.029,.021),.008,.006)
    t.beam(silver,m(-.011,.022),m(.007,.037),.006,.007)
  }
}

function deck(b:Car){
  // Full-width rear luggage lid. The ridge catches the horizon at
  // eye height and steps down into the replaceable tail cassette.
  roll(b,ink,[[-2.056,.759,.033,.014,0,1.033],[-2.184,.833,.052,.018,0,1.021],
    [-2.397,.877,.058,.024,0,.989],[-2.636,.855,.079,.024,0,.941],
    [-2.766,.826,.063,.021,0,.92],[-2.828,.723,.051,.022,0,.915]],true)
  roll(b,ink,[[1.312,.742,.039,.026,0,.965],[1.437,.814,.054,.019,0,.976],
    [1.876,.833,.064,.026,0,.962],[2.241,.809,.067,.024,0,.924],
    [2.497,.811,.063,.019,0,.897],[2.697,.793,.052,.021,0,.858],
    [2.776,.746,.042,.021,0,.85],[2.812,.68,.033,.017,0,.845],
    [2.83,.46,.021,.014,0,.837]])
  if(!b.mid)return
  for(const s of sides){
    // The leading crease is made on the same die as the service hatch.
    roll(b,ink,[[1.383,.053,.028,.01,s*.665,.998],[1.66,.078,.046,.017,s*.653,.992],
      [2.121,.072,.046,.012,s*.588,.965],[2.42,.064,.033,.012,s*.526,.943],
      [2.719,.033,.021,.011,s*.437,.888]],true)
    b.t.beam(steel,[s*.427,.905,2.697],[s*.507,.961,2.448],.009,.011)
    if(b.fine){
      for(let i=0;i<6;i++){
        const z=1.427+.027*i
        b.t.beam(iron,[s*.097,1.028,z],[s*.393,1.026,z+.006],.014,.011)
      }
    }
  }
}

export function consul(car:Car,panelsOnly=false){
  if(car.model!==3)throw Error('Consul requires 3.76 m running gear')
  const b={...car,ink,accent:inlay,sill:.176,livery:silver}
  consulPress(b,frame,panelsOnly)
  glasshouse(b,frame,posts,1,undefined,consulRoof,false)
  deck(b)
  consulEnds(b)
  for(const s of sides){
    quarter(b,s)
    consulTrim(b,s)
  }
  if(!panelsOnly)consulWheels(b)
}
