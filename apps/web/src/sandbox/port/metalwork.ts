// Shop drawings use metres. A return on an extrusion follows the outline
// of the opening all the way round, including the hidden faces. Keeping a
// common cross-section makes a seal, the die and the lens fit each other.
import { X,Y,Z, add, mul, sub, unit, dot, cross, along, type Coating,type V,type Shell } from '../vessel/geometry'

export const metal = {
  ceramic: (rgb=0xc4c8c3):Coating=>[rgb,.373,64],
  satin: (rgb=0x919899):Coating=>[rgb,.273,65],
  turned: (rgb=0xb5b5af):Coating=>[rgb,.186,66],
  elastic: (rgb=0x1b2024):Coating=>[rgb,.821,67],
  carbon: (rgb=0x373e42):Coating=>[rgb,.527,68],
  amber: (rgb=0xdc7626):Coating=>[rgb,.384,69],
  optic: (rgb=0xffe1ac):Coating=>[rgb,.086,70],
  glass: (rgb=0x16242c):Coating=>[rgb,.096,71],
  enamel: (rgb=0x748993):Coating=>[rgb,.294,72],
  cord: (rgb=0x232626):Coating=>[rgb,.642,73],
  clear: (rgb=0x3d6778):Coating=>[rgb,.039,75],
  grit: (rgb=0x60615e):Coating=>[rgb,.79,74],
  // PortFace 76–79 are the last four substrate numbers before the sign atlas.
  asphalt: (rgb=0x363d40):Coating=>[rgb,.801,76],
  wheelpath: (rgb=0x3c4246):Coating=>[rgb,.593,76],
  stripe: (rgb=0xd8ceb0):Coating=>[rgb,.487,77],
  footway: (rgb=0x909182):Coating=>[rgb,.728,78],
  tactile: (rgb=0xb29d66):Coating=>[rgb,.563,79],
  grate: (rgb=0x353a3c):Coating=>[rgb,.361,79],
}
export type Lip = [depth:number,width:number,height:number,radius:number,finish?:Coating,offsetX?:number,offsetY?:number]
const length=(a:V)=>Math.hypot(...a)
const phase=Math.PI*.5
function ring([z,w,h,r,,dx=0,dy=0]:Lip,c:V,steps:number){
  if(r<=0||w<=2*r||h<=2*r||!Number.isFinite(w+h+z+r))throw Error('Section has no straight run')
  const out: {p:V, n:V}[]=[]
  for(let k=0;k<4;k++){
    const x=k===0||k===3?w*.5-r:r-w*.5
    const y=k<2?h*.5-r:r-h*.5
    for(let i=0;i<=steps;i++){
      const phi=(k+i/steps)*phase
      const u=Math.cos(phi),v=Math.sin(phi)
      out.push({p:add(c,[x+dx+r*u,y+dy+r*v,z]),n:[u,v,0]})
    }
  }
  return out
}

/** Sweep a folded or milled profile around a rectangular opening. A return
 * can progress back down into the component. Only the convex end faces of
 * solid castings are capped, so actual holes stay open. */
export function press(g:Shell,stock:Coating,center:V,profile: Lip[],steps=4,closed=false){
  let prev=ring(profile[0],center,steps)
  const count=prev.length
  if(closed)g.face(prev.map(p=>p.p),stock,[0,0,-1])
  for(let j=1;j<profile.length;j++){
    const row=profile[j]
    const next=ring(row,center,steps)
    const m=row[4]??stock
    const dz=row[0]-profile[j-1][0]
    const base=g.pos.length/3
    for(let i=0;i<count;i++){
      const a=prev[i], b=next[i]
      const d=sub(b.p,a.p)
      const n=unit([a.n[0]*dz,a.n[1]*dz,-dot(d,a.n)])
      g.vertex(a.p,n,m)
      g.vertex(b.p,n,m)
      // Looking down +Z the outer ring runs counterclockwise. Babylon
      // consumes clockwise front faces, including the inner wall of a seal.
      const v=base+2*i,w=base+2*((i+1)%count)
      g.idx.push(v,v+1,w+1,v,w+1,w)
    }
    prev=next
  }
  if(closed)g.face(prev.map(p=>p.p),profile.at(-1)?.[4]??stock,Z)
}

// Glazing has its own draw order. A single optical surface avoids
// accumulating tint twice and lets the room cast and receive shadows.
export function lens(g:Shell,at:V,w:number,h:number,r:number,steps=8){
  g.face(ring([0,w,h,r],at,steps).map(k=>k.p),metal.clear(),Z)
}

/** Two-sided stamping with a shoulder and radius on both exposed edges. */
export function milled(g:Shell,m:Coating,at:V,w:number,h:number,d:number,r:number,b:number,steps=4){
  if(!(b>0&&b<r&&b<d*.5))throw Error('Undercut in machined part')
  const q=b*.293
  press(g,m,at,[
    [-d*.5,w-2*b,h-2*b,r-b],
    [-d*.5+q,w-2*q,h-2*q,r-q],
    [-d*.5+b,w,h,r],
    [d*.5-b,w,h,r],
    [d*.5-q,w-2*q,h-2*q,r-q],
    [d*.5,w-2*b,h-2*b,r-b],
  ],steps,true)
}

