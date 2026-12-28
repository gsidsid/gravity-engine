import { Inlay, type Plan, octagon } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import { type Yard, sides } from '../../urban/admiralty/works'
import type { stone } from '../../urban/admiralty/apron/landings'
import { tau } from '../../vessel/geometry'
import { setLine } from '../letterpress/measure.ts'
import { stormRails, meltCollectors, blastJaws } from './platingFrames'

type Palette = ReturnType<typeof stone> & { bone:number, rubber:number }

// Coordinates are local to the skid datum. The only face beneath a tyre
// is the inlay itself, including the floor of each flush tie-down socket.
function jig(d:Yard,side:number,p:Palette){
  const x=196*side,z=356
  const plate=new Inlay(octagon(x,z,118,118,0),p.field)
  function bar(u:number,v:number,w:number,h:number,colour:number,kind=finish.paint,cut=0){
    plate.cut(octagon(x+u,z+v,w*.5,h*.5,cut),colour,kind)
  }
  function run(a:number,b:number,c:number,e:number,width:number,colour:number,kind=finish.paint){
    plate.stroke([x+a,z+b],[x+c,z+e],width,colour,kind)
  }
  function socket(u:number,v:number,across:boolean){
    const plug=(a:number,b:number,w:number,h:number,c:number,m:number,k=0)=>
      across?bar(u+b,v+a,h,w,c,m,k):bar(u+a,v+b,w,h,c,m,k)
    plug(0,0,7.4,15.4,p.rubber,finish.drainage,1.8)
    plug(0,0,5.9,13.4,p.plate,finish.machined,1.2)
    plug(0,0,3.5,9.8,p.rubber,finish.mooring)
    if(d.mid)for(const s of sides)plug(0,s*5.81,3.7,.83,p.foot,finish.extrusion)
    if(d.fine)for(let i=-2;i<=2;i++)plug(0,i*1.83,3.5,.73,p.plate,finish.machined)
  }
  return {d,p,x,z,plate,bar,run,socket,first:side<0}
}
export type Jig = ReturnType<typeof jig>

// The stamped end piece faces the same way as the approach stencil.
// No mirrored text. U1 has a single wide lock, U2 has two narrow ones.
function index({p,bar,plate,x,z:origin,first,d}:Jig){
  const z=87
  bar(0,z,44,26,p.rubber,finish.drainage,5)
  bar(0,z,41,23,p.bed,finish.thermal,4)
  for(const s of sides){
    bar(s*18,z,1.56,first?12:4.6,p.gold)
    if(!first)bar(s*18,z+6.2,1.56,4.6,p.gold)
  }
  // Inlay clips convex masks. Cut the registered lid triangles directly
  // out of the receiver, keeping thermal stock right up to the ink edge.
  const {sorts,scale,baseline}=setLine('flight',first?'U1':'U2',29.2,18.17,true)
  for(const {x:offset,form:[,xy,,lid]} of sorts){
    const path:Plan[]=[]
    for(let i=0;i<xy.length;i+=2)
      path.push([x+(offset+xy[i])*scale,origin+z-baseline-xy[i+1]*scale])
    for(let i=0;i<lid.length;i+=3)
      plate.cut([path[lid[i]],path[lid[i+1]],path[lid[i+2]]],p.bone,finish.paint)
  }
  if(d.mid)for(const s of sides)bar(0,z+s*10.1,32,.55,p.plate,finish.machined)
}

