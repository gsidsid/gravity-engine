import {elevationFace} from './daylight/elevations'
import { terraces, type Terrace } from '../citykit/skyline/relief'
import {roofSurface,survey,type Study} from './daylight/roofs'
import type {Profile, Catchment} from './daylight/plan'
import type {Section} from './galleries/section'
import type {Range,Ward} from './chart'
import type { PortTheme } from '../berths/reserve'
import type { Eye } from '../metropolis/intercity'
import { Works,tile } from '../port/kit'
import { metal } from '../port/metalwork'
import type { V } from '../vessel/geometry'
import type { Streets } from './batches'
import { roofStudy } from './daylight/relief'
import { addressModel } from './models'

// A sector only selects streets for drawing. Its boundaries have no effect
// on roads, marked parcels, the district plan or the construction survey.
const width=1536
export const halfSector=width*.5+1
const steps=18
export type Sector={x:number,z:number,low:number,high:number,streets:number[],special:number[],
  bridges:number[],lifts:number[],galleries:number[],nearest:number,whole:boolean}
export function districts(){
 const squares=new Map<number,Sector>()
 function at(x:number,y:number,z:number,lo:number,hi:number){
   const col=Math.floor(x/width),row=Math.floor(z/width),key=col*65536+row
   let zone=squares.get(key)
   if(!zone){
     zone={x:(col+.5)*width,z:(row+.5)*width,low:y-lo,high:y+hi,streets:[],special:[],bridges:[],lifts:[],galleries:[],nearest:0,whole:false}
     squares.set(key,zone)
   }
   zone.low=Math.min(zone.low,y-lo)
   zone.high=Math.max(zone.high,y+hi)
   return zone
 }
 const seen:Sector[]=[]
 function visible(eye:Eye,streets:Streets){
   seen.length=0
   for(const zone of squares.values()){
     const {x,z,high,low}=zone
     const r=(x-eye.x)**2+(z-eye.z)**2
     if(r>54500**2)continue
     const h=(low+high)*.5
     // Half-diagonal of a zone plus an entire cantilever at either end.
     const extent=Math.sqrt(1495**2+((high-low)*.5)**2)
     if(r>=extent**2&&!streets.visible(x,h,z,extent))continue
     // Retain a metre on all sides for the float survey of the galleries.
     const half=halfSector
     const dx=Math.max(0,Math.abs(x-eye.x)-half),dz=Math.max(0,Math.abs(z-eye.z)-half)
     zone.nearest=Math.sqrt(dx*dx+dz*dz)
     zone.whole=zone.nearest>1600&&streets.contains(x,h,z,half,(high-low)*.5+1,zone.nearest)
     seen.push(zone)
   }
   return seen
 }
 const local:Sector[]=[]
 function around(eye:Pick<Eye,'x'|'z'>,radius:number){
   local.length=0
   const left=Math.floor((eye.x-radius)/width),right=Math.floor((eye.x+radius)/width)
   const top=Math.floor((eye.z-radius)/width),bottom=Math.floor((eye.z+radius)/width)
   if(!Number.isSafeInteger(right)||!Number.isSafeInteger(bottom))return local
   for(let x=left;x<=right;x++)for(let z=top;z<=bottom;z++){
     const sector=squares.get(x*65536+z)
     if(sector)local.push(sector)
   }
   return local
 }
 // Gallery frusta use the span centre. The daylight survey uses its
 // originating ward. Expand the lookup by the actual maximum offset.
 let padding=0
 function gallery(i:number,ward:Ward,g:Section){
   at(g.x,g.level,g.z,g.level-g.bottom,0).galleries.push(i)
   padding=Math.max(padding,Math.abs(g.x-ward[0]),Math.abs(g.z-ward[1]))
 }
 function ordered(zones:Sector[],keys:('streets'|'galleries'|'bridges'|'lifts')[],extra:number[]=[]){
   let count=extra.length
   for(const z of zones)for(const key of keys)count+=z[key].length
   const ids=new Uint32Array(count)
   let at=0
   for(const z of zones)for(const key of keys){ids.set(z[key],at);at+=z[key].length}
   ids.set(extra,at)
   return ids.sort()
 }
 const catchment:Catchment['local']=(field,radius)=>{
   const zones=around(field,radius+padding)
   // A paused chart cannot share the live camera's scratch sector list.
   // Preserve original order even for coincident roofs in adjacent sectors.
   return {wards:ordered(zones,['streets']),galleries:ordered(zones,['galleries'])}
 }
 // Preserve address order across sector boundaries, lifts and bridges.
 // Overhead cables have no sector of their own. Test all of them.
 const radar=(reach:number,cables:number[])=>(area:Range)=>{
   const zones=around(area,area.radius+Math.max(reach,450+padding)+1)
   return {wards:ordered(zones,['streets']),galleries:ordered(zones,['galleries']),walks:ordered(zones,['bridges','lifts'],cables)}
 }
 return {at,visible,around,gallery,catchment,radar}
}

