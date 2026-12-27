import type { Coating, V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { Elevation } from './reveals'

const dust = metal.grit(0x806451)
const burnt = metal.satin(0x654b41)
const scale = metal.carbon(0x4b3c36)
const wear = metal.satin(0xaa8868)
const oxideSkin = metal.grit(0x785044)
const dustSeal = metal.carbon(0x453834)

/** Press the service access directly into the panel. 'along' runs down
 * its slope, 'inset' is normal to the sheet. The diagonal of each mitre
 * advances by the same distance as the straight lands, keeping the
 * 45-degree break continuous all the way round the replacement lid. */
function access(f: Elevation,left: number,right: number,y: number,hinge: number,
  reach: number,lip: Coating,lid: Coating) {
  const {point,site}=f
  const t=site.g.g
  const d=hinge+reach-.119,len=Math.hypot(d,.202)
  const s=.202/len,c=d/len
  const at=(x: number,along: number,inset=0)=>
    point(x,y+.353-along*s-inset*c,hinge-along*c+inset*s)
  const pad=Math.min(len*.172,.247)
  const angle=Math.min(len*.12,.251)
  const drop=Math.min(len*.059,.093)
  const outline=(h: number)=>{
    const b=pad+h,k=angle-(2-Math.SQRT2)*h
    const l=left+b,r=right-b,z=len-b
    return [at(l+k,b,h),at(r-k,b,h),at(r,b+k,h),at(r,z-k,h),
      at(r-k,z,h),at(l+k,z,h),at(l,z-k,h),at(l,b+k,h)]
  }
  const rim=[at(left,0),at(right,0),at(right,len),at(left,len)]
  const seat=outline(0),plate=outline(drop)
  const up: V=[0,1,0]
  for(let i=0;i<4;i++){
    const j=(i+1)%4,k=2*i
    t.face([rim[i],rim[j],seat[k+1],seat[k]],lip,up)
    t.face([rim[j],seat[2*j],seat[k+1]],lip,up)
  }
  for(let i=0;i<8;i++) {
    const j=(i+1)%8
    t.face([seat[i],seat[j],plate[j],plate[i]],i===4?wear:dustSeal,up)
  }
  t.face(plate,lid,up)
}

/** A dry-climate sun screen seen from above. Each bank pivots on the
 * same inboard line, but the first service bay is withdrawn from the
 * street. Real gaps expose the rail and the windows between the blades.
 * The carrier, return and lever occupy the original shade envelope. */
export function sunBanks(f: Elevation,l: number,r: number,y: number,depth: number,reach: number,
  handed: boolean) {
  const {site,n,point}=f
  const {p,near,g,style}=site
  const w=r-l
  const banks=Math.min(6,Math.max(2,Math.round(w/6.43)))
  const pitch=w/banks
  const gap=Math.min(.361,pitch*.082)
  const side: V=[n[2],0,-n[0]]
  const other: V=[-n[2],0,n[0]]
  const hinge=depth*.817
  // Upper drip, folded leading edge and soot-trapping lower return.
  const section=(x: number,k: number)=>[
    point(x,y+.353,hinge),
    point(x,y+.151,-k+.119),
    point(x,y+.032,-k),
    point(x,y-.111,-k+.143),
    point(x,y-.093,hinge),
  ]
  const carrier=depth*.735
  const t=g.g
  const z=depth+.016
  const guide=(x: number)=>[
    point(x,y+.393,z),point(x,y+.365,carrier),point(x,y-.151,carrier),point(x,y-.203,z),
  ]
  const a=guide(l-.062),b=guide(r+.062)
  t.face(a,scale,other)
  t.face(b,p.frame,side)
  t.face([a[0],a[1],b[1],b[0]],burnt,[0,1,0])
  t.face([a[1],a[2],b[2],b[1]],p.frame,n)
  t.face([a[2],a[3],b[3],b[2]],scale,[0,-1,0])
  const key=(site.index*7+Math.round(y*2.1))%banks
  const reduced=handed?key:banks-1-key
  const stock: Coating[]=[dust,site.back,burnt,oxideSkin]
  const end=handed?1:-1
  for(let i=0;i<banks;i++){
    const left=l+pitch*i+(i?gap:0),right=l+pitch*(i+1)-(i+1<banks?gap:0)
    const active=i===reduced
    const k=reach*(active?.468:((i+key)%3===1?.854:.963))
    const A=section(left,k),B=section(right,k)
    t.face(A,p.frame,other)
    t.face(B,scale,side)
    const lid=stock[(i+key)%stock.length]
    if (active || (near && n[2]>0 && (i+key)%3===1)) {
      access(f,left,right,y,hinge,k,active?burnt:site.back,lid)
    } else t.face([A[0],A[1],B[1],B[0]],lid,[0,1,0])
    t.face([A[1],A[2],B[2],B[1]],active?wear:style.rail,n)
    t.face([A[2],A[3],B[3],B[2]],active?style.pier:burnt,n)
    t.face([A[3],A[4],B[4],B[3]],site.soffit,[0,-1,0])
    // One over-centre crank per bank. At range the open throat still
    // carries the loaded pair, with the lightly loaded levers omitted.
    if (!active && (!near || n[2]<0 || i%2===1))continue
    const x=(left+right)*.5+end*(right-left)*.372
    const heel=point(x,y+.243,hinge)
    const knee=point(x,y+.371,.231*depth)
    const toe=point(x,y+.082,-k+.236)
    t.beam(scale,heel,knee,.126,.193)
    t.beam(active?wear:p.frame,knee,toe,.114,.165)
    if (active && near && n[2]>0) {
      const q=.231*depth
      t.pipe(wear,point(x-.143,y+.371,q),point(x+.143,y+.371,q),.126,12)
    }
  }
}

/** A balcony guard has a real top return into the skin. Every post bears
 * on the slab, including the ones visible across upper storeys in flight. */
export function guard(f: Elevation,l: number,r: number,y: number,depth: number,bearing: number) {
  const {site,point,n}=f
  const {near,p,g,hot,cold}=site
  const e=Math.max(bearing+.038,depth*.324)
  const d=e+.061,z=d+.127
  const a=l+.107,b=r-.103
  const cap=cold?1.111:1.018
  f.wall(cold?p.flank:p.glass,a,b,y+.142,y+cap-.151,d)
  const A=[point(a,y+cap-.151,d),point(a,y+cap-.071,d-.055),point(a,y+cap,d),point(a,y+cap,z)]
  const B=[point(b,y+cap-.151,d),point(b,y+cap-.071,d-.055),point(b,y+cap,d),point(b,y+cap,z)]
  const rail=(i: number,m: Coating,h: V)=>g.g.face([A[i],A[i+1],B[i+1],B[i]],m,h)
  rail(0,p.frame,n)
  rail(1,hot?site.style.rail:p.flank,n)
  rail(2,p.rib,[0,1,0])
  const stops=Math.max(2,Math.min(near?12:6,Math.ceil((b-a)/(near?4.27:7.4))))
  for(let j=0;j<=stops;j++) {
    const x=a+((b-a)*j)/stops,h=j===0||j===stops?.089:.065
    // The return folds behind the glass. Short returns alone left the
    // outer post floating above the old sill on the upper home wing.
    const u=x-h,v=x+h
    f.wall(p.frame,u,v,y-.011,y+cap-.058,e)
    const q=(x: number)=>[
      point(x,y-.011,e),point(x,y+cap-.058,e),point(x,y+cap-.058,d+.051),point(x,y-.011,d+.051),
    ]
    if (near||j!==stops)g.g.face(q(u),site.back,[-n[2],0,n[0]])
    if (near||j===stops)g.g.face(q(v),p.flank,[n[2],0,-n[0]])
  }
}
