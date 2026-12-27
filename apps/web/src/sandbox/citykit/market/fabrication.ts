import { type V, type Coating, type Axes, along, add, sub, mul, cross, Z } from '../../vessel/geometry'
import { metal, milled, press } from '../../port/metalwork'
import { type Bench, forward, sides, coal, tin, steel } from './craft.ts'
import { letters } from './signs.ts'

export const iron=metal.satin(0x575856), nickel=metal.satin(0x89877d)
export const ash=metal.grit(0x46443e), foil=metal.turned(0xc3b99f)
export const buff=metal.grit(0xb9ac8e), lake=metal.enamel(0x263940)
export const cinch=metal.cord(0x2a2826), rust=metal.grit(0x724331)
export const brass=metal.turned(0xa88350), blueing=metal.carbon(0x31363a)
export const kilnRed=metal.enamel(0x753527), caution=metal.enamel(0xc79241)
export const silt=metal.ceramic(0x9e9c90)

// Deterministic variation on wear surfaces. The underlying stock type and
// roughness are preserved, so steel never becomes enamel in a worn corner.
export function aged([color,r,k]:Coating,value:number):Coating{
  const shade=(shift:number)=>Math.max(0,Math.min(255,Math.round(((color>>shift)&255)*value)))
  return [(shade(16)<<16)+(shade(8)<<8)+shade(0),r,k]
}
export function noise(seed:number){
  const n=Math.sin(seed*12.9898+78.233)*43758.5453
  return n-Math.floor(n)
}

// A flanged Torx-style socket with a shallow metallic dish. The corner of
// the black six-sided recess is wholly inside the turning, including the
// coarser front cap. Angled fasteners take the surface normal as their axis.
export function bolt({g,fine}:Bench,c:V,diameter:number,axis:V=Z,stock:Coating=nickel){
  if(!fine)return
  const r=diameter/2, frame:Axes=axis===Z?forward:along(c,add(c,axis))
  g.turn(stock,c,[[-.15*r,.76*r],[-.062*r,r],[.212*r,r],[.356*r,.812*r],[.356*r,.388*r],[.173*r,.357*r]],10,frame)
  g.turn(coal,c,[[.131*r,.418*r],[.191*r,.418*r],[.192*r,0]],6,frame,0,Math.PI*2,true)
}

export function boltSet(b:Bench,[x,y,z]:V,w:number,h:number,size:number){
  for(const s of sides)for(const t of sides)bolt(b,[x+s*w/2,y+t*h/2,z],size)
}

/** Rolled return around an opening. All distances are measured from
 * the cabinet face. The final pressed fold bites into its black gasket. */
export function bezel(b:Bench,c:V,w:number,h:number,lip:number,stock:Coating,depth=lip*.76){
  const {g}=b
  const r=Math.min(w*.211,h*.231,lip*1.69)
  const t=Math.min(lip,r*.75)
  press(g,stock,c,[
    [-depth*.24,w-.27*t,h-.27*t,r-.12*t],
    [depth*.29,w,h,r],
    [depth*.89,w-.24*t,h-.24*t,r-.09*t],
    [depth,w-.51*t,h-.51*t,r-.225*t],
    [depth,w-t*1.74,h-t*1.74,r-.821*t],
    [depth*.82,w-t*1.92,h-t*1.92,r-.897*t],
    [depth*.19,w-t*2,h-t*2,r-t,coal],
    [-depth*.12,w-t*1.94,h-t*1.94,r-.96*t,coal],
  ],b.fine?3:1)
}

// A returned stainless edge and a black-backed gauge window. Differing
// radii leave a narrow exposed seal around the lens. No alpha draw order.
export function plate(b:Bench,c:V,w:number,h:number,depth:number,panel:Coating,r:number){
  const {g,fine}=b
  if(fine)milled(g,panel,c,w,h,depth,r,Math.min(.0067,r*.33,depth*.27),3)
  else g.box(panel,c,[w,h,depth])
}

