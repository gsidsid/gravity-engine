import { add, sub, mul, cross, dot, unit, type V, type Coating, Y } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import type { Car } from '../../../urban/fleet/schedule'

export const ceramic = metal.ceramic(0xbeb8a7), black = metal.carbon(0x1b242b)
export const edge = metal.satin(0x868b87), bronze = metal.satin(0xb48952)
export const rubber = metal.elastic(0x161a1e), obsidian = metal.glass(0x0f1a22)
export const orange = metal.amber(0xcf7537), red = metal.glass(0xa7312b)
export const panel = metal.carbon(0x444b4b), lens = metal.glass(0x485f66)
export const wax = metal.cord(0x3b3b36), lining = metal.cord(0x21262b)
export const cool = metal.optic(0x8cbab6), white = metal.optic(0xffd9a1)
export const mix = (a: V, b: V, k: number): V => add(a, mul(sub(b, a), k))
export const nrm = (a: V, b: V, c: V, out: V) => {
  const n = unit(cross(sub(b, a), sub(c, a)))
  return dot(n, out) < 0 ? mul(n, -1) : n
}

// A stamped sheet may change both its camber and slope at the shoulder.
// Keep planar elements indexed quads. Split twisted panels along the
// shorter diagonal, with the normal set independently for each triangle.
export function sheet(b: Car, m: Coating, a: V, c: V, d: V, e: V, out: V) {
  const { t } = b
  const ac = sub(c, a), ad = sub(d, a), ce = sub(e, c)
  const n = cross(ac, ad)
  const h = dot(n, ce)
  if (h*h < 1.e-14*dot(n,n)) t.face([a,c,d,e], m, out)
  else if (dot(ad,ad) < dot(ce,ce)) {
    t.face([a,c,d],m,out)
    t.face([a,d,e],m,out)
  } else {
    t.face([a,c,e],m,out)
    t.face([c,d,e],m,out)
  }
}

export function mould(b: Car, m: Coating, points: V[], direction: V, depth: number, lip = 0.009) {
  const { t, mid } = b
  const centre = mul(points.reduce(add), 1 / points.length)
  const inset = Math.min(lip,depth * 0.46)
  const back = points.map(p => sub(p, mul(direction, depth)))
  const rim = mid ? points.map(p => sub(p, mul(direction, inset))) : points
  const face = mid ? points.map(p => add(p, mul(unit(sub(centre,p)), inset * 1.37))) : points
  t.face(back, m, mul(direction,-1))
  t.face(face, m, direction)
  for (let i = 0; i < points.length; i++) {
    const j = (i+1) % points.length
    const out = sub(mix(points[i],points[j],0.5),centre)
    sheet(b,m,back[i],back[j],rim[j],rim[i],out)
    if (mid) sheet(b,m,rim[i],rim[j],face[j],face[i],direction)
  }
}

// Profiles in the longitudinal plane. Return the exposed skin to the
// pillar, instead of a paper-thin stripe on the body.
export function cheek(b: Car, s: number, x: number, m: Coating,
                      points: [z:number,y:number][], depth: number, lip?: number) {
  mould(b,m,points.map(([z,y])=>[s*x,y,z]),[s,0,0],depth,lip)
}

// Station-based hollow fold, in the plane of either terminal bumper.
// q = positive recess from the regulatory plane. A negative shoulder
// offset at the outer end produces the swept jaw below a lamp housing.
export type End = [d:number, width:number, y:number, h:number, cut:number, x?:number]
export function casting(b: Car, s: number, m: Coating, rows: End[]) {
  b.t.loft(m,rows.map(([d,w,y,h,k,x=0])=>[-d,w*.5,h*.5,k,x*s,y]),
    [0,0,s*b.nose],[[0,0,s],[s,0,0],Y])
}

export function hem(b: Car, m: Coating, p: V[], width: number, height=width) {
  for(let j=1;j<p.length;j++)
    b.t.beam(m,p[j-1],p[j],width,height,b.fine ? Math.min(width,height)*0.16 : 0)
}

// A real open mouth. The vanes run into a separate back plate rather
// than being printed onto the forward surface of an extrusion.
export function duct(b:Car,s:number,points:[number,number][],m:Coating,vanes:number,d=.029) {
  const {t,nose,mid,fine}=b
  const x=points.reduce((a,v)=>a+v[0]/points.length,0)
  const y=points.reduce((a,v)=>a+v[1]/points.length,0)
  const at=(u:number,v:number,h:number):V=>[u,v,s*(nose-h)]
  const ring=(k:number,h:number)=>points.map(([u,v])=>at(x+k*(u-x),y+k*(v-y),h))
  const levels=fine?[[1,.347],[1,d+.018],[.972,d],[.891,d],[.844,d+.021],[.791,.219]]:
    mid||vanes===0?[[1,.347],[1,d],[.809,.212]]:[[1,.347],[.943,d+.036]]
  let last=ring(1,.347)
  const dir=Math.sign(points.reduce((v,p,i)=>v+p[0]*points[(i+1)%points.length][1]-p[1]*points[(i+1)%points.length][0],0))
  for(let i=1;i<levels.length;i++){
    const next=ring(levels[i][0],levels[i][1])
    const sign=dir*Math.sign(levels[i-1][1]-levels[i][1])
    for(let j=0;j<last.length;j++) {
      const k=(j+1)%last.length
      const a=last[j], c=last[k]
      const out:V=sign?[sign*(c[1]-a[1]),sign*(a[0]-c[0]),0]:[0,0,s]
      sheet(b,i===1?black:i===2?m:i===3?edge:panel,a,c,next[k],next[j],out)
    }
    last=next
  }
  t.face(last,rubber,[0,0,s])
  if(!mid||vanes===0)return last
  const ymin=Math.min(...last.map(a=>a[1])),ymax=Math.max(...last.map(a=>a[1]))
  const count=fine?vanes:Math.ceil(vanes/2)
  const h=Math.min(.019,(ymax-ymin)*.37/count)
  for(let i=0;i<count;i++){
    const y=ymin+(ymax-ymin)*(i+.5)/count
    const cross:number[]=[]
    for(let j=0;j<last.length;j++){
      const a=last[j],c=last[(j+1)%last.length]
      if((a[1]>y)!==(c[1]>y))cross.push(a[0]+(c[0]-a[0])*(y-a[1])/(c[1]-a[1]))
    }
    const lo=Math.min(...cross),hi=Math.max(...cross)
    const front=d+.043
    t.box(black,at((lo+hi)/2,y,(front+.234)/2),[hi-lo-.012,h,.234-front])
    if(fine) t.box(edge,at((lo+hi)/2,y+.002,front),[hi-lo-.031,h*.41,.009])
  }
  return last
}

