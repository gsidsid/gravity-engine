import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { type V, type Axes, add, mul, sub, unit, X, tau } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { cast, lamp, weld } from '../../fabric/armour'
import { brass, nickel, ochre } from '../lofts/fabric'

const q = Math.SQRT1_2
export const reflectorAxes: Axes = [[0,q,q], X, [0,q,-q]]
const rolled = metal.satin(0xced1c8)
const silver = metal.satin(0xa3adae)
const polar = metal.satin(0xaebac1)
const anodised = metal.satin(0x9fa59f)
const bonding = metal.carbon(0x556469)
const laminate = metal.satin(0x939fa3)

type Point = (h: number, a: number, radius: number) => V
export function parabola(d: Yard, o: V, angle: Point, r: number, f: number) {
  const { t, mid, fine } = d
  const n = fine ? 96 : mid ? 64 : 32
  const sectors = mid ? 16 : 8
  const depth = (u: number) => u*u/(4*f)
  const seat = d.ice ? polar : d.dry ? anodised : silver
  const back: [number,number][] = [[-.092,0],[-.061,.394],[.032,.657],[.183,.945],[.228,1]]
  t.turn(d.service,o,back.map(([h,k])=>[h*r,k*r]),n,reflectorAxes)
  t.turn(nickel,o,[[.228*r,r],[depth(1)*r,r]],n,reflectorAxes)

  // Only the receiving surface and rolled lip are traced. The yoke
  // and rear stiffeners remain exposed to normal snow deposition.
  function surface() {
    // Divide the reflector itself into replaceable gores. A radial seam is
    // cut along the chord, preserving the exact outer ring vertex positions
    // even where a seal starts inside a coarse sector. Use analytical normals
    // for the parabola, including the central apex and expansion joints.
    const stations = fine ? [0,.127,.218,.303,.391,.453,.459,.543,.62,.701,.763,.769,.841,.908,.961,1]
      : mid ? [0,.18,.321,.453,.459,.578,.684,.763,.769,.868,.943,1]
      : [0,.195,.345,.495,.621,.763,.772,.884,1]
    const normal = (a: number, k: number) =>
      unit(sub(reflectorAxes[0],mul([Math.cos(a),q*Math.sin(a),-q*Math.sin(a)],k/(2*f))))
    for (let i=0; i<n; i++) {
      const a=tau*i/n, b=tau*(i+1)/n
      const sector=Math.floor(i*sectors/n)
      const joint=i%(n/sectors) === 0
      const cut=(mid ? .0061 : .0094)*n/tau
      const edge=(k:number) => {
        const l=angle(depth(k),a,k), h=angle(depth(k),b,k)
        const nl=normal(a,k), nh=normal(b,k)
        return {
          p:joint ? [l,add(l,mul(sub(h,l),cut)),h] : [l,h],
          n:joint ? [nl,normal(a+(b-a)*cut,k),nh] : [nl,nh],
        }
      }
      let last=edge(0)
      for (let j=1;j<stations.length;j++) {
        const k=stations[j], row=edge(k)
        const seam=k===.459 || k===.769 || k===.772
        const section=k<=.459 ? 0 : k<=.772 ? 1 : 2
        const sheet=(sector+section)%5===2 ? laminate : seat
        for (let v=0; v<row.p.length-1; v++) {
          const p=[last.p[v],row.p[v],row.p[v+1]]
          const normals=[last.n[v],row.n[v],row.n[v+1]]
          if (j>1) { p.push(last.p[v+1]); normals.push(last.n[v+1]) }
          t.face(p,seam || (v===0 && joint) ? bonding : sheet,reflectorAxes[0],normals)
        }
        last=row
      }
    }
    // A folded inner return hides the heater underneath the frost lip.
    t.turn(rolled,o,[[.201*r,.971*r],[.236*r,1.014*r],[.273*r,1.014*r],
      [.284*r,.981*r],[.248*r,.956*r]],n,reflectorAxes)
  }
  if (d.ice) d.g.heatedFloor(surface)
  else surface()
  if (!mid) return
  t.turn(d.ice ? brass : ink,o,[[.245*r,.947*r],[.258*r,.952*r],
    [.26*r,.958*r],[.247*r,.967*r]],n,reflectorAxes)
  for (let j=0; j<sectors; j++) {
    const a=j*tau/sectors, u=Math.cos(a), v=Math.sin(a)
    const axes: Axes = [reflectorAxes[0],[u,q*v,-q*v],[-v,q*u,-q*u]]
    const material = j%4 ? d.spine : d.ice ? ochre : d.feature
    t.box(material,angle(.272,a,.984),[r*.041,r*.053,r*(j%4 ? .069 : .121)],fine ? r*.004 : 0,axes)
    if (!fine) continue
    t.pipe(j%4?zinc:brass,angle(.283,a,.982),angle(.306,a,.982),r*.015,8)
    t.pipe(ink,angle(.302,a,.982),angle(.314,a,.982),r*.007,6)
  }
}

// Four paired mounting shoes distribute the strut load across adjacent
// panels. Above each fork a single waveguide spar runs to the receiver.
export function feed(d: Yard, o: V, angle: Point, r: number, f: number) {
  const {t,mid,fine}=d
  const at=(h:number) => angle(h,0,0)
  for(let i=0;i<4;i++) {
    const a=(i+.5)*tau/4
    const end=angle(f+.015,a,.047)
    const fork=angle(.391,a,.676)
    if (!mid) {
      t.beam(rib,angle(.191,a,.886),end,r*.029,r*.026)
      continue
    }
    t.beam(rib,fork,end,r*.031,r*.024)
    t.pipe(nickel,angle(.367,a,.687),angle(.424,a,.651),r*.027,8)
    for (const s of sides) {
      const b=a+s*.061
      t.pipe(cast,angle(.188,b,.886),angle(.243,b,.886),r*.038,fine ? 12 : 8)
      t.beam(weld,angle(.233,b,.886),fork,r*.023,r*.019)
      if (fine) t.pipe(brass,angle(.225,b,.886),angle(.251,b,.886),r*.026,8)
    }
    if (fine) {
      const A=angle(.492,a,.547),B=angle(.789,a,.218)
      t.beam(nickel,A,B,r*.036,r*.029)
    }
  }
  const n=fine ? 32 : mid ? 20 : 10
  t.pipe(cast,at(f-.114),at(f+.073),r*.071,n,r*.135)
  t.pipe(d.feature,at(f+.058),at(f+.161),r*.119,n,r*.047)
  t.pipe(lamp,at(f+.151),at(f+.172),r*.027,n)
  if(!mid)return
  t.band(nickel,o,(f+.124)*r,(f+.182)*r,.069*r,.034*r,.009*r,24,reflectorAxes)
  t.pipe(weld,at(f-.109),at(f-.056),r*.091,n)
  t.pipe(brass,at(f+.026),at(f+.054),r*.133,n)
  t.pipe(rib,at(.02),at(.103),r*.143,n,r*.118)
  t.pipe(brass,at(.091),at(.141),r*.083,n,r*.061)
  if (!fine) return
  t.pipe(ink,at(.136),at(.149),r*.052,16)
  for (let i=0; i<8; i++) {
    const a=tau*i/8
    t.pipe(zinc,angle(.097,a,.101),angle(.119,a,.101),.009*r,6)
    t.beam(nickel,angle(f-.073,a,.077),angle(f+.051,a,.133),.016*r,.013*r)
  }
}
