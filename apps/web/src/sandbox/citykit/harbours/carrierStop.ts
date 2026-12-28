import { type Yard, ink, sides, zinc, rib } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { paint } from './sill'
import { flightLabel as inscription } from '../letterpress/cast'
import { pad, slab, jamb, screw, cast, lamp, weld, safety } from '../fabric/armour'

export const range=-988
export const antique=metal.grit(0x836649)
export const fennel=metal.enamel(0x365453)
export const amber=metal.optic(0xe29b5a)
const stopLight=metal.optic(0xf07148)
const tread=metal.wheelpath(0x383d3f)
const serrated=metal.grate(0x22292c)

// The street font is a thin inlay. At a kilometre its 41 mm return
// can disappear in the backing plate. Form real deep letters from the
// same cut paths without increasing the point count or changing Works.
export function placard(d:Yard,text:string,x:number,y:number,z:number,w:number,h:number){
  const relief=Math.min(.873,h*.089)
  const face:typeof d.t.face=(points,m,n)=>d.t.face(
    points.map(([a,b,c])=>[a,b,z+(c<0?c:relief)]),m,n)
  const cut:typeof d.t=Object.create(d.t,{face:{value:face}})
  const tool:typeof d.g=Object.create(d.g,{g:{value:cut}})
  inscription(tool,text,[x,y,0],w,h,lamp,true,true)
}

// The rails are at 67.4% of the 211 m gauge. Cross-bed teeth stop
// 38 m short of the centre line so the registration marks remain intact.
const gauge=211*.674
export function receivers(d:Yard) {
  const {box,mid,fine}=d
  for(const s of sides) {
    const rail=range+s*gauge
    for(const [z,w] of [[-1039,25],[-920,12],[-893,12],[-721,19]]){
      const c=range+99*s
      pad(d,c,z,116,w,134,134.338,3.75,ink,mid?.096:0)
      pad(d,range+87*s,z,84,w-2.17,134.149,134.393,2.73,tread,mid?.078:0)
      pad(d,rail,z,31.31,w-1.87,134.096,134.425,1.38,serrated,mid?.081:0)
      // At distance, inscribe the seven shallow inlays on the same
      // three clipped forgings at exactly their finished elevations.
      if(!mid){
        paint(d,weld,rail,134.525,z,8.891,w-2.17)
        for(const k of sides){
          const q=z+k*w*.244
          paint(d,z===-1039?amber:d.lip,rail+11.68*k,134.468,z,1.571,w-3.78)
          paint(d,weld,range+s*88,134.451,q,80,.744)
          paint(d,z===-1039?amber:d.dim,range+s*57,134.485,q,11.66,.581)
        }
        continue
      }
      box(weld,rail,134.429,z,8.891,.192,w-1.73)
      for(const k of sides){
        box(z===-1039?amber:d.lip,rail+11.68*k,134.417,z,1.571,.102,w-3.78)
        const p=range+s*88
        box(weld,p,134.383,z+k*w*.244,80,.136,.744)
        box(z===-1039?amber:d.dim,p-31*s,134.449,z+k*w*.244,11.66,.072,.581)
      }
      const count=fine?15:7
      for(let i=0;i<count;i++){
        const u=range+s*(54+67*i/(count-1))
        box(i%4===1?cast:ink,u,134.39,z,3.186,.101,w*.371)
        if(fine)box(zinc,u,134.424,z,1.377,.072,w*.297)
      }
      for(const k of sides){
        const x=rail+k*6.822
        box(ink,x,134.436,z,2.17,.125,w-4.718)
        box(d.lip,x,134.487,z,1.631,.151,w*.311)
      }
    }
  }
}

