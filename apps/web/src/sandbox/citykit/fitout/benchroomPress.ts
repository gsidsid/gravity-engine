import type { Axes, V } from '../../vessel/geometry'
import { pair, seal } from '../tenants/workbench'
import { ash, brass, chalk, coal, elm, flax, jade, navy, nickel, paper,
  rust, steel, tea, wine } from '../merchants/diningRoom'
import { type Room, gun, opal, pearl, slate, stool, task } from './refectoryKit'

// The small composing cases slide under the bed of an angled proofing
// stand. One tray is out. A clamped sheet and two columns of type sit
// under an overhung reading lamp on the upper rail.
export function proofStand(r:Room,x:number,z:number){
  const {box,t,at}=r
  const a=x+.107
  box(ash,a,.159,z-.086,2.157,.29,.791)
  box(elm,a,.616,z-.081,2.309,.768,.852)
  box(seal,a,.641,z+.349,2.132,.633,.067)
  for(const s of pair){
    const b=a+.516*s
    for(const [i,y] of [.459,.659,.862].entries()){
      const c=z+.395+(s===-1&&i===1?.174:0)
      box(ash,b,y,c-.133,.987,.163,.337)
      box(elm,b,y+.004,c+.023,.956,.148,.057)
      box(brass,b,y+.012,c+.062,.239,.054,.047)
      box(flax,b,y+.013,c+.088,.182,.034,.016)
    }
    box(ash,a+s*1.057,1.449,z-.402,.139,1.164,.184)
  }
  box(ash,a,1.018,z-.012,2.491,.135,.959)
  const axis:Axes=[[1,0,0],[0,.8,-.6],[0,.6,.8]]
  const atDesk=(u:number,h:number,n:number)=>at(a+u,1.087+.8*h+.6*n,z+.267-.6*h+.8*n)
  t.box(ash,atDesk(0,.517,0),[2.242,1.109,.11],0,axis)
  t.box(coal,atDesk(0,.519,.053),[2.149,1.017,.059],0,axis)
  t.box(paper,atDesk(.443,.516,.084),[.744,.869,.025],0,axis)
  t.box(tea,atDesk(.468,.574,.098),[.612,.622,.013],0,axis)
  t.box(flax,atDesk(.438,.267,.116),[.349,.176,.033],0,axis)
  for(const s of pair){
    t.box(brass,atDesk(.446+s*.261,.968,.096),[.073,.128,.076],0,axis)
    t.box(nickel,atDesk(-.505+s*.223,.561,.082),[.371,.789,.036],0,axis)
    t.box(steel,atDesk(-.504+s*.221,.572,.112),[.297,.682,.036],0,axis)
  }
  t.box(elm,atDesk(0,.086,.138),[2.343,.114,.194],0,axis)
  t.pipe(rust,atDesk(-.818,.191,.228),atDesk(-.114,.191,.228),.08,9)
  t.pipe(brass,atDesk(-.149,.193,.227),atDesk(.112,.193,.227),.039,8)
  box(gun,a,2.041,z-.28,2.346,.097,.472)
  box(brass,a,1.993,z-.121,2.317,.078,.168)
  box(opal,a,1.948,z-.13,2.16,.044,.113)
  r.light(a,1.909,z-.106,.832,1.649,false,.683)
  stool(r,a+.221,z-.828)
}

// A daylight matching cabinet: the hood hides the lens from customers.
// Pattern pieces hang at different lengths over the ceramic worktop.
export function matching(r:Room,x:number,z:number){
  const {box,t,at}=r
  const a=x-.143
  for(const s of pair){
    const b=a+s*1.081
    box(tea,b,.445,z,.142,.869,.577)
    box(steel,b,.067,z+.008,.16,.108,1.071)
    box(tea,b,1.441,z-.361,.103,1.363,.207)
    t.beam(nickel,at(b,.151,z+.447),at(b,.722,z+.206),.066,.062)
  }
  box(steel,a,.764,z-.055,2.385,.171,.896)
  box(chalk,a,.874,z+.037,2.54,.089,1.154)
  box(pearl,a,1.513,z-.392,2.104,1.34,.088)
  t.pipe(brass,at(a-1.146,1.949,z-.291),at(a+1.148,1.949,z-.291),.026,8)
  for(const [i,swatch] of [navy,wine,flax,jade].entries()){
    const q=a-.682+i*.424,h=[.594,.842,.816,.467][i]
    const corners=(j:number,k:number):V=>at(q+.079*(j-2),1.921-k*h+.024*Math.sin(2*i+j)*k,
      z-.247+.041*Math.cos(j*2.73)+k*.026)
    for(let j=0;j<4;j++){
      t.face([corners(j,0),corners(j+1,0),corners(j+1,1),corners(j,1)],swatch,[0,0,1])
    }
    for(const s of pair)box(brass,q+.112*s,1.923,z-.257,.053,.126,.153)
  }
  box(tea,a,2.186,z-.163,2.403,.153,.781)
  box(gun,a,2.116,z+.027,2.253,.094,.297)
  box(task,a,2.064,z-.009,2.093,.04,.19)
  box(tea,a,2.051,z+.169,2.291,.123,.073)
  r.light(a,2.027,z-.017,.731,1.621,true,.724)
  box(slate,a-.322,.923,z+.319,1.348,.057,.511)
  box(paper,a-.373,.955,z+.353,.619,.034,.369)
  t.pipe(ash,at(a+.527,.993,z+.408),at(a+1.092,.993,z+.408),.089,11)
}

// Treadle and flywheel drive. The cloth returns under the foot on the
// left. The machine itself carries its shaded needle lamp.
export function sewing(r:Room,x:number,z:number){
  const {box,t,at}=r
  for(const s of pair){
    const b=x+s*.739
    box(coal,b,.065,z,.119,.103,.853)
    box(gun,b,.467,z-.117,.116,.876,.166)
    t.beam(gun,at(b,.081,z+.304),at(b,.631,z-.087),.061,.063)
  }
  t.pipe(nickel,at(x-.757,.291,z-.087),at(x+.754,.291,z-.087),.031,8)
  box(seal,x-.191,.278,z-.046,.537,.048,.283)
  box(elm,x,.902,z,2.123,.129,1.012)
  box(nickel,x,.978,z+.017,1.526,.053,.527)
  box(tea,x+.402,1.209,z-.027,.279,.518,.388)
  r.pan(tea,x+.074,1.469,z-.073,1.088,.269,.373,.068)
  r.pan(tea,x-.426,1.384,z+.027,.246,.346,.323,.056)
  t.pipe(steel,at(x-.437,1.027,z+.107),at(x-.437,1.269,z+.107),.022,8)
  box(gun,x-.437,1.036,z+.126,.07,.034,.119)
  t.pipe(nickel,at(x+.341,1.426,z-.075),at(x+.756,1.426,z-.075),.072,9)
  t.pipe(brass,at(x+.648,1.426,z-.075),at(x+.719,1.426,z-.075),.225,12)
  t.pipe(brass,at(x+.296,1.58,z-.047),at(x+.296,1.846,z-.047),.017,7)
  t.pipe(wine,at(x+.296,1.638,z-.047),at(x+.296,1.784,z-.047),.087,10)
  box(gun,x-.146,1.344,z+.052,.316,.074,.222)
  box(opal,x-.167,1.303,z+.067,.227,.031,.173)
  r.light(x-.197,1.286,z+.084,.437,1.093)
  box(flax,x-.51,1.009,z+.217,.483,.034,.484)
  box(flax,x-.507,.823,z+.464,.471,.396,.033)
  stool(r,x-.341,z-.788,wine)
}
