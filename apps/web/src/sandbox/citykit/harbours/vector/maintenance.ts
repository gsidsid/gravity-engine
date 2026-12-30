import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { pad, slab, weld } from '../../fabric/armour'
import { brass, gum, nickel, ochre, porcelain, tread } from '../lofts/fabric'

// The edge follows the four mitres. Interrupt each extrusion at a
// separate corner casting so two rail ends never share a top surface.
function edge(d: Yard, x: number, y: number, z: number, a: number, b: number, cut: number) {
  const { t, box, fine, mid } = d
  const pts = [[a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut],
    [-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut]]
  for (let i=0;i<8;i++) {
    const [u,v]=pts[i], [p,q]=pts[(i+1)%8]
    const l=Math.hypot(p-u,q-v)
    const pt=(s:number,h:number):V=>[x+u+(p-u)*s/l,y+h,z+v+(q-v)*s/l]
    box(i%2 ? d.spine : d.lip,x+u,y+.759,z+v,1.697,1.911,1.668)
    t.beam(d.spine,pt(.626,.223),pt(l-.626,.223),.712,1.094)
    t.beam(nickel,pt(.583,1.512),pt(l-.583,1.512),.326,.537)
    if (!mid) continue
    const n=Math.ceil(l/(fine ? 6.411 : 14.817))
    if (fine) t.beam(weld,pt(.691,1.025),pt(l-.691,1.025),.174,.244)
    for(let k=1;k<n;k++)
      box(k%7 ? d.lip : ochre,x+u+(p-u)*k/n,y+.84,z+v+(q-v)*k/n,.389,1.577,.435)
  }
}

const laneWidth=6.47

// Flush non-slip walkway with replaceable access covers. The lane meets
// a sealed entry at one end and the foot of a ladder at the other.
function lane(d: Yard, x: number, y: number, z: number, length: number, alongX: boolean) {
  function treadway() {
    const { box, mid, fine }=d
    const w=alongX ? length : laneWidth, h=alongX ? laneWidth : length
    box(tread,x,y+.032,z,w,.241,h)
    if (!mid) return
    for (const s of sides)
      box(s===1 ? ochre : nickel,x+(alongX?0:2.76*s),y+.143,z+(alongX?2.76*s:0),
        alongX?length-.67:.274,.174,alongX?.274:length-.67)
    const n=Math.floor(length/(fine ? 8.27 : 19.41))
    for (let i=1;i<n;i++) {
      const t=length*(i/n-.5)
      box(i%4 ? ink : d.spine,x+(alongX?t:0),y+.157,z+(alongX?0:t),
        alongX?.233:4.824,.193,alongX?4.824:.233)
    }
  }
  if (d.ice) d.g.heatedFloor(treadway)
  else treadway()
}

// Stop each branch exactly at the crosswalk. Small gaps here leave an
// exposed step in the heated route and trap meltwater under the grating.
function branch(d: Yard,x:number,y:number,z:number,cross:number) {
  const end=cross-laneWidth*.5
  lane(d,x,y,(z+end)*.5,end-z,false)
}

function stairHead(d: Yard, x:number, y:number, z:number) {
  const {box,mid,fine}=d
  pad(d,x,z,14.179,12.774,y-.166,y+4.094,1.487,d.spine,.41)
  pad(d,x,z,14.881,13.158,y+3.916,y+4.578,1.841,nickel,.162)
  const m=z+6.387
  box(ink,x,y+1.775,m+.142,4.137,3.751,.638)
  if (!mid) return
  for (const s of sides) {
    box(d.service,x+s*.86,y+1.683,m+.376,1.646,3.159,.529)
    box(weld,x+s*4.3,y+1.667,m+.344,1.623,3.43,1.056)
    box(ochre,x+s*4.3,y+1.958,m+.902,1.124,.46,.236)
  }
  box(d.light,x,y+3.372,m+.463,3.477,.296,.481)
  if (!fine) return
  for(const s of sides)
    box(gum,x+s*.822,y+2.046,m+.656,.773,.598,.173)
  box(zinc,x+.411,y+1.106,m+.658,.416,.113,.204)
  box(rib,x,y+4.612,z,9.787,.291,7.541)
  for(const k of [-1,0,1]) box(d.alum,x+k*3.114,y+4.767,z,2.764,.229,6.778)
}

