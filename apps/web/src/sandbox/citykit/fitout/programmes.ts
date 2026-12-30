import { metal } from '../../port/metalwork'
import { type Coating, type V, Y, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { type Stand, charcoal, edge, honey, iron, ivory, leather, ochre, rubber, sizes,
  teal, tin, worktop } from './merchStand'

const pulp=metal.grit(0xf4dfb0), dusk=metal.grit(0x142339), jade=metal.grit(0x18777b)
const madder=metal.grit(0xb22e31), saffron=metal.grit(0xe69b2b), rime=metal.grit(0x95cbd7)
const editions=[
  ['TIDE',jade,pulp,dusk],['NADIR',dusk,saffron,madder],
  ['VEIL',madder,rime,dusk],['FLUX',rime,madder,dusk],
] as const

// The same four original programmes appear as mounted prints and on
// the paper web. The inks sit on their own stock under the shop lamp.
type Sheet=(u:number,v:number,d:number)=>V
function print(q:Stand,id:number,width:number,height:number,normal:V,sheet:Sheet) {
  const [title,ground,sun,land]=editions[id]
  const theme=q.dry?'badlands':q.ice?'ice':'alpine'
  const layer=(m:Coating,d:number,points:number[][])=>{
    const p=points.map(([x,y])=>sheet(x*width,y*height,d))
    q.t.face(p,m,normal,p.map(()=>normal))
  }
  const stripe=(m:Coating,x:number,y:number,w:number,h:number,d:number)=>
    layer(m,d,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]])
  const disc=(m:Coating,x:number,y:number,r:number,d:number)=>{
    layer(m,d,Array.from({length:24},(_,j)=>{
      const a=j*Math.PI/12
      return [x+r*Math.cos(a),y+r*width/height*Math.sin(a)]
    }))
  }
  stripe(ground,-.5,-.5,1,1,.003)
  if(id===1){
    disc(sun,0,.105,.318,.008)
    disc(ground,.037,.149,.259,.012)
  }else if(id===2){
    disc(sun,.117,.091,.201,.008)
    disc(pulp,-.233,.265,.103,.008)
  }else disc(sun,id===3?.137:-.121,.093,.258,.008)
  const peaks=[[.07,-.136,-.177,-.208,-.091],[-.201,-.131,.028,-.123,-.185],
    [-.098,-.193,-.057,-.114,.067],[-.11,.135,-.139,-.183,-.093]][id]
  for(let i=0;i<4;i++){
    const x=i*.25-.5
    layer(land,.016,[[x,-.5],[x+.25,-.5],[x+.25,peaks[i+1]],[x,peaks[i]]])
  }
  castText(q.t,theme,title,width*.76,height*.157,pulp,normal,
    (u,v)=>sheet(u,v-height*.326,.021),0,pulp,true)
  stripe(sun,-.38,-.447,.475,.013,.021)
  stripe(sun,.216,-.447,.164,.013,.021)
}

// The two end boards turn in opposite directions so both approaches
// see a full cover. A continuous clamp picks up each board's lower edge.
function easel(q:Stand,id:number,x:number,h:number,w:number,rise:number,yaw:number){
  const {at,t}=q
  const c=Math.cos(yaw),s=Math.sin(yaw),right:V=[c,0,-s],normal:V=[s,0,c]
  const seat=h+.116
  const pt:Sheet=(u,v,d)=>at(x+u*c+d*s,seat+v,-.954-u*s+d*c)
  const slab=(m:Coating,y:number,z:number,a:number,b:number,d:number)=>
    t.box(m,pt(0,y,z),[a,b,d],0,[right,Y,normal])
  slab(iron,-.086,0,w+.117,.074,.319)
  slab(honey,-.019,0,w+.043,.115,.176)
  slab(charcoal,rise*.5,-.051,w+.058,rise+.037,.102)
  slab(edge,rise-.012,-.031,w+.089,.062,.103)
  print(q,id,w-.062,rise-.112,normal,(u,v,d)=>pt(u,rise*.5+v,d))
  for(const k of sizes){
    const u=.342*w*k
    t.beam(tin,pt(u,-.048,-.129),pt(u,.264,-.079),.054,.112)
    t.box(iron,pt(u,rise-.056,.021),[.087,.127,.038],0,[right,Y,normal])
  }
}

// Folded copies rest on the counter or in a partly open collection tray.
function copies(q:Stand,x:number,y:number,z:number,n:number,ink:Coating){
  for(let i=0;i<n;i++){
    const u=x+.029*(i%3),v=y+.044+i*.087,d=z+.02*(i%2)
    q.box(ink,u,v,d,.634,.09,.432)
    q.box(pulp,u+.023,v,d+.213,.568,.059,.024)
  }
}

