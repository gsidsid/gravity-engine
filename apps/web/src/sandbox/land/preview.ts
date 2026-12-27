import { locate } from './detail.ts'
import { smooth, triangle, type LandData } from './field.ts'
import { cell, quads, type TileKey } from './tile.ts'

export type Survey = Pick<LandData, 'axis' | 'south' | 'vertices'>
export type Focus<T> = { tile:T; x:number; z:number; height:number; weight:number }

/** The survey used for the map already resolves the ridge beneath a launch.
 * Keep a fixed world anchor while waiting for the finer packet. In particular,
 * don't drag a bump along with every tiny movement of the camera. */
export function surveyPreview<T extends TileKey>({axis, south=axis, vertices}:Survey) {
  let anchor:Focus<T>|undefined
  return (tile:T|undefined,x:number,z:number) => {
    if(!tile || tile.level===0 || x<axis[0] || x>axis[axis.length-1] || z<south[0] || z>south[south.length-1]) return anchor=undefined
    const step=cell<<tile.level
    if(anchor?.tile===tile && (x-anchor.x)**2+(z-anchor.z)**2 < Math.max(cell, step*.04)**2) return anchor
    const i=locate(axis,x), j=locate(south,z)
    const dx=axis[i+1]-axis[i], dz=south[j+1]-south[j]
    const ratio=Math.max(dx,dz)/step
    if(!(ratio<1) || !(dx>0 && dz>0)) return anchor=undefined
    const height=triangle(vertices, axis.length, j*axis.length+i,(x-axis[i])/dx,(z-south[j])/dz,0)
    if(!Number.isFinite(height)) return anchor=undefined
    return anchor={tile,x,z,height,weight:smooth(2*(1-ratio))}
  }
}

type Grid<T> = { tile:T; heights:Float32Array; low:number; high:number }

/** Fit only the temporary visual surface. The four knots of the cell under
 * the craft share the residual, falling to zero at the next knots. Sample
 * this same piecewise-linear function on either side of every tile boundary.
 * Its breakpoints must lie on the coarsest overlapping lattice. */
export function fitPreview<T extends TileKey,G extends Grid<T>>() {
  let last:Focus<T>|undefined, shift=0, level=0
  let adjusted = new WeakMap<G,G>()
  return (base:Map<T,G>,focus?:Focus<T>)=>{
    if(!focus) {
      last=undefined
      return base
    }
    const {tile,x,z,height,weight}=focus, goal=base.get(tile)!
    const step=cell<<tile.level
    const u=x/step-tile.x*quads,v=z/step-tile.z*quads
    const i=Math.floor(u),j=Math.floor(v)
    const y=triangle(goal.heights,quads+1,j*(quads+1)+i,u-i,v-j,0,1)
    const delta=(height-y)*weight
    if(Math.abs(delta)<.001) return base
    let s=step,left=0,north=0,right=0,south=0
    const intersects=(n:T)=>{
      const size=quads*(cell<<n.level)
      return n.x*size<right && (n.x+1)*size>left && n.z*size<south && (n.z+1)*size>north
    }
    let coarse=tile.level
    do {
      s=cell<<coarse
      left=(Math.floor(x/s)-1)*s
      north=(Math.floor(z/s)-1)*s
      right=left+3*s
      south=north+3*s
      for(const n of base.keys()) if(intersects(n)) {
        if(n.level===0) return base
        coarse=Math.max(coarse,n.level)
      }
    } while(s!==cell<<coarse)
    if(last!==focus || shift!==delta || level!==coarse) {
      last=focus
      shift=delta
      level=coarse
      adjusted=new WeakMap()
    }
    const out=new Map(base)
    for(const [n,g] of base) {
      if(!intersects(n)) continue
      let fitted=adjusted.get(g)
      if(!fitted) {
        const h=cell<<n.level, w=s/h
        const a=left/h-n.x*quads,b=north/h-n.z*quads
        const heights=g.heights.slice()
        const ramp=(d:number)=>Math.min(1,d/w,3-d/w)
        let low=g.low,high=g.high
        for(let j=Math.max(0,b+1);j<=Math.min(quads,b+3*w-1);j++)
          for(let i=Math.max(0,a+1);i<=Math.min(quads,a+3*w-1);i++)
            {
              const y=heights[j*(quads+1)+i]+=delta*ramp(i-a)*ramp(j-b)
              low=Math.min(low,y)
              high=Math.max(high,y)
            }
        fitted={...g,heights,low,high}
        adjusted.set(g,fitted)
      }
      out.set(n,fitted)
    }
    return out
  }
}
