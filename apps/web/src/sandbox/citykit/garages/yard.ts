import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal, press } from '../../port/metalwork'
import { type Coating, type V, Y, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { property } from './parcel'
import { garageEV } from './plan'

export const sides=[-1,1]
export const down:V=[0,-1,0],rear:V=[0,0,-1]
export const seal=metal.elastic(0x181e20),iron=metal.carbon(0x303a3c)
export const steel=metal.satin(0x818786),nickel=metal.turned(0xa7aea8)
export const paper=metal.ceramic(0xdddcc8),warm=metal.optic(0xffcf94)
export const red=metal.amber(0xaf4426),ochre=metal.amber(0xce9442)
export const openLight=metal.optic(0x76ccb4),shade=metal.grit(0x3b4545)
export function yard(g:Works,theme:PortTheme,family:number,detail:number){
  const lot=property(family)
  const t=g.g,fine=detail===2,mid=detail>0,ice=theme==='ice',dry=theme==='badlands'
  const stone=metal.grit(ice?0xa8b2b9:dry?0x986d52:0xb4b3a3)
  const earth=metal.grit(ice?0x667583:dry?0x654e41:0x716e60)
  const skin=metal.ceramic(ice?0xd5d7cf:dry?0xba8f66:0xc9c4b2)
  const paint=metal.enamel(ice?0xc65d32:dry?0x934024:0x256260)
  const frame=metal.satin(ice?0x485c6e:dry?0x654132:0x4d5d5c)
  const roof=metal.grit(ice?0x808b94:dry?0x9d7253:0x75786d)
  // The winter throughway uses broad white inspection strips so a
  // driver can see slush and markings. Keep amber for the gate beacons.
  const light=ice?metal.optic(0xe4eff0):dry?metal.optic(0xf0b572):metal.optic(0xbadadc)
  const asphalt=metal.grit(ice?0x505858:dry?0x675751:0x555753)
  const box=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>
    t.box(m,[x,y,z],[w,h,d],fine?r:0)
  const slab=(m:Coating,x0:number,x1:number,z0:number,z1:number,y0:number,y1:number)=>
    box(m,(x0+x1)*.5,(y0+y1)*.5,(z0+z1)*.5,x1-x0,y1-y0,z1-z0)
  const strip=(m:Coating,x:number,z:number,y:number,w:number,d:number)=>{
    const a=w*.5,b=d*.5
    t.face([[x-a,y,z-b],[x-a,y,z+b],[x+a,y,z+b],[x+a,y,z-b]],m,Y)
  }
  const lid=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,cut=.073)=>{
    if(!fine){box(m,x,y,z-d*.5,w,h,d);return}
    const r=Math.min(.4*w,.4*h,cut),b=Math.min(r*.48,.43*d,.024)
    press(t,m,[x,y,z],[[-d,w,h,r],[-b,w,h,r],[0,w-2*b,h-2*b,r-b]],3,true)
  }
  // Bold civic enamel on an inset sign case. Leave small instructions
  // off the distant moulding. The case still carries its frame and hood.
  const sign=(words:string,x:number,y:number,z:number,w:number,h:number,
    ink:Coating=paper,bg:Coating=iron,far=false)=>{
    box(frame,x,y,z-.114,w,h,.228,.038)
    if(!mid)return
    lid(bg,x,y,z+.029,w-.105,h-.092,.091)
    if(fine||far)castText(t,theme,words,w*.84,h*.59,ink,Z,
      (u,v,r)=>[x+u,y+v,z+.035+r],0,ink,true)
    if(fine){
      const lip=Math.min(.1675,lot.v-z-.006)
      box(steel,x,y+h*.5-.02,z+(lip-.0635)*.5,w+.047,.061,lip+.0635,.012)
      for(const hand of sides)box(nickel,x+hand*(w*.5-.049),y,z+.014,.033,h-.084,.063,.007)
    }
  }
  return {g,t,theme,fine,mid,ice,dry,stone,earth,skin,paint,frame,roof,light,asphalt,
    box,slab,lid,strip,sign,ev:garageEV(family),...lot}
}
export type Yard=ReturnType<typeof yard>
