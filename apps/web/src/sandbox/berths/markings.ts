import { type Works, coat, tile, tau, up, carbon, steel, cream } from '../port/kit'
import { slab } from '../port/fabrication'
import { add, mul, cross, type V } from '../vessel/geometry'
import type { PortTheme } from './reserve'

// High-visibility paint, load-bearing members, inset panels and optics.
// Different optical colours are paired with a physical lane identifier.
export const finishes = {
  alpine: {shell: 0xc3c2b8, spine: 0x274950, inset: 0x435a60, stripe: 0xdb833d, light:0xa0f4f6, beacon:tile.ice, sides:8},
  ice: {shell:0xd2d9d7,spine:0x425673,inset:0x607e8c,stripe:0xdb5628,light:0xffb854,beacon:tile.orange,sides:24},
  badlands: {shell:0xb88053,spine:0x513938,inset:0x775145,stripe:0xefba5d,light:0xffcf8a,beacon:tile.orange,sides:6},
} as const
export type Paint = (typeof finishes)[PortTheme]
const digit = [0x3f,6,0x5b,0x4f,0x66,0x6d,0x7d,7,0x7f,0x6f]
const strokes = [
  [0,-1], [.53,-.5], [.53,.5], [0,1], [-.53,.5], [-.53,-.5], [0,0]
]
// Flush-cut chevrons and stencilled digits, legible even on the moving
// floor and the inner face of the shutter. Coordinates follow the reader.
export function ink(g:Works,at:V,right:V,down:V,w:number,h:number,color:number){
  const p = (x:number,y:number) => add(at,add(mul(right,x*w/2),mul(down,y*h/2)))
  g.g.face([p(-1,-1),p(1,-1),p(1,1),p(-1,1)],coat(color),cross(down,right))
}
export function number(g:Works,n:number,at:V,right:V,down:V,h:number,color=cream){
  const code = String(n).padStart(2,'0')
  for(let i=0;i<code.length;i++) {
    const start = add(at,mul(right,(i-.5)*h*.79))
    const mask=digit[Number(code[i])]
    for(let j=0;j<7;j++){
      if(!(mask & (1<<j))) continue
      const [x,y]=strokes[j]
      const p=add(start,add(mul(right,x*h*.456),mul(down,y*h*.456)))
      ink(g,p,right,down,h*(x?.114:.45),h*(x?.36:.104),color)
    }
  }
}

const side:V=[1,0,0], south:V=[0,0,1]
function band(g:Works,y:number,r:number,w:number,color:number,steps=56) {
  const v=(i:number,d:number):V=>[d*Math.sin(i*tau/steps),y,d*Math.cos(i*tau/steps)]
  for(let i=0;i<steps;i++){
    g.g.face([v(i,r),v(i+1,r),v(i+1,r-w),v(i,r-w)],coat(color),[0,1,0])
  }
}

export function table(g:Works,theme:PortTheme,inside:boolean,fine:boolean) {
  const f=finishes[theme]
  const r=inside?57.8:73
  if(inside){
    slab(g,carbon,[0,-2.32,0],[118.3,4.7,118.3],6.7)
    slab(g,steel,[0,-.24,0],[117.1,.64,117.1],7.2)
    for(const s of [-1,1]){
      g.box(f.stripe,[s*52,-3,0],[2,3.1,90])
      for(const z of [-39,39]) {
        g.box(f.inset,[s*53,-6,z],[8,7,12])
        g.pipe(steel,[s*52,-9,z],[s*52,-43,z],2.33,12)
      }
    }
  } else {
    // The airfield is graded to the flight datum. Only the thickness of
    // the paint and expansion seals projects above the landing surface.
    g.g.band(coat(f.spine),[0,0,0],-.82,.06, r,0,.18,f.sides, up)
    g.g.band(coat(f.inset),[0,0,0],.05,.085,58,49,0,40,up)
  }
  g.g.band(coat(0x6d7272),[0,0,0],.062,.105,49.2,0,0,56,up)
  band(g,.118,48.7,.86,carbon)
  band(g,.12,42.9,1.3,f.stripe)
  band(g,.12,40,.44,cream)
  band(g,.12,17.8,.56,cream,40)
  band(g,.12,20.36,.24,f.stripe,40)
  for(let i=0;i<24;i++) {
    const a=i*tau/24, c=Math.cos(a), s=Math.sin(a)
    const radial:V=[s,0,c], tangent:V=[c,0,-s]
    const point=(rad:number,h:number=.137):V=>[s*rad,h,c*rad]
    ink(g,point(46.25),tangent,radial,i%3===0?5.56:1.4,1.45, i%6?f.stripe:cream)
    if(i%6===0){
      ink(g,point(32.2),tangent,radial,.73,12.5,cream)
      for(const sign of [-1,1]){
        const dir=add(mul(tangent,sign*.803),mul(radial,.596))
        const out=add(mul(tangent,-.596),mul(radial,sign*.803))
        ink(g,add(point(25.4,.154),mul(tangent,sign*2.14)),dir,out,5.4,1.16,cream)
      }
    }
    const light=point(49.94,.164)
    g.lamp(light,i%3?f.light:0xfaffdb,inside?2.1:2.68,3+i/24)
    if(!fine)continue
    for(const rad of [28,39.2,53.8])
      ink(g,point(rad,.11),tangent,radial,.048, rad===53.8?6:10.82,carbon)
    const a0=point(50,.109)
    g.box(carbon,a0,[1.52,.052,1.52])
    g.roof(i%3?f.beacon:tile.light,a0[0],.142,a0[2],1.12,.58)
    const gate=point(53.7,.104)
    if(!inside)g.roof(i%4?tile.grating:tile.vent,gate[0],.109,gate[2],3.73,3.73)
    for(let j=0;j<5;j++){
      const u=add(point(45.2,.123),mul(tangent,-4.1+j*2.04))
      ink(g,u,tangent,radial,.54,.2,cream)
    }
  }
  if(!fine)return
  for(let j=-3;j<=3;j++) {
    const v=7.3*j
    for(const sign of [-1,1]) {
      ink(g,[sign*34,.109,v],side,south,16,.062,carbon)
      ink(g,[v,.109,sign*34],side,south,.062,16,carbon)
    }
  }
  for(const z of [-30,30]){
    for(const x of [-19,19]) {
      g.roof(tile.checker,x,.113,z,3.65,2.11,0xb7a781)
      ink(g,[x,.117,z+1.42],side,south,3.65,.154,carbon)
    }
  }
}

export function floorNumber(g:Works,n:number,x:number,y:number,z:number) {
  number(g,n,[x,y,z],side,south,16.8,0xf8eed5)
}