// The exposed tip of each 0.3–0.8 mm scratch is proud of the painted
// substrate. Both ends return through the skin. The shapes cluster at the
// actual wear line rather than scattering damage over the whole panel.
export function scuffs(
  {g,fine}:Bench,at:V,direction:V,normal:V,length:number,width:number,seed:number,
  stock:Coating=nickel,count=6,
){
  if(!fine)return
  const tangent=cross(normal,direction), span=length/count
  for(let j=0;j<count;j++){
    const roll=seed+j*17.03
    const run=span*(.063+.747*noise(roll)), radius=width*(.12+.78*noise(roll+.41))
    const base=add(add(at,mul(direction,(j+.09)*span)),mul(tangent,(noise(roll+.29)-.5)*width))
    const p=(t:number,d:number,h:number):V=>
      add(add(base,mul(direction,t*run)),add(mul(tangent,radius*d),mul(normal,h)))
    const a=p(0,0,-.00018),b=p(.191,.714,.00051),c=p(.72,.417,.00043),d=p(1,.57,-.00016)
    const e=p(.28,-.22,.00047),metal=aged(stock,.746+.36*noise(roll+.11))
    g.face([a,b,e],metal,normal)
    g.face([e,b,c],metal,normal)
    g.face([e,c,d],metal,normal)
  }
}

export function label(
  b:Bench,[x,y,z]:V,w:number,h:number,legend:string,
  substrate:Coating=buff,text:Coating=coal,code=false,
){
  const {g,fine}=b
  g.box(substrate,[x,y,z+.001],[w,h,.0038])
  if(!fine)return
  const offset=code?w*.119:0
  const cap=Math.min(h*.62,(w*.877-2*offset)/(.899*legend.length))
  letters(b,legend,[x-offset,y,z+.0034],cap,text)
  if(code)for(let j=0;j<7;j++)g.box(text,[x+w*(.278+.023*j),y,z+.003],[w*(j%3?.008:.017),h*(.47+.17*(j%2)),.0012])
}

export function vent(b:Bench,[x,y,z]:V,w:number,h:number,stock:Coating,rows:number){
  const {g,fine,m}=b
  g.box(coal,[x,y,z],[w,h,.034],.009)
  const pitch=(h-.046)/rows
  if(fine)bezel(b,[x,y,z+.015],w+.015,h+.014,.023,stock,.022)
  for(let j=0;j<rows;j++){
    const py=y+(j-(rows-1)/2)*pitch
    const a:V=[x,py+.39*pitch,z+.011],c:V=[x,py-.26*pitch,z+.048]
    g.beam(j%2?stock:aged(stock,.923),a,c,.008,w-.035)
    if(fine)g.box(m.trim,[x,c[1],c[2]],[w-.041,.009,.006])
  }
}

export function capHook(b:Bench,[x,y,z]:V,w:number,h:number){
  const {g,tube}=b
  for(const s of sides){
    const px=x+w*.5*s
    g.pipe(iron,[px,y,z-.004],[px,y,z+.021],.029,10)
    g.pipe(tin,[px,y,z+.015],[px,y,z+.034],.022,10)
  }
  tube(steel,[[x-w*.5,y,z+.019],[x-w*.5,y,z+h],[x+w*.5,y,z+h],[x+w*.5,y,z+.019]],.013,Math.min(.036,h*.46))
}

// Pressed half-closed pull tab with a recessed spindle and split spindle pin.
export function latch(b:Bench,[x,y,z]:V){
  const {g}=b
  plate(b,[x,y,z+.006],.095,.158,.025,iron,.019)
  g.box(coal,[x,y,z+.019],[.061,.108,.009],.003)
  g.pipe(brass,[x-.035,y+.031,z+.03],[x+.035,y+.031,z+.03],.012,10)
  g.beam(tin,[x,y+.033,z+.031],[x,y-.036,z+.055],.016,.038,.005)
  bolt(b,[x,y+.063,z+.018],.014)
  bolt(b,[x,y-.063,z+.018],.014)
}

export function hoseLink(b:Bench,a:V,c:V,r:number){
  const {g,n,m}=b, axis=along(a,c), l=Math.hypot(...sub(c,a))
  g.pipe(m.trim,a,c,r,n)
  for(const s of [.142,.858]){
    const h=s*l
    g.band(iron,a,h-r*.924,h+r*.934,r*1.34,r*.963,.002,10,axis)
    g.band(tin,a,h-r*.52,h+r*.52,r*1.437,r*1.277,0,6,axis)
  }
}
