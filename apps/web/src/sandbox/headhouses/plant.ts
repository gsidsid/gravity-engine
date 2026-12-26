// Manufactured air plant occupies a dedicated strip of roof, with one
// standard fan pitch per climate and a crew passage at the outboard edge.
// Motor, shroud and guard share one centre. Ducts turn back into the building.
import { type Works, tile } from '../port/kit'
import { type Axes, type V, type Coating } from '../vessel/geometry'
import { metal, formedTube } from '../port/metalwork'
import { core, limbs, zinc, seam, loom, brass, windows, web } from './section'

const vertical:Axes=[[0,1,0],[1,0,0],[0,0,-1]]
const blade=metal.satin(0x606969)
const rail=metal.satin(0x9c9d90)
const grille=metal.carbon(0x353e43)
function impeller(g:Works,x:number,y:number,z:number,r:number,close:boolean){
  const t=g.g
  if(!close){
    t.turn(loom,[x,y,z],[[.082,r],[.512,r],[.512,r*.88],[.21,0]],8,vertical)
    return
  }
  t.turn(loom,[x,y,z],[[.082,0],[.082,r],[.512,r],[.512,r*.88],[.14,r*.83],[.14,0]],26,vertical)
  t.turn(zinc,[x,y,z],[[.5,r],[.57,r-.046],[.57,r-.069],[.49,r-.087]],28,vertical)
  t.turn(blade,[x,y,z],[[.13,.52],[.44,.52],[.485,.4],[.485,0]],16,vertical)
  for(let i=0;i<9;i++){
    const local=(a:number,d:number,h:number):V=>[x+r*d*Math.cos(a),y+h,z+r*d*Math.sin(a)]
    const a=i*Math.PI*2/9
    const v=[local(a,.137,.22),local(a+.19,.833,.231),local(a+.474,.824,.381),local(a+.379,.139,.344)]
    t.face(v,blade,[0,1,0])
  }
  for(let i=-5;i<=5;i++){
    const u=i*r*.162
    const d=Math.sqrt(.849*r*r-u*u)
    t.beam(grille,[x+u,y+.532,z-d],[x+u,y+.532,z+d],.051,.057)
  }
}

export function railings(g:Works,a:V,b:V){
  const t=g.g
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/3.41)
  function p(i:number,h:number):V{
    return [a[0]+(b[0]-a[0])*i/n,a[1]+h,a[2]+(b[2]-a[2])*i/n]
  }
  for(let i=0;i<=n;i++)t.beam(loom,p(i,-.08),p(i,1.192),.079)
  t.beam(rail,p(0,1.186),p(n,1.186),.093)
  t.beam(loom,p(0,.62),p(n,.62),.064)
  t.beam(brass,p(0,.165),p(n,.165),.13,.054)
}

export function airhouse(g:Works,x:number,y:number,z:number,w:number,d:number,paint:Coating,close:boolean){
  const t=g.g
  const half=Math.min(13.64,w)
  core(g,x,z,[
    [y-.64,half,d,1.35,loom],
    [y+.65,half,d,1.35,loom],
    [y+1.24,half-.43,d-.43,1.16,paint],
    [y+3.44,half-.43,d-.43,1.16,windows(tile.vent)],
    [y+3.71,half,d,1.35,zinc],
    [y+4.17,half,d,1.35,paint],
    [y+4.26,half-.29,d-.29,1.27,seam],
  ])
  const cells=Math.max(1,Math.floor(2*(d-.48)/7.68))
  const step=2*(d-.48)/cells
  const r=Math.min(3.94,step*.413,half*.496)
  for(let i=0;i<cells;i++){
    impeller(g,x-half*.22,y+4.15,z-d+.48+(i+.5)*step,r,close)
  }
  web(g,paint,x+half*.673,half*.47,[[y+4.22,z-d+1.81],[y+5.387,z-d+3.41],[y+5.387,z+d-2.54],[y+4.22,z+d-1.11]])
  if(!close)return
  railings(g,[x-half*.91,y+4.23,z-d+2],[x-half*.91,y+4.23,z+d-2])
  for(const s of limbs){
    const at=(v:number,h:number):V=>[x+half*.683+s*.453,y+h,z+v]
    formedTube(t,zinc,[at(-d+.83,3.95),at(-d+.83,5.868),at(d-.85,5.868),at(d-.85,3.94)],.237,.625,12)
    for(let i=1;i<cells;i++){
      const v=-d+.48+i*step
      t.pipe(loom,at(v-.11,5.868),at(v+.11,5.868),.305,12)
      t.pipe(zinc,at(v,5.24),at(v,5.76),.183,9)
    }
    for(const v of [-d+1.53,d-1.53])t.box(grille,[x+s*(half-.51),y+2.24,z+v],[1.61,3.1,.71],.112)
  }
}
