// Reusable instrument fittings for unattended street machinery. Controls
// are operable at full size, with a separate head, hand clearance and trim.
import {
  add, along, mul, X, Y, Z, type Axes, type Shell, type V, type Coating,
} from '../../../vessel/geometry'
import { metal, milled, press } from '../../../port/metalwork'
import { type Bench } from '../../market/craft.ts'
import { letters } from '../../market/signs.ts'
import { alloy, carbon, front, shade, sides, socketHead, steel, tau } from '../form.ts'
import { weep, scuff } from '../wear.ts'

export { bench } from '../../market/craft.ts'
export type { Bench } from '../../market/craft.ts'
export const dim=metal.optic(0xd29d62)
export const frost=metal.optic(0x99d3cd)
export const black=metal.satin(0x282a2c)
export const iron=metal.satin(0x626261)
export const gum=metal.elastic(0x252325)
export const panel=metal.enamel(0x373e40)
export const slate=metal.grit(0x494742)
export const oiled=metal.satin(0x645b4d)
export const bronze=metal.turned(0xa18461)
export const cord=metal.cord(0x282625)
export const ox=metal.enamel(0x7c4533)
export const dust=metal.grit(0x998e77)
export const type=metal.grit(0xd0c6b3)
export const glass=metal.glass(0x314143)
export const up:Axes=[Y,Z,X]
export const wall:Axes=[[0,0,-1],[-1,0,0],Y]
export const side=(s:number):Axes=>[[s,0,0],Y,[0,0,s]]

export function boltSet(g:Shell,p:V,w:number,h:number,r=.006,ax:Axes=front){
  for(const s of sides)for(const t of sides)
    socketHead(g,add(add(p,mul(ax[1],s*w/2)),mul(ax[2],t*h/2)),ax[0],r)
}

export function label(b:Bench,c:V,legend:string,height:number,paint:Coating=type){
  if(!b.fine||!legend.length)return
  letters(b,legend,add(c,[0,0,Math.min(.003,.075*height)]),height,paint)
}

/** Recessed filter. Slots tip down and overlap like roof shingles. */
export function louvre(b:Bench,c:V,w:number,h:number,lines:number,paint:Coating=iron) {
  const {g,fine}=b,r=Math.min(.018,w*.12,h*.12)
  milled(g,black,c,w,h,.044,r,.006,fine?4:1)
  const n=fine?lines:Math.max(3,Math.ceil(lines/2))
  const pitch=.78*h/n
  for(let i=0;i<n;i++){
    const y=-.39*h+(i+.5)*pitch,z=.021
    const span=w*.404
    g.loft(i===1?oiled:paint,[
      [-span,.31*pitch,.009,.0015,-.07*pitch],
      [span,.31*pitch,.009,.0015,-.07*pitch],
    ],add(c,[0,y,z]))
    if(fine){
      g.beam(shade(paint,.88),add(c,[-span+.004,y-.36*pitch,z+.006]),add(c,[span-.004,y-.36*pitch,z+.006]),.004,.018)
    }
  }
  if(fine){
    boltSet(g,add(c,[0,0,.022]),w*.907,h*.84,.0045)
    weep(g,add(c,[-w*.418,h*.368,.022]),[.002,-h*.32,0],Z,Math.min(.019,.05*w))
  }
}

/** A panel-mounted vernier with a separate, zero-indexed brass pointer. */
export function vernier(b:Bench,at:V,r:number,t:number,ring:Coating=bronze){
  const {g,fine}=b,n=fine?34:10
  g.band(black,at,-.18*r,.088*r,r,0,.062*r,n,front)
  g.band(ring,at,.034*r,.173*r,.94*r,.827*r,.029*r,n,front)
  g.band(gum,at,.064*r,.376*r,.614*r,0,.052*r,n,front)
  g.band(iron,at,.338*r,.47*r,.603*r,0,.093*r,n,front)
  const a=(q:number,d:number,v=t):V=>add(at,[r*q*Math.sin(v),r*q*Math.cos(v),r*d])
  g.beam(dim,a(.165,.465),a(.533,.465),r*.039,r*.085)
  if(!fine)return
  for(let j=0;j<29;j++){
    const angle=(j-14)*.155
    g.beam(j>24?ox:type,a(j%4?.746:.66,.092,angle),a(.825,.092,angle),r*.021,r*.018)
  }
  for(let k=0;k<20;k++){
    const angle=k*tau/20
    g.pipe(steel,a(.619,.147,angle),a(.619,.366,angle),.023*r,6)
  }
  g.band(alloy,at,.449*r,.486*r,.117*r,0,.014*r,12,front)
}

