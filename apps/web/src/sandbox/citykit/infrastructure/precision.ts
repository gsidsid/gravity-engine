/** Tooling for the service fleet. Coordinates are in metres. A drawing plane
 * consists of its outward normal and two in-plane axes (right, up). The same
 * die can therefore cut a cheek, a tilted windscreen or a guard laid flat. */
import { metal } from '../../port/metalwork.ts'
import { castText } from '../letterpress/cast.ts'
import { codeField } from '../surface.ts'
import {
  type V, type Axes, type Coating, X, Y, Z, add, sub, mul, unit, dot, cross, along,
} from '../../vessel/geometry.ts'
import { type Stock, signs, gasket, steel, oil } from './stock.ts'

export type XY = [number,number]
export const aft: Axes = [[0,0,-1],[-1,0,0],Y]
export const table: Axes = [Y,X,[0,0,-1]]
export const side = (s:number): Axes => [[s,0,0],[0,0,-s],Y]
export const underside: Axes = [[0,-1,0],X,Z]

export const scuff=metal.satin(0x81827b), iron=metal.carbon(0x3d4446)
export const chalk=metal.grit(0xd7d8c9), slip=metal.turned(0xb1b2ab)
export const grease=metal.elastic(0x151b1c), zinc=metal.satin(0x737b79)
export const grime=metal.grit(0x4b493f), carbide=metal.turned(0x6a6d68)
export const tar=metal.elastic(0x2e302c), faded=metal.grit(0x9e927c)
export const ash=metal.ceramic(0xb8b8a7), bronzePatina=metal.satin(0x917147)
export const oxide=metal.grit(0x654c3c), hazard=metal.enamel(0xb57433)
export const brake=metal.glass(0x8b271a), indicator=metal.optic(0xe99541)
export const opaline=metal.optic(0xcfe1dc), porcelainBlue=metal.ceramic(0x91a1a6)

export function tone(stock: Coating, other: Coating, t: number): Coating {
  let color=0
  for (let n=0;n<24;n+=8) {
    const from=(stock[0]>>n)&255,to=(other[0]>>n)&255
    color|=Math.round(from+(to-from)*t)<<n
  }
  return [color,stock[1]+(other[1]-stock[1])*t,stock[2]]
}

export const spot=(p: V,b: Axes,u: number,v: number,d=0):V=>[
  p[0]+b[0][0]*d+b[1][0]*u+b[2][0]*v,
  p[1]+b[0][1]*d+b[1][1]*u+b[2][1]*v,
  p[2]+b[0][2]*d+b[1][2]*u+b[2][2]*v,
]

export function faceFrame(out: V, right: V): Axes {
  const n=unit(out), up=unit(cross(n,right))
  return [n,cross(up,n),up]
}

export function rotated([n,u,v]: Axes,theta:number): Axes {
  const c=Math.cos(theta),s=Math.sin(theta)
  return [n,add(mul(u,c),mul(v,s)),add(mul(v,c),mul(u,-s))]
}

/** A pressed eight-corner outline. Corner cuts are in clockwise order from
 * lower left. A zero produces a square corner, never a repeated vertex. */
export function clip(w:number,h:number,bevel:number | [number,number,number,number]): XY[] {
  const [a,b,c,d]=typeof bevel==='number'?[bevel,bevel,bevel,bevel]:bevel
  const u=w/2,v=h/2
  const p:XY[]=[[-u+a,-v],[u-b,-v]]
  if (b) p.push([u,-v+b])
  p.push([u,v-c])
  if (c) p.push([u-c,v])
  p.push([-u+d,v])
  if (d) p.push([-u,v-d])
  p.push([-u,-v+a])
  if (!a) p.pop()
  return p
}

/** Return a true parallel offset at each corner of a convex die. Extreme
 * angles are clamped below the point where adjacent bevels would overlap. */
