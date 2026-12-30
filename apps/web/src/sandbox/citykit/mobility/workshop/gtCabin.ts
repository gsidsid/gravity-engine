import { type Car, fibre, iron, seal, sides, steel } from '../../../urban/fleet/schedule'
import { roadPane } from '../../../urban/fleet/cabin'
import { brake } from '../../../motorpool/shop'
import { type V, type Coating, mul, add, sub, cross, unit } from '../../../vessel/geometry'
import { mix, nrm, sheet, black, obsidian, rubber } from '../motor/die'
import { permit, sensor } from '../motor/screenKit'
import { type Landing, blend, press } from '../motor/pressingDie'
import { coupeRails, coupeHeight } from './coupePlan'
import { nickel } from './shop'
import { lerp } from './gtPlan'

type Aperture=[V,V,V,V]
const foot=(i:number,q:number):V=>{
  const [z,y,x]=coupeRails[i]
  return [q*x,y,z]
}
const head=(i:number,q:number):V=>{
  const [,,,z,y,x]=coupeRails[i]
  return [q*x,y,z]
}
const rafters:Landing[]=coupeRails.map(([,,,z,y,x],i)=>[z,y,x,[1.225,1.298,1.323,1.254][i],0,0])
rafters.splice(3,0,[-.261,1.278,.615,coupeHeight,0,0],[.098,1.249,.599,1.304,0,0])
function roofPoint(z:number){
  let i=0
  while(i+2<rafters.length&&rafters[i+1][0]<z)i++
  return blend(rafters,i,(z-rafters[i][0])/(rafters[i+1][0]-rafters[i][0]))
}
const ang=(b:Car,j:number)=>b.fine?[12,7,6,11][j]:b.mid?[6,4,3,6][j]:[3,2,2,3][j]
const joint=(q:number,z:number):V=>{
  const [,y,x]=roofPoint(z)
  return [q*x,y,z]
}

// Each arc of the roof starts at the water channel beside the glass.
// Roll the rain gutter down into the edge, rather than laying a bright
// strip over it. Header and headlining meet the same rail.
function canopy(b:Car,q:number){
  const rows:V[][]=[],inner:V[][]=[]
  for(let j=1;j<4;j++){
    const n=ang(b,j),a=head(j-1,q)[2],c=head(j,q)[2]
    for(let i=j===1?0:1;i<=n;i++){
      const z=lerp(a,c,i/n)
      const [,y,x,h]=roofPoint(z)
      const p=(u:number,w:number):V=>[q*u,w,z]
      const row=[p(0,h),p(.108,h)]
      if(b.mid)row.push(p(x*.47,h-.003),p(x*.757,h-.009))
      row.push(p(x-.068,h-.015))
      if(b.fine)row.push(p(x-.053,h-.018),p(x-.05,h-.021))
      row.push(p(x-.042,h-.021),p(x-.035,h-.023))
      if(b.fine)row.push(p(x-.033,h-.02))
      row.push(p(x-.022,h-.022),p(x-.008,y+.013),p(x,y))
      rows.push(row)
      inner.push([p(0,h-.041),p(x*.74,h-.051),p(x,y-.013)])
    }
  }
  const hem=rows[0].length-(b.fine?6:5)
  press(b,b.ink,rows,q,0,hem)
  press(b,seal,rows,q,hem,hem+1)
  press(b,b.ink,rows,q,hem+1)
  press(b,fibre,inner,-q)
  press(b,black,rows.map((r,i)=>[inner[i].at(-1)!,r.at(-1)!]),-q)
  for(const i of [0,rows.length-1]){
    const row=rows[i],a=inner[i],side:V=[0,0,i?1:-1]
    // Close the header in transverse slices. A fan would reach back
    // across the shallow return at the bottom of the weather channel.
    const under=(x:number)=>{
      const j=q*x>q*a[1][0]?1:0
      return mix(a[j],a[j+1],(x-a[j][0])/(a[j+1][0]-a[j][0]))
    }
    for(let j=1;j<row.length;j++){
      const p=row[j-1],end=row[j],u=a[1][0]
      const span=[p]
      if(q*p[0]<q*u&&q*u<q*end[0])span.push(mix(p,end,(u-p[0])/(end[0]-p[0])))
      span.push(end)
      for(let k=1;k<span.length;k++){
        const l=span[k-1],r=span[k]
        sheet(b,black,l,r,under(r[0]),under(l[0]),side)
      }
    }
  }
}

