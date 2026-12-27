import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import type { Elevation } from './reveals'

const blacking=metal.carbon(0x273133)
const oldZinc=metal.satin(0x82877a)
const chalk=metal.grit(0x72796e)
const oxide=metal.grit(0x79543c)
const oil=metal.grit(0x434843)
const down: V=[0,-1,0]

/** Fold a narrow cover over a snow bridge. The lower return disappears
 * into the head, with the top clip locked against the pressure pane.
 * Following the cap stations exactly keeps the weather bar seated even
 * on short, shallow galleries. No daylight gap under the raised seam. */
export function snowBreak(f: Elevation,x: number,y: number,h: number,e: number,
  depth: number,repair: boolean) {
  const {site,n,point}=f
  const {g,near,p}=site
  const z0=depth-.106,z1=-e*.774
  const nose=Math.min(.063,.103*e)
  const t=(z0-z1)/(depth+.023-z1)
  const back=y+h*(.851+.149*t),head=y+h*.851
  const w=repair?.132:.088
  const at=(u: number)=>[
    point(u,back-.021,z0),
    point(u,back+.079,z0),
    point(u,head+.092,z1-nose),
    point(u,head-.051,z1-nose),
  ]
  const l=at(x-w),r=at(x+w)
  const face=g.g
  face.face([l[0],l[1],r[1],r[0]],site.back,[-n[0],0,-n[2]])
  face.face([l[1],l[2],r[2],r[1]],repair?oldZinc:p.flank,Y)
  face.face([l[2],l[3],r[3],r[2]],repair?oxide:p.frame,n)
  face.face(l,site.back,[-n[2],0,n[0]])
  face.face(r,p.flank,[n[2],0,-n[0]])
  // A separate, darker strip at the heel carries the heated lip.
  const toe=point(x,y+.617*h,-e-.016)
  face.beam(repair?site.style.rail:p.frame,point(x,head+.036,z1-.016),toe,.131,w*1.64)
  if (near && repair) {
    const a=point(x-.172,head+.047,z1-.033)
    const b=point(x+.172,head+.047,z1-.033)
    face.beam(oldZinc,a,b,.166,.167,.027)
  }
}

/** Captured silt-box under the alpine gallery rail. A kicked metal
 * curb, a return to the weather deck and removable perforated covers
 * replace the uninterrupted solid bar. The lowered tray at the end is
 * the open inlet. Cassettes have individual slopes and hinge colours. */
export function catchBox(f: Elevation,a: number,length: number,y: number,z: number) {
  const {site,point,n}=f
  const {g,p,near}=site
  const b=a+length
  const xAxis: V=[n[2],0,-n[0]],opposite: V=[-n[2],0,n[0]]
  const foot=y+.534,top=y+1.633
  const outer=z-.039,inner=z+.837
  const side=(x: number)=>[
    point(x,foot,outer+.116),point(x,top-.136,outer),point(x,top,outer+.067),
    point(x,top,inner-.033),point(x,top-.091,inner),point(x,foot,inner-.087),
  ]
  const l=side(a),r=side(b)
  const t=g.g
  t.face(l,p.frame,opposite)
  t.face(r,site.back,xAxis)
  const web=(i: number,m: Coating,out: V)=>t.face([l[i],r[i],r[i+1],l[i+1]],m,out)
  web(0,oil,n)
  web(1,oldZinc,n)
  web(3,site.back,[-n[0],0,-n[2]])
  web(4,site.soffit,[-n[0],0,-n[2]])
  t.face([l[0],r[0],r[5],l[5]],blacking,down)
  // Flat bed behind the guard with a sealed inset. The front grille
  // overlaps no other face. Its outer tracks reach the exposed lip.
  const bed=top-.128
  const qa=outer+.034,qb=inner-.031
  const pan=(x: number)=>[point(x,bed,qa),point(x,bed,qb)]
  const A=pan(a),B=pan(b)
  t.face([A[0],B[0],B[1],A[1]],blacking,Y)
  t.face([A[0],B[0],r[2],l[2]],site.back,[-n[0],0,-n[2]])
  t.face([A[1],B[1],r[3],l[3]],p.frame,n)
  const tracks=Math.max(2,Math.min(5,Math.round(length/1.893)))
  const pitch=length/tracks
  for(let i=0;i<tracks;i++) {
    const x=a+pitch*i,u=x+.036,v=x+pitch-.041
    if (i===tracks-1) {
      const grill=(x: number)=>[point(x,top-.047,qa+.036),point(x,top-.047,qb-.026)]
      const A=grill(u),B=grill(v)
      g.sheet(tile.vent,0x565952,[A[1],B[1],B[0],A[0]],Y)
      t.face([A[0],B[0],point(v,bed,qa+.036),point(u,bed,qa+.036)],p.frame,n)
      if(near) for (const q of [.218,.54,.843]) {
        const edge=u+(v-u)*q
        t.beam(chalk,point(edge,bed+.078,qa+.031),point(edge,bed+.078,qb-.047),.102,.058)
      }
      continue
    }
    const topAt=(x: number)=>[
      point(x,bed-.011,qa),point(x,top+.031,qa+.057),
      point(x,top+.118,qb-.052),point(x,bed-.013,qb),
    ]
    const l=topAt(u),r=topAt(v)
    t.face(l,site.soffit,opposite)
    t.face(r,site.back,xAxis)
    t.face([l[0],l[1],r[1],r[0]],p.frame,n)
    t.face([l[1],l[2],r[2],r[1]],i===0?chalk:i===2?oil:oldZinc,Y)
    t.face([l[2],l[3],r[3],r[2]],p.frame,[-n[0],0,-n[2]])
    if(near && i===0) {
      t.beam(oxide,point(u+.105,top+.031,qa+.13),point(v-.105,top+.031,qa+.13),.104,.096,.014)
    }
  }
}
