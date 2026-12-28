// Profile a diagnostic route with --axis. Do the alternative index counts
// offline with: node scripts/flight-study/axis-study.mjs RUN_DIR [RUN_DIR...]
// No draw changes. The observer has overhead, don't use its frame timings.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { tileBands } from './axis-bands.mjs'

export function recordAxis() {
  const study = window.__axisStudy = { version: 1, frames: [] }
  const seen = new WeakSet()
  let current, installed
  // Register after all page init scripts, preserving their existing observers.
  addEventListener('DOMContentLoaded', () => {
    const previous = window.__afterFlightFrame
    Object.defineProperty(window, '__afterFlightFrame', { configurable: true, writable: true,
      value(f) {
        const log = window.__routeLog, index = log?.frames.length
        const result = previous?.(f)
        if (!installed && log?.ready) install(f.scene, f.camera)
        if (log?.frames[index]) {
          const row = current ?? { missing: true }
          study.frames.push({ mode: log.mode, index, ms: log.frames[index].ms, ...row })
        }
        current = undefined
        return result
      },
    })
  }, { once: true })
  function install(scene, camera) {
    installed = true
    let drawing
    // As in illumination/tiles.ts. Capture side planes with the final jitter.
    scene.onBeforeRenderingGroupObservable.add(info => {
      const log = window.__routeLog
      if (!log?.ready || !log.route || log.done || info.renderingManager !== scene.renderingManager ||
          info.camera !== camera || camera.cameraRigMode || scene.activeCameras?.length ||
          camera.mode !== 0 || !scene.frustumPlanes) return
      if (current) current.duplicate = true
      else current = {
        planes: scene.frustumPlanes.slice(2,6).map(p => [p.normal.x,p.normal.y,p.normal.z,p.d]),
        grids: [], other: 0,
      }
      drawing = true
      const list = scene.getActiveMeshes()
      for (let i=0; i<list.length; i++) {
        const mesh = list.data[i]
        if (mesh.renderingGroupId !== 0 || !mesh.name.startsWith('Ground ') || seen.has(mesh)) continue
        seen.add(mesh)
        // Read the actual submitted range after the per-mesh diagonal VAO
        // callback and before the end-of-draw-phase restoration.
        mesh.onAfterRenderObservable.add(() => {
          if (!drawing || !current || mesh.material?.name !== 'Mountain ecology') return
          const sub = mesh.subMeshes[0]
          if (!sub?.indexCount) return
          const info = mesh.getBoundingInfo()
          const { minimumWorld:a, maximumWorld:b } = info.boundingBox
          const m = mesh.getWorldMatrix().m
          if (!Number.isFinite(info.terrainFloor) || b.x-a.x !== b.z-a.z ||
              mesh.subMeshes.length !== 1 || mesh.getTotalIndices() !== 26112 ||
              mesh.getTotalVertices() !== 4481 || mesh.getIndices()?.length !== 0 ||
              mesh.isVertexBufferUpdatable('position') || mesh.material.fillMode !== 0 ||
              scene.forceWireframe || scene.forcePointsCloud || mesh.isPickable ||
              mesh.isAnInstance || mesh.hasInstances || mesh.hasThinInstances ||
              m[0] !== 1 || m[5] !== 1 || m[10] !== 1 || m[1] || m[2] || m[4] || m[6] || m[8] || m[9]) {
            current.other += sub.indexCount
            return
          }
          current.grids.push([a.x,a.z,b.x-a.x,info.terrainFloor,b.y,sub.indexStart,sub.indexCount])
        })
      }
    }, 1)
    scene.onAfterRenderingGroupObservable.add(() => { drawing = false }, 1)
  }
}

// The grid has 64 by 64 cells. A candidate X or Z order groups the two side
// skirts with each strip and the remaining skirts with their end cells.
// The full contiguous span preserves every quad touching the boundary.
export function axisCount(start, end) {
  if (start >= end) return 0
  return 6 * (66 * (end-start) + (start === 0 ? 64 : 0) + (end === 64 ? 64 : 0))
}

function spans([x,z,size,low,high], planes) {
  let left=0, right=64, top=0, bottom=64
  for (const [u,v,w,d] of planes) {
    // Match visibility/tiles.ts. Maximize over the displaced Y interval
    // and the opposite horizontal dimension. Ignore near and far planes.
    const limit = u * (u>0 ? x+size : x) + w * (w>0 ? z+size : z) + v * (v>0 ? high : low) + d + 1
    if (limit < 0) return [[0,0],[0,0]]
    if (u>0) left = Math.max(left, 63 - Math.floor(64*limit/(size*u)))
    if (u<0) right = Math.min(right, 1 + Math.floor(64*limit/(-size*u)))
    if (w>0) top = Math.max(top, 63 - Math.floor(64*limit/(size*w)))
    if (w<0) bottom = Math.min(bottom, 1 + Math.floor(64*limit/(-size*w)))
  }
  return [[left,right],[top,bottom]]
}

export function candidates(grid,planes) {
  return spans(grid,planes).map(([lo,hi])=>axisCount(lo,hi))
}

