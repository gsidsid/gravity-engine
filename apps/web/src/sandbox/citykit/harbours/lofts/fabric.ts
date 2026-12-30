import { type Yard, sides, ink, rib, zinc, up } from '../../../urban/admiralty/works'
import { type V, type Coating } from '../../../vessel/geometry'
import { metal, milled } from '../../../port/metalwork'
import { sweep } from '../../../urban/terminal/profiles'
import { pad, jamb, slab, lamp, cast, weld, legend, rooms } from '../../fabric/armour'

// Close the external edges of a recessed curtain wall back to its host.
// A room sheet is 1.16 m behind the surround. Four real reveals continue
// to the earlier casting, avoiding daylight at the edge of the elevation.
export function gallery(d:Yard,x:number,y:number,z:number,w:number,h:number,seed:number,ops=true){
  const a=x-w*.5,b=x+w*.5,u=y-h*.5,v=y+h*.5,t=z-2.14
  d.t.face([[a,v,z],[b,v,z],[b,v,t],[a,v,t]],d.lip,[0,1,0])
  d.t.face([[a,u,z],[b,u,z],[b,u,t],[a,u,t]],rib,[0,-1,0])
  for(const s of sides){
    const q=s<0?a:b
    d.t.face([[q,u,t],[q,v,t],[q,v,z],[q,u,z]],d.spine,[s,0,0])
  }
  rooms(d,x,y,z,w,h,seed,ops)
}

export const porcelain = metal.ceramic(0xc7c5b7)
export const fir = metal.enamel(0x24554f)
export const shell = metal.grit(0x787f7c)
export const gum = metal.elastic(0x252e2f)
export const nickel = metal.satin(0x7c8a88)
export const brass = metal.turned(0xac865b)
export const sight = metal.optic(0xa5f4dd)
export const work = metal.optic(0xffb361)
export const tread = metal.grate(0x444a4b)
export const ochre = metal.stripe(0xbf8d53)

// A rolled chord. Each station gives its real rear and front edge, so
// the rubbed underside stays continuous through a rake in either plane.
type Rib = [x:number, back:number, nose:number, low:number, high:number]
export function chord(d:Yard, sections:Rib[], m:Coating, bevel:number) {
  const rings=sections.map(([x,a,b,y,h]):V[]=>{
    const r=Math.min(bevel,.4*(h-y),.4*(b-a))
    return [[x,y,a+r],[x,y,b-r],[x,y+r,b],[x,h-r,b],[x,h,b-r],
      [x,h,a+r],[x,h-r,a],[x,y+r,a]]
  })
  sweep(d.g,rings,[cast,d.lip,m,nickel,m,d.lip,d.spine,rib],m)
}

// Edge of the inspection walk. The lamp sees the floor through a slot,
// with a warm reading light at each entry and a directional line on the
// two transfer tracks. Only the large housings register a glow at range.
export function strip(d:Yard,x:number,y:number,z:number,w:number,m:Coating,phase?:number){
  const {box,mid}=d
  box(cast,x,y,z,w+.58,1.36,1.74,mid?.167:0)
  box(m,x,y-.527,z+.618,w,.341,.789)
  if(mid){
    box(d.lip,x,y+.282,z+.859,w+.41,.568,.46)
    box(tread,x,y-.365,z+.903,w+.24,.077,.268)
    for(const s of sides)box(d.service,x+s*(w*.5+.11),y,z+.427,.308,1.426,1.236)
  }
  if(phase!==undefined)d.g.lamp([x,y-.58,z+1.06],m[0],3.95,3+phase)
}

export function path(d:Yard,a:number,b:number,y:number,z:number,count:number,m:Coating){
  const pitch=(b-a)/count
  for(let i=0;i<count;i++){
    const x=a+(i+.5)*pitch
    strip(d,x,y,z,pitch*(i===0?.63:i===count-1?.79:.487),m,i/(count*3))
  }
}

