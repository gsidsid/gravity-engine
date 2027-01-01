// Turn two fixed-pose recordings into one synchronized video. The timeline
// is simulated time, never an FPS measurement. Compare before H.264 encoding.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { visualTiming } from './flight-paths.mjs'

export function matchReels(a, b) {
  const settings = d => [d.start.mission, d.start.place, d.start.seed, d.start.stand, d.viewport,
    d.devicePixelRatio, d.site, d.params.cameraMode, d.params.zoomStops, d.path]
  assert.deepEqual(settings(a), settings(b), 'Use the same route, lens plan, launch and output')
  for (const d of [a,b]) {
    assert(d.done && d.params.paceVisual && d.params.reel && d.params.align && !d.params.realtime &&
      d.start.backend === 'webgpu' && d.summary.errors.length === 0, 'Expected a complete paced WebGPU reel')
    visualTiming(d.frames, d.path)
  }
  const left = a.frames.filter(f => f.at >= 0), right = b.frames.filter(f => f.at >= 0)
  return left.map((f,i) => {
    const g = right[i]
    assert(f.phase === g.phase && f.animation === g.animation && f.zoomTarget === g.zoomTarget &&
      f.level === g.level && f.fov === g.fov, 'Mismatched camera or animation at waypoint ' + i)
    for (const key of ['jitter','view','projection','eye']) {
      assert(Array.isArray(f[key]))
      assert.deepEqual(f[key],g[key],key+' drift at waypoint '+i)
    }
    return { at:i, sim:f.sim, zoom:f.level, speed:g.motionDetail?.speed, tier:g.motionDetail?.tier,
      preparing:g.motionDetail?.preparing,
      before:f.issues, after:g.issues }
  })
}

// Use the nearest pose at each presentation instant. A survey can vary
// the step duration with terrain slope, even with constant airspeed.
export function timeline(rows, hz) {
  const frames = []
  assert(hz > 0 && hz <= 120 && rows[0].sim === 0 && rows.length > 1)
  for (let i = 0; i < rows.length; i++) {
    const start = rows[i].sim, next = rows[i+1]?.sim ?? start + 1/hz
    assert(Number.isFinite(next) && next > start && next < 3600)
    while (frames.length / hz < (start + next) / 2) frames.push(i)
  }
  if (frames.at(-1) !== rows.length - 1) frames.push(rows.length - 1)
  return frames
}

// Retain local changes that disappear in an average over the entire sky.
// Deltas include camera and object motion. Flag them for review, never
// treat a low score as proof of fidelity.
export function difference(a,b,width) {
  assert(a.length === b.length && a.length % (3*width) === 0)
  let sum = 0, peak = 0, large = 0
  const height = a.length/(3*width)
  for (let y=0; y<height; y+=32) for (let x=0; x<width; x+=32) {
    const w=Math.min(32,width-x), h=Math.min(32,height-y)
    let tile=0
    for (let j=0; j<h; j++) {
      let offset=((y+j)*width+x)*3
      for (let i=0; i<w; i++,offset+=3) {
        const delta=Math.abs(a[offset]-b[offset])+Math.abs(a[offset+1]-b[offset+1])+Math.abs(a[offset+2]-b[offset+2])
        tile+=delta
        if (delta>=72) large++
      }
    }
    peak=Math.max(peak,tile/(w*h*3))
    sum+=tile
  }
  return { rgb:sum/a.length, peak, large:large/(width*height) }
}

function recording(dir) {
  const files=globSync('**/frames.json',{cwd:dir})
  assert.equal(files.length,1,'Select one route directory per side')
  const file=join(dir,files[0])
  const data=JSON.parse(readFileSync(file))
  async function get(i) {
    const filename=join(dirname(file),'reel',String(i).padStart(5,'0')+'.jpg')
    const {data:rgb,info}=await sharp(filename).raw().toBuffer({resolveWithObject:true})
    assert.equal(info.channels,3)
    assert.deepEqual([info.width,info.height],data.viewport.map(n=>n*data.devicePixelRatio))
    return rgb
  }
  return { data,get }
}

async function encode({before,after,out,ffmpeg='ffmpeg'}) {
  const a=recording(before), b=recording(after)
  const rows=matchReels(a.data,b.data), hz=30, frames=timeline(rows,hz)
  const [w,h]=a.data.viewport.map(n=>n*a.data.devicePixelRatio)
  async function* pictures() {
    let previousA, previousB, cursor=0
    for (const row of rows) {
      const [left,right]=await Promise.all([a.get(row.at),b.get(row.at)])
      row.pair=difference(left,right,w)
      if (row.at) {
        row.stepA=difference(previousA,left,w)
        row.stepB=difference(previousB,right,w)
      }
      previousA=left
      previousB=right
      const rgb=Buffer.allocUnsafe(2*left.length)
      for (let p=0; p<left.length; p+=w*3) {
        left.copy(rgb,p*2,p,p+w*3)
        right.copy(rgb,p*2+w*3,p,p+w*3)
      }
      while (frames[cursor]===row.at) {
        cursor++
        yield rgb
      }
    }
    assert.equal(cursor,frames.length)
  }
  mkdirSync(dirname(out),{recursive:true})
  const child=spawn(ffmpeg,['-v','error','-n','-f','rawvideo','-pix_fmt','rgb24','-s',`${2*w}x${h}`,
    '-r',String(hz),'-i','pipe:0','-an','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2',
    '-pix_fmt','yuv420p','-c:v','libx264','-threads','2','-crf','17','-preset','fast',
    '-g',String(hz),'-movflags','+faststart',out+'.mp4'],{stdio:['pipe','ignore','inherit']})
  const [[status]]=await Promise.all([once(child,'exit'), pipeline(pictures(),child.stdin)])
  assert.equal(status,0,'Could not encode motion comparison')
  const result={ hz,frames,rows,viewport:[w,h],pace:[a,b].map(({data})=>visualTiming(data.frames,data.path)) }
  writeFileSync(out+'.json',JSON.stringify(result)+'\n')
}

if (import.meta.main) {
  const s={type:'string'}
  const {values}=parseArgs({options:{before:s,after:s,out:s,ffmpeg:s}})
  assert(values.before && values.after && values.out,'Set --before, --after and --out')
  await encode(values)
}
