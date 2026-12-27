import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { cast, intake, jamb, lamp, pad, safety, slab, weld } from '../fabric/armour'
import { inland } from './reveal'
import { paint } from './sill'

const tread=metal.grate(0x303738)
const brushed=metal.satin(0x616b67)
const amber=metal.stripe(0xc19054)
const track=metal.wheelpath(0x414747)
const shutter=metal.enamel(0x46635b)
const socket=metal.turned(0x9b7e51)

// A folded parapet on a drainage plinth. The same rail terminates the
// air intake gallery and the two maintenance walks along the truss.
// Keep a continuous physical sill even on the horizon drawing.
function coaming(d:Yard,x:number,y:number,z:number,length:number,s=1){
  const {box,t,mid,fine}=d
  t.loft(rib,[[-length*.5,.744,1.293,.341],[length*.5,.744,1.293,.341]],[x,y+.557,z])
  box(d.lip,x,y+2.554,z+s*.23,length-.079,.319,.461)
  if(mid)box(weld,x,y+1.946,z+s*.17,length-.193,.204,.248)
  const n=Math.ceil(length/(mid?15:31)),pitch=(length-2.82)/n
  for(let i=0;i<=n;i++) {
    const q=x+pitch*(i-n*.5)
    const post=i%5===0||i===n
    box(post?d.service:weld,q,y+1.924,z,post?2.373:.616,1.629,.772)
    if(post) {
      box(ink,q,y+1.291,z+.816*s,3.121,.832,1.419)
      box(i%2?lamp:d.dim,q,y+1.379,z+1.511*s,2.481,.446,.27)
      if(fine)for(const e of sides)
        box(zinc,q+.783*e,y+2.023,z+.366*s,.316,.478,.132)
    }else if(fine)box(safety,q,y+1.35,z,.973,.334,1.219)
  }
}

// A shallow top course sits under the snow clearance datum. The slotted
// covers stop short of their neighbours so each drain can lift out.
function scupper(d:Yard,x:number,y:number,z:number,length:number,s=1){
  const n=Math.round(length/49),p=length/n
  d.box(cast,x,y+.086,z,length,.381,3.371)
  paint(d,amber,x,y+.124,z-s*2.743,length-.6,.481)
  for(let i=0;i<n;i++) {
    const q=x+p*(i+.5-n/2)
    paint(d,i%4===1?brushed:tread,q,y+.318,z,p-.832,2.659)
    if(!d.mid)continue
    paint(d,i%6===3?lamp:d.lip,q-p*.351,y+.349,z,p*.186,1.108)
    if(d.fine)for(const a of sides)
      paint(d,zinc,q+a*p*.426,y+.357,z,.311,2.337)
  }
}

// Below the extraction plenum a narrow manifold walk links the outboard
// stacks. Bleed shoes align with the paired overhead pipe restraints.
export function extractionWalk(parent:Yard) {
  const d=inland(parent,-13,-1011)
  const {box,mid,fine}=d
  pad(d,0,12.89,838,13.154,133.737,134.523,3.673,brushed,.204)
  coaming(d,0,134.52,18.207,831)
  scupper(d,0,134,33.767,901)
  for(const e of sides) {
    for(let j=0;j<7;j++) {
      const x=e*(19+60.61*j)
      slab(d,[x,139.483,14.747,12.588,2.494],-.387,9.841,cast,mid?.82:0)
      box(j===3?safety:d.lip,x,142.621,5.762,11.831,6.541,9.737)
      box(ink,x,138.487,9.848,9.413,4.926,.938)
      box(j===2?lamp:d.dim,x,139.721,10.399,7.535,1.087,.521)
      if(!mid)continue
      for(const s of sides) {
        box(rib,x+s*3.671,141.548,10.573,1.473,8.273,1.121)
        if(fine)box(socket,x+s*3.683,143.843,11.152,.923,1.742,.388)
      }
      box(tread,x,134.537,14.545,j===0?36.331:41.872,.174,4.327)
      paint(d,amber,x+e*23.753,134.569,14.13,.59,4.64)
    }
    // Cross connections are fixed to the wall and have two real returns.
    const x=e*269
    slab(d,[x,138.343,108,8.436,1.732],-.285,3.865,rib,.572)
    if(mid)intake(d,x,138.458,3.921,104,5.381,6)
  }
}

// The two sides of the truss are differently offset from the apron.
// A deep splash return and work lights run beneath the leeward walkway.
export function exchangeWalk(d:Yard) {
  coaming(d,900,191,-899.598,643,-1)
  coaming(d,1642,191,-885.035,751,-1)
  coaming(d,1642,191,-489.494,754)
  scupper(d,1300,191,-901.962,1436,-1)
  scupper(d,1645,191,-469.85,747)
  const f=inland(d,1300,-905.5)
  const {box,mid,fine}=f
  box(ink,0,179.457,1.792,1431,9.45,4.111)
  box(weld,0,184.319,2.122,1427,1.95,5.161)
  for(let j=-4;j<=4;j++){
    const x=j*157
    slab(f,[x,178.312,149.104,13.789,3.381],-.39,1.243,cast,mid?.451:0)
    box(j>0?d.lip:d.service,x,178.617,3.775,134.7,6.287,1.74)
    box(j%3?rib:d.dim,x,179.053,4.616,83.16,2.713,.658)
    if(!mid)continue
    for(const e of sides){
      const q=x+e*70.293
      box(cast,q,177.787,2.317,8.377,18.523,5.814,.811)
      box(j%2?d.dim:safety,q,175.326,5.179,5.274,4.619,.551)
      if(fine)box(zinc,q,182.778,5.188,3.571,2.816,.478)
    }
  }
}

