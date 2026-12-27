import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { UrbanLot } from '../../simulation/sites'
import { type V, type Coating } from '../../vessel/geometry'
import { face } from './plate'
import { house } from '../companies/houses'
import { hex } from '../companies/layout'
import { station, type Poster } from './survey'

export const panelDepth=1.61

// Rear service elevations. Everything in the drawing is measured from
// the blind wall. Positive local z faces the reader on the -Z side.
export function cabinet(g:Works,theme:PortTheme,lot:UrbanLot,slot:Poster,id:number) {
  const [x,y,z,w,h]=slot
  const t=g.g,first=t.pos.length
  const a=w*.5,b=h*.5,cold=theme==='ice',hot=theme==='badlands'
  const dark=metal.carbon(0x262b2f),rubber=metal.elastic(0x171a1c)
  const steel=metal.satin(cold?0xb7c1c5:hot?0x957765:0x6b7875)
  const outer=metal.enamel(cold?0xadafae:hot?0x7d4935:0x3b5055)
  // Half-tone enamel on the mounting shoes, darker than the powered ink.
  const club=metal.enamel(((hex(house(id).accent)&0xfefefe)>>>1)+0x141414)
  const brass=metal.turned(0xa3957a)
  const coldLip=cold?.98:.81
  const pitch=hot?12.5:cold?27:18
  const n=Math.max(2,Math.ceil(Math.max(w,h)/pitch))
  const tall=h>w
  const pair=(u:number,v:number,d:number):V=>tall?[u,v,d]:[v,u,d]
  const long=tall?b:a,short=tall?a:b
  const extrusion=(stock:Coating,l:number,r:number,extra:number,cut:number)=>{
    t.loft(stock,[[l,a+extra,b+extra,cut],[r,a+extra,b+extra,cut]],[0,0,0],face)
  }
  // Underside and compression gasket. The luminous returns end on the
  // black front plate. The dark inter-panel joints stay behind the light.
  extrusion(dark,.67,1.31,.67,1.36)
  extrusion(steel,1.29,1.51,.42,.85)
  extrusion(rubber,1.47,panelDepth,.14,.25)
  for(const k of [-1,1]){
    const u=k*(short+.617)
    // Formed side rails with separate transoms at every service bay.
    t.beam(outer,pair(u,-long+.49,1.49),pair(u,long-.49,1.49),.74,.94,.088)
    t.beam(steel,pair(k*(short-1.44),-long+.84,.497),pair(k*(short-1.44),long-.84,.497),.67,.46)
    for(let j=0;j<=n;j++){
      const v=(long-1.28)*(2*j/n-1)
      t.beam(steel,pair(k*(short+.24),v,-.046),pair(k*(short-1.33),v,1.1),1.18,1.37,.12)
      t.box(club,pair(u,v,1.59),tall?[1.25,1.77,1.33]:[1.77,1.25,1.33],.147)
      t.pipe(brass,pair(u,v,2.16),pair(u,v,2.39),.226,6)
    }
    t.beam(outer,[-a+.63,b*k,1.31],[a-.63,b*k,1.31],.29,.71)
    if(hot) {
      // Replaceable sunward baffles. Keep the active aperture clear.
      for(let j=0;j<3;j++){
        const u0=k*(a+.26+j*.26)
        t.beam(j===1?club:steel,[u0,-b+.71,2.11],[u0,b-.71,2.11],1.46,.16)
      }
      t.beam(club,[-a+.42,k*(b+.55),2.23],[a-.42,k*(b+.55),2.23],.42,2.31,.077)
    } else if(cold){
      // Insulated return and a twin heated trace under the top shroud.
      t.beam(steel,[a*k,-b+.59,1.27],[a*k,b-.59,1.27],.43,.66,.071)
      t.pipe(brass,[-a+.67,b+.37*k+.54,1.96],[a-.67,b+.37*k+.54,1.96],.19,7)
    } else {
      // Oil-canned rain skin and a pair of exposed side drains.
      t.pipe(steel,[k*(a+.76),-b+.47,1.27],[k*(a+.76),b-.53,1.27],.33,7)
      t.pipe(brass,[k*(a+.76),-b+.32,1.27],[k*(a+.76),-b-.41,2],.34,7)
    }
    for(const d of [-1,1]){
      const v=k*(b-.87)
      t.beam(club,[d*(a-1.74),k*(b+.48),1.58],[d*(a+.48),k*(b-1.74),1.58],.88,coldLip,.122)
      t.pipe(brass,[d*(a+.09),v,1.96],[d*(a+.09),v,2.16],.181,8)
    }
  }
  if(!hot)t.beam(outer,[-a+.07,b+.449,1.71],[a-.07,b+.449,1.71],cold?.89:.42,cold?2.17:1.83,.091)
  const [,,,,,,c,s]=lot
  for(let i=first;i<t.pos.length;i+=3){
    const at=station(lot,x-t.pos[i],y+t.pos[i+1],z-t.pos[i+2])
    for(let j=0;j<3;j++)t.pos[i+j]=at[j]
    const u=t.norm[i],v=t.norm[i+2]
    t.norm[i]=-c*u-s*v
    t.norm[i+2]=s*u-c*v
  }
}