// A roll feeds down its front tangent, over the lower guide and into
// the shear. The second length of paper curls from the delivery slot.
function press(q:Stand,x:number,h:number,w:number,y:number,r:number,id:number){
  const {at,box,pipe,t}=q
  const z=-1.179+r,skin=id===1?ochre:teal
  const low=h+.625,guide=low+.157
  box(iron,x,h+.284,-1.029,w+.413,.581,.736)
  box(skin,x,low-.124,-.971,w+.291,.248,.693)
  box(rubber,x,h+.316,-.654,w+.09,.154,.087)
  box(edge,x,h+.371,-.603,w+.164,.044,.079)
  box(tin,x,h+.077,-.568,w+.236,.078,.461)
  for(const k of sizes){
    const u=x+k*(w*.5+.142)
    box(skin,u,(h+y)*.5,-1.183,.168,y-h+.168,.246)
    box(honey,u,y,-1.18,.226,.235,.287)
    t.beam(iron,at(u,low-.007,-1.139),at(u,guide,z+.096),.117,.146)
    box(edge,u,guide,z+.082,.139,.215,.201)
    box(iron,x+k*(w*.5+.084),h+.124,-.522,.079,.122,.384)
  }
  const roller=(m:Coating,v:number,d:number,b:number,a:number,n:number)=>
    pipe(m,[x-a,v,d],[x+a,v,d],b,n)
  roller(iron,y,-1.179,.078,w*.5+.317,10)
  roller(pulp,y,-1.179,r,w*.5,20)
  roller(edge,guide,z+.081,.083,w*.5+.222,12)
  const paper=(a:number,b:number,c:number,d:number,span:number)=>{
    const p=[at(x-span,a,b),at(x+span,a,b),at(x+span,c,d),at(x-span,c,d)]
    t.face(p,pulp,[0,1,1])
  }
  paper(guide,z,y,z,w*.494)
  paper(low-.017,z,guide,z,w*.494)
  const height=y-guide-.157
  print(q,id,1.04*height,height,Z,(u,v,d)=>at(x+u,(y+guide)*.5+v,z+d))
  for(let i=0;i<5;i++){
    const v=guide+.136+i*.102
    box([dusk,madder,saffron,jade,iron][i],x+w*.413,v,z,.104,.084,.017)
  }
  paper(h+.301,-.639,h+.276,-.508,w*.266)
  paper(h+.276,-.508,h+.114,-.424,w*.266)
}

// Insulated cases flank a single broadside. The two banks are offset
// in height. One open bay shows its lined well and extended paper tray.
function bank(q:Stand,x:number,h:number,w:number,pitch:number,start:number){
  const {box,t,at}=q
  const top=h+2*pitch
  box(iron,x,h+pitch,-1.344,w,pitch*2,.183)
  box(tin,x,top,-.999,w+.094,.088,.907)
  for(const k of [-1,0,1])box(tin,x+k*w*.49,h+pitch,-.993,.086,2*pitch,.835)
  box(tin,x,h+pitch,-.986,w,.083,.862)
  for(let i=0;i<4;i++){
    const u=x+(i%2-.5)*w*.49,v=h+(i<2?.5:1.5)*pitch,a=w*.49-.111,n=start+i
    if(n===2){
      box(teal,u,v-.09,-1.249,a,pitch-.237,.069)
      box(tin,u,h+.05,-.732,a-.042,.105,.867)
      box(iron,u,h+.072,-.308,a,.146,.094)
      box(edge,u,h+.076,-.244,.443,.048,.089)
      copies(q,u-.147,h+.102,-.601,3,madder)
      continue
    }
    box(rubber,u,v,-.965,a,pitch-.087,.623)
    const colour=n===6?jade:n===3?dusk:ivory
    const stamp=colour===ivory?dusk:pulp
    t.loft(colour,[[-.673,a*.5,pitch*.5-.052,.073],[-.566,a*.5,pitch*.5-.052,.073],
      [-.537,a*.5-.035,pitch*.5-.087,.051]],at(u,v,0),[Z,[1,0,0],Y])
    castText(t,'ice',String(n),.321,pitch*.39,stamp,Z,
      (a,b)=>at(u-.233+a,v+.049+b,-.528),0,stamp,true)
    box(iron,u+.294,v-.053,-.534,.341,.229,.069)
    box(tin,u+.291,v-.016,-.494,.291,.063,.064)
    box(n===6?ochre:teal,u+.291,v+.167,-.536,.184,.039,.026)
  }
}

export function programmes(q:Stand){
  const {w,ice,dry}=q,h=.367
  worktop(q,h,5,dry?leather:ice?tin:iron)
  if(dry){
    press(q,-.236*w,h,2.591,2.071,.291,1)
    press(q,.256*w,h,2.016,1.867,.226,2)
    copies(q,.055,h,-.817,6,jade)
    copies(q,.438*w,h,-.718,3,madder)
  }else if(ice){
    bank(q,-.313*w,h,2.883,.828,1)
    bank(q,.313*w,h,2.883,.731,5)
    easel(q,3,0,h,1.564,1.857,-.228)
  }else{
    easel(q,0,-.317*w,h,1.597,1.536,.482)
    easel(q,1,-.018*w,h,1.848,1.823,.142)
    easel(q,2,.296*w,h,1.503,1.402,-.483)
    copies(q,-.187*w,h,-.789,3,jade)
    copies(q,.145*w,h,-.777,5,dusk)
    copies(q,.424*w,h,-.77,2,madder)
  }
}
