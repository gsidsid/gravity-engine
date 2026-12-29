import type { Site } from '../../urban/fronts/site'
import { metal } from '../../port/metalwork'
import { type V, type Coating, Y, X, Z, cross, unit } from '../../vessel/geometry'
import { merchant } from '../merchants/shops'
import { signature } from '../merchants/lettering'
import { brass, iron, hands, nickel, seal, steel } from './supportsKit'

export const grey=metal.satin(0x4b5357), enamel=metal.enamel(0x183039)
export const black=metal.carbon(0x1b2225), boot=metal.elastic(0x1c2024)
export const grit=metal.grit(0x51463d), copper=metal.satin(0xad6447)
export const carmine=metal.enamel(0x853c32), oxide=metal.enamel(0x612e23)
export const scarlet=metal.optic(0xeb5139), warm=metal.optic(0xffd39a)
export const ice=metal.optic(0x85e0dd), rose=metal.optic(0xf4879a)
export const pale=metal.optic(0xe4dbbf)

// A service loop has a smooth run to both glands, with no cylinder
// end faces or mitres at the low point. Coordinates are shop metres.
export function flex(b:Pick<Site,'t'|'fine'>,a:V,c:V,sag:number,r:number,m:Coating=boot) {
  const dx=c[0]-a[0],dz=c[2]-a[2],dy=c[1]-a[1],t=b.t
  const side=unit([dz,0,-dx]),steps=b.fine?7:4,n=b.fine?5:4
  const ring=(i:number)=>{
    const f=i/steps,y=a[1]+dy*f-4*sag*f*(1-f),x=a[0]+dx*f,z=a[2]+dz*f
    const normal=unit(cross([dx,dy+(8*f-4)*sag,dz],side))
    return Array.from({length:n},(_,j):V=>{
      const u=Math.cos(j*2*Math.PI/n)*r,v=Math.sin(j*2*Math.PI/n)*r
      return [x+u*side[0]+v*normal[0],y+v*normal[1],z+u*side[2]+v*normal[2]]
    })
  }
  let last=ring(0)
  for(let i=1;i<=steps;i++){
    const next=ring(i)
    const q=(i-.5)/steps
    const mid:V=[a[0]+dx*q,a[1]+dy*q-sag*(4*q*(1-q)-1/(steps*steps)),a[2]+dz*q]
    for(let j=0;j<n;j++){
      const k=(j+1)%n
      const hint:V=[0,0,0]
      for(let d=0;d<3;d++)hint[d]=(last[j][d]+last[k][d]+next[j][d]+next[k][d])*.25-mid[d]
      t.face([last[j],next[j],next[k],last[k]],m,hint)
    }
    last=next
  }
}

// Pivot assembly with a pressure ring and a recessed replaceable fuse.
// Installed in the local XY plane; extension from the back is 97 mm.
export function eye(b:Pick<Site,'t'|'fine'>,c:V,face:V,r:number){
  const {t}=b
  const left=cross(Y,face)
  t.turn(steel,c,[[-.097,r*.73],[-.059,r],[.024,r],[.048,r*.75],
    [.048,r*.47],[.01,r*.47]],b.fine?9:6,[face,left,Y])
  if(!b.fine)return
  const point=(u:number):V=>[c[0]+u*face[0],c[1],c[2]+u*face[2]]
  t.pipe(brass,point(-.029),point(.063),r*.53,6)
}

// A short length of safety chain below the slide. The clips link
// alternately across the two planes and bear on the clevis above.
export function safety(b:Pick<Site,'t'|'fine'|'box'>,x:number,y:number,z:number) {
  if(!b.fine)return
  for(let j=0;j<4;j++){
    const q=y-.106*j
    b.t.band(j===3?copper:iron,[x,q,z],-.016,.016,.076,.044,0,8,j%2?[X,Y,Z]:[Z,X,Y])
  }
  b.box(brass,x,y-.416,z,.066,.084,.064)
}

// All lettering is the tenant's own master. Expressive local accents
// stay on the two optical caps. The sides and all service fittings are
// dark even in the rain. No new broad-area lights are installed.
export function print(b:Site,inside:boolean,s:number,c:V,n:V,w:number,h:number,
                      mode:'signature'|'name'|'seal',fill:Coating,accent:Coating){
  const [name,trade]=(inside?b.plan.hall:b.plan.street)[s<0?0:1]
  const owner=merchant(b.ice?'ice':b.dry?'badlands':'alpine',name,trade)
  signature(b.g,owner,c,w,h,.033,0,mode,n,fill,accent)
}

// Captive carriage on a run of secondary pipe. The left and right
// keeper fingers flank a hot replaceable fuse; only its face emits.
export function disconnect(b:Site,x:number,y:number,z:number) {
  const {box,t}=b
  box(iron,x,y,z,.417,.272,.436,.023)
  if(!b.fine)return
  box(oxide,x,y-.064,z,.286,.276,.492)
  box(nickel,x,y-.186,z,.326,.082,.287)
  t.pipe(seal,[x,y-.175,z],[x,y-.346,z],.085,7)
  for(const k of hands)box(carmine,x+k*.156,y-.033,z+.062,.061,.183,.372)
  box(scarlet,x,y-.062,z+.249,.148,.055,.014)
}
