import type { Works } from '../../port/kit'
import { X, Y, Z, add, mul, unit, type Axes, type Coating, type Shell, type V } from '../../vessel/geometry'

export type EdgeDetail = 'near' | 'far' | 'distant'
const limit = {
  near: { sag: .00068, sides: 64, radiusSteps: 3, budget: 1536 },
  far: { sag: .00375, sides: 36, radiusSteps: 2, budget: 448 },
  distant: { sag: .02, sides: 24, radiusSteps: 1, budget: 128 },
}
const basis: Axes = [X,Y,Z]
const signs = [-1,1]

/** Maximum outline recession at mid-chord, in metres. */
export function chordError(radius: number, sides: number) {
  return radius * (1 - Math.cos(Math.PI / sides))
}

/**
 * Select one count for an entire family of mating rings. Pass the largest
 * outer radius in the family. A multiple of the original count retains
 * every original tangent, including those on non-cardinal axes.
 */
export function curveSteps(detail: EdgeDetail, radius: number, base = 8) {
  const { sag, sides } = limit[detail]
  if (!(radius > 0) || base < 3 || base >= sides || chordError(radius, base) <= sag) return base
  const target = Math.ceil(Math.PI / Math.acos(1 - sag / radius))
  return Math.min(Math.floor(sides / base), Math.ceil(target / base)) * base
}

const stepsFor = (detail: EdgeDetail, r: number) => {
  const { sag, radiusSteps } = limit[detail]
  let n = 1
  while (n < radiusSteps && chordError(r, n * 4) > sag) n++
  return n
}

/**
 * A manufactured casting with six flat lands, twelve tangent cylindrical
 * returns, and eight spherical corner patches. Sharing the same normalized
 * subdivision on the cylinder ends and the octants avoids pinholes even
 * for rotated housings. The faces carry their real surface normals.
 * Cost is 12 + 24n + 8n² triangles, independent of the dimensions.
 */
export function roundedHousing(g: Shell, stock: Coating, at: V, size: V,
  radius: number, segments = 2, axes: Axes = basis) {
  const r = Math.min(radius, Math.min(...size) * .45)
  if (!(r > 0)) return g.box(stock,at,size,0,axes)
  const n = Math.max(1,Math.min(6,Math.floor(segments)))
  const half: V = [size[0]/2-r,size[1]/2-r,size[2]/2-r]
  const point = (q: V, normal: V) => add(add(at,add(mul(axes[0],q[0]*half[0]),
    add(mul(axes[1],q[1]*half[1]),mul(axes[2],q[2]*half[2])))),mul(normal,r))
  const blend = (x: number,y: number,z: number) =>
    unit(add(mul(axes[0],x),add(mul(axes[1],y),mul(axes[2],z))))

  for (let k=0;k<3;k++) {
    const j=(k+1)%3,h=(k+2)%3
    const sign = (p: number, u: number, v: number): V => {
      const q: V=[0,0,0]
      q[k]=p
      q[j]=u
      q[h]=v
      return q
    }
    for (const s of signs) {
      const normal=mul(axes[k],s)
      const corner=(u: number,v: number) => point(sign(s,u,v),normal)
      g.face([corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1)],stock,normal)
    }
    for (const u of signs) for (const v of signs) {
      const left=sign(-1,u,v),right=sign(1,u,v)
      const ring=(i: number) => blend(...sign(0,u*(n-i),v*i))
      let a=ring(0)
      for (let i=1;i<=n;i++) {
        const b=ring(i)
        g.face([point(left,a),point(right,a),point(right,b),point(left,b)],stock,add(a,b),[a,a,b,b])
        a=b
      }
    }
  }
  for (const x of signs) for (const y of signs) for (const z of signs) {
    const q: V=[x,y,z]
    const normal=(i: number,j: number) => blend(i*x,j*y,(n-i-j)*z)
    const triangle=(a: V,b: V,c: V) =>
      g.face([point(q,a),point(q,b),point(q,c)],stock,add(a,add(b,c)),[a,b,c])
    for (let i=0;i<n;i++) for (let j=0;j<n-i;j++) {
      const b=normal(i+1,j),c=normal(i,j+1)
      triangle(normal(i,j),b,c)
      if (i+j+1<n) triangle(b,normal(i+1,j+1),c)
    }
  }
}

export type Housing = { stock: Coating; at: V; size: V; axes: Axes }
export type Pipe = { stock: Coating; from: V; to: V; radius: number; tip: number; steps: number }
export type Machining = {
  detail: EdgeDetail
  /** Maximum extra triangles for this draw. */
  budget?: number
  /** Return a radius in metres only for standalone manufactured castings. */
  housing?: (part: Housing) => number | false
  /** Select only standalone round stock with clearance around the barrel. */
  curved?: (part: Pipe) => boolean
}

/**
 * Draw-local policy for an authored subset of equipment. Neither selector
 * is inferred from position or colour alone. A hinge boss, socket shoulder
 * or a cover sharing a flange must keep the parent's exact mating profile.
 * Selectors never run on beams, clipped boxes, faceted fasteners (3–6
 * sides), floor paint or road stock. Turned profiles, collars and sweeps
 * use their authored counts unless the caller opts in with curveSteps.
 */
export function machinedWorks(w: Works, policy: Machining): Works {
  const { detail, housing, curved }=policy
  let budget=policy.budget ?? limit[detail].budget
  if ((!housing && !curved) || !(budget>0)) return w
  const source=w.g
  const shell: typeof source=Object.create(source)
  if (housing) {
    let beam=false
    shell.beam=function(m,a,b,height,width,cut) {
      const before=beam
      beam=true
      try { source.beam.call(this,m,a,b,height,width,cut) } finally { beam=before }
    }
    shell.box=function(stock,at,size,cut=0,axes=basis) {
      if (!beam && !cut && budget>=32 && stock[2]<76) {
        const radius=housing({stock,at,size,axes})
        if (radius && radius>0) {
          const n=stepsFor(detail,Math.min(radius,Math.min(...size)*.45))
          const extra=24*n+8*n*n
          if (extra<=budget) {
            budget-=extra
            return roundedHousing(this,stock,at,size,radius,n,axes)
          }
        }
      }
      return source.box.call(this,stock,at,size,cut,axes)
    }
  }
  if (curved) {
    shell.pipe=function(stock,from,to,radius,steps=8,tip=radius) {
      if (budget>=steps*4 && steps>=7 && stock[2]<76) {
        const n=curveSteps(detail,Math.max(radius,tip),steps)
        const extra=(n-steps)*4
        if (extra>0 && extra<=budget && curved({stock,from,to,radius,steps,tip})) {
          budget-=extra
          steps=n
        }
      }
      return source.pipe.call(this,stock,from,to,radius,steps,tip)
    }
  }
  shell.sheet=source.sheet.bind(source)
  return Object.create(w,{
    g:{value:shell},
    heated:{get:()=>w.heated,set:(value:Works['heated'])=>{w.heated=value}},
  })
}
