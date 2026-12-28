// Used by urban-demand.mjs with a published city route. This is a model
// of the fully resident street-wall draw list, not a performance trace.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { globe } from '../../src/sandbox/simulation/body.ts'
import { siteFor } from '../../src/sandbox/simulation/worlds.ts'
import { wallRange } from '../../src/sandbox/urban/wallReserve.ts'

function measure(part) {
  const { position:p, normal, uv, indices } = part.data
  let rigid = !part.optical
  const low = [Infinity,Infinity,Infinity], high = [-Infinity,-Infinity,-Infinity]
  for (let i = 0; i < p.length; ++i) {
    const j = i % 3
    low[j] = Math.min(low[j],p[i])
    high[j] = Math.max(high[j],p[i])
  }
  for (let i = 1; i < uv.length; i += 2)
    if (uv[i] < -1.87 && uv[i] > -3.45) rigid = false
  // Count only vertical triangles with a vertical edge. Curvature leaves
  // their winding alone. The geometric cross points into the shell.
  const sides = [0,0,0,0]
  if (rigid) for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]*3, b = indices[i+1]*3, c = indices[i+2]*3
    const axis = p[a] === p[b] && p[b] === p[c] ? 0 :
      p[a+2] === p[b+2] && p[b+2] === p[c+2] ? 2 : -1
    if (axis === -1) continue
    const h = 2-axis, j = (axis+1)%3, k = (axis+2)%3
    if (p[a+h] !== p[b+h] && p[b+h] !== p[c+h] && p[c+h] !== p[a+h]) continue
    const cross = (p[b+j]-p[a+j])*(p[c+k]-p[a+k]) - (p[b+k]-p[a+k])*(p[c+j]-p[a+j])
    const n = -Math.sign(cross)
    if (!n || normal[a+axis] !== n || normal[b+axis] !== n || normal[c+axis] !== n) continue
    sides[axis + (n > 0 ? 1 : 0)] += 3
  }
  return { rigid, sides, low, high, indices: indices.length,
    center: low.map((v,i) => (high[i]+v)/2), radius: low.map((v,i) => (high[i]-v)/2) }
}

function frameOf(frame, previous) {
  const {view, projection, observer:eye, focus, render} = frame
  assert(eye?.length === 3 && view?.length === 16 && projection?.length === 16 && frame.active)
  const planes = Frustum.GetPlanes(Matrix.FromArray(view).multiply(Matrix.FromArray(projection)))
  const crossing = previous && Math.hypot(...eye.map((v,i) => v-previous.observer[i])) > 6
  const jitter = 2 * Math.max(1/(projection[0]*render[0]), 1/(projection[5]*render[1]))
  const origin = [focus[0],eye[1]-frame.eye[1],focus[1]].map(Math.fround)
  const groups = new Map()
  function visit([x,z,u,v,y,h,c,s], commission, model) {
    const dx = eye[0]-x, dz = eye[2]-z, level = eye[1]-y
    const left = dx*c-dz*s, forward = dx*s+dz*c
    const distance = Math.hypot(Math.max(0,Math.abs(left)-u), Math.max(0,Math.abs(forward)-v),
      Math.max(0,level-h,-level))
    if (distance >= wallRange(h)) return
    const lod = distance < (commission ? 260 : Math.max(96,h*.47)) ? 2 : 1
    if (commission && lod === 1) return
    const { key, rigid, low, high, center:[a,b,d],radius:[ru,rh,rv], indices, sides } = model(lod)
    const X = x+c*a+s*d, Z = z-s*a+c*d
    const A = X-origin[0], C = Z-origin[2], B = y+b-origin[1]-(A*A+C*C)/(2*globe.radius_m)
    const ex = Math.abs(c)*ru+Math.abs(s)*rv, ez = Math.abs(s)*ru+Math.abs(c)*rv
    const r = Math.hypot(ex,ez), bend = r*(2*Math.hypot(A,C)+r)/(2*globe.radius_m)
    const extent = Math.hypot(X-eye[0],b-level,Z-eye[2])+r+rh
    const survey = 12+(crossing ? .015 : .055)*extent, current = 1+jitter*extent
    let oriented = true, visible = true
    if (rigid) for (const { normal:{x:nx,y:ny,z:nz},d } of planes) {
      const q = nx*A+ny*B+nz*C+d+Math.abs(ny)*(rh+bend)
      if (q+Math.abs(nx)*ex+Math.abs(nz)*ez < -survey) return
      const tight = q+Math.abs(nx*c-nz*s)*ru+Math.abs(nx*s+nz*c)*rv
      if (tight < -survey) oriented = false
      if (tight < -current) visible = false
    }
    const group = groups.get(key) ?? { key,indices,sides,copies:0,oriented:0,visible:0,mask:15 }
    groups.set(key, group)
    group.copies++
    if (oriented) group.oriented++
    if (!visible) return
    group.visible++
    const scale = c*c+s*s
    const xSide = left/scale > high[0]+5 ? 1 : left/scale < low[0]-5 ? 2 : 0
    const zSide = forward/scale > high[2]+5 ? 4 : forward/scale < low[2]-5 ? 8 : 0
    group.mask &= xSide | zSide
  }
  return { eye, groups, visit }
}

