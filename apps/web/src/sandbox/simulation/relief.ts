import type {SitePlan} from './sites.ts'
import type { Region } from './survey.ts'
import type { Place } from './worlds.ts'
import { coordinate, grid, heightAt } from '../terrain/height.ts'

export type Elevations = Pick<Region,'east'|'south'|'vertices'>&Partial<Pick<Region,'wind'|'biomes'>>

// Fractional index in an increasing, possibly nonuniform, surface grid.
// Outside coverage there is no return, never a wall clamped to the last row.
export function coordinateIndex(axis:Float64Array,x:number){
 let a=0,b=axis.length-1
 if(b<1||x<axis[0]||x>axis[b])return NaN
 while(b-a>1){
  const m=(a+b)>>1
  if(axis[m]>x)b=m
  else a=m
 }
 return a+(x-axis[a])/(axis[b]-axis[a])
}

// Read the same diagonal as Patch::contact and the terrain index buffer.
// Bilerping the four heights would invent dips in a narrow ridge.
export function elevation(data:Elevations,x:number,z:number){
 const n=data.east.length
 const u=coordinateIndex(data.east,x),v=coordinateIndex(data.south,z)
 if(!Number.isFinite(u+v))return NaN
 const i=Math.min(n-2,Math.floor(u)),j=Math.min(data.south.length-2,Math.floor(v))
 const f=u-i,g=v-j,k=4*(i+j*n),q=data.vertices
 const b=q[k+4],c=q[k+4*n]
 if(f+g<=1)return q[k]*(1-f-g)+f*b+g*c
 return q[k+4*n+4]*(f+g-1)+(1-g)*b+(1-f)*c
}

// Share of the ground at a place that lies under snow for good, 0 to 1.
export function snowAt({east,south,biomes}:Elevations,x:number,z:number){
 const i=Math.round(coordinateIndex(east,x)),j=Math.round(coordinateIndex(south,z))
 return biomes&&Number.isFinite(i+j)?biomes[8*(j*east.length+i)+6]:0
}

export type Sounding={base:Elevations,regional?:Elevations,detail?:Elevations,sea?:number,port:boolean,site?:SitePlan,range?:boolean,
 /** Station of the chart that the heights are on. */
 place?:Place}

let legacy:Sounding|undefined
// Reuse the original flight range's rendered height samples and deck datum.
export function landingRange():Sounding{
 if(!legacy){
   const axis=Float64Array.from({length:grid},(_,i)=>coordinate(i))
   const vertices=new Float32Array(grid*grid*4)
   for(let j=0;j<grid;j++)for(let i=0;i<grid;i++)
    vertices[4*(j*grid+i)]=heightAt(axis[i],axis[j])
   legacy={base:{east:axis,south:axis,vertices},port:false,range:true}
 }
 return legacy
}

export function soundingAt(map:Sounding,x:number,z:number){
 if(!Number.isFinite(x+z))return NaN
 const fine=map.detail?elevation(map.detail,x,z):NaN
 // The coarse survey can miss the edges of a district far from the port. Its
 // ground is graded level, 3 m under the slab.
 const lot=Number.isFinite(fine)?undefined:map.site?.districts.find(d=>
  Math.abs(x-d.x)<=d.halfX&&Math.abs(z-d.z)<=d.halfZ)
 const h=Number.isFinite(fine)?fine:lot?lot.base-3:elevation(map.base,x,z)
 if(map.range)return Math.max(0,h)
 // The contour map uses chart datum. Only the live point under the ship
 // tracks the instantaneous wave surface and obstruction clearance.
 return Number.isFinite(h)?h:map.base.east.length?NaN:map.sea??NaN
}