// Sections through the cast mirror and surround, from the recessed
// rear glass to the ranging camera. The 3 mm rolled lip runs into flats.
// Changing a corner radius must not move the straight sealing surfaces.
type Casing = [z:number, x:number, y:number, radius:number, paint:Coating]
export function mirror(b:Car,s:number,root:V,reach:number) {
  const {t,mid,fine,theme}=b
  const ice=theme==='ice',rock=theme==='badlands'
  const base:V=[s*(b.half-.081),root[1]+.072,root[2]-reach]
  const at=(x:number,y:number,z:number):V=>add(base,[s*x,y,z])
  const boss=at(-.036,-.027,.014)
  t.beam(black,root,boss,.037,.049,mid?.007:0)
  if(mid){
    // Shallow rubber bellows at the door seam and a breakaway ball
    // beneath the housing. The lens is the last thing to hit a wall.
    t.beam(rubber,mix(root,boss,-.045),mix(root,boss,.359),.057,.069,.011)
    t.pipe(black,at(-.036,-.059,.014),at(-.036,-.016,.014),.029,fine?14:8,.032)
    if(fine){
      t.pipe(edge,at(-.036,-.051,.014),at(-.036,-.046,.014),.032,14)
      t.beam(panel,mix(root,boss,.311),mix(root,boss,.433),.052,.064,.008)
    }
  }
  const cap=b.model===4?black:ice?b.livery:rock?panel:b.ink
  const stations:Casing[]=[
    [-.082,.061,.033,.009,lens],
    [-.092,.062,.034,.009,obsidian],
    [-.092,.067,.039,.012,rubber],
    [-.086,.073,.044,.014,black],
  ]
  if(mid)stations.push([-.065,.074,.045,.014,black],[-.061,.076,.047,.015,ice?bronze:edge])
  stations.push([-.034,.077,.048,.016,cap],[.026,.073,.044,.015,cap])
  if(fine)stations.push([.055,.064,.039,.015,cap],[.081,.05,.032,.014,cap])
  stations.push([.097,.032,.022,.012,cap],[.101,.026,.018,.009,panel])
  const count=fine?4:mid?2:1
  const directions:Array<[number,number,number,number]>=[]
  for(let q=0;q<4;q++)for(let k=0;k<=count;k++){
    const a=Math.PI*.5*(q+k/count)
    directions.push([Math.cos(a),Math.sin(a),q===0||q===3?1:-1,q<2?1:-1])
  }
  let prev:V[]=[]
  for(const [j,[z,x,y,r,m]] of stations.entries()){
    const ring=directions.map(([u,v,l,h])=>at((x-r)*l+r*u,(y-r)*h+r*v,z))
    if(j===0)t.face(ring,lens,[0,0,-1])
    else {
      // Analytic normals on the bends, hard creases at the die split.
      // Each pair of adjacent sections has the same radii at the
      // tangencies, eliminating the flat black wedges on the return.
      const ns=directions.map(([u,v],i)=>{
        const delta=sub(ring[i],prev[i])
        const radial:V=[s*u,v,0]
        return unit([radial[0]*delta[2],v*delta[2],-dot(radial,delta)])
      })
      for(let i=0;i<ring.length;i++){
        const k=(i+1)%ring.length
        t.face([prev[i],prev[k],ring[k],ring[i]],m,add(ns[i],ns[k]),[ns[i],ns[k],ns[k],ns[i]])
      }
    }
    prev=ring
  }
  t.face(prev,black,[0,0,1])
  const n=fine?16:8
  t.pipe(black,at(0,0,.094),at(0,0,.103),.015,n)
  if(!mid)return
  t.pipe(edge,at(0,0,.102),at(0,0,.105),.012,n,.011)
  t.pipe(obsidian,at(0,0,.104),at(0,0,.107),.008,n)
  // Outboard repeater, recessed in a returning strip. It remains
  // inside the lane envelope at all three levels of detail.
  t.beam(rubber,at(.071,-.009,-.048),at(.068,-.009,.028),.018,.012,.002)
  t.beam(orange,at(.076,-.009,-.043),at(.073,-.009,.024),.008,.006)
  if(!fine)return
  if(ice){
    // Heater bus with two independent returns on the dry side.
    for(const k of [-1,1])
      t.box(bronze,at(-.003,.028*k,-.0825),[.094,.0019,.002])
  }else if(rock){
    // Spaced hardened guide cheeks protect the ranging window.
    for(const k of [-1,1])
      t.beam(edge,at(.019*k,.001,.094),at(.019*k,.001,.11),.021,.006,.001)
  }else {
    t.beam(black,at(-.054,.041,-.095),at(.054,.041,-.095),.006,.017,.001)
    t.pipe(rubber,at(-.049,.039,-.091),at(-.049,.042,-.057),.004,8)
  }
}
