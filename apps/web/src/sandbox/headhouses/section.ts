import { type Works, tile } from '../port/kit'
import { type Coating, type V, Y, X } from '../vessel/geometry'
import { metal } from '../port/metalwork'

export const limbs = [-1,1]
export const seam = metal.elastic(0x22292d)
export const loom = metal.carbon(0x3a454a)
export const zinc = metal.satin(0x919892)
export const concrete = metal.grit(0x99968a)
export const brass = metal.amber(0xbd6b34)
export const cool = metal.optic(0xabdee8)
export const warm = metal.optic(0xf6ce94)
export const skin = {
  alpine: { white:metal.ceramic(0xc7c4b7), dark:metal.carbon(0x485966), accent:metal.enamel(0x477678) },
  ice: { white:metal.ceramic(0xb8bec1), dark:metal.carbon(0x475564), accent:metal.amber(0xbf5926) },
  badlands: { white:metal.ceramic(0xbba78a), dark:metal.carbon(0x49413d), accent:metal.enamel(0x95472e) },
}
type Curtain = { front:number, end:number, back:number, corners:Coating }
type Facing = Coating | Curtain
export function windows(front = tile.glazing, end = front, back = end, corners = loom): Curtain {
  return {front,end,back,corners}
}
type Level = [height: number, radius: number, depth: number, cut: number, facing: Facing, dx?:number, dz?:number]

// Trace each weather return as one piece. A real cut through the cornice
// and reveals gives the glass a sill, soffit and shadow even at long range.
// Window schedules apply only to straight runs with rectangular openings.
export function core(g:Works,x:number,z:number,levels:Level[]) {
  let prev:V[] = []
  for(const [n,[y,w,d,r,coat,dx=0,dz=0]] of levels.entries()) {
    const a=x+dx,b=z+dz
    const ring:V[]=[
      [a-w+r,y,b-d],[a+w-r,y,b-d],[a+w,y,b-d+r],[a+w,y,b+d-r],
      [a+w-r,y,b+d],[a-w+r,y,b+d],[a-w,y,b+d-r],[a-w,y,b-d+r]
    ]
    const mat='front' in coat ? coat.corners : coat
    if(!n)g.g.face(ring,mat,[0,-1,0])
    if(n===levels.length-1)g.g.face(ring,mat,Y)
    if(n)for(let i=0;i<8;i++){
      const j=(i+1)%8
      const p=[ring[j],ring[i],prev[i],prev[j]]
      const normal:V=[ring[j][2]-ring[i][2],0,ring[i][0]-ring[j][0]]
      const id='front' in coat&&i%2===0 ? (i===0?coat.front:i===4?coat.back:coat.end) : 0
      if(id)g.sheet(id,0xffffff,p,normal)
      else g.g.face(p,mat,normal)
    }
    prev=ring
  }
}

// Extrude a convex transverse cut, including the closed returns on
// both sides. Sections are drawn clockwise or counterclockwise in YZ.
export function web(g:Works,m:Coating,x:number,width:number,yz:[number,number][]){
  const n=yz.length
  const center=yz.reduce(([u,v],[y,z])=>[u+y/n,v+z/n],[0,0])
  const left=yz.map(([y,z]):V=>[x-width*.5,y,z])
  const right=yz.map(([y,z]):V=>[x+width*.5,y,z])
  g.g.face(left,m,[-1,0,0])
  g.g.face(right,m,X)
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    g.g.face([left[i],left[j],right[j],right[i]],m,[0,left[i][1]-center[0],left[i][2]-center[1]])
  }
}

export function panel(g:Works,id:number,x:number,y:number,z:number,w:number,h:number,s=-1) {
  const a=x-s*w*.5,b=x+s*w*.5
  g.sheet(id,0xffffff,[[a,y+h*.5,z],[b,y+h*.5,z],[b,y-h*.5,z],[a,y-h*.5,z]],[0,0,s])
}

// Fit the light housing within the published obstruction height, including
// the lenses. The maintenance step and cable below it share the riser.
export function obstruction(g:Works,x:number,z:number,top:number,length:number,detail:boolean){
  const y=top-length
  g.g.turn(loom,[x,y,z],[[-.09,.98],[.56,.98],[1.43,.46],[length-1.28,.254],[length-1.12,.39],[length-.64,.39]],detail?16:6,[[0,1,0],[1,0,0],[0,0,-1]])
  g.g.turn(metal.optic(0xfa4236),[x,top,z],[[-.64,.34],[-.09,.34],[0,0]],detail?16:6,[[0,1,0],[1,0,0],[0,0,-1]])
  g.lamp([x,top-.305,z],0xff3526,4,1)
  if(!detail)return
  g.g.pipe(zinc,[x+.49,y,z],[x+.34,top-1.6,z],.054,9)
  for(let i=y+1.6;i<top-1.3;i+=1.7)g.g.pipe(zinc,[x,i,z],[x+.56,i,z],.061,8)
  g.g.pipe(zinc,[x,top-.12,z],[x,top-.02,z],.36,16)
}