function die(vertices: XY[], bite:number) {
  const vertices3=vertices.map(([x,y]):V=>[x,y,0])
  const out=vertices.map((_,i)=>sub(vertices3[(i+1)%vertices.length],vertices3[i]))
  const clockwise=out.reduce((sum,e,i)=>sum+cross(vertices3[i],e)[2],0)<0
  const direction=clockwise?-1:1
  const tangent=out.map(unit)
  const shoulder=tangent.map((e,i)=>{
    const prev=tangent[(i+tangent.length-1)%tangent.length]
    return mul(cross(Z,add(e,prev)),direction/Math.max(1e-5,1+dot(e,prev)))
  })
  let radius=bite
  for (let i=0;i<vertices.length;i++) {
    const j=(i+1)%vertices.length
    const cut=dot(tangent[i],sub(shoulder[i],shoulder[j]))
    if(cut>0)radius=Math.min(radius,.697*Math.hypot(...out[i])/cut)
  }
  return {shoulder,radius}
}

/** Solid convex pressing. The visible face is on the supplied plane, with
 * a returned lip and a darker shear face set back into its receiving land.
 * The lip can be bright where paint wears through to the stock below. */
export function stamp({g}: Stock, m: Coating, at: V, basis: Axes, profile: XY[],
  depth: number, bite=.006, lip:Coating=tone(m,slip,.21), edge:Coating=tone(m,oil,.31)) {
  const [axis]=basis
  const {shoulder,radius}=die(profile,Math.min(bite,.82*depth))
  const center = profile.reduce((sum,[u,v])=>add(sum,spot(at,basis,u,v)),[0,0,0] as V)
  const mid=mul(center,1/profile.length)
  const front=profile.map(([u,v],i)=>spot(at,basis,u+radius*shoulder[i][0],v+radius*shoulder[i][1]))
  const rim=profile.map(([u,v])=>spot(at,basis,u,v,-radius))
  const back=profile.map(([u,v])=>spot(at,basis,u,v,-depth))
  g.face(front,m,axis)
  g.face(back,edge,mul(axis,-1))
  for(let i=0;i<profile.length;i++) {
    const j=(i+1)%profile.length
    const hint=sub(add(rim[i],rim[j]),mul(mid,2))
    const plane=sub(hint,mul(axis,dot(hint,axis)))
    if(radius>0)g.face([front[i],front[j],rim[j],rim[i]],lip,add(plane,axis))
    g.face([rim[i],rim[j],back[j],back[i]],edge,plane)
  }
}

/** Moulded perimeter trim, including the recessed display under the lip.
 * All four corners progress through the same returned cross section. */
export function bezel(a:Stock, p:V, b:Axes, w:number,h:number,cut:number,
  depth:number,reveal:number,trim:Coating,face:Coating) {
  const {g}=a
  const base=clip(w,h,cut), {shoulder,radius}=die(base,reveal)
  const rows=[
    [-depth,0],[-reveal*.15,0],[0,radius*.18],[0,radius*.72],
    [-reveal*.28,radius*.87],[-reveal*.46,radius],
  ]
  const finishes=[gasket,trim,tone(trim,slip,.18),oil,grease]
  const ring=rows.map(([d,r])=>base.map(([u,v],i)=>spot(p,b,u+shoulder[i][0]*r,v+shoulder[i][1]*r,d)))
  g.face(ring[0],oil,mul(b[0],-1))
  for(let j=1;j<ring.length;j++)for(let i=0;i<base.length;i++) {
    const k=(i+1)%base.length
    const rim=sub(add(ring[0][i],ring[0][k]),mul(p,2))
    const plane=unit(sub(rim,mul(b[0],dot(rim,b[0]))))
    const hint=j===1?plane:j===3?b[0]:add(b[0],mul(plane,j<3?1:-1))
    g.face([ring[j-1][i],ring[j-1][k],ring[j][k],ring[j][i]],finishes[j-1],hint)
  }
  g.face(ring[ring.length-1],face,b[0])
}

/** Cast bearing boss with a turned land and a hollow seat. The axial pin
 * enters the land, so the shadow at the edge cannot be mistaken for a decal. */