// The sliding door has a separate illuminated identifier on each leaf.
// Both emblems have the same deep return as the light casings. The
// zero has an open counter, four is a folded diagonal, foot and downstroke.
function number(d:Yard,s:number) {
  const x=range+s*34.24,y=293.42
  slab(d,[x,y,52.18,62.41,s<0?[8,2,2,8]:[2,8,8,2]],-1060.61,-1057.891,d.service,.518,weld)
  slab(d,[x,y,47.38,57.61,5.36],-1058.02,-1057.427,ink,.244,cast)
  if(s<0)jamb(d,[x,y,32.63,43.64,8.88],-1057.427,1.123,5.72,lamp)
  else {
    d.t.beam(lamp,[x-15,y-3,-1056.986],[x+8,y+20,-1056.986],5.813,1.024)
    d.box(lamp,x+7.521,y,-1056.872,5.791,43.65,1.37)
    d.box(lamp,x+.255,y-5.193,-1056.797,34.92,5.679,1.634)
  }
  if(!d.mid)return
  for(const k of sides){
    const a=x+s*20.439
    d.box(safety,a,y+20*k,-1057.42,1.272,4.248,.813)
    if(d.fine)screw(d,x-s*19.387,y+23.49*k,-1057.45,.618)
  }
}

// Replaceable elastomer blocks sit on telescoping steel dampers. The
// nose remains over ten metres behind the ends of the visible rail paint.
function ram(d:Yard,x:number) {
  const {t,mid,fine,box}=d
  const n=fine?20:mid?14:8
  pad(d,x,-1064.47,54.752,17.252,134,137.28,3.78,weld,.52)
  slab(d,[x,146.356,48.881,20.787,[1.17,1.17,6.398,6.398]],-1071.53,-1062.751,fennel,.907,d.lip)
  for(const s of sides){
    const a=x+13.2*s
    t.pipe(ink,[a,145.52,-1064.37],[a,145.52,-1061.427],7.394,n)
    t.pipe(weld,[a,145.52,-1061.774],[a,145.52,-1059.661],6.174,n)
    t.pipe(zinc,[a,145.52,-1059.903],[a,145.52,-1057.72],4.182,n)
    slab(d,[a,145.52,17.461,13.349,2.892],-1058.176,-1056.694,safety,mid?.384:0,antique)
    slab(d,[a,145.52,14.685,10.812,2.18],-1057.123,-1055.982,ink,mid?.339:0,rib)
    if(mid)for(let i=-2;i<=2;i++)
      box(i===0?d.lip:cast,a+i*2.507,145.52,-1055.942,1.949,i*i===4?6.671:8.32,.476)
  }
  box(ink,x,154.166,-1062.63,22.21,3.63,1.349)
  box(stopLight,x,154.175,-1061.924,19.42,1.317,.407)
  d.g.lamp([x,154.177,-1061.52],stopLight[0],3.09)
  if(fine)for(const s of sides)for(const e of sides)
    screw(d,x+3.816*s,145.39+4.84*e,-1062.708,.423)
}

export function stop(d:Yard) {
  const {box,mid,fine}=d
  for(const s of sides) {
    const a=range+s*205.792,b=range+s*106
    slab(d,[a,238,11.796,208,2.422],-1068.756,-1057.86,d.spine,.737,d.lip)
    box(ink,a,239,-1057.974,5.873,186,1.732)
    for(let j=0;j<3;j++){
      const y=175+j*65
      box(antique,a,y,-1057.24,7.134,25.44,1.335)
      box(j===1?amber:lamp,a,y,-1056.41,2.19,20.64,.729)
      if(!mid) continue
      for(const e of sides){
        box(weld,a,y+14.229*e,-1057.168,8.63,2.564,1.739)
        if(fine)screw(d,a,y+14.229*e,-1056.414,.917)
      }
    }
    // A low-profile cable duct crosses the existing shutter battens
    // on each side without hiding their horizontal green status lines.
    box(cast,b,293.09,-1059.985,197.892,24.97,3.683)
    const q=range+s*131.237
    slab(d,[q,293.42,129.12,20.83,s===1?[1,7,7,1]:[7,1,1,7]],
      -1058.485,-1057.301,rib,.465,d.spine)
    placard(d,s===1?'ARRIVALS':'DISPATCH',q,293.52,-1057.301,117.182,13.421)
    number(d,s)
    ram(d,range+s*gauge)
    slab(d,[range+s*51.716,140.75,69.717,13.5,3.454],-1071.353,-1059.437,d.spine,mid?1.27:0,cast)
    for(let j=0;j<5;j++){
      const p=range+(27+j*12.42)*s
      box(ink,p,140.457,-1058.681,10.76,8.68,3.34,mid?.779:0)
      box(j===4?stopLight:safety,p,141.67,-1056.983,8.427,2.194,.572)
    }
  }
}