// Roof cabinets share the mounting rail but different heat rejection.
// Frost has heated return bends. Copper covers its filter elements with
// refractory guards. Range exposes a bank of folded ventilation louvres.
function cabinets(d:Yard,x:number,y:number,z:number,w:number) {
  const {box,t,mid,fine}=d
  pad(d,x,z,w,16.143,y-.261,y+1.423,2.178,rib,.247)
  pad(d,x,z,w-2.73,13.666,y+1.189,y+2.661,1.637,d.ice ? d.service : ink,.283)
  const count=Math.max(3,Math.floor(w/(d.dry ? 13 : d.ice ? 20 : 6)))
  const pitch=(w-6.38)/count
  for(let k=0;k<count;k++){
    const a=x+(k+.5-count*.5)*pitch
    if(d.ice){
      for(const s of sides) {
        const b=z+2.912*s
        t.pipe(k%2?nickel:porcelain,[a-pitch*.44,y+2.757,b],[a+pitch*.44,y+2.757,b],1.033,mid?10:6)
        box(weld,a+s*pitch*.413,y+2.829,z,2.12,2.312,8.017)
        if (fine) box(brass,a+s*pitch*.413,y+4.013,z,1.418,.39,5.999)
      }
    } else if (d.dry){
      pad(d,a,z,pitch-.84,11.571,y+2.316,y+3.883,1.276,k%2 ? d.feature : d.hull,.316)
      if(mid) box(weld,a,y+3.932,z,1.287,.604,10.493)
    } else {
      box(k%4 ? d.lip : d.spine,a,y+2.873,z,pitch*.577,1.711,11.737)
      if (fine) box(zinc,a,y+3.714,z,pitch*.268,.284,10.925)
    }
  }
  if (!mid) return
  for (const s of sides) box(d.hull,x,y+1.896,z+7.273*s,w-5.714,2.073,1.327)
}

export function controlRoof(d:Yard,x:number,y:number,z:number,w:number,v:number) {
  const a=w*.5,b=v*.5
  edge(d,x,y,z,a-3.949,b-3.67,32.73)
  const c=d.ice ? 81.79 : d.dry ? -10.81 : 34.83
  const hub=x+c, front=z+b-15.977
  stairHead(d,hub,y,z-57.41)
  const side=a-(d.ice || d.dry ? 36.86 : 58)
  branch(d,hub,y,z-57.41+6.387,front)
  lane(d,x,y,front,2*side+laneWidth,true)
  for (const s of sides) {
    const ox=d.ice ? s*151 : d.dry ? s<0 ? -118 : 106 : s<0 ? -109 : 151
    const at=x+ox
    const dish = d.ice || (d.dry ? s<0 : s>0)
    const stop=z+(dish ? .5185*(d.ice ? 78 : d.dry ? 77 : 82) : 45.5)
    branch(d,at,y,stop,front)
    const aft=z-b+21.44
    cabinets(d,at,y,aft,d.ice ? 72.6 : d.dry ? 98.186 : 108.7)
    // The sealed pair runs below the mast lead on the opposite side.
    const run=at+(s>0?13.07:-13.07)
    const end=z-(dish ? 39.11 : 43.13)
    d.box(ink,run,y+.546,(aft+end)*.5,5.71,1.753,end-aft)
    if (!d.mid) continue
    for(const k of sides) {
      const p=run+1.398*k
      d.t.pipe(k===1?brass:nickel,[p,y+1.621,aft+4.731],[p,y+1.621,end-.329],.745,8)
    }
    for(const t of [.24,.58,.867])
      d.box(weld,run,y+1.546,aft+t*(end-aft),6.237,2.272,1.429)
    branch(d,x+s*side,y,z-b+34.12,front)
    const q=x+s*(side-9.15)
    d.box(d.service,q,y+1.423,z-21,10.211,3.12,18.661,.61)
    d.box(nickel,q,y+3.004,z-21,9.187,.527,16.732)
    for(const j of [-1,0,1])
      d.box(rib,q,y+3.329,z-21+5.441*j,7.61,.641,3.935)
  }
}