function header(b:Car,pos:(u:number,v:number)=>V,normal:V,s:number){
  if(s<0){
    const point=(u:number,v:number,d:number):V=>add(pos(u,.056+v*.014),mul(normal,d))
    for(const q of sides){
      const a=.5+q*.145
      const face=[point(.5,-1,.019),point(a,-1,.019),point(a,1,.019),point(.5,1,.019)]
      b.rig.skin(0xe82b22,face,normal,brake)
      for(const k of sides)sheet(b,black,point(.5,k,.019),point(a,k,.019),
        point(a,1.5*k,-.003),point(.5,1.5*k,-.003),[0,-k,0])
      sheet(b,iron,point(a,-1,.019),point(a,1,.019),point(a,1.5,-.003),
        point(a,-1.5,-.003),[-q,0,0])
    }
  }else if(b.mid){
    permit(b,pos)
    sensor(b,pos)
    for(const offset of [.036,.505]){
      const w=(u:number,v:number,d:number)=>add(pos(offset+u,v),mul(normal,d))
      const a=w(.025,.853,.012),c=w(.392,.909,.014),pivot=w(.036,.988,.016)
      b.t.beam(rubber,a,c,.013,.016)
      b.t.beam(steel,mix(a,c,.53),pivot,.015,.012)
      b.t.pipe(iron,w(.036,.988,-.007),w(.036,.988,.026),.021,b.fine?11:6)
      if(b.fine){
        b.t.beam(black,w(.133,.861,.006),w(.287,.894,.01),.009,.008)
        b.t.pipe(black,w(.036,.988,.024),w(.036,.988,.032),.012,7)
      }
    }
  }
}

// Recess and two surface curvatures are continuous across each optical
// chart. The visible returns sit around an open hole, including inside
// the car. No painted board behind a pane, even in the distant shell.
function aperture(b:Car,p:Aperture,side:number,j:number){
  const {t,mid,fine}=b,flank=j>0
  const outer:V=flank?[side,0,0]:[0,0,side]
  const n=nrm(p[0],p[1],p[3],outer)
  const distance=(a:V,c:V)=>Math.hypot(...sub(a,c))
  const w=(distance(p[0],p[1])+distance(p[2],p[3]))*.5
  const h=(distance(p[0],p[3])+distance(p[1],p[2]))*.5
  const x=Math.min(.172,(flank?(w<.5?.033:.047):.068)/w)
  const y=Math.min(.175,.055/h)
  const bow=flank?Math.min(.017,w*.012):.052
  const count=ang(b,j)
  const at=(u:number,v:number,d:number,curve:number)=>{
    const a=mix(p[0],p[1],u),c=mix(p[3],p[2],u)
    const r=mix(a,c,v)
    const k=flank?joint(side,a[2]):a
    return add(add(r,mul(sub(k,a),(1-v)*(1-curve))),
      mul(n,d+curve*(4*u*(1-u)*bow+.009*v*(1-v))))
  }
  const levels:[number,number,number,number,Coating][]=[[0,0,0,0,b.ink]]
  if(mid)levels.push([.46,.52,.002,.45,flank?black:b.ink])
  if(fine)levels.push([.62,.68,.001,.75,flank?nickel:iron],[.71,.763,-.002,.9,rubber])
  levels.push([.98,1,-(mid?.029:.021),1,mid?seal:black])
  if(fine)levels.push([1.16,flank?1.15:side>0?1.49:1.25,-.031,1,obsidian])
  const pt=(i:number,u:number,v:number)=>{
    const [a,c,d,k]=levels[i]
    return at(x*a+(1-2*x*a)*u,y*c+(1-2*y*c)*v,d,k)
  }
  const last=levels.length-1,point=(u:number,v:number)=>pt(last,u,v)
  for(const v of [0,1]){
    const top:V[][]=[]
    for(let i=0;i<=count;i++)top.push(levels.map((_,k)=>pt(k,i/count,v)))
    const h=flank?side:-1
    for(let i=1;i<=last;i++)press(b,levels[i][4],top,v?-h:h,i-1,i)
    for(let i=1;i<=last;i++)sheet(b,levels[i][4],pt(i-1,v,0),pt(i-1,v,1),
      pt(i,v,1),pt(i,v,0),n)
  }
  const uv=t.content().uv
  const intervals=fine?2:1
  for(let k=0;k<count;k++){
    const l=k/count,r=(k+1)/count
    for(let a=0;a<intervals;a++){
      const j=a/intervals,h=(a+1)/intervals
      const pane=[point(l,j),point(r,j),point(r,h),point(l,h)]
      const first=uv.length
      roadPane(b,pane,n,flank)
      for(let t0=0;t0<4;t0++){
        const u=t0===1||t0===2?r:l,v=t0<2?j:h
        // The Sumi backlight already has a shallow physical roll. Add
        // ten millimetres of optical crown along the long hatch axis.
        // The middle course remains tangent and all seal stations stay put.
        const dv=point(u,v+.003)
        const tangent=!flank&&side<0 ? add(dv,mul(n,.003*4*.010*(1-2*v))) : dv
        const normal=nrm(point(u-.002,v),point(u+.002,v),tangent,n)
        const i=first+2*t0
        uv[i]=(flank?-1:1)*(.25+(b.model+.0625+.875*u)/32)
        uv[i+1]=-10-v
        for(let c=0;c<3;c++)t.norm[i*1.5+c]=normal[c]
      }
    }
    if(!mid)continue
    for(const v of [0,1]){
      const inner=(u:number)=>sub(point(u,v),mul(n,.021))
      const out=sub(point(.5,.5),point(.5,v))
      sheet(b,rubber,point(l,v),point(r,v),inner(r),inner(l),out)
      sheet(b,fibre,inner(l),inner(r),pt(0,r,v),pt(0,l,v),mul(n,-1))
    }
  }
  if(mid)for(const u of [0,1]){
    const a=point(u,0),c=point(u,1),left=sub(a,mul(n,.021)),right=sub(c,mul(n,.021))
    sheet(b,black,a,c,right,left,sub(point(.5,.5),point(u,.5)))
    sheet(b,fibre,left,right,pt(0,u,1),pt(0,u,0),mul(n,-1))
  }
  if(!flank)header(b,point,n,side)
}