export function bearing({g}:Stock,p:V,b:Axes,r:number,stock:Coating,n=16) {
  const contour: [number,number][]= [
    [-.19*r,.819*r],[-.064*r,r],[.102*r,r],[.173*r,.881*r],
    [.173*r,.763*r],[.106*r,.68*r],[.106*r,.523*r],[-.118*r,.498*r],
  ]
  g.turn(stock,p,contour,n,b)
  g.turn(grease,p,[[.058*r,.622*r],[.131*r,.621*r],[.131*r,.437*r]],n,b)
  g.turn(slip,p,[[.081*r,.473*r],[.172*r,.496*r],[.216*r,.409*r],[.216*r,0]],n,b)
  g.turn(iron,p,[[.201*r,.291*r],[.266*r,.272*r],[.278*r,.063*r],[.262*r,0]],6,b,0,Math.PI*2,true)
}

/** Hex bolts and ring washer, radius specified across the washer. */
export function bolt({g}:Stock,p:V,b:Axes,r:number,color:Coating=steel) {
  g.turn(carbide,p,[[-.207*r,.929*r],[.141*r,r],[.227*r,.774*r],[.163*r,.441*r]],8,b)
  g.turn(color,p,[[.039*r,.621*r],[.518*r,.655*r],[.619*r,.532*r],[.619*r,0]],6,b,0,Math.PI*2,true)
}

/** Small flush pins for repacked wheel journals, each with a pressed head. */
export function pinhead({g}:Stock, p:V,b:Axes,r:number,color:Coating=steel) {
  g.turn(color,p,[[-r*.161,r],[r*.265,.833*r],[r*.302,0]],6,b,0,2*Math.PI,true)
}

// Radial resolution may follow a rolled parent without changing the bolt circle.
export function flange(a:Stock,p:V,b:Axes,r:number,stock:Coating,count=8,steps=count*2) {
  const {g}=a
  g.turn(stock,p,[[-.117*r,.841*r],[-.013*r,r],[.039*r,.944*r],[.039*r,.675*r],[-.08*r,.619*r]],steps,b)
  for(let i=0;i<count;i++){
    const u=Math.PI*2*i/count
    pinhead(a,spot(p,b,.817*r*Math.sin(u),.817*r*Math.cos(u),.038*r),b,.087*r,scuff)
  }
}

/** Hose end with a turned reduction and six crimp flats. */
export function ferrule({g}:Stock,p:V,toward:V,r:number,finish:Coating=zinc) {
  const b=along(p,add(p,toward))
  g.turn(finish,p,[[-1.211*r,.819*r],[-1.117*r,1.207*r],[.387*r,1.207*r],[.738*r,1.516*r],
    [1.173*r,1.516*r],[1.206*r,.814*r]],10,b)
  g.turn(slip,p,[[.171*r,1.019*r],[.247*r,1.471*r],[.919*r,1.471*r],[1.187*r,1.001*r]],6,b,0,Math.PI*2,true)
}

/** A shallow raised die, using the existing civil wayfinding letterforms.
 * Its bed is below the receiving plate. No free-floating front quads. */
export function number(a:Stock,text:string,p:V,b:Axes,h:number,paint:Coating=chalk) {
  castText(a.g,a.dust?'badlands':a.frost?'ice':'alpine',text,codeField(text,h),h,paint,b[0],
    (u,v,z)=>spot(p,b,u,v,.0013+z),.0021,paint,true)
}

/** Engraved safety and calibration plates. All lettering is solid so that
 * a deferred or instanced draw carries the same markings without an atlas. */
export function tag(a:Stock,p:V,b:Axes,w:number,kind:'warning'|'lift'|'isolation'|'pressure') {
  const h=w*.294, warning=kind==='warning'
  const ground=warning?hazard:kind==='isolation'?ash:oil
  const ink=warning||kind==='isolation'?grease:chalk
  const text=warning?'R12':kind==='lift'?'LIFT':kind==='pressure'?'BAR':'A13'
  stamp(a,ground,p,b,clip(w,h,.075*h),.006,.0016)
  const at=(u:number,v:number,z=0)=>spot(p,b,u*w,v*h,z)
  if(warning) {
    stamp(a,ink,at(-.318,0,.0017),b,[[-.403*h,-.342*h],[.403*h,-.342*h],[0,.394*h]],.0027,0)
    stamp(a,ash,at(-.318,.022,.0027),b,clip(.084*h,.294*h,0),.0014,0)
    stamp(a,ash,at(-.318,-.22,.0027),b,clip(.083*h,.086*h,0),.0014,0)
  } else {
    for(let j=0;j<6;j++)stamp(a,ink,at(-.411+j*.035,.018,.0011),b,
      clip(h*(j%3===1?.07:.036),h*(j%2===1?.531:.637),0),.0022,0)
  }
  number(a,text,at(.121,.067),b,h*(kind==='lift'?.46:.541),ink)
  stamp(a,ink,at(.123,-.317,.0014),b,clip(.514*w,.042*h,0),.0022,0)
}

