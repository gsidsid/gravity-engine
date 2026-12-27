// The seven upper stations stand above a pair of through streets, leaving
// the tram, road and service ramps open underneath the public concourse.
import type { PortTheme } from '../berths/reserve'
import { tile,type Works } from '../port/kit'
import { metal } from '../port/metalwork'
import { X,Y,Z,type Coating,type V } from '../vessel/geometry'
import {stock} from './terminal/profiles'

// Fold the four edges of a flush panel back into its substrate. The face
// stays at the surveyed elevation, including on the two transit approaches.
export function reveal(g:Works,metal:Coating,[x,y,z]:V,w:number,h:number,depth:number,sign=1){
  const ring=(r:number):V[]=>[
    [x-w/2,y+h/2,r],[x+w/2,y+h/2,r],[x+w/2,y-h/2,r],[x-w/2,y-h/2,r],
  ]
  const front=ring(z),seat=ring(z-sign*depth)
  const normals:V[]=[Y,X,[0,-1,0],[-1,0,0]]
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    g.g.face([front[i],front[j],seat[j],seat[i]],metal,normals[i])
  }
}

export function transfer(g:Works,theme:PortTheme,u:number,v:number,lod:number){
  const p=stock[theme],s=g.g
  const up:[V,V,V]=[Y,Z,X]
  s.loft(p.frame,[[-5.4,v-3.6,u-3,5],[-3.2,v-.85,u-.8,5],[-.54,v-.6,u-.44,4],[-.34,v-1.2,u-1,4]], [0,0,0],up)
  s.loft(metal.grit(0x858889),[[-.35,v,u,4],[0,v,u,4]], [0,0,0],up)
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const a=(u-21)*.5,b=(v-24)*.5,x=sx*(a+14),z=sz*(b+21)
    s.loft(p.rib,[[-22,b,a,1.1],[-19,b-.36,a-.3,1.1],[-10,b-.8,a-1.1,1.6],[-5.36,b+1.34,a+2.8,1.2]],[x,0,z],up)
    const face=(dx:number,y:number,r:number):V=>[x+dx,y,z+sz*(b+r)]
    g.sheet(tile.transit,0xffffff,[face(-a+2,-8,.9),face(a-2,-8,.9),face(a-2,-18,.9),face(-a+2,-18,.9)],[0,0,sz])
    // The narrowest pier section is at y=-10. Continue the liners
    // past its corner chamfers, including on the distant structure.
    reveal(g,p.dark,face(0,-13,.9),2*a-4,10,2.44,sz)
    if(!lod)continue
    s.box(p.dark,face(0,-18.3,.07),[2*a-2,.68,2.7],.18)
    for(const y of [-17.75,-8.1])s.beam(p.flank,face(1.5-a,y,1.01),face(a-1.5,y,1.01),.24,.35,.064)
    for(const j of [-1,1]){
      const dx=(a-1.25)*j
      s.beam(p.trim,face(dx,-21.83,.07),face(dx,-8.65,1.3),.61,1.21,.134)
      s.beam(p.flank,[x+dx,-5.48,z],[x+dx,-5.48,sz*1.25],.88,.65,.11)
      s.beam(p.light,[x+dx,-5.94,z-sz*b],[x+dx,-5.94,sz*3.8],.11,.14)
    }
    if(lod!==2)continue
    const n=Math.ceil((a*2-4)/4)
    for(let j=1;j<n;j++){
      const dx=(2*j/n-1)*(a-2)
      s.beam(p.flank,face(dx,-17.85,1),face(dx,-8.12,1),.17,.29,.023)
    }
    for(const dx of [a-3.5,4-a]){
      const port=face(dx,-20.26,.15)
      s.box(p.frame,port,[2.8,3.44,1.1],.2)
      s.box(p.dark,face(dx,-20.54,.75),[2.17,2.95,.2],.054)
      s.box(p.light,face(dx,-18.84,.75),[2.36,.1,.16],.015)
      for(const i of [-1,1])s.box(p.glass,face(dx+i*.52,-20.22,.88),[.93,1.81,.072],.021)
    }
  }
}