// The roof load passes through a single C-pillar stamping into the
// haunch. A recessed scupper follows the inner leg of the pressing.
function sail(b:Car,q:number){
  const n=ang(b,1)
  const rows:V[][]=[]
  const a=head(0,q),c=head(1,q),d=foot(0,q),k=foot(1,q)
  const h=b.fine?6:b.mid?3:2
  // The quarter glass and backlight constrain two straight rails.
  // Roll a broad, shallow crown into the sail between them. Its
  // maximum height follows the changing span, with no central blister.
  const shape=(u:number,v:number):V=>{
    const top=joint(q,lerp(a[2],c[2],u))
    const base=mix(d,k,u),p=mix(top,base,v)
    const arc=16*u*(1-u)*v*(1-v)
    p[0]+=q*arc*(.006+.004*v)
    p[1]+=.002*arc
    return p
  }
  for(let i=0;i<=n;i++)rows.push(Array.from({length:h+1},(_,j)=>shape(i/n,j/h)))
  const start=b.t.pos.length
  press(b,b.ink,rows,q)
  // Tangents at the four borders matter more to the highlight than
  // extra segments. Use the same derivative on every level of detail.
  const e=.0005
  for(let i=0;i<=n;i++)for(let j=0;j<=h;j++){
    const u=i/n,v=j/h
    const along=sub(shape(Math.min(1,u+e),v),shape(Math.max(0,u-e),v))
    const down=sub(shape(u,Math.min(1,v+e)),shape(u,Math.max(0,v-e)))
    const nrm=unit(cross(along,down))
    const off=start+3*(i*(h+1)+j)
    for(let l=0;l<3;l++)b.t.norm[off+l]=nrm[l]*q
  }
  if(!b.mid)return
  const row=rows[n]
  const inset=row.map(([x,y,z]):V[]=>[[x-q*.027,y,z-.033],[x+q*.002,y,z-.008],[x,y,z],[x-q*.019,y,z+.017]])
  press(b,black,inset,q)
  if(b.fine){
    const skins=rows.map(r=>r.map(([x,y,z],i):V=>{
      const f=Math.sin(Math.PI*i/h)
      return [x-.045*q*f,y-.018*f,z]
    }))
    press(b,fibre,skins,-q)
    for(const i of [0,n])press(b,iron,row.slice(1,-1).map((_,j)=>[rows[i][j+1],skins[i][j+1]]),i?-q:q)
  }
}

function cards(b:Car,q:number){
  for(let i=0;i<3;i++){
    const rows:V[][]=[]
    const n=ang(b,i+1)
    for(let j=0;j<=n;j++){
      const p=mix(foot(i,q),foot(i+1,q),j/n)
      const [x,y,z]=p
      let bottom=.55
      for(const axle of b.axles){
        const d=z-axle
        if(Math.abs(d)<.401)bottom=Math.max(bottom,.343+Math.sqrt(.401**2-d*d))
      }
      rows.push([[x-q*.058,bottom,z],[x-q*.039,y-.061,z],[x-q*.054,y-.023,z],p])
    }
    press(b,fibre,rows,q,0,2)
    press(b,seal,rows,q,2,3)
  }
}

export function gtCabin(b:Car){
  for(const q of sides){
    canopy(b,q)
    sail(b,q)
    const k=q>0?3:0
    aperture(b,[head(k,-q),head(k,q),foot(k,q),foot(k,-q)],q,0)
    for(let j=2;j<=3;j++)aperture(b,[head(j-1,q),head(j,q),foot(j,q),foot(j-1,q)],q,j)
    if(b.mid)cards(b,q)
  }
}