/** Captive fastener, dished washer, rounded head and genuinely recessed
 * socket. The axis is +Z out of the part. Diameter is the washer OD. */
export function captive(g:Shell,c:V,diameter:number,depth=true){
  const r=diameter*.5
  const dark=metal.elastic(0x282926),steel=metal.turned(0xbfc1b9)
  g.turn(metal.carbon(0x606364),c,[
    [-.022*r,0],[-.022*r,r],[.097*r,r],[.155*r,.88*r],[.155*r,.48*r],
  ],depth?16:10,[Z,X,Y])
  if(!depth){
    g.turn(steel,c,[[.14*r,.66*r],[.45*r,.59*r],[.45*r,0]],6,[Z,X,Y],0,Math.PI*2,true)
    return
  }
  g.turn(steel,c,[[.13*r,.711*r],[.41*r,.711*r],[.497*r,.63*r],[.497*r,.411*r]],18,[Z,X,Y])
  g.turn(steel,c,[[.497*r,.473*r],[.497*r,.302*r],[.394*r,.266*r],[.279*r,.266*r]],6,[Z,X,Y],0,Math.PI*2,true)
  g.turn(dark,c,[[.28*r,.271*r],[.28*r,0]],6,[Z,X,Y])
}

type Station={ p: V; tangent: V }
/** Filleted centreline. Each corner shares tangent planes with both straight
 * runs. Reject routes too short for the specified minimum bend radius. */
export function route(points:V[],bend:number,steps=7){
  if(points.length<2||bend<=0||steps<2)throw Error('Incomplete route')
  const run=(i:number)=>unit(sub(points[i+1],points[i]))
  const result:Station[]=[{p:points[0],tangent:run(0)}]
  let trim=0
  for(let i=1;i<points.length;i++){
    const p=points[i], a=run(i-1), span=length(sub(p,points[i-1]))
    if(span<=trim+.00001)throw Error('Tube backtracks through an elbow')
    if(i===points.length-1){result.push({p,tangent:a});break}
    const b=run(i),angle=Math.acos(Math.max(-1,Math.min(1,dot(a,b))))
    if(angle<.001){trim=0;continue}
    const inset=bend*Math.tan(angle*.5)
    if(inset+trim>=span-.00001)throw Error('Insufficient clearance for bend')
    trim=inset
    const radial=unit(sub(b,mul(a,dot(a,b))))
    const start=add(p,mul(a,-inset)),n=Math.max(2,Math.ceil(steps*angle/phase))
    for(let j=0;j<=n;j++){
      const sin=Math.sin(angle*j/n),cos=Math.cos(angle*j/n)
      result.push({
        p:add(start,add(mul(a,bend*sin),mul(radial,bend*(1-cos)))),
        tangent:add(mul(a,cos),mul(radial,sin)),
      })
    }
  }
  return result
}

/** A continuous sweep, parallel-transported through changes of plane.
 * End caps sit inside fittings. No intersecting cylinders at the elbow. */
export function formedTube(g:Shell,m:Coating,points:V[],radius:number,bend:number,sides=16){
  if(bend<=radius||sides<6)throw Error('Folded tube')
  const path=route(points,bend,Math.max(4,Math.ceil(sides*.44)))
  let side=along(points[0],points[1])[1]
  let last=path[0].tangent
  for(const [j,{p,tangent}] of path.entries()){
    const mid=add(tangent,last)
    side=unit(sub(side,mul(mid,2*dot(side,mid)/dot(mid,mid))))
    last=tangent
    const up=cross(tangent,side)
    const base=g.pos.length/3
    for(let i=0;i<sides;i++){
      const a=4*phase*i/sides,n=add(mul(side,Math.cos(a)),mul(up,Math.sin(a)))
      g.vertex(add(p,mul(n,radius)),n,m)
      if(j){
        const v=base+i,w=base+(i+1)%sides
        g.idx.push(v-sides,v,w,v-sides,w,w-sides)
      }
    }
  }
}

/** Standard compression coupling. Origin is on the barrel centreline. */
export function gland(g:Shell,c:V,axis:V,r:number,sides=20){
  const basis=along(c,add(c,axis))
  g.turn(metal.satin(),c,[
    [-1.061*r,.967*r],[-1.061*r,1.19*r],[-.869*r,1.283*r],[-.559*r,1.283*r],
    [-.505*r,1.124*r],[.505*r,1.124*r],[.559*r,1.283*r],[.869*r,1.283*r],[1.061*r,1.19*r],[1.061*r,.967*r],
  ],sides,basis)
  g.turn(metal.elastic(),c,[[-.496*r,1.18*r],[.496*r,1.18*r]],sides,basis)
  g.turn(metal.turned(),c,[[-.272*r,1.19*r],[-.222*r,1.314*r],[.222*r,1.314*r],[.272*r,1.19*r]],8,basis,0,Math.PI*2,true)
}
