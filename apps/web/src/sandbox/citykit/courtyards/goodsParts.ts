import { metal } from '../../port/metalwork'
import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { type Coating, type V } from '../../vessel/geometry'

export const pair=[-1,1]
export const steel=metal.turned(0x9f9e90),alloy=metal.turned(0x77796e)
export const shoe=metal.elastic(0x242830),clamp=metal.carbon(0x414341)
export const paint=metal.stripe(0xb8ac8e),amber=metal.stripe(0xbd8c43)
export const catchRed=metal.enamel(0x9c402c)
export const canvas=metal.cord(0x474f49),sand=metal.grit(0xad8d68)
export const wrap=metal.grit(0x856847),paper=metal.grit(0xd0c5a9)

export function shop(g:Works,theme:PortTheme,lod:number){
  const t=g.g,fine=lod===2,ice=theme==='ice',dry=theme==='badlands'
  const rim=metal.satin(ice?0x607581:dry?0x966747:0x436363)
  const body=metal.enamel(ice?0x35526a:dry?0xab4e27:0x375246)
  const plate=metal.satin(ice?0xb8c4c5:dry?0xb28653:0x8b9b82)
  const board=metal.grit(ice?0x85969c:dry?0x8e643e:0x907758)
  const box=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,k=0)=>
    t.box(m,[x,y,z],[w,h,d],fine?k:0)
  const rod=(m:Coating,a:V,b:V,r:number)=>t.pipe(m,a,b,r,fine?10:6)
  const tube=(m:Coating,points:V[],r:number)=>{
    for(let i=1;i<points.length;i++)rod(m,points[i-1],points[i],r)
  }
  return {g,t,theme,fine,dry,ice,rim,body,plate,board,box,rod,tube}
}
export type Shop=ReturnType<typeof shop>

// Tread, rim, shoulder and a serviceable axle through the cheeks of
// the yoke. The rolling circumference meets exactly the same floor as
// the fixed feet of the adjacent rack. Both LODs use an even chord count.
export function roller(a:Shop,x:number,z:number,r:number,w:number){
  const {t,fine,rim}=a
  const at:V=[x,r,z],n=fine?20:8
  if(!fine){
    t.band(shoe,at,-w,w,r,0,0,n)
    t.band(rim,at,-w-.007,w+.007,.67*r,0,0,n)
    return
  }
  t.turn(shoe,at,[[-w,r*.71],[-w,r*.892],[-w+.008,r],[w-.008,r],[w,r*.892],[w,r*.71],[-w,r*.71]],n)
  t.band(rim,at,-w-.005,w+.005,.728*r,0,.004,16)
  for(const s of pair)
    t.band(steel,at,w*s-.009,w*s+.009,.521*r,.302*r,.002,14)
}

// Concertina gap below the crate lid. Moulded catches tuck against
// the face to avoid hooking the long webbing of the adjacent skid.
export function tote(a:Shop,x:number,y:number,z:number,w:number,h:number,d:number,upper=false){
  const {box,body,rim,plate,fine,ice,dry}=a
  const base=ice?plate:dry?rim:body
  const lid=ice?body:dry?plate:rim
  box(base,x,y+h*.49,z,w-.031,h*.98,d-.032,.018)
  box(lid,x,y+h-.026,z,w,.052,d,.012)
  box(clamp,x,y+h-.061,z,w-.018,.029,d-.013)
  const front=z+d*.5
  box(paper,x+w*.181,y+h*.456,front-.012,w*.287,h*.332,.027)
  if(!fine)return
  box(clamp,x+w*.187,y+h*.514,front+.004,w*.22,.022,.012)
  for(let j=0;j<7;j++){
    const u=x+w*(.089+.026*j)
    box(shoe,u,y+h*.396,front+.003,j%3?.004:.009,.054,.011)
  }
  for(const k of pair){
    const u=x+k*(w*.5-.066)
    box(steel,u,y+h-.066,front-.003,.057,.113,.034,.005)
    box(clamp,u,y+h-.052,front+.012,.039,.052,.019)
    const p=x+k*(w*.5-.014)
    box(rim,p,y+h*.628,z,.032,.091,d*.389,.012)
    box(shoe,p+k*.014,y+h*.632,z,.016,.053,d*.322)
  }
  if(upper)for(const h0 of [-1,0,1])box(plate,x+w*.229*h0,y+h-.002,z,.072,.012,d*.739)
}