function totals(frames) {
  let calls=0, copies=0, indices=0, tighter=0, clip=0, full=0, omitted=0, back=0
  const seen = new Map()
  for (const { groups } of frames) for (const g of groups.values()) {
    ++calls
    copies += g.copies
    indices += g.copies*g.indices
    tighter += (g.copies-g.oriented)*g.indices
    clip += (g.copies-g.visible)*g.indices
    if (!g.visible) {
      ++omitted
      full += g.copies*g.indices
    }
    const away = g.sides.reduce((n,count,i) => n+((g.mask & (1<<i)) ? count : 0), 0)
    back += g.visible*away
    seen.set(g.key, (seen.get(g.key) ?? 0)+g.copies*g.indices)
  }
  assert(indices > 0, 'Recorded route has no visible walls')
  return { frames:frames.length, totals:{calls,copies,indices}, omittedCalls:omitted,
    fractionsOfIndices: { orientedOnly:tighter/indices, currentCamera:clip/indices,
      wholeDrawOnly:full/indices, additionalDirectional:back/indices },
    top: [...seen].sort((a,b) => b[1]-a[1]).slice(0,8) }
}

export function submission(files, mission, make) {
  const captures = files.map(file => {
    const { site, frames, mode, errors, done, launch } = JSON.parse(readFileSync(file,'utf8'))
    assert(site === 'city' && done && !errors.length && frames.length)
    assert.equal(launch.seed, siteFor(mission).seed)
    assert.deepEqual(launch.place, siteFor(mission).place)
    assert(frames.every(f => f.mission === mission))
    return { mode, frames:frames.map((f,i) => frameOf(f,frames[i-1])) }
  })
  const frames = captures.flatMap(c => c.frames), models = new Map()
  const lowX = Math.min(...frames.map(f => f.eye[0]))-1640, highX = Math.max(...frames.map(f => f.eye[0]))+1640
  const lowZ = Math.min(...frames.map(f => f.eye[2]))-1640, highZ = Math.max(...frames.map(f => f.eye[2]))+1640
  function ward([x,z]) {
    if (x < lowX || x > highX || z < lowZ || z > highZ) return
    const possible = frames.filter(({eye}) => (x-eye[0])**2+(z-eye[2])**2 < 1640**2)
    if (!possible.length) return
    return (lot, k, commission) => {
      const [,,u,v,,h,,,f] = lot
      const placed = lot.slice(0,8)
      for (const j of [0,1,4,6,7]) placed[j] = Math.fround(placed[j])
      function model(level) {
        const key = [f,k,level].join('/')
        if (!models.has(key)) models.set(key, { key, ...measure(make(f,k,u,v,h,level)) })
        return models.get(key)
      }
      for (const frame of possible) frame.visit(placed,commission,model)
    }
  }
  const report = () => ({
    method: 'Replay actual recorded observer and camera matrices with final generated walls resident. Current-camera estimates include one metre and a pixel of jitter. Directional estimate counts vertical backfaces common to every surviving copy in each draw.',
    limits: 'Indicative counts only. Recomputes the survey per frame. Omits ward frustum, bay exclusions, loading fallbacks and non-wall meshes. No GPU validation of directional winding, raster ties or index-buffer costs.',
    models:models.size, captures:captures.map(({mode,frames}) => ({mode,...totals(frames)})),
  })
  return { ward, report }
}
