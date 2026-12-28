import type { Coating, V } from '../../vessel/geometry'
import { metal, formedTube } from '../../port/metalwork'
import { type Bench, seal, zinc, edge, pair, soot, strip, linen } from '../tenants/workbench'
import { iron, gauge, mesh, casting, tin, brass, sleeve, varnish, drawer, ledge } from './wallFittings'

const cotton = metal.grit(0xb6af94)
const hemp = metal.grit(0x79624c)
const denim = metal.grit(0x3b4d55)
const blanket = metal.grit(0x595f51)
const indicia = metal.grit(0x7b4034)

// A length of unfinished cloth draped over a hot roller. The first
// course crosses the cylinder, the last two make up the turned hem.
// Vary the hanging length and fold tension with the stock on each bar.
function boltOfCloth(b: Bench, x: number, y: number, w: number, drop: number, m: Coating, ticket: number) {
  const {at, t, fine, lod} = b
  const n = fine ? 16 : lod ? 8 : 3
  const cap = .056
  const stitch = drop-.074
  const bar = .223
  const stations = lod ? [[.041,bar-.015],[.032,bar+.041],[-.038,bar+cap],[-.304,bar+cap],
    [-stitch,bar+.053],[-stitch-.023,bar+.053],[-drop,bar+.052],[-drop+.012,bar+.032]]
    : [[.031,bar],[-.074,bar+cap],[-drop,bar+cap]]
  const rows: V[][] = []
  for (const [v,d] of stations) {
    const f = Math.max(0,-v/drop)
    const row: V[] = []
    for(let i=0;i<=n;i++){
      const s=i/n
      const u=w*(s-.5)*(1-.052*f)
      const bend=Math.sin(17*s+ticket)+.55*Math.cos(24*s+.4*ticket)
      row.push(at(x+u+.014*f*Math.sin(ticket), y+v-.023*f*f*Math.sin(s*4+ticket), d+f*(bend*.025+.006)))
    }
    rows.push(row)
  }
  for(let j=1;j<rows.length;j++)for(let i=1;i<=n;i++) {
    const a=rows[j-1],c=rows[j]
    const cloth=j===5?(ticket===2?cotton:indicia):j===7?blanket:m
    const normal:V=j===1?[0,1,.22]:j===7?[0,-1,.1]:[0,0,1]
    // Triangles follow the fold through the hem even if the lengths of
    // neighbouring pleats differ. Neither seam floats in front of it.
    t.face([a[i-1],c[i-1],c[i]],cloth,normal)
    t.face([a[i-1],c[i],a[i]],cloth,normal)
  }
}

function roller(b: Bench) {
  const { t, at, box, fine, lod, dry, ice, stamp } = b
  const x=1.292,w=1.706
  box(iron,x,1.781,.038,w,2.757,.094)
  box(mesh,x,1.88,.073,w-.159,1.486,.073)
  const y=2.434
  t.pipe(tin,at(x-w*.5+.015,y,.223),at(x+w*.5-.015,y,.223),.048,lod?12:6)
  for(const s of pair){
    const a=x+s*(w*.5-.055)
    box(b.coat,a,1.92,.113,.102,1.955,.122)
    box(casting,a,y,.192,.108,.173,.234)
    if (lod) {
      t.pipe(brass,at(a,y,.302),at(a,y,.317),.042,10)
      b.bolt(a,y,.317,.016)
      box(soot,a,y-.445,.172,.03,.399,.017)
    }
  }
  if (ice) {
    boltOfCloth(b,x-.403,y,.517,1.038,denim,1)
    boltOfCloth(b,x+.272,y,.742,1.264,cotton,2)
  } else if (dry) {
    boltOfCloth(b,x-.478,y,.382,1.183,blanket,3)
    boltOfCloth(b,x-.035,y,.372,.898,hemp,5)
    boltOfCloth(b,x+.433,y,.482,1.063,denim,6)
  } else {
    boltOfCloth(b,x-.32,y,.749,1.206,cotton,4)
    boltOfCloth(b,x+.418,y,.557,.961,denim,7)
  }
  ledge(b,x,1.027,.068,w,.329)
  box(b.coat,x,.708,.157,w-.109,.462,.251)
  for(const s of pair) drawer(b,x+.383*s,.703,.282,.736,.406,s>0?casting:b.coat)
  box(b.coat,x,2.813,.127,w-.078,.379,.163)
  if(!lod)return
  box(seal,x,2.819,.21,w-.214,.248,.039)
  stamp(ice?'DECON':dry?'CANVAS':'LINEN',linen,x,2.819,.2295,.127)
  strip(b,x,2.602,.177,w-.172,b.lamp)
  if(fine)b.wear(x,2.998,.2085,w-.168,.039,dry?11:5,3)
}

