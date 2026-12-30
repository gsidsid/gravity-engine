// Regional service is read directly from the simulation clock. When the
// pilot returns to a corridor the next sample is independent of view history.
import type { Route } from '../../citykit/mobility/lines'
import type { PortRail } from '../../citykit/mobility/portway'
import { liftX, spur, trunk } from '../../citykit/interline/bayframe'
import { bayPose } from '../../citykit/interline/bay'
import { axles } from './schedule'
import { campAxles } from './bodyworkCampFrame'

export const pickup = 6, workshop = 7, saloon = 8, cab = 9, platen = 10
export const truck = platen+3, kingpin = 7.08, halfAxles = 1.13
export const streetMouth = -29.6
export const pitch = 22, noseStop = 5.4
const centerStop = noseStop + 1.5 * pitch
const portStop = -112, shieldHalf = 64
export type Alignment = Pick<Route, 'x' | 'z' | 'dx' | 'dz' | 'length'>
const lowerRun = liftX - streetMouth
const streetSeconds = 5.1, streetDwell = 0.86, roadDwell = 0.91
export const mouthSpeed = 2 * lowerRun / streetSeconds
const incoming = streetSeconds + streetDwell
const wrap = (t: number, period: number) => t - Math.floor(t / period) * period
const clamp = (t: number) => Math.min(1, Math.max(0,t))
const smooth = (t: number) => {
  const x = clamp(t)
  return x*x*(3-2*x)
}

export type Run = {
  model: number
  x: number
  y: number
  z: number
  facing: number
  slope: number
  wheel: number
  airSpeed?: number
  brake: number
  number: number
}

// Constant acceleration to a cruise plateau, then the matching braking
// distance. The inverse lets us skip every journey outside a visible span.
function traction(distance: number, rate: number, target: number) {
  const speed = Math.min(target, Math.sqrt(distance*rate))
  const rise = speed/rate, run = 0.5*rise*speed
  const duration = distance/speed + rise
  function at(t: number) {
    if (t<=0) return 0
    if (t>=duration) return distance
    if (t<rise) return 0.5*rate*t*t
    if (duration-t<rise) return distance - 0.5*rate*(duration-t)**2
    return run+(t-rise)*speed
  }
  function when(x: number) {
    if (x<run) return Math.sqrt(Math.max(0,2*x/rate))
    if (distance-x<run) return duration-Math.sqrt(Math.max(0,2*(distance-x)/rate))
    return rise+(x-run)/speed
  }
  return { at, when, duration, rise, speed }
}

function survey(line: Pick<Route,'profile'|'length'>) {
  const { profile, length } = line
  const last = profile.length-1, step = length/last
  const measure = new Float64Array(last+1)
  for (let j=1;j<=last;j++)
    measure[j]=measure[j-1]+Math.hypot(step,profile[j]-profile[j-1])
  const extent = measure[last]
  function arc(x: number) {
    if (x<=0) return x
    if (x>=length) return extent+x-length
    const d = x/step, j = Math.min(last-1,Math.floor(d))
    return measure[j]+(d-j)*(measure[j+1]-measure[j])
  }
  function horizontal(d: number) {
    if (d<=0) return d
    if (d>=extent) return length+d-extent
    let a=0, b=last
    while(a+1<b) {
      const j=(a+b)>>>1
      if (measure[j]<=d) a=j
      else b=j
    }
    return step*(a+(d-measure[a])/(measure[a+1]-measure[a]))
  }
  function y(x: number) {
    if(x<=0) return profile[0]
    if(x>=length) return profile[last]
    const d=x/step, j=Math.min(last-1,Math.floor(d))
    return profile[j]+(d-j)*(profile[j+1]-profile[j])
  }
  // Use the chord between actual contact stations, rather than giving
  // the vehicle an abrupt pitch change as its centre crosses a joint.
  function seat(d: number, rear: number, front: number, offset = 0) {
    const x=horizontal(d), a=horizontal(d+rear), b=horizontal(d+front)
    const lo=y(a), slope=(y(b)-lo)/(b-a)
    return { x, y: lo+(x-a)*slope+offset, slope }
  }
  return { arc, horizontal, y, extent, seat }
}
type Grade = ReturnType<typeof survey>