function guidance(j:Jig){
  const {bar,d,p,run,first}=j
  // The nose line enters the carrier road. The opposite end continues
  // the two rails at the exact approach spacing through to the catches.
  bar(0,-89,16,58,p.road,finish.carrier)
  bar(0,-89,2.64,58,p.gold)
  if(d.mid)bar(0,-67,9.44,.84,p.plate,finish.machined)
  for(const s of sides){
    bar(27*s,91,4,54,p.rubber,finish.edge)
    bar(27*s,93,3.31,50,p.bone)
    run(0,-98,13*s,-85,3.02,p.bone)
    run(0,-86,10*s,-76,2.25,p.gold)
    bar(s*105,0,26,2.423,p.gold)
    if(d.mid){
      bar(31.2*s,91,1.56,43,p.rubber,finish.drainage)
      for(let i=0;i<4;i++)bar(35*s,75+i*9,5.7,1.38,i===0?p.gold:p.bone)
    }
    // Asymmetric coupling stations at the far end. Separate the double
    // lock into two replaceable cartridges in the freight stand.
    for(const k of first?[0]:[-1,1]){
      const u=s*(43+9*k),w=first?27.5:14
      bar(u,-94,w,19,p.rubber,finish.edge,3.3)
      bar(u,-94,w-2,16,p.plate,finish.machined,2)
      bar(u,-91,w-4,3.1,p.bone)
      bar(u,-97,w-6,5,p.bed,finish.mooring)
      if(d.fine)for(let i=-2;i<=2;i++)bar(u+i*(w-8)*.198,-97,.55,4.4,p.foot,finish.machined)
    }
  }
  index(j)
}

// The guide batch records only LOD 0, then runs over all three stands.
// Keep each cartridge, its centre and chase phase invariant with range.
function prisms({x,z,p,d,bar,first}:Jig){
  const n=d.ice?48:d.dry?24:32
  const r=112/Math.cos(Math.PI/n)+.675
  for(let i=0;i<n;i++){
    const q=i%(n/4),end=q===n/4-1,key=q===0||end
    const at=(q===0?.122:end?.574:.339)+.1495
    const a=tau*i/n,b=tau*(i+1)/n
    const u=r*(Math.sin(a)*(1-at)+Math.sin(b)*at)
    const v=r*(Math.cos(a)*(1-at)+Math.cos(b)*at)
    const colour=key?0xffe9ba:p.lens
    const size=key?6.2:d.ice?3.24:3.69
    const w=Math.abs(u)>Math.abs(v)?1.45:size,h=w===size?1.45:size
    bar(u,v,w+1.63,h+1.63,p.rubber,finish.edge)
    if(d.mid)bar(u,v,w+.91,h+.91,p.plate,finish.machined)
    bar(u,v,w,h,colour,finish.optic)
    d.g.lamp([x+u,.03,z+v],colour,key?4.36:3.04,3+(first?(i+1)/n:1-i/n))
  }
}

/** Render the whole service frame. Return the exact removed contour to
 * the guidance inlay, so neither a second face nor a gap lies beneath it. */
export function plating(d:Yard,side:number,p:Palette):Plan[]{
  const j=jig(d,side,p),{plate,bar,x,z}=j
  const a=d.dry?61:d.ice?48:52,b=d.dry?52:d.ice?60:58,c=d.dry||d.ice?10:12
  const core=octagon(x,z,a,b,c)
  bar(0,0,230,230,p.rubber,finish.edge,35)
  bar(0,0,226,226,p.plate,finish.nonslip,34)
  for(const s of sides)for(const k of sides){
    bar(s*100,k*100,30,30,p.road,finish.refractory,6)
    bar(s*100,k*100,18,18,p.plate,finish.machined,3)
    bar(s*100,k*100,9,9,p.bed,finish.mooring,1.5)
    if(d.mid)for(const u of sides)bar(s*100+u*6,k*100,1.12,8.5,p.foot,finish.extrusion)
  }
  if(d.dry)blastJaws(j)
  else if(d.ice)meltCollectors(j)
  else stormRails(j)
  // The expansion gap closes at the four machined corners. Interrupt
  // the paint on each axis for a service coupler or a nose mark.
  bar(0,0,2*a+12,2*b+12,p.rubber,finish.drainage,c+3.5)
  bar(0,0,2*a+9,2*b+9,p.bone,finish.paint,c+2.5)
  bar(0,0,2*a+3,2*b+3,p.plate,finish.extrusion,c+1)
  for(const k of sides){
    bar(0,k*(b+3),35,6,p.road,finish.carrier)
    bar(k*(a+3),0,6,22,p.band,finish.refractory)
    bar(k*(a+3),0,6,3.16,p.gold)
  }
  guidance(j)
  prisms(j)
  plate.cut(core,null)
  plate.render(d.g)
  return core
}