// A one metre high safe edge on the service ledge. Terminals meet a
// solid post at both ends, so a 2.4 m bay is never stretched across a cut.
export function rail(d:Yard,l:number,r:number,y:number,z:number) {
  const {t,mid,fine,box}=d
  if(!mid)return
  box(rib,(l+r)*.5,y+.092,z,r-l+.13,.227,.193)
  const n=Math.ceil((r-l)/(fine?2.38:6.27))
  for(let i=0;i<=n;i++){
    const x=l+(r-l)*i/n
    box(d.lip,x,y+.589,z,.097,1.192,.107)
    if(fine&&i%2===0)box(weld,x,y+.092,z,.237,.204,.376)
  }
  if(fine){
    t.pipe(zinc,[l, y+1.181,z],[r,y+1.181,z],.052,8)
    for(const h of [.518,.852])box(nickel,(l+r)*.5,y+h,z,r-l,.043,.043)
  }else box(nickel,(l+r)*.5,y+1.181,z,r-l,.121,.129)
}

// Service hatch with a real leaf, threshold, recessed light well,
// knock-out glazing and a pressure handle at 1.0 m. All offsets are
// measured from the facing. Front +Z, 2.78 m clear headroom.
export function hatch(d:Yard,x:number,y:number,z:number,id:string) {
  if(!d.mid)return
  const {box,t,fine}=d
  slab(d,[x,y+1.805,3.37,3.674,.32],z-.17,z+.237,ink,.076,rib)
  jamb(d,[x,y+1.66,3.13,3.29,.29],z+.146,.339,.217,d.lip)
  slab(d,[x,y+1.639,2.65,2.784,.195],z+.167,z+.293,d.feature,.057,shell)
  box(weld,x,y+.134,z+.487,3.09,.261,.871,.047)
  box(lamp,x,y+3.523,z+.26,2.44,.121,.196)
  if(!fine)return
  milled(t,ink,[x-.438,y+2.207,z+.307],1.25,.648,.067,.138,.016,3)
  milled(t,d.glass,[x-.438,y+2.207,z+.344],1.126,.522,.031,.103,.014,4)
  for(const h of [.67,2.578])milled(t,nickel,[x-1.327,y+h,z+.323],.367,.199,.137,.043,.023,2)
  const handle=x+.842
  for(const h of [.877,1.231])t.pipe(rib,[handle,y+h,z+.27],[handle,y+h,z+.421],.055,7)
  t.pipe(zinc,[handle,y+.824,z+.412],[handle,y+1.276,z+.412],.034,8)
  milled(t,cast,[x+.879,y+2.165,z+.31],.644,.773,.062,.063,.017,3)
  legend(d,id,x+.879,y+2.231,z+.345,.531,.269,porcelain)
  box(sight,x+.88,y+1.923,z+.347,.337,.064,.022)
  for(const h of [.71,1.42,2.13])box(ochre,x-1.092,y+h,z+.302,.062,.263,.029)
}

// Dog-leg drainage and a discontinuous bank of storm baffles. The
// weatherstrip below each leaf carries its own bearing blocks.
export function storm(d:Yard,x:number,z:number,w:number,depth:number,y:number,n:number,m:Coating){
  const {box,mid,fine,t}=d
  pad(d,x,z,w,depth,y-.36,y+2.81,1.84,rib,.32)
  pad(d,x,z,w-2.39,depth-2.41,y+2.48,y+3.38,1.33,ink,.19)
  for(const s of sides){
    const a=z+s*(depth*.5-1.27)
    box(d.lip,x,y+3.144,a,w-4.15,1.44,1.63,.241)
    if(mid)box(weld,x,y+4.283,a,w-4.91,1.374,.64)
  }
  const pitch=(w-6.62)/n
  for(let j=0;j<n;j++){
    const a=x+(j-(n-1)*.5)*pitch
    const p=(u:number,h:number,r:number):V=>[a+u*pitch,y+h,z+r*(depth*.5-2.03)]
    t.face([p(-.48,3.415,-1),p(.37,5.76,-1),p(.37,5.76,1),p(-.48,3.415,1)],j%4?m:nickel,up)
    for(const side of sides){
      const k:V=[0,0,side]
      t.face([p(-.48,3.415,side),p(.37,5.76,side),p(.37,3.354,side)],rib,k)
    }
    box(cast,a+.37*pitch,y+4.483,z,.347,2.637,depth-4.01)
    if(mid)box(weld,a+.37*pitch,y+5.716,z,.752,.473,depth-3.71)
    if(!fine)continue
    for(const s of sides){
      box(brass,a+.37*pitch,y+4.933,z+s*(depth*.5-1.847),.946,2.31,.447,.094)
      t.pipe(zinc,p(.37,5.348,.98*s),[a+.37*pitch,y+5.348,z+s*(depth*.5-.656)],.231,9)
    }
  }
}