function lanePlan(line: Route, grade: Grade, side: number, lane: number, seed: number) {
  const mode = line.mode, narrow = mode===3
  const n = narrow ? 2 : 4
  const direction = Math.sign(side)
  const origin = direction>0 ? 0 : 1, end = 1-origin
  const high = [line.profile[0],line.profile.at(-1)!]
  const rise = high.map((y,j)=>y-line.level[j])
  // The fully laden stroke is limited by lift acceleration and speed.
  const travel = rise.map(h=>Math.max(3.25,Math.sqrt(6*Math.abs(h)/2.6),1.5*Math.abs(h)/16))
  const inner = Math.abs(side)<6
  const speed = (narrow ? 15.9 : inner ? 32.4 : 24.5) + (seed%31)*0.093
  const road = traction(grade.extent-2*liftX,narrow ? 1.54 : inner ? 2.19 : 1.71,speed)
  const clear = road.when(9.614)+0.31
  // Both platforms use the same headway. A short shaft waits at the
  // receiving end instead of launching two vehicles into a long stroke.
  const cycle = Math.max(...travel)*2 + incoming + roadDwell + clear + 0.71
  const offset = cycle*wrap(seed*0.141817+lane*0.236067,1)
  const before = incoming+travel[origin]+roadDwell
  const after = incoming+travel[end]+roadDwell
  const out = line.purpose===5 || line.purpose===6 || narrow
  const mix = narrow ? [pickup,workshop,pickup,5,pickup,workshop,4] :
    out ? (inner ? [pickup,4,pickup,0,3] : [workshop,5,2,pickup,workshop]) :
    line.purpose===7 ? (inner ? [4,0,3,4,2] : [2,workshop,5,2,5]) :
    inner ? [0,4,0,3,4,0] : [3,2,5,4,3,5,2]
  function kind(i: number) {
    // Vehicle identity remains stable on both platforms and the viaduct.
    const value = Math.imul(i+seed,1664525)+1013904223
    return mix[wrap(value^(value>>>13),mix.length)]
  }

  function platform(at: number, time: number, period=cycle, phase=offset): Run {
    const h=rise[at], duration=travel[at]
    let progress: number
    if(at===origin) {
      const t=wrap(time-phase,period)
      progress=smooth((t-clear)/duration)-smooth((t-period+duration+roadDwell)/duration)
    } else {
      const t=wrap(time-phase-road.duration,period)
      progress=smooth((t-roadDwell)/duration)-smooth((t-roadDwell-duration-incoming)/duration)
    }
    const pose=bayPose(mode,at===0 ? lane : n-1-lane,h,progress)
    return {
      model:platen+mode-1, x:at ? line.length-pose.x : pose.x,
      y:high[at]+pose.y, z:at ? -pose.z : pose.z, facing:at ? -1 : 1,
      slope:0,wheel:0,brake:0,number:at,
    }
  }

  function vehicle(i: number, age: number, model=kind(i)): Run {
    const number=wrap(i+seed,4096)
    const common={model,z:side,facing:direction,number}
    if(age<0||age>road.duration) {
      // Reverse time at the far terminal so the vehicle stays attached
      // to its platen until it reaches the lower sill and settles.
      const depart=age<0, at=depart ? origin : end
      const t=depart ? -age : age-road.duration
      const stroke=travel[at]
      const progress=smooth((t-roadDwell)/stroke)
      const u=clamp((t-roadDwell-stroke-streetDwell)/streetSeconds)
      const roll=lowerRun*u*u
      const x=liftX-roll
      return {
        ...common, x:at ? line.length-x : x, y:high[at]-rise[at]*progress, slope:0,
        airSpeed:mouthSpeed*u,
        wheel:depart ? lowerRun-roll : lowerRun+grade.extent-2*liftX+roll,
        brake:depart || !u ? 1 : 0,
      }
    }
    const distance=road.at(age)
    const d=liftX+distance
    const wheels=model>=pickup ? campAxles[model-pickup] : axles[model]
    const base=grade.seat(direction>0 ? d : grade.extent-d,
      wheels[0]*direction,wheels.at(-1)!*direction)
    // A tandem rocker shares its travel between the leading and trailing
    // axle. Centre the suspension stroke through a crest or dip so the
    // third tyre never takes a whole break of grade by itself.
    if (wheels.length===3) {
      const u=direction*wheels[1]/Math.hypot(1,base.slope)
      base.y+=(grade.y(base.x+u)-base.y-base.slope*u)*0.5
    }
    const airSpeed = road.speed * Math.min(1, age/road.rise, (road.duration-age)/road.rise)
    return { ...common,...base,wheel:lowerRun+distance,airSpeed,brake:age>=road.duration-road.rise ? 1 : 0 }
  }

  function sample(time: number, first: number, last: number, emit: (p: Run)=>void) {
    if(first<0) emit(platform(0,time))
    if(last>line.length) emit(platform(1,time))
    const from=direction>0 ? first : line.length-last
    const to=direction>0 ? last : line.length-first
    const t0=from<=liftX ? -before : road.when((direction>0 ? grade.arc(from) :
      grade.extent-grade.arc(line.length-from))-liftX)
    const t1=to>=line.length-liftX ? road.duration+after : road.when((direction>0 ? grade.arc(to) :
      grade.extent-grade.arc(line.length-to))-liftX)
    const t=time-offset
    for(let j=Math.ceil((t-t1)/cycle), end=Math.floor((t-t0)/cycle);j<=end;j++)
      emit(vehicle(j,t-j*cycle))
  }
  return { side, direction, origin, end, clear, travel, cycle, offset, before, after, road, mix,
    platform, vehicle, sample }
}

