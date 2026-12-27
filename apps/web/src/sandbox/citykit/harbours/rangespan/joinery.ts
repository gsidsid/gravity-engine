import { type Yard, ink, sides, front, rib, zinc } from '../../../urban/admiralty/works'
import { tile } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { cast, jamb, lamp, legend, slab, weld } from '../../fabric/armour'
import { paint } from '../sill'
import { fir, brass, nickel, porcelain, sight } from '../lofts/fabric'

export const schist=metal.grit(0x505c60)
export const strake=metal.enamel(0x296560)
export const wash=metal.grit(0x777d79)
export const soot=metal.carbon(0x242e35)
export const ice=metal.ceramic(0xbac5bf)
export const line=metal.stripe(0xe0dbc2)

// Long elevations have their own dark inset and chipped pale drip edge.
// Keep the window coordinates in metres, including on quarter-turn walls.
export function lights(d:Yard,x:number,y:number,z:number,w:number,h:number,publicHall=false) {
  const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5
  d.g.sheet(publicHall?tile.glazing:tile.offices,publicHall?0x556e72:0x476269,
    [[l,t,z],[r,t,z],[r,b,z],[l,b,z]],front)
  // Close the four side walls of the glass recess back to the structure.
  // Even at cruise distance the glass has a seat under its lower edge.
  const a=z-.72
  d.t.face([[l,t,z],[r,t,z],[r+.19,t+.19,a],[l-.19,t+.19,a]],d.lip,[0,1,0])
  d.t.face([[l,b,z],[r,b,z],[r+.19,b-.19,a],[l-.19,b-.19,a]],rib,[0,-1,0])
  for(const s of sides){
    const p=s<0?l:r
    d.t.face([[p,b,z],[p,t,z],[p+s*.19,t+.19,a],[p+s*.19,b-.19,a]],cast,[s,0,0])
  }
  if(!d.mid)return
  const n=Math.max(1,Math.round(w/(d.fine?9.2:27.6)))
  for(let i=1;i<n;i++){
    const q=l+w*i/n
    d.box(i%3?cast:nickel,q,y,z+.22,i%3?.47:1.32,h+.13,.93)
    if(d.fine&&i%3===0)d.box(d.lip,q,y,z+.73,.58,h+.32,.31)
  }
  if(!d.fine)return
  const rows=Math.round(h/3.7)
  for(let i=1;i<rows;i++)d.box(i%3?rib:fir,x,b+h*i/rows,z+.16,w+.24,.29,i%3?.53:1.26)
}

// The transfer girders are occupied. Every fifth spandrel contains an
// inspection cabinet. The two outer ledges stay legible at flight scale.
// Outward reach is 9 m including the removable stainless fasteners.
export function bays(d:Yard,x:number,y:number,z:number,w:number,h:number,n:number,seed:number){
  const {box,mid,fine}=d
  const pitch=w/n
  box(ink,x,y,z+.23,w+.73,h,1.8)
  box(ice,x,y+h*.472,z+2.71,w+1,h*.126,7)
  box(d.service,x,y-h*.445,z+3.46,w+.45,h*.164,8.46)
  for(let i=0;i<n;i++){
    const p=x+(i-(n-1)*.5)*pitch, q=p-pitch*.44, spare=(seed+3*i)%5===2
    const fill=spare?d.feature:(i+seed)%4?d.hull:d.alum
    box(fill,q,y,z+3,pitch*.12,h*.918,8.42)
    const a=p+pitch*.057
    if(spare){
      box(schist,a,y,z+1.1,pitch*.847,h*.77,3.14)
      box(ink,a,y+h*.07,z+2.53,pitch*.75,h*.361,1.46)
      if(mid)for(let m=-1;m<=1;m++)box(nickel,a,y+h*(.08+.103*m),z+3.69,pitch*.744,h*.042,1.39)
    }else{
      lights(d,a,y+h*.082,z+1.28,pitch*.846,h*.57,i%2===0)
      box((seed+i)%3?d.lip:fir,a,y-h*.286,z+2.05,pitch*.847,h*.151,4.18)
    }
    box(spare?lamp:sight,a,y-h*.369,z+6.89,pitch*(spare?.26:.63),h*.03,1.81)
    if(!mid)continue
    box(rib,q,y,z+7.06,pitch*.059,h*.73,1.11)
    box(i%3?d.lip:brass,q,y-h*.092,z+7.56,pitch*.036,h*.452,.8)
    box(nickel,a,y+h*.354,z+3.26,pitch*.831,h*.072,5.69)
    if(fine)for(const s of sides){
      const v=y+h*.299*s
      box(weld,q,v,z+7.71,pitch*.077,1.42,1.32,.13)
      for(const j of sides)d.t.pipe(zinc,[q+j*pitch*.022,v,z+8.22],[q+j*pitch*.022,v,z+8.61],.32,6)
    }
  }
}