const palette={
 alpine:{roof:[0xa5b1ae,0x889995,0xa09d92],stone:0x647876,earth:0x405257,paving:0x666f70},
 ice:{roof:[0xbac6cd,0xd3d4d2,0x8a9aa2],stone:0x788a96,earth:0x3a4454,paving:0x72828b},
 badlands:{roof:[0xb48d70,0x926d59,0x9b8675],stone:0x896b59,earth:0x463b37,paving:0x75665e},
}
type Roof={left:number,right:number,back:number,front:number,y:number}
const vertices=(b:Roof,y:number):V[]=>[[b.left,y,b.back],[b.right,y,b.back],[b.right,y,b.front],[b.left,y,b.front]]
const normals:V[]=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]]
function volume(g:Works,b:Roof,base:number,roof:number,side:number,window:number,study?:Study){
 const upper=vertices(b,b.y),lower=vertices(b,base)
 for(let i=0;i<4;i++){
    const j=(i+1)&3,face=[upper[i],upper[j],lower[j],lower[i]]
    if(study && window) elevationFace(g,face,normals[i],i,metal.enamel(side),study)
    else if(!window)g.g.face(face,metal.carbon(side),normals[i])
    else if(i%2&&window!==tile.offices)g.g.face(face,metal.enamel(side),normals[i])
    else g.sheet(window,0xffffff,face,normals[i])
 }
 roofSurface(g,upper,metal.grit(roof),study)
}

export function horizonBench(g:Works,theme:PortTheme){
 const {earth,paving}=palette[theme]
 volume(g,{left:-168,right:168,back:-102,front:102,y:0},-100,paving,earth,0)
}

// Reduce the real roof survey once per design, including the offset of the
// penthouse. Thin masts are allowed below the pixel threshold. This never
// invents an enlarged tower at a distance where its house would be hidden.
export function roofline(theme:PortTheme,family:number,variant:number,u:number,v:number,h:number,paper?:Uint8Array){
 const section=new Works()
 addressModel(section,theme,family,variant,0)
 const study=paper?roofStudy(family,variant,u,v,h):undefined
 if(paper && study){
   const detail=new Works()
   addressModel(detail,theme,family,variant,1)
   survey(paper,detail,study)
 }
 const {idx,pos}=section.g
 // Sample downward through the actual triangles. A balcony beneath a
 // tower should not make the top of that tower as wide as the balcony.
 const roofs=new Float32Array(steps*steps)
 const dx=2*u/steps,dz=2*v/steps
 for(let j=0;j<idx.length;j+=3){
   const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3
   const x=pos[a],y=pos[a+1],z=pos[a+2]
   const bx=pos[b]-x,bz=pos[b+2]-z,cx=pos[c]-x,cz=pos[c+2]-z
   const det=bx*cz-bz*cx
   if(Math.abs(det)<.005)continue
   for(let row=0;row<steps;row++){
     const south=(row+.5)*dz-v-z
     for(let col=0;col<steps;col++){
       const east=(col+.5)*dx-u-x
       const t=(east*cz-south*cx)/det,s=(south*bx-east*bz)/det
       if(t<-.0001||s<-.0001||s+t>1.0001)continue
       const k=row*steps+col
       roofs[k]=Math.max(roofs[k],y+t*(pos[b+1]-y)+s*(pos[c+1]-y))
     }
   }
 }
 // Preserve separate towers and voids. From intercity distances the
 // whole prototype is limited to two or three watertight roof footprints.
 return terraces(roofs,steps,h,h>55||u+v>63?3:2)
}

/** Use the same surveyed volumes with or without the release atlas. */
export function silhouette(g:Works,theme:PortTheme,family:number,variant:number,u:number,v:number,h:number,profile?:Profile,paper?:Uint8Array,baked?:Terrace[]){
 const faces=baked??roofline(theme,family,variant,u,v,h,paper)
 const study=paper?roofStudy(family,variant,u,v,h):undefined
 const dx=2*u/steps,dz=2*v/steps
 const paint=palette[theme]
 // Before the elevation atlas arrives, retain a blind end wall on the
 // receiving blocks. The office fallback would light all four faces.
 const workshops=family>=40&&family<=45||family>=76&&family<=81
 const windows=workshops ? (theme==='badlands'?tile.vent:tile.cladding):
   (family+variant)%3?tile.offices:tile.ribbon
 for(const [i,{x,z,end,front,base,top}] of faces.entries()){
   const b={left:x*dx-u,right:end*dx-u,back:z*dz-v,front:front*dz-v,y:top}
   profile?.push({x:(b.right+b.left)*.5,z:(b.front+b.back)*.5,u:(b.right-b.left)*.5,v:(b.front-b.back)*.5,top:b.y})
   volume(g,b,base,paint.roof[(family+variant+2*i)%3],base?paint.earth:paint.stone,base?tile.offices:windows,study)
 }
}