function trainPlan(grade: Grade, s: number, seed: number, express=false) {
  const first=express ? portStop : centerStop
  const last=grade.extent-(express ? shieldHalf : centerStop)
  const level=express ? 0 : -14
  const wait=express ? 24.8 : 17.8+(seed%7)*0.33
  const motion=traction(last-first,1.23,express ? 47 : 43.8)
  const duration=motion.duration+wait
  const cycle=2*duration
  // The first express is at its public stop at clock zero. The other
  // train is returning from the screened turnback, already visible.
  // The phase difference beyond half a cycle is shorter than a dwell,
  // so whenever both trains move they are running in opposite directions.
  const offset=express ? (s>0 ? 0 : -duration-wait*.5-10.9) :
    cycle*wrap(seed*0.31237+(s>0 ? 0.046 : 0.503),1)
  function center(time: number) {
    const t=wrap(time-offset,cycle)
    // The rear cab becomes the lead cab. No turning, lane swapping or
    // vanishing train at the end of a metro service.
    return first+motion.at((t>duration ? cycle-t : t)-wait*0.5)
  }
  function sample(time: number, first: number, last: number, emit: (p: Run)=>void,
    suspension?: (p: Run)=>void) {
    const d=center(time)
    if(d<grade.arc(first)-45||d>grade.arc(last)+45) return
    const lead=wrap(time-offset,cycle)<duration ? 1 : -1
    for (let i=0;i<4;i++) {
      const facing=i===0 ? -1 : 1
      const station=d+(i-1.5)*pitch
      const base=grade.seat(station,-11,11,level)
      emit({ ...base,model:i===0||i===3 ? cab : saloon, z:s*8, facing,
        wheel:0,brake:facing===lead ? 0 : 1,number:i })
      // The carriage follows the chord between its couplers. Its two
      // bogies independently pivot on the grade under their own axles.
      if (suspension) for (let hand=-1;hand<=1;hand+=2)
        suspension({ ...grade.seat(station+hand*kingpin,-halfAxles,halfAxles,level),
          model:truck,z:s*8,facing:1,wheel:0,brake:0,number:i })
    }
  }
  return {s,center,cycle,duration,offset,wait,level,first,last,sample}
}

/** Station X is relative to the mouth, so the first 156 m lie inside
 * the existing arrivals building. The outlying 128 m are covered. The
 * full 88 m train changes ends with 20 m clear at each end of the hood. */
export function portService(line:PortRail) {
  const grade=survey({length:line.length,profile:[line.y,line.y]})
  const trains=[trainPlan(grade,1,0,true),trainPlan(grade,-1,0,true)]
  return {line,grade,trains,lanes:[] as ReturnType<typeof lanePlan>[]}
}

export function timetable(line: Route, index: number) {
  const grade=survey(line)
  const seed=(line.from*71+line.to*197+index*19+223)%32749
  const lanes=(line.mode===3 ? spur : trunk).map((z,i)=>lanePlan(line,grade,z,i,seed+251*i))
  const trains=line.mode===2 && line.length>2*centerStop ?
    [trainPlan(grade,1,seed),trainPlan(grade,-1,seed)] : []
  function sample(time: number, first: number, last: number, emit: (p: Run)=>void) {
    for(const lane of lanes) lane.sample(time,first,last,emit)
    for(const train of trains) train.sample(time,first,last,emit)
  }
  return {line,grade,lanes,trains,sample}
}

// Glazed vehicles are uploaded nose along local +Z. Mechanical trucks
// and platforms retain their +X drawings. Both map onto the same grade.
export function orient(data: Float32Array, at: number, line: Alignment, p: Run) {
  const {dx,dz}=line
  const r=p.facing, v=p.slope, inv=1/Math.hypot(1,v)
  const c=dx*inv, s=dz*inv
  if (p.model<platen) {
    data[at]=dz*r; data[at+1]=0; data[at+2]=-dx*r
    data[at+8]=c*r; data[at+9]=v*inv*r; data[at+10]=s*r
  } else {
    data[at]=c*r; data[at+1]=v*inv*r; data[at+2]=s*r
    data[at+8]=-dz*r; data[at+9]=0; data[at+10]=dx*r
  }
  data[at+3]=0
  data[at+4]=-c*v; data[at+5]=inv; data[at+6]=-s*v; data[at+7]=0
  data[at+11]=0
  data[at+12]=line.x+p.x*dx-p.z*dz
  data[at+13]=p.y
  data[at+14]=line.z+p.x*dz+p.z*dx
  data[at+15]=1
}