// Cast digits on the lift walls and the same segmented stencils inlaid
// in the arrester decks. Keep a strip of dark paint around each stroke.
export function stationNumber(d:Yard,id:number,x:number,y:number,z:number,h:number,flat=false){
  const masks=[63,6,91,79,102,109,125]
  for(const s of sides){
    const p=x+s*.384*h,mask=masks[s===-1?0:id]
    for(let i=0;i<7;i++){
      if(!(mask&(1<<i)))continue
      const u=[0,1,1,0,-1,-1,0][i],v=[2,1,-1,-2,-1,1,0][i]
      const a=p+u*h*.24,b=v*h*.222,w=h*(u?.105:.442),height=h*(u?.314:.103)
      if(flat)paint(d,line,a,y,z-b,w,height)
      else d.box(sight,a,y+b,z+.086,w,height,.262)
    }
  }
}

// Folded, dogged service door with a separate sill and upper inspection
// pane. Its small brackets use the same clipped returns as the bulkhead.
export function access(d:Yard,x:number,y:number,z:number,code:string) {
  const {box,t,fine}=d
  slab(d,[x,y+1.81,3.42,3.66,.32],z-.31,z+.13,ink,.064)
  jamb(d,[x,y+1.73,3.18,3.34,.26],z+.04,.34,.174,d.lip)
  slab(d,[x,y+1.72,2.86,3.05,.17],z+.11,z+.22,strake,.036)
  box(nickel,x,y+.09,z+.422,3.05,.245,.89)
  box(lamp,x,y+3.47,z+.19,2.51,.121,.25)
  if(!fine)return
  slab(d,[x-.47,y+2.19,1.29,.74,.119],z+.17,z+.28,rib,.03)
  slab(d,[x-.47,y+2.19,1.112,.569,.089],z+.247,z+.321,d.glass,.018)
  for(const k of [.84,2.73])box(nickel,x-1.389,y+k,z+.26,.38,.21,.16,.033)
  const p=x+.84
  for(const h of [.9,1.236])t.pipe(weld,[p,y+h,z+.18],[p,y+h,z+.444],.065,8)
  t.pipe(zinc,[p,y+.835,z+.435],[p,y+1.292,z+.435],.044,8)
  slab(d,[p,y+2.21,.64,.398,.063],z+.188,z+.277,cast,.024)
  legend(d,code,p,y+2.21,z+.293,.51,.23,porcelain)
}

// A long continuous joint above a stack of pressed weather doors. The
// gasket stays visible around the chamfers. No coplanar overlapping skin.
export function seams(d:Yard,x:number,y:number,z:number,w:number,h:number,n:number){
  const {box,mid,fine}=d
  box(soot,x,y,z+.31,w,h,1.21)
  const pitch=w/n
  for(let i=0;i<n;i++){
    const a=x+(i-(n-1)*.5)*pitch
    const m=i===0||i===n-1?d.alum:i%4===1?strake:wash
    if(mid)slab(d,[a,y,pitch-2.72,h-2.13,h*.14],z+.53,z+4.9,m,1.37,nickel)
    else box(m,a,y,z+2.74,pitch-2.72,h-2.13,4.32)
    if(!mid)continue
    box(rib,a,y-h*.161,z+4.98,pitch*.77,h*.139,.76)
    box(i%3?d.lip:lamp,a-pitch*.22,y-h*.162,z+5.42,pitch*.233,h*.042,.49)
    if(!fine)continue
    for(const s of sides){
      const p=a+s*pitch*.378
      box(weld,p,y+h*.217,z+5.12,3.54,4.13,.79,.19)
      d.t.pipe(cast,[p,y+h*.217,z+5.43],[p,y+h*.217,z+5.91],1.36,9)
      d.t.pipe(zinc,[p,y+h*.217,z+5.76],[p,y+h*.217,z+6.24],.81,6)
    }
  }
}

// The return side of a roof plant or observation hall. Every third
// cassette opens onto a drain running the full length of the bank.
export function roof(d:Yard,x:number,y:number,z:number,w:number,v:number,n:number,glass=false) {
  const {box,mid,fine}=d
  const p=w/n
  box(ink,x,y+.63,z,w,2.28,v)
  for(const s of sides)box(nickel,x,y+2.07,z+s*(v*.5-3),w+1,4.16,7.3)
  for(let i=0;i<n;i++){
    const u=x+p*(i-(n-1)*.5)
    box(glass?d.sheen:i%3?d.spine:fir,u,y+2.14,z,p-3.93,1.44,v-13)
    box(i%3?d.lip:porcelain,u-p*.5+1.55,y+3.27,z,3.67,4.13,v-4)
    if(!mid)continue
    const count=Math.max(3,Math.round((v-16)/22))
    for(let j=0;j<count;j++){
      const a=z+(v-16)*((j+.5)/count-.5)
      box(glass?nickel:j%4?wash:d.lip,u,y+3.39,a,p-2.53,1.63,glass?1.34:(v-16)*.57/count)
      if(fine&&i%3===0)box(soot,u-p*.352,y+4.26,a,p*.037,.41,glass?1.97:(v-16)*.68/count)
    }
  }
}