// The off-axis receivers sit on different pier widths. Keep the air
// intake and VHF mast reservations outside the working side of the walk.
export function receiverRoof(d:Yard,x:number,y:number,z:number,w:number,v:number,cut:number) {
  edge(d,x,y,z,w*.5-4.11,v*.5-4.88,cut+1.62)
  const side=d.ice ? -1 : 1
  const offset=d.ice ? 0 : d.dry ? -14 : 11
  const radius=d.ice ? 81 : d.dry ? 93 : 59
  const a=x+side*(w*.5-19.42)
  const b=z+(d.dry ? 17 : 67)
  const near=z+offset+.5185*radius
  const front=d.dry ? z+54.3 : z+77.87
  stairHead(d,a,y,b)
  branch(d,x,y,near,front)
  lane(d,(x+a)*.5,y,front,Math.abs(x-a)+9.73,true)
  branch(d,a,y,b+6.387,front)
  if (d.ice) cabinets(d,x-16,y,z-78.615,78.12)
}

// Keep the lip of the observation path clear of the turntable. The
// fixed ladder lands on the front apron outside the azimuth bearing.
export function climb(d:Yard,x:number,y:number,z:number,h:number) {
  const {box,mid,fine}=d
  for (const s of sides)
    box(d.lip,x+.93*s,y+h*.5+.553,z+.368,.273,h+1.438,1.086)
  box(ochre,x,y+h-.33,z+.398,2.901,.373,1.113)
  if (!mid) return
  const steps=Math.ceil(h/(fine?.336:.93))
  for(let i=0;i<steps;i++)
    box(i===0?ochre:zinc,x,y+(i+.5)*h/steps,z+.791,1.931,.128,.221)
  for(const s of sides)
    box(nickel,x+.93*s,y+h+.392,z+.163,.259,.201,2.297)
}

export function positioner(d:Yard,x:number,y:number,z:number,r:number,axle:V) {
  const { t, box, mid, fine }=d
  const n=fine ? 24 : 12
  climb(d,x,y,z+.5185*r,.137*r)
  for(const s of sides) {
    const u=x+.334*r*s
    const motor:V=[u,y+.286*r,z+.219*r]
    const crank:V=[u,y+.553*r,z-.049*r]
    box(d.spine,u,y+.219*r,z+.225*r,.147*r,.172*r,.268*r,.016*r)
    t.pipe(nickel,motor,crank,.047*r,n)
    const seal:V=[u,y+.418*r,z+.087*r]
    t.pipe(d.service,motor,seal,.074*r,n)
    if (!mid)continue
    t.pipe(brass,[u,y+.395*r,z+.11*r],[u,y+.428*r,z+.077*r],.079*r,n)
    const front=z+.359*r
    slab(d,[u,y+.213*r,.119*r,.118*r,.018*r],front-.51,front+.743,rib,.213,nickel)
    box(ochre,u,y+.244*r,front+.752,.086*r,.018*r,.357)
    const cap:V=[x+s*.514*r,axle[1],axle[2]]
    const pin:V=[x+s*.496*r,axle[1],axle[2]]
    t.pipe(ink,pin,cap,.069*r,n)
    t.pipe(nickel,[cap[0]-s*.008*r,cap[1],cap[2]],[cap[0]+s*.016*r,cap[1],cap[2]],.041*r,8)
    if (fine) for (const k of sides) {
      box(ink,u+.037*r*k,y+.212*r,front+.815,.011*r,.032*r,.461)
      t.pipe(zinc,[u+.031*r*k,y+.18*r,front+.585],[u+.031*r*k,y+.18*r,front+1.168],.007*r,6)
    }
  }
  if (!mid)return
  t.band(weld,[x,y,z],.146*r,.168*r,.489*r,.443*r,.003*r,fine ? 48 : 32,[Y,Z,X])
  for(let i=0;i<(fine?24:12);i++){
    const a=Math.PI*(i+.5)/(fine?12:6)
    const u=x+.433*r*Math.cos(a),b=z+.433*r*Math.sin(a)
    t.pipe(i%3?zinc:brass,[u,y+.182*r,b],[u,y+.214*r,b],.018*r,6)
  }
}