export function countAxis(study, log) {
  if (study.version !== 1 || !log.done || log.errors.length || log.frames.length !== log.steps+1)
    throw Error('Bad study or invalid trajectory')
  const frames = study.frames.filter(f=>f.mode===log.mode)
  if (frames.length !== log.frames.length) throw Error('Unpaired frame count')
  const sum = { grids:0, diagonal:0, other:0, current:0, reduced:0, x:0, z:0, saved:0 }
  const fractions = []
  for (const [i,f] of frames.entries()) {
    if (f.missing || f.duplicate || f.index!==i || f.ms!==log.frames[i].ms ||
        f.planes.length!==4 || f.planes.some(p=>p.length!==4 || !p.every(Number.isFinite)) ||
        !f.grids.length || !Number.isInteger(f.other)) throw Error('Incomplete axis sample '+i)
    sum.other += f.other
    let before = f.other, saved = 0
    for (const grid of f.grids) {
      const [,,size,low,high,start,count] = grid
      if (grid.length!==7 || !grid.every(Number.isFinite) || size<=0 || low>high ||
          start<0 || start%6 || count%6 || count<=0 || count>26112 || start+count>52224)
        throw Error('Invalid terrain range '+grid)
      sum.grids++
      if (count<26112) sum.diagonal++
      before += count
      const [x,z] = candidates(grid,f.planes)
      const best = Math.min(x,z)
      if (best >= count) continue
      saved += count-best
      sum.reduced++
      if (x<=z) sum.x++
      else sum.z++
    }
    fractions.push(saved/before)
    sum.current += before
    sum.saved += saved
  }
  if (!sum.diagonal) throw Error('Did not observe any diagonal trims. Check production hooks.')
  const n=frames.length, percent=x=>+(100*x).toFixed(2)
  return {site:log.site,mode:log.mode,frames:n,...sum,indicesPerFrame:Math.round(sum.current/n),
    savedPerFrame:Math.round(sum.saved/n),savedPct:percent(sum.saved/sum.current),
    framePct:[Math.min(...fractions),fractions.sort((a,b)=>a-b)[n>>1],Math.max(...fractions)].map(percent)}
}

// A FIFO miss inserts one transformed vertex. Hits leave that entry's
// eviction order unchanged. Start cold for each independent tile.
export function misses(indices, capacity) {
  const expiry = new Int32Array(4481)
  let n = 0
  for (const v of indices) if (expiry[v] <= n) expiry[v] = ++n + capacity
  return n
}

export function indexOrders(source) {
  if (source.length !== 26112) throw Error('Unexpected regular lattice')
  const cells = []
  // Same diagonal ranks, stable original order and skirt ownership as
  // illumination/tiles.ts. Only the proposed X/Z orders are new.
  for (let k=0;k<source.length;k+=6) {
    const v=Math.min(source[k],source[k+2])
    const x=Math.min(63,v%65), z=Math.min(63,Math.floor(v/65))
    cells.push({x,z,k})
  }
  function ordered(rank) {
    const result = new Uint16Array(source.length)
    cells.slice().sort((a,b)=>rank(a)-rank(b)).forEach(({k},i)=>{
      result.set(source.subarray(k,k+6),6*i)
    })
    return result
  }
  return {
    full:source,
    stable:tileBands(source,64),
    d0:ordered(({x,z})=>Math.round((x+z+1)/6)),
    d1:ordered(({x,z})=>Math.round((x-z+64)/6)),
    x1:ordered(({x})=>x),
    z1:ordered(({z})=>z),
    // Each six-wide strip walks its long axis, making reuse possible
    // even if the transformed vertex cache cannot hold two entire rows.
    x6:ordered(({x,z})=>Math.floor(x/6)*64+z),
    z6:ordered(({x,z})=>Math.floor(z/6)*64+x),
  }
}

export function cacheComparison(frames, source) {
  const orders=indexOrders(source), memo=new Map(), sizes=[16,32,64,128]
  const totals={}
  function add(key,[kind,offset,count]) {
    const id=[kind,offset,count].join('/')
    if (!memo.has(id)) {
      const range=orders[kind].subarray(offset,offset+count)
      if (range.length!==count) throw Error('Unknown terrain draw '+id)
      memo.set(id,sizes.map(n=>misses(range,n)))
    }
    const row=totals[key]??={indices:0,misses:sizes.map(()=>0)}
    row.indices+=count
    memo.get(id).forEach((n,i)=>row.misses[i]+=n)
  }
  for (const f of frames) for (const grid of f.grids) {
    const start=grid[5],count=grid[6],full=source.length
    const current=count===full?['full',0,count]:[start>=full?'d1':'d0',start%full,count]
    const banded=count===full?['x6',0,count]:current
    const cuts=spans(grid,f.planes)
    function choose(width,base) {
      let best=base
      cuts.forEach(([a,b],i)=>{
        const lo=width*Math.floor(a/width), hi=Math.min(64,width*Math.ceil(b/width))
        const n=a>=b?0:axisCount(lo,hi)
        if(n<best[2])best=[(i?'z':'x')+width,lo?6*(66*lo+64):0,n]
      })
      return best
    }
    add('observedOrder',current)
    add('axisOnly',choose(1,current))
    add('fullBandedOnly',banded)
    add('stableFullOnly',count===full?['stable',0,count]:current)
    add('axisBandedOnly',choose(6,current))
    add('bothBanded',choose(6,banded))
  }
  for (const row of Object.values(totals)) {
    row.indices=Math.round(row.indices/frames.length)
    row.misses=row.misses.map(n=>Math.round(n/frames.length))
  }
  return { model:'Cold FIFO per regular grid, mean per frame. Excludes cut grids. No GPU timings.', sizes, ...totals }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length<3) throw Error('Specify at least one diagnostic run directory')
  const {tileIndices}=await import('../../src/sandbox/land/tile.ts')
  const source=tileIndices()
  for (const dir of process.argv.slice(2)) {
    const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
    const data=read('axis')
    if (!data?.frames?.length) throw Error('Missing terrain study in '+dir)
    for (const mode of new Set(data.frames.map(f=>f.mode))) {
      if (!['timed','zoom','pictures','zoomPictures'].includes(mode)) throw Error('Unknown mode')
      const results=countAxis(data,read(mode))
      const cache=cacheComparison(data.frames.filter(f=>f.mode===mode),source)
      console.log(JSON.stringify({dir,...results,cache}))
    }
  }
}
