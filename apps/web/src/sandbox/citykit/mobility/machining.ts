// Machined components of the neighbourhood fleet. For end-on fittings the
// first basis vector points outwards. U and V read right and up on the die.
import { metal } from '../../port/metalwork'
import { outlines } from '../../frontage/sign'
import { X, Y, Z, add, along, cross, dot, mul, sub, unit, tau, type Axes, type Coating, type V } from '../../vessel/geometry'
import { type Yard, pair } from './coachwork.ts'

export type XY = [number, number]
type Shop = Pick<Yard, 'g'>
export const side = (s:number): Axes => [[s,0,0],[0,0,-s],Y]
export const top: Axes=[Y,X,[0,0,-1]], back: Axes=[[0,0,-1],[-1,0,0],Y]
export const sole: Axes=[[0,-1,0],X,Z]
export const dark = metal.elastic(0x151c1c), gun = metal.carbon(0x303536)
export const cast = metal.satin(0x535958), shade = metal.carbon(0x222627)
export const burnish = metal.turned(0xbabcb5), nickel = metal.turned(0x818787)
export const meter = metal.glass(0x182a32), steel = metal.turned(0x535657)
export const ivory = metal.ceramic(0xe3e0d6), radium = metal.optic(0x97cfc2)
export const leather = metal.grit(0x48392d), dull = metal.grit(0x555657)
export const brass = metal.satin(0xb29158), oxide = metal.enamel(0xad4a30)
export const charcoal = metal.elastic(0x282b2c), sienna = metal.grit(0x875e40)

export function mix(a:Coating,b:Coating,t:number):Coating {
  let rgb=0
  for(let i=0;i<=16;i+=8)rgb|=Math.round(((a[0]>>i)&255)*(1-t)+((b[0]>>i)&255)*t)<<i
  return [rgb,a[1]*(1-t)+b[1]*t,a[2]]
}

export function at(p:V,[n,r,u]:Axes,x:number,y:number,z=0):V {
  return [p[0]+r[0]*x+u[0]*y+n[0]*z,p[1]+r[1]*x+u[1]*y+n[1]*z,p[2]+r[2]*x+u[2]*y+n[2]*z]
}

export function clock([n,r,u]:Axes,angle:number):Axes {
  const c=Math.cos(angle), s=Math.sin(angle)
  return [n,add(mul(r,c),mul(u,s)),sub(mul(u,c),mul(r,s))]
}

export const rect = (w:number,h:number):XY[] =>
  [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]

/** Parallel circular returns on a convex pressing. Cap, edge roll, shoulder,
 * side wall and seating land share the corner centres; straight runs remain
 * tangent. Keeps triangles off the back of adjacent pressings. */
export function die({g}:Shop,stock:Coating,p:V,axes:Axes,path:XY[],depth:number,
  radius:number,step=3,lip?:Coating) {
  const [n,r,u]=axes
  const signed=path.reduce((v,[x,y],i)=>v+x*path[(i+1)%path.length][1]-y*path[(i+1)%path.length][0],0)
  if(signed<0)path=path.slice().reverse()
  const m=path.length, runs=path.map(([x,y],i)=>{
    const [a,b]=path[(i+1)%m]
    return {angle:Math.atan2(x-a,b-y),len:Math.hypot(x-a,y-b)}
  })
  const bends=runs.map(({angle},i)=>{
    const start=runs[(i+m-1)%m].angle, turn=(angle-start+tau)%tau
    if(!(turn>1e-5&&turn<Math.PI-1e-5)) throw Error('Non-convex pressing at '+p)
    return {start,turn,inset:Math.tan(turn/2)}
  })
  const rad=Math.min(radius,...runs.map(({len},i)=>.899*len/(bends[i].inset+bends[(i+1)%m].inset)))
  const bite=Math.min(rad*.64,depth*.298)
  const edge=lip??mix(stock,burnish,.19)
  const wall=mix(stock,dark,.154)
  const corners: {x:number,y:number,dx:number,dy:number}[]=[]
  for (let i=0;i<m;i++) {
    const {start,turn}=bends[i], [x,y]=path[i], sc=rad/Math.cos(turn*.5)
    const cx=x-sc*Math.cos(start+turn/2),cy=y-sc*Math.sin(start+turn/2)
    const count=Math.max(1,Math.round(step*turn*2/Math.PI))
    for(let j=0;j<=count;j++){
      const a=start+turn*j/count
      corners.push({x:cx,y:cy,dx:Math.cos(a),dy:Math.sin(a)})
    }
  }
  const loop=(z:number,h:number)=>corners.map(({x,y,dx,dy})=>at(p,axes,x+(rad-h)*dx,y+(rad-h)*dy,z))
  const radial=corners.map(({dx,dy})=>add(mul(r,dx),mul(u,dy)))
  let a=loop(-depth,bite*.44)
  g.face(a,wall,mul(n,-1))
  const rows:[number,number,Coating][]=[[-depth+bite*.637,0,wall],[-bite,0,stock]]
  if(step>=3)rows.push([-.246*bite,.303*bite,edge])
  rows.push([0,bite,edge])
  let z0=-depth,h0=bite*.44
  for(const [z,h,tone] of rows) {
    const b=loop(z,h)
    const normals=radial.map(v=>unit(add(mul(v,z-z0),mul(n,h-h0))))
    for(let i=0;i<b.length;i++) {
      const j=(i+1)%b.length
      g.face([a[i],a[j],b[j],b[i]],tone,normals[i],[normals[i],normals[j],normals[j],normals[i]])
    }
    a=b; z0=z; h0=h
  }
  g.face(a,stock,n)
}