/** Replaceable striped strip. The black bites are individual diagonal
 * inlays, flush over a dull reflective primer instead of emissive paint. */
export function chevrons(a:Stock,p:V,b:Axes,w:number,h:number,n:number,paint:Coating=hazard) {
  stamp(a,paint,p,b,clip(w,h,h*.118),.012,.0013)
  const pitch=(w-.424*h)/n
  for(let i=0;i<n;i++){
    const x=-w/2+pitch*(i+.24)
    stamp(a,grease,spot(p,b,x,0,.001),b,[
      [0,-.451*h],[pitch*.463,-.451*h],[pitch*.463+.418*h,.451*h],[.418*h,.451*h],
    ],.0024,0)
  }
}

/** Pulled louvre bank with a return skin behind the slit. */
export function vents(a:Stock,p:V,b:Axes,w:number,h:number,n:number,stock:Coating) {
  const {g}=a, dy=h/n
  stamp(a,grease,p,b,clip(w,h,.086*Math.min(w,h)),.033,.003)
  for(let k=0;k<n;k++){
    const u=-h*.5+dy*(k+.53),d=dy*.474
    const start=spot(p,b,-w*.436,u,d*.33),end=spot(p,b,w*.436,u,d*.33)
    const m= k===0||k===n-1?tone(stock,scuff,.19):stock
    const axis: Axes=[b[1],add(mul(b[2],.8),mul(b[0],-.6)),add(mul(b[2],.6),mul(b[0],.8))]
    g.loft(m,[[-w*.459,dy*.048,.012,.004,0,-d*.25],
      [-w*.432,dy*.086,d,.005],[w*.432,dy*.086,d,.005],[w*.459,dy*.048,.012,.004,0,-d*.25]],mul(add(start,end),.5),axis)
  }
}

/** Thin fuel or coolant line on a crimped saddle. */
export function braid(a:Stock,points:V[],r:number,stock:Coating=gasket,n=8) {
  const {g}=a
  let side=along(points[0],points[1])[1]
  let last=0
  for(let i=0;i<points.length;i++){
    const t=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(i-1,0)]))
    side=unit(sub(side,mul(t,dot(side,t))))
    const up=cross(t,side)
    const base=g.pos.length/3
    for(let j=0;j<n;j++){
      const angle=2*Math.PI*j/n
      const normal=add(mul(side,Math.cos(angle)),mul(up,Math.sin(angle)))
      g.vertex(add(points[i],mul(normal,r)),normal,stock)
      if(i){
        const k=(j+1)%n
        g.idx.push(last+j,base+j,base+k,last+j,base+k,last+k)
      }
    }
    last=base
  }
}

export function cubic(a:V,b:V,c:V,d:V,n=12):V[] {
  return Array.from({length:n+1},(_,i)=>{
    const t=i/n,s=1-t
    return add(add(mul(a,s*s*s),mul(b,3*s*s*t)),add(mul(c,3*s*t*t),mul(d,t*t*t)))
  })
}

/** Articulation marks are protected inboard of the carrier flange. */
export function hinge(a:Stock,p:V,b:Axes,h:number) {
  const {g}=a,at=(v:number,x=0)=>spot(p,b,x,v,h*.049)
  g.pipe(oil,at(-.482*h),at(.482*h),h*.058,8)
  for (const s of signs) {
    g.pipe(zinc,at(s*.236*h),at(s*.443*h),h*.081,10)
    stamp(a,iron,spot(p,b,s*h*.133,s*h*.281,.016),b,clip(h*.273,h*.33,h*.037),.022,.004)
    pinhead(a,spot(p,b,s*h*.171,s*h*.263,.016),b,h*.044)
  }
  g.pipe(slip,at(-.219*h),at(.219*h),h*.084,10)
}
