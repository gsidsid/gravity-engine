// Geometric opportunity study only. Does not change the renderer's lists.
// Run from apps/web with node scripts/equivalence/ward-cover.mjs [archive root].
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { field } from '../../src/sandbox/berths/reserve.ts'
import { fall } from '../../src/sandbox/land/curve.ts'
import { address } from '../../src/sandbox/urban/chart.ts'

const leash = 6, relief = 36, inset = 2
// Bound the ship-centred bend even when the camera is far from the ship.
// The experiment only considers this range and a 0.82 rad vertical lens
// at 16:9 (so every camera ray has forward cosine > .5). No orbital cuts.
const maxOffset = 6000
const drop = distance => fall(distance + maxOffset + leash)

// Only the two solid box pairs in seawall and crosshead. The test checks
// each one against caisson's real draw instructions. Never include doors.
export function steel(theme, level = 180) {
  const dry = field(theme).capital
  if (!dry) return []
  const { x,z,u,v,depth,roof } = dry, panels = []
  for (const side of [-1,1]) {
    panels.push([x+side*(u+42), level+(roof-43-depth)/2, z, 44,roof-43+depth+8,v*2.006])
    panels.push([x, level+(roof-33-depth-1)/2, z+side*(v+29), u*2+48,roof-33+depth+5,21])
  }
  return panels
}

// A fixed face of a solid box, in east/up/south chart axes. Intersect the
// vertical spans across all allowed curvatures. A panel must remain in front
// of the near plane even at a corner ray, with the eye anywhere in the leash.
export function project(eye, panel, { near = 60, cameraOffset = 0, opaque = true } = {}) {
  if (!opaque || !(cameraOffset >= 0 && cameraOffset <= maxOffset) || !(near >= 0)) return
  const axis = panel[3] < panel[5] ? 0 : 2, edge = 2-axis
  const sign = Math.sign(eye[axis]-panel[axis])
  const plane = panel[axis] + sign*panel[axis+3]/2
  const gap = sign*(eye[axis]-plane)
  const half = panel[edge+3]/2
  const low = panel[1]-panel[4]/2+inset
  const high = panel[1]+panel[4]/2-inset-drop(Math.hypot(gap, Math.abs(eye[edge]-panel[edge])+half))
  if (!(gap > 2*near+leash+inset && half > inset && high > low)) return
  const covers = (lo,hi,k,left,right,from,to) => {
    // A convex combination of a start in the eye cube and an end in the
    // target box. Both endpoints of the allowed fraction must be interior.
    const start = eye[k]-leash, end = eye[k]+leash
    return start+from*(lo-start)>left && start+to*(lo-start)>left &&
      end+from*(hi-end)<right && end+to*(hi-end)<right
  }
  return (target) => {
    // Target already includes relief, signed float margin and curvature.
    const [lo,hi] = target
    const behind = sign*(plane-(sign>0 ? hi[axis] : lo[axis]))
    if (!(behind > inset)) return false
    const far = sign*(plane-(sign>0 ? lo[axis] : hi[axis]))
    const from = (gap-leash)/(gap-leash+far)
    const to = (gap+leash)/(gap+leash+behind)
    // Preserve nearby emitters independently of opaque surface coverage.
    if (Math.max(lo[0]-eye[0],eye[0]-hi[0],lo[2]-eye[2],eye[2]-hi[2]) < 650+leash) return false
    return covers(lo[edge],hi[edge],edge,panel[edge]-half+inset,panel[edge]+half-inset,from,to) &&
      covers(lo[1],hi[1],1,low,high,from,to)
  }
}

function wards(city) {
  const row = []
  return city.wards.map(w => {
    const [x,z,u,v,y,d,,,first,count] = w
    let high = y
    for (let i = first; i < first+count; i++) {
      const a = address(city,i,row)
      high = Math.max(high, y+a[4]+(a[5]>=9 && a[5]<16 ? 22 : 0))
    }
    return { x,z,low:y-d-relief,high:high+relief,r:Math.hypot(u,v)+relief,count }
  })
}

function inspect(theme, root) {
  const panels = steel(theme)
  if (!panels.length) return { theme, panels:0, views:[] }
  const file = join(root,theme,'districts.bin')
  const bytes = gunzipSync(readFileSync(file))
  const [version,,,,plan] = JSON.parse(bytes.toString('utf8',4,bytes.readUInt32LE(0)))
  if (version!==1 || !plan.capital?.wards?.length) throw Error('Missing city survey in '+file)
  const city = wards(plan.capital), views = []
  const ty = Math.tan(.82/2), tx = ty*16/9
  const dry = field(theme).capital
  for (const panel of panels) {
    const axis = panel[3] < panel[5] ? 0 : 2, edge = 2-axis
    const sign = Math.sign(panel[axis]-(axis===0 ? dry.x : dry.z))
    for (const height of [45,180,900]) for (const distance of [510,1600]) {
      const eye = [dry.x,180+height,dry.z]
      eye[axis] = panel[axis]+sign*distance
      const hidden = project(eye,panel)
      let considered=0, obscured=0, addresses=0, candidates=0
      for (const {x,z,r,low,high,count} of city) {
        const far = sign*(eye[axis]-(axis===0?x:z))+r
        if (far<=0 || far-2*r>52000 || Math.abs(eye[edge]-(edge===0?x:z))>tx*far+r) continue
        const bottom = low-drop(Math.hypot(Math.abs(eye[0]-x)+r, Math.abs(eye[2]-z)+r))
        if (eye[1]-ty*far>high || eye[1]+ty*far<bottom) continue
        considered++
        addresses+=count
        if (hidden?.([[x-r,bottom,z-r],[x+r,high,z+r]])) {
          obscured++
          candidates+=count
        }
      }
      views.push({ eye,axis,sign,height,distance,considered,obscured,addresses,candidates })
    }
  }
  return { theme, panels:panels.length, views }
}

if (import.meta.main) {
  const root = process.argv[2] ?? 'artifacts/port-packages'
  for (const theme of ['alpine','badlands','ice']) console.log(JSON.stringify(inspect(theme,root)))
}