// Split washer, recessed hex socket and the floor of the broach. Positive
// axial distances project out of the land; the shank starts inside it.
export function screw({g}:Shop,p:V,b:Axes,d:number,paint:Coating=nickel) {
  const r=d*.5
  g.turn(steel,p,[[-.18*r,.63*r],[-.075*r,r],[.094*r,r],[.168*r,.81*r],[.168*r,.56*r]],10,b)
  g.turn(paint,p,[[.088*r,.712*r],[.304*r,.72*r],[.41*r,.598*r],[.41*r,.33*r]],12,b)
  g.turn(dark,p,[[.413*r,.352*r],[.159*r,.29*r],[.159*r,0]],6,b,0,tau,true)
}

export function rivet({g}:Shop,p:V,b:Axes,r:number,paint:Coating=steel) {
  g.turn(paint,p,[[-.16*r,r],[.134*r,.947*r],[.38*r,.71*r],[.43*r,0]],8,b)
}

/** A stalk with a piston disappearing inside a gland and crimped boot.
 * All dimensions are relative to the bore and the measured eye centres. */
export function ram(a:Yard,start:V,end:V,r:number,paint:Coating,folds=0) {
  const {g}=a, l=Math.hypot(...sub(end,start)), b=along(start,end)
  const tube=(m:Coating,x:number,y:number,r1:number,r2=r1)=>{
    g.turn(m,start,[[x*l,r1*r],[y*l,r2*r]],16,b)
  }
  g.pipe(burnish,start,end,r*.573,16)
  g.turn(paint,start,[[.008*l,.482*r],[.012*l,.814*r],[.058*l,r],[.561*l,r],[.582*l,.956*r],[.585*l,.518*r]],18,b)
  for (const t of [.082,.485,.553]) {
    g.turn(nickel,start,[[t*l,.977*r],[t*l,1.082*r],[(t+.027)*l,1.082*r],[(t+.027)*l,.994*r]],16,b)
  }
  tube(dark,.572,.617,.91,.724)
  if(folds) {
    const gaiter:[number,number][]=[[.58*l,r*.785]]
    const step=.364*l/folds
    for(let j=0;j<folds;j++){
      const d=.587*l+j*step
      gaiter.push([d,.786*r],[d+.43*step,r*1.137],[d+.64*step,r*1.116])
    }
    gaiter.push([.958*l,.523*r])
    g.turn(charcoal,start,gaiter,14,b)
  }
  tube(steel,.937,.999,.528,.998)
}

// Solid raised transfers. The stencil's edge insets into the backing instead
// of relying on an offset decal. Used for transit line codes and inspection.
export function code(a:Shop,p:V,b:Axes,value:string,height:number,stock:Coating=ivory) {
  const {g}=a, d=Math.min(height*.052,.0011)
  for(const path of outlines(value).paths) {
    const front=path.map(([x,y])=>at(p,b,x*height,-y*height,d))
    const rear=path.map(([x,y])=>at(p,b,x*height,-y*height,-d))
    g.face(front,stock,b[0])
    const center=mul(front.reduce(add),.25)
    for(let i=0;i<4;i++) {
      const j=(i+1)%4
      const out=cross(sub(front[i],front[j]),b[0])
      const toward=dot(out,sub(front[i],center))>0?out:mul(out,-1)
      g.face([front[i],front[j],rear[j],rear[i]],stock,toward)
    }
  }
}

export function badge(a:Shop,p:V,b:Axes,width:number,id:string) {
  const h=width*.374, d=.0024
  die(a,shade,p,b,rect(width,h),d,h*.094,2)
  code(a,at(p,b,.138*width,.057*h),b,id,h*.43)
  for(let i=0;i<8;i++) {
    const w=width*(i%3?.009:.021)
    a.g.box(i===0 ? oxide : ivory,at(p,b,width*(-.411+.029*i),.025*h,.00018),
      [.00072,w,h*(i===0?.73:i%2?.471:.603)],0,b)
  }
  for(const s of pair)rivet(a,at(p,b,s*width*.455,-h*.287),b,h*.044)
}

/** Surface of a moulded soft part or spun polymer. The stations contain
 * axis, transverse radii, centre offsets, and an optional superellipse
 * exponent. The slope field is continuous across every longitudinal join. */
type Station = [number,number,number,number?,number?,number?]
export function shell({g}:Shop,m:Coating,p:V,b:Axes,stations:Station[],count=24) {
  const pow=(a:number,e:number)=>Math.sign(a)*Math.pow(Math.abs(a),e)
  const rows=stations.map(([h,w,d,x=0,y=0,e=1])=>Array.from({length:count},(_,i)=>{
    const t=i*tau/count
    return at(p,b,x+w*pow(Math.cos(t),e),y+d*pow(Math.sin(t),e),h)
  }))
  g.face(rows[0],m,mul(b[0],-1))
  for(let j=0;j<rows.length;j++) {
    const first=g.pos.length/3, row=rows[j]
    for(let i=0;i<count;i++) {
      const edge=sub(row[(i+1)%count],row[(i+count-1)%count])
      const advance=sub(rows[Math.min(j+1,rows.length-1)][i],rows[Math.max(0,j-1)][i])
      g.vertex(row[i],unit(cross(edge,advance)),m)
      if(j) {
        const v=first+i,k=first+(i+1)%count
        g.idx.push(v-count,v,k,k,k-count,v-count)
      }
    }
  }
  g.face(rows[rows.length-1],m,b[0])
}
