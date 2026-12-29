import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V, X } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import type { Gallery } from './salesKit'
import { iron, nickel, seal, steel, sides } from './yard'

// Public names use draw slots, not the rolling chassis beneath them.
const roles:Record<number,string>={
  1:'SWEEPER',4:'ESTATE',6:'DELIVERY',8:'SHUTTLE',9:'PICKUP',
  10:'COUPE',11:'CITY',12:'TRAIL',13:'SALOON',14:'ELECTRIC',15:'RESCUE',
  17:'SPORT',
}
const book=metal.cord(0x573630),glaze=metal.enamel(0x192927)
const chalk=metal.ceramic(0xdadfce),graphite=metal.carbon(0x363d3b)

/** One mechanical sample stand per display. The sloped face reads from
 * inside the showroom. The existing low window plate faces the pavement.
 * The origin of the face is also the seated viewing target in the plan. */
export function salesReader(a:Gallery,index:number){
  const {anchor,point,normal}=a.inspection[index]
  const q=a.cars[index],{salon,atelier,box,t,trim,field,ink,mid,fine}=a
  const [x,h,z]=anchor,[,incline,run]=normal
  const plane:Axes=[X,[0,run,-incline],normal]
  const at=(u:number,v:number,w:number):V=>
    [x+u,point[1]+v*run+w*incline,point[2]-v*incline+w*run]
  const block=(m:Coating,u:number,v:number,w:number,width:number,height:number,depth:number)=>
    t.box(m,at(u,v,w),[width,height,depth],0,plane)
  // Keyed foot on stone for ROTHE, moulded into the SEN tray, bolted
  // directly to the workshop floor outside the HARROW steel wheel tracks.
  const bottom=h-.01
  box(salon?trim:iron,x,bottom+.029,z,.348,.058,.208)
  const post=(m:Coating,u:number,w:number,d:number,top:number)=>
    box(m,x+u,(h+.034+top)*.5,z,w,top-h-.034,d)
  if(salon){
    post(field,0,.199,.113,1.012)
    if(mid){
      box(book,x,.594,z+.055,.157,.636,.025)
      for(const s of sides)box(trim,x+.086*s,.58,z+.058,.012,.619,.017)
    }
  }else if(atelier){
    post(a.lining,-.052,.157,.142,.99)
    if(mid)box(field,x+.022,.58,z+.036,.029,.69,.117)
  }else{
    for(const s of sides)post(steel,s*.112,.063,.118,.995)
    if(mid){
      box(field,x,.67,z-.036,.189,.54,.054)
      box(trim,x,.763,z-.006,.182,.052,.031)
    }
  }

  // The yoke returns beneath the pitch of the face, behind the sample
  // row. Nothing cantilevers across the public edge of the display.
  box(iron,x,.972,z+.041,.334,.118,.169)
  block(salon?book:atelier?a.lining:iron,0,0,-.056,.612,.324,.092)
  if(!mid)return
  block(trim,0,0,-.012,.579,.299,.019)
  block(field,0,0,-.004,.561,.278,.008)
  const print=(word:string,u:number,v:number,w:number,h:number,m:Coating,offset:number)=>
    castText(t,a.theme,word,w,h,m,normal,(i,j,d)=>at(i+u,j+v,d+offset),0,m,true)
  print(q.model.toUpperCase(),-.048,.066,.401,.089,ink,.0041)
  // Satin samples sit in individual routed sockets. These are physical
  // finish chips under the lens, so no extra light sources are collected.
  block(seal,0,-.081,.002,.517,.063,.009)
  if(!fine)return
  const samples=salon?[book,trim,nickel]:atelier?[chalk,glaze,trim]:[steel,graphite,ink]
  for(const [j,m]of samples.entries())
    block(m,.114+.054*j,-.08,.007,.046,.047,.013)
  print(roles[q.id],-.079,-.08,.275,.037,chalk,.0115)
  block(iron,.21,.061,.002,.057,.117,.011)
  for(const s of sides){
    block(salon?trim:nickel,.21,.061+s*.024,.008,.031,.007,.009)
    box(nickel,x+s*.144,h+.051,z+.067,.026,.017,.024)
  }
}