/** Worn workshop instrument panel with a physical glass mask, active
 * traces, copper detent and hard stop. Panel finishes at z + 50 mm. */
export function consolePanel(b:Bench,c:V,labelText:string,running:boolean){
  const {g,fine}=b
  milled(g,black,c,.388,.353,.067,.019,.009,fine?5:1)
  const at=(x:number,y:number,z:number)=>add(c,[x,y,z])
  press(g,iron,c,[
    [.028,.377,.331,.012],[.044,.369,.326,.011],[.049,.355,.318,.01],
    [.049,.341,.298,.009],[.044,.334,.294,.008],
  ],fine?4:1,true)
  milled(g,panel,at(0,0,.0417),.342,.299,.016,.006,.003,fine?4:1)
  milled(g,boot,at(0,.062,.05),.259,.102,.013,.008,.002,fine?5:1)
  milled(g,glass,at(0,.062,.054),.239,.088,.009,.006,.002,fine?4:1)
  if(!fine)g.box(running?frost:dim,at(0,.062,.059),[.128,.014,.005])
  vernier(b,at(.087,-.064,.049),.058,running?1.024:-.92)
  for(let j=0;j<3;j++){
    const p=at(-.114+.052*j,-.074,.052)
    g.box(boot,p,[.046,.067,.024],.004)
    g.box(j===0?ox:iron,add(p,[0,-.001,.011]),[.039,.056,.026],.004)
    if(fine)g.box(j===1?dim:carbon,add(p,[0,.017,.024]),[.02,.005,.002])
  }
  if(!fine)return
  boltSet(g,at(0,0,.049),.296,.254,.0065)
  label(b,at(-.024,.08,.0585),labelText,.026,running?frost:dim)
  for(let j=0;j<32;j++){
    const h=j%7===0?.016:.008+.003*Math.sin(j)
    g.box(j<21?(running?frost:dim):steel,at(-.104+j*.0066,.042,.0586),[.0038,h,.0008])
  }
  label(b,at(-.071,-.021,.049),'CYCLE',.013)
  scuff(g,at(.149,-.054,.0497),at(.153,.062,.0497),Z,.003,19)
}

/** Crimped rubber socket and a compression collar normal to a cable. */
export function gland(b:Bench,point:V,direction:V,r:number) {
  const {g,fine}=b,ax=along(point,add(point,direction)),n=fine?19:6
  g.band(iron,point,-r*.36,r*.36,1.7*r,0,.14*r,6,ax)
  g.band(alloy,point,.29*r,.94*r,1.52*r,0,.17*r,n,ax)
  g.turn(gum,point,[[.8*r,.88*r],[.83*r,1.37*r],[1.94*r,1.21*r],[2.46*r,1.03*r],[2.52*r,.86*r]],n,ax)
  if(fine)for(let j=0;j<4;j++){
    const t=1.06+j*.25
    g.band(black,point,t*r,(t+.144)*r,(1.371-j*.029)*r,1.08*r,.032*r,14,ax)
  }
}

const boot=metal.elastic(0x1e2122)

/** Solid annular sector around a bearing. The section is convex from
 * its lower left to its lower right. Works.turn closes the end cuts,
 * here we also close the bore between the first and last stations. */
export function sector(g:Shell,paint:Coating,p:V,profile:[number,number][],
  n:number,axis:Axes,start:number,end:number){
  g.turn(paint,p,profile,n,axis,start,end)
  const first=profile[0],last=profile[profile.length-1]
  if(first[1]!==last[1])throw Error('Sector needs a cylindrical bore')
  const base=g.pos.length/3
  for(let i=0;i<=n;i++){
    const t=start+(end-start)*i/n
    const u=add(mul(axis[1],Math.cos(t)),mul(axis[2],Math.sin(t)))
    const rim=add(p,mul(u,first[1]))
    for(const z of [last[0],first[0]])g.vertex(add(rim,mul(axis[0],z)),mul(u,-1),paint)
    if(i){
      const a=base+(i-1)*2
      g.idx.push(a,a+1,a+3,a,a+3,a+2)
    }
  }
}