// Return-side plant is serviced from above the iron. The steam hose,
// insulation and shut-off remain inside the 46 cm service cavity.
function pressureBank(b: Bench) {
  const { t, at, box, fine, lod, dry, ice, accent } = b
  const x=3.29
  const n=fine ? 14 : 8
  box(iron,x,1.896,.041,2.098,3.406,.099)
  box(mesh,x,1.725,.099,1.788,2.069,.078)
  ledge(b,x,.695,.085,2.108,.33)
  const a=x-.52
  if (ice) {
    // Insulated cylinder, stainless compression collars and a bottom
    // condensate trap accessible behind a removable service cover.
    t.pipe(sleeve,at(a,.954,.247),at(a,2.702,.247),.192,n)
    t.pipe(b.coat,at(a,1.091,.247),at(a,2.554,.247),.205,n)
    for (const y of [1.19,2.454]) {
      box(casting,a,y,.149,.657,.083,.14)
      t.pipe(tin,at(a,y-.045,.247),at(a,y+.046,.247),.211,n)
      if (lod) for(const s of pair)b.bolt(a+s*.269,y,.219)
    }
    box(accent,a,.856,.21,.342,.33,.287)
    if (lod) {
      box(seal,a,1.897,.443,.13,.428,.023)
      box(tin,a,1.899,.457,.056,.359,.011)
      box(accent,a,1.929,.463,.104,.021,.008)
    }
  } else if (dry) {
    // Open copper risers and a slatted shield over the dusty intake.
    for(const s of pair) {
      const q=a+s*.217
      t.pipe(brass,at(q,.682,.224),at(q,2.912,.224),.068,n)
      for(const y of [.912,2.576]){
        t.pipe(casting,at(q,y-.089,.224),at(q,y+.089,.224),.091,n)
        box(zinc,q,y,.167,.24,.091,.164)
      }
    }
    box(mesh,a,1.798,.326,.8,1.176,.103)
    for (let j=0;j<(lod?8:4);j++) box(j===1?b.coat:casting,a,1.331+j*(lod?.129:.258),.39,.864,.052,.098)
    if(lod)for(const s of pair) box(iron,a+s*.401,1.789,.392,.042,1.245,.12)
  } else {
    // The fine mesh sits behind a bank of exposed drain loops.
    const count=lod ? 4 : 2
    for(let i=0;i<count;i++){
      const q=a+((i+.5)/count-.5)*.764
      t.pipe(zinc,at(q,.741,.202),at(q,2.761,.202),.073,n)
      if (lod) for (const y of [1.158,2.164])
        t.pipe(brass,at(q,y-.076,.202),at(q,y+.083,.202),.086,n)
    }
    for(const y of [.81,1.851,2.684])
      box(casting,a,y,.219,.971,.103,.229)
  }
  const q=x+.458
  box(casting,q,2.396,.169,.854,.588,.237)
  gauge(b,q-.169,2.404,.2875,ice?.164:dry?.814:-.42)
  box(accent,q+.198,2.393,.302,.22,.314,.09)
  if (lod) {
    box(soot,q+.198,2.373,.351,.157,.208,.036)
    box(iron,q+.198,2.4,.39,.106,.104,.078)
    box(tin,q+.198,2.422,.43,.079,.024,.014)
    for(const s of pair)b.bolt(q+.368,2.399+s*.202,.2875,.011)
  }
  for (const s of pair) {
    const r=q+s*.178
    t.pipe(s>0?brass:edge,at(r,.675,.213),at(r,2.201,.213),s>0?.057:.075,n)
    box(iron,r,1.013,.196,.181,.106,.161)
    if (!lod) continue
    t.pipe(zinc,at(r,1.515,.213),at(r,1.681,.213),.095,n)
    t.pipe(tin,at(r,1.592,.261),at(r,1.592,.368),.044,10)
    t.beam(s>0?varnish:b.coat,at(r,1.596,.369),at(r+s*.096,1.356,.369),.062,.065)
  }
  box(b.coat,x,3.142,.126,2.041,.671,.206)
  if (!lod) return
  box(soot,x+.401,3.148,.227,.974,.421,.055)
  for(let j=0;j<4;j++)box(casting,x+.406,3.014+.088*j,.264,.914,.029,.061)
  b.stamp(ice?'PURGE':dry?'DRAIN':'STEAM',linen,x-.51,3.151,.229,.118)
  formedTube(t,ice?sleeve:brass,[
    at(q-.245,2.668,.167),at(q-.245,2.798,.167),at(q+.253,2.798,.167),at(q+.253,2.668,.167),
  ],.041,.055,fine?10:6)
  if(fine)b.wear(x,3.468,.229,1.957,.061,dry?12:6,4)
}

export function pressRack(b: Bench) {
  roller(b)
  pressureBank(b)
}
