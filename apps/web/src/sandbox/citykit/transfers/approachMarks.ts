import type { Coating, V } from '../../vessel/geometry'
import { type Yard, front } from '../../urban/admiralty/works'
import { weld } from '../fabric/armour'
import { frost } from './finishes'

type Plate = [x:number,y:number][]
// Waterjet-cut positive shapes. Channels between neighbouring plates
// remain open all the way to the darker enamel behind the face.
const symbols: Plate[][] = [
  // P1. A landing gate over a pair of parallel buried tracks.
  [[[-5,2],[-2,5],[2,5],[5,2]], [[-5,1],[-2,1],[-2,-2],[-5,-5]],
    [[5,1],[2,1],[2,-2],[5,-5]], [[-.85,1],[.85,1],[.85,-5],[-.85,-5]]],
  // Flight school. The swept wings are separated from the instrument spine.
  [[[-.93,4.07],[0,5],[.93,4.07],[.93,-3.64],[0,-4.57],[-.93,-3.64]],
    [[-5,-1.82],[-1.7,1.48],[-1.7,-1.26],[-5,-4.56]],
    [[5,-1.82],[1.7,1.48],[1.7,-1.26],[5,-4.56]]],
  // Medical. Four alignment jaws around the isolated diagnostic sample.
  [[[-1.32,5],[1.32,5],[1.32,3.12],[0,1.8],[-1.32,3.12]],
    [[-1.32,-5],[1.32,-5],[1.32,-3.12],[0,-1.8],[-1.32,-3.12]],
    [[-5,-1.32],[-5,1.32],[-3.12,1.32],[-1.8,0],[-3.12,-1.32]],
    [[5,-1.32],[5,1.32],[3.12,1.32],[1.8,0],[3.12,-1.32]],
    [[-1,0],[0,1],[1,0],[0,-1]]],
  // Winter gardens. Tiered roof trays with the split wind screen above.
  [[[-5,-3],[5,-3],[3,-5],[-3,-5]],[[-4.2,-.25],[4.2,-.25],[2.3,-2.15],[-2.3,-2.15]],
    [[-.46,.57],[-3.83,3.94],[-3.83,5],[-.46,5]],
    [[.46,.57],[3.83,3.94],[3.83,5],[.46,5]]],
  // Civic exchange. Two streets meeting at a chamfered square.
  [[[-5,-2],[-2,-5],[1.4,-5],[-5,1.4]], [[5,2],[2,5],[-1.4,5],[5,-1.4]],
    [[-5,2.62],[-2.62,5],[-5,5]], [[5,-2.62],[2.62,-5],[5,-5]],
    [[-2,0],[0,2],[2,0],[0,-2]]],
  // Extraction. The skip hangs between the inclines of an open pit.
  [[[-5,2.6],[-2.5,2.6],[-2.5,-3.45],[-5,-.95]],
    [[5,2.6],[2.5,2.6],[2.5,-3.45],[5,-.95]],
    [[-1.58,5],[1.58,5],[1.58,-3.42],[0,-5],[-1.58,-3.42]]],
  // Co-operative. A packed cluster of three keys with common flats.
  [[[-2.04,2.96],[0,5],[2.04,2.96],[2.04,.91],[-2.04,.91]],
    [[-4.61,-2.11],[-2.45,.05],[-.43,.05],[-.43,-4.5],[-2.22,-4.5]],
    [[4.61,-2.11],[2.45,.05],[.43,.05],[.43,-4.5],[2.22,-4.5]]],
  // Mill. Replaceable dies above and below the hot billet.
  [[[-5,5],[5,5],[1.81,1.81],[-1.81,1.81]],
    [[-5,-5],[5,-5],[1.81,-1.81],[-1.81,-1.81]],
    [[-5,.95],[5,.95],[5,-.95],[-5,-.95]]],
]

export const cityCode = (d:Yard) => d.ice ? 'FST' : d.dry ? 'COP' : 'RNG'

// The entire stroke returns into the host by a few millimetres. Each
// blank is convex. Compute the winding before cutting the side walls so
// mirrored shapes retain the same physical front and correct edge normals.
function punch(d:Yard, plate:Plate, x:number,y:number,z:number, scale:number, paint:Coating) {
  const lip = Math.min(.29, .031 * scale)
  const face=plate.map(([a,b]):V => [x+a*scale/10,y+b*scale/10,z+lip])
  const area=plate.reduce((n,[a,b],i)=>{
    const [p,q]=plate[(i+1)%plate.length]
    return n+a*q-b*p
  },0)
  if (area<0) face.reverse()
  d.t.face(face,paint,front)
  const back=([u,v]:V):V=>[u,v,z-lip*.41]
  for(let j=0;j<face.length;j++) {
    const a=face[j],b=face[(j+1)%face.length]
    d.t.face([a,b,back(b),back(a)],weld,[b[1]-a[1],a[0]-b[0],0])
  }
}

export function district(d:Yard,k:number,x:number,y:number,z:number,h:number,paint=frost) {
  for (const plate of symbols[k]??symbols[4]) punch(d,plate,x,y,z,h,paint)
}

// Three separate plates leave a dark break across the stem and keep a
// readable head at low detail. Rotation 0 is down, 1 faces the right.
export function arrow(d:Yard,x:number,y:number,z:number,h:number,turn:number,paint=frost) {
  const plates: Plate[] = [
    [[-1,5],[1,5],[1,-1.05],[0,-2.05],[-1,-1.05]],
    [[-5,0],[-5,2.12],[-.39,-2.49],[-.39,-4.61]],
    [[5,0],[5,2.12],[.39,-2.49],[.39,-4.61]],
  ]
  const c=[1,0,-1,0][turn],s=[0,1,0,-1][turn]
  for(const p of plates) punch(d,p.map(([u,v])=>[u*c-v*s,v*c+u*s]),x,y,z,h,paint)
}

// The express has one fixed line identifier. The open joints in both
// letters keep the cut-out centre of P attached to a reusable stencil.
const express: Plate[] = [
  [[-5,-5],[-3.08,-5],[-3.08,5],[-5,5]],
  [[-2.78,5],[-.17,5],[1.72,3.11],[-2.78,3.11]],
  [[.11,2.81],[1.993,2.81],[1.993,.35],[.11,.35]],
  [[-2.78,.051],[1.72,.051],[-.17,-1.839],[-2.78,-1.839]],
  [[3.267,5],[5.153,5],[5.153,-5],[3.267,-5]],
  [[2.964,4.929],[2.964,3.83],[1.865,3.83]],
]
export function lineOne(d:Yard,x:number,y:number,z:number,h:number,paint=frost) {
  for(const plate of express) punch(d,plate,x,y,z,h,paint)
}
