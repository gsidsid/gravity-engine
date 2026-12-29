import { metal } from '../../port/metalwork'
import type { Gallery } from './salesKit'
import { iron, nickel, seal, sides, steel } from './yard'
import { landscape, silhouette } from './salesRelief'
import { partsWall } from './salesCutaway'
import { appointment } from './salesSeats'
import { salesReader } from './salesReader'

/** The customer at the end of the aisle sees the keys, display and
 * certificate reader. The accessible end of the writing desk has knee
 * clearance. Select and hand over a car without entering the hoist bay. */
function bureau(b:Gallery){
  const {v,mid,fine,box,lid,field,trim,lining,task,reader,salon,atelier}=b
  const [x,y,z]=reader
  const top=salon?metal.satin(0x998575):atelier?lining:steel
  const stool=metal.cord(salon?0x69413e:atelier?0x466464:0x55534d)
  box(b.wall,8.288,1.857,v-14.461,7.827,3.687,.79)
  box(b.wall,8.214,2.021,v-14.054,6.321,2.193,.274,.086)
  box(iron,x-.752,.396,z-.632,3.552,.746,1.061,.055)
  box(field,x-.737,.534,z-.548,3.668,.673,1.009,salon?.121:.056)
  box(top,x,.876,z-.611,5.567,.116,1.166,.036)
  box(b.wall,x+2.603,.437,z-.63,.139,.843,1.044)
  box(trim,x-.738,.304,z-.063,3.527,.076,.094)
  // Upright cabinet at the right end, with two pull-out finish trays.
  box(b.wall,x+3.014,.523,z-.786,.521,.991,1.212,.023)
  for(const h of [.417,.793])box(top,x+3.014,h,z-.182,.449,.308,.111,.023)
  // A thin bezel and a slightly recessed screen terminate at the survey
  // target. Keep the glass visible even with only the district model up.
  box(iron,x,.968,z-.182,.481,.114,.295,.019)
  lid(trim,x,y,z-.029,.493,.329,.167,.042)
  lid(seal,x,y,z-.014,.444,.281,.055,.022)
  lid(metal.enamel(0x213637),x,y,z,.405,.234,.036,.017)
  if(!mid)return
  box(iron,x+.151,3.454,v-13.111,5.959,.458,2.343,.039)
  box(task,x+.155,3.217,v-12.29,5.719,.063,.151)
  box(b.lining,x+.217,3.241,v-13.558,4.789,.142,1.037)
  b.lamp(x+.36,3.022,v-12.498,2.14)
  for(let j=0;j<4;j++){
    box(b.fieldLight,x-2.204+j*.753,.563,z-.034,.737,.344,.061)
    if(fine)box(trim,x-2.204+j*.753,.671,z-.009,.516,.029,.039)
  }
  for(const u of [x-1.796,x+1.133]){
    box(iron,u,.221,v-13.747,.489,.397,.433,.038)
    box(stool,u,.433,v-13.696,.706,.174,.558,.067)
    box(stool,u,.784,v-13.941,.711,.716,.122,.054)
  }
  b.stamp('SELECT',x,y+.036,z+.003,.269,.051,task)
  box(b.task,x-.071,y-.043,z+.001,.123,.015,.009)
  box(steel,x+.067,y-.044,z+.001,.089,.012,.009)
  if(!fine)return
  // Receipt mouth and service key.
  lid(steel,x+.318,.994,z-.066,.198,.171,.187,.024)
  lid(iron,x+.317,1.021,z-.054,.172,.043,.032,.008)
  lid(b.lining,x+.317,1.019,z-.033,.139,.011,.048,.004)
  box(seal,x+1.851,.941,z-.677,1.114,.037,.887,.012)
  box(iron,x+1.764,.997,z-.989,.831,.126,.126,.033)
  box(nickel,x+1.652,1.048,z-.991,.396,.059,.022)
  for(const h of [.417,.793])box(iron,x+3.014,h+.061,z-.127,.296,.038,.061,.01)
}

// Clear vehicle identity at the street. The plate bolts to the sill,
// forward of the laminated sheet, with its lens beneath a return hood.
function plate(a:Gallery,index:number){
  const {v,fine,mid,field,trim,box,lid}=a
  if(!mid)return
  const q=a.cars[index]
  const x=q.x+Math.min(q.u-1.076,1.62),z=v-.18
  box(iron,x,.203,z-.117,1.314,.263,.212,.025)
  lid(trim,x,.289,z,1.473,.273,.153,.02)
  lid(field,x,.289,z+.016,1.402,.236,.066,.026)
  a.stamp(q.model.toUpperCase(),x,.294,z+.021,1.039,.133,a.task)
  if(!fine)return
  box(steel,x,.429,z-.043,1.487,.029,.233,.009)
  for(const s of sides)a.t.pipe(nickel,[x+s*.627,.286,z],[x+s*.627,.286,z+.028],.019,8)
}

export function handover(a:Gallery){
  bureau(a)
  for(let i=0;i<a.cars.length;i++){
    plate(a,i)
    salesReader(a,i)
  }
  if(!a.mid)return
  if(a.salon)landscape(a)
  else if(a.atelier)silhouette(a)
  else partsWall(a)
  appointment(a)
  const {v,u,box,field,task}=a
  // Raking light brings the back wall forward through the glazed opening.
  box(field,(u+10.334)*.5,3.537,v-13.003,u-12.953,.321,.977)
  for(const q of a.cars){
    box(iron,q.x,3.383,v-13.299,2*q.u-.217,.155,.239,.027)
    box(task,q.x,3.312,v-13.299,2*q.u-.381,.067,.124)
    a.lamp(q.x,3.195,v-13.398,1.741)
  }
}