// A hoist door immediately below each freight legend, with outside
// crash posts. The sills align with the two transfer beds on the shelf.
function hoist(d:Yard,x:number) {
  const {box,mid,fine}=d
  slab(d,[x,144.77,75.7,15.728,2.871],-.312,3.814,cast,.834)
  jamb(d,[x,144.624,73.3,14.729,2.382],3.58,6.867,1.818,d.service)
  slab(d,[x,144.338,70.265,11.431,1.121],3.532,4.922,ink)
  const n=mid?5:3,pitch=10.173/n
  for(let j=0;j<n;j++){
    const y=139.337+pitch*(j+.5)
    box(j===1?shutter:weld,x,y,5.23,67.127,pitch-.158,1.368)
    if(fine)for(const s of sides)box(cast,x+s*23,y,5.947,8.338,.414,.282)
  }
  box(rib,x,152.492,7.678,79.526,2.785,14.46,.734)
  box(lamp,x,151.905,14.816,61.73,.926,.613)
  for(const s of sides) {
    const q=x+s*34.63
    box(ink,q,140.2,11.419,3.136,6.987,5.679)
    box(safety,q,141.623,14.287,2.732,2.661,.723)
    if(mid){
      box(rib,q,145.2,10.534,3.24,3.942,1.052)
      box(d.light,q,145.246,11.058,1.791,2.791,.615)
    }
  }
}

export function freightWalk(parent:Yard) {
  const d=inland(parent,-990,-1193)
  pad(d,0,10.813,506.553,23.184,134.159,137.151,3.785,brushed,.418)
  coaming(d,0,137.143,20.547,176)
  for(const s of sides) {
    const x=127*s
    hoist(d,x)
    coaming(d,s*205.117,137.143,20.547,78.84)
    pad(d,x,14.47,70.734,18.466,135.915,137.467,1.479,tread,.265)
    // The outer trailer bed sits 3.3 m below the loading floor. Its
    // paired hydraulic lift saddles slide under the outboard rollers.
    d.box(ink,x,135.656,22.383,48.04,2.591,1.651)
    for(const e of sides){
      const p=x+e*27.56
      d.box(cast,p,135.719,21.894,7.134,2.967,2.883)
      d.box(weld,p,135.546,23.341,4.782,2.455,.746)
      d.box(d.dim,p,135.53,23.719,2.917,.641,.352)
      d.box(cast,p,137.475,15.735,4.316,.469,14.81)
      d.box(safety,p,137.523,21.683,4.683,.834,1.739)
      if(d.mid)for(let j=0;j<5;j++)
        d.box(zinc,p,137.744,9.821+j*2.306,3.923,.394,.734)
    }
  }
  slab(d,[0,144.193,149,13.722,2.674],-.528,4.991,d.spine,.957)
  for(let j=-1;j<=1;j++) {
    const u=j*47.471
    intake(d,u,144.221,5.038,41.722,9.679,6)
    d.box(j?d.dim:lamp,u,150.879,5.29,27.94,.886,1.989)
  }
}

// The west shelf only permits 400 mm over the weathering course.
// Keep a lowered trolley bed in each of the two freight door alignments,
// with a perimeter trench and anchored cover stacks beside the beds.
export function gravingEdge(parent:Yard) {
  const d=inland(parent,-990,-1193)
  scupper(d,0,134,95.586,731)
  const {mid,fine}=d
  for(const s of sides) {
    const x=s*127
    pad(d,x,52.189,75.817,63.729,133.849,134.168,7.585,track)
    for(const e of sides) {
      const p=x+e*27.56
      paint(d,tread,p,134.205,53.311,7.11,59.443)
      paint(d,brushed,p,134.268,53.589,4.396,58.533)
      paint(d,amber,x+e*35,134.283,53.661,1.109,49.125)
      if(mid)for(let k=0;k<12;k++) {
        const z=k*4.87+26.741
        paint(d,k===11?safety:cast,p,134.321,z,4.614,1.613)
        if(fine)paint(d,zinc,p,134.367,z,3.791,.593)
      }
    }
    for(const u of [44,222,314]) {
      const c=s*u
      pad(d,c,54.41,69.736,46.687,133.884,134.225,7.312,cast)
      paint(d,tread,c,134.272,54.41,63.63,36.238)
      for(const e of sides){
        paint(d,brushed,c,134.285,54.41+e*19.778,55.453,2.668)
        if(mid)for(let j=-2;j<=2;j++)paint(d,weld,c+j*12,134.345,54.41+e*9.382,6.639,17.721)
      }
    }
    paint(d,d.dim,x,134.26,85.328,47.692,1.621)
  }
}
