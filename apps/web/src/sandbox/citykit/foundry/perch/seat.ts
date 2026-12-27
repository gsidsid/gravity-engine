// Sections taken in the sitter's sagittal plane. The shell wraps around the
// popliteal edge, drops at the ischia, then changes curvature at the lumbar
// support and flares out at the shoulders. All three production dies share
// the same bolt jig but use different section profiles.
import { metal } from '../../../port/metalwork'
import {
  type Axes, type Coating, type Shell, type V,
  X, add, cross, dot, mul, sub,
} from '../../../vessel/geometry'
import type { PortTheme } from '../../../berths/reserve'
import {
  alloy, carbon, coordinate, forge, seal, shade, sides, skin, socketHead, strand, tau,
} from '../form.ts'

export const middle = -.104
const stations = [
  [.348,.335,.93], [.388,.33,.969], [.422,.311,.997], [.45,.28,1.012],
  [.462,.238,1.025], [.462,.172,1.024], [.449,.071,1.012], [.439,-.057,.962],
  [.447,-.135,.904], [.472,-.187,.853], [.532,-.216,.772],
  [.624,-.217,.774], [.698,-.222,.858], [.797,-.239,.937],
  [.911,-.281,1.011], [1.003,-.307,1.035], [1.074,-.322,1.003],
  [1.12,-.326,.968], [1.154,-.324,.906],
]
const end = stations.length-1
function at(t:number,axis:number){
  const i = Math.max(0,Math.min(end-1,Math.floor(t))), u = t-i
  const a=stations[Math.max(0,i-1)][axis],b=stations[i][axis]
  const c=stations[i+1][axis],d=stations[Math.min(end,i+2)][axis]
  return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(-a+3*b-3*c+d)))
}
function basis(t:number) {
  const dy=at(t+.002,0)-at(t-.002,0), dz=at(t+.002,1)-at(t-.002,1)
  const h=Math.hypot(dy,dz)
  const n:V=[0,-dz/h,dy/h], along:V=[0,dy/h,dz/h]
  const y=at(t,0),z=at(t,1),taper=at(t,2)
  const cradle=.012+.025*Math.exp(-.085*(t-6.8)**2)+.025*Math.exp(-.104*(t-14.6)**2)
  const point=(u:number,out:number):V=>{
    const roll=out+cradle*(u/.297)**2
    return [middle + u*taper,y+n[1]*roll,z+n[2]*roll]
  }
  return {n,along,point,taper}
}
export const onSeat = (t:number,u:number,offset:number) => basis(t).point(u,offset)

// The short edge of each press is clipped slightly before the return.
// A slim rolled bead keeps highlights continuous along the whole seat.
const timber = [0x705444,0x795641,0x876749,0x654a3b,0x7a5d47,0x56483c,0x76614a]
const veneer = metal.grit(0x6a4938)
const binding = metal.satin(0x635746)
const weathered = metal.ceramic(0x797361)
const textile = metal.elastic(0x343c42)
const welt = metal.cord(0x465258)

function ash(g:Shell,fine:boolean) {
  // CNC-bent laminated staves with face grain, rounded waterfall ends,
  // darker resin edge and alternating ply orientation on the returns.
  const steps=fine ? 96 : 16
  for(let i=0;i<7;i++){
    const center=(i-3)*.0855, w=.0393
    const wood=metal.grit(timber[i])
    const profile: [number,number][] = []
    const runs=fine?65:2
    for(let k=0;k<=runs;k++)profile.push([(k*2/runs-1)*(w-.004),.0035-.0019*(2*k/runs-1)**2])
    profile.push([w-.001,.0003],[w,-.0035])
    if(fine)for(let j=0;j<6;j++)profile.push([w-.00012*(j%2),-.005-j*.0025])
    profile.push([w-.0006,-.021],[w-.004,-.023],[-w+.004,-.023],[-w+.0006,-.021])
    if(fine)for(let j=5;j>=0;j--)profile.push([-w+.00012*(j%2),-.005-j*.0025])
    profile.push([-w,-.0035],[-w+.001,.0003])
    const rows=Array.from({length:steps+1},(_,j)=>{
      const b=basis(end*j/steps)
      return profile.map(([u,h])=>b.point(center+u,h))
    })
    const ply = (j:number,k:number):Coating=>{
      if(!fine)return k<=runs+1?wood:veneer
      if(k>runs+1&&k<profile.length-1)return shade(veneer,.95+.134*Math.sin(k*2.47+i))
      // Veneer grain follows the local bend. An elliptical knot pulls
      // adjacent fibres around the same centre, even on the shoulder roll.
      const t=j/steps, u=k/runs
      const du=u-.49-.198*Math.cos(2.93*i+1.03),dv=(t-.41-.281*Math.sin(4.33*i))*8.2
      const knot=Math.sqrt(du*du+dv*dv)
      const root=.7*Math.cos(3.8*t+1.9*i)+.09*Math.sin(t*21.4+i+.8*u)
      const grain=24*u+root+3.2*du*Math.exp(-knot*knot*7.1)+.85*Math.sin(t*7.3+u*5.2+i)
      const annual=.35*Math.sin(3.6*grain+.9*Math.sin(grain*1.74)+i)+.18*Math.cos(8.53*grain+2*i)
      const vein=Math.pow(.5+.5*Math.cos(grain*4.21+.571*Math.sin(.4*grain)),6)
      const heart=.168*Math.exp(-knot*knot*120)+.13*Math.exp(-8.4*knot)*Math.cos(knot*131)
      const rim=Math.max(0,1-23*Math.min(u,1-u))
      const chatter=.015*Math.cos(grain*19+3.8*j)
      const polish = Math.exp(-51*(t-.322)**2)*(1-.065*(i-3)**2)
      const endWear=Math.exp(-t*72)+Math.exp(-(1-t)*76)
      const scar=Math.min(1,Math.max(0,4*Math.sin(141*u+i+3.1*t)-2.862))
      const patch=Math.max(0,Math.sin(4.138*j+k*3.253-i))
      const rot=1-.142*scar*endWear-.33*patch*rim+.057*scar*polish
      return shade(wood,rot*(.96+.117*annual-.091*vein-heart+.089*polish+chatter+.093*rim+.037*Math.sin(8*u+2.6*i+3.7*t)),3.2*Math.sin(grain*.83))
    }
    skin(g,rows,ply,true)
    // Close the end grain with a ruled surface. Each fan exactly follows
    // the end section; the centroids are inside the rounded section.
    for(const s of sides){
      const b=basis(s<0?0:end), r=rows[s<0?0:steps]
      const mid=b.point(center,-.011)
      for(let j=0;j<r.length;j++)g.face([mid,r[j],r[(j+1)%r.length]],j%3?veneer:wood,mul(b.along,s))
    }
  }
}

// Seal skins around the support ribs rather than hovering above them.
// These are pressure-bonded pads with closed returns, welts and twin seams.
function quilt(g:Shell,fine:boolean) {
  const down=metal.elastic(0x28353f)
  const rows=fine?68:12, points=fine?68:12
  for(const [lo,hi] of [[.35,9.32],[9.42,13.88],[13.97,17.78]]){
    for(const s of sides){
      const pale=lo>13
      const tint=pale?textile:down
      const row=(j:number,theta:number) => {
        const t=lo+(hi-lo)*j/rows,b=basis(t)
        const k = Math.min(j,rows-j)/(rows*.16)
        const taper = 1-.176*(Math.max(0,1-k))**2
        const cos=Math.cos(theta),sin=Math.sin(theta)
        const power=3.2
        const r=(Math.abs(cos)**power+Math.abs(sin)**power)**(-1/power)
        const width=cos*.149*r*taper, surface=-sin*r
        const pull=Math.max(0,1-Math.abs(width)/.052)
        const seam=1-.14*pull*pull
        const line=Math.abs(Math.abs(width)-.081)
        const joint=.0034*Math.exp(-1.7e4*line*line)*Math.max(0,surface)
        const fineFold=.0014*Math.sin(width*108+.79*j)*Math.exp(-2.4*k)
        const lift=.041*surface*seam*taper-joint+fineFold
        return b.point(s*.153+width, lift+.003)
      }
      const patch=Array.from({length:rows+1},(_,j)=>
        Array.from({length:points},(_,k)=>row(j,tau*k/points)))
      skin(g,patch,(j,k)=>{
        const nap=.5+.5*Math.sin(k*13.37+j*7.91)
        const weave=1+.054*Math.cos(k*2.65-j*.45)+.043*Math.sin(k*1.79+j*.21)
        const wear=1+.12*Math.sin(j/rows*3.14159)**2*Math.max(0,-Math.sin(tau*k/points))
        return shade(tint,weave*wear+.083*nap)
      },true)
      for(const end of [0,1]){
        const b=basis(end?hi:lo)
        const mid=b.point(.153*s,0)
        const r=patch[end?rows:0]
        for(let j=0;j<points;j++)g.face([mid,r[j],r[(j+1)%points]],tint,mul(b.along,end?1:-1))
      }
      if(!fine)continue
      for(const a of [Math.PI*1.06,Math.PI*1.94]){
        const path=patch.map((_,j)=>row(j,a))
        strand(g,welt,path,.0035,6)
        // Separate catch stitches on the seams follow the local curvature.
        for(let j=2;j<rows-1;j++){
          const from=row(j-.32,a),to=row(j+.29,a)
          const n=basis(lo+(hi-lo)*j/rows).n
          g.beam(metal.cord(0x93938a),add(from,mul(n,.00325)),add(to,mul(n,.00325)),.00105,.0023)
        }
      }
    }
  }
}

// The hot-climate seat is open all the way through. Lateral porcelain
// ribs and a separate cooling plenum break contact with the hot backbone.
function louvres(g:Shell,fine:boolean){
  const n=104, finish=9.62
  const table=[0]
  for(let i=1;i<=n;i++)
    table.push(table[i-1]+Math.hypot(...sub(onSeat(i*finish/n,0,0),onSeat((i-1)*finish/n,0,0))))
  const count=13,pitch=table[n]/count
  for(let j=0;j<count;j++){
    const d=(j+.5)*pitch
    const i=table.findIndex(l=>l>=d)
    const t=(i-1+(d-table[i-1])/(table[i]-table[i-1]))*finish/n,b=basis(t)
    const w=.298*b.taper,thick=.015
    const axes:Axes=[X,b.n,cross(X,b.n)]
    const stock=j%4===1?metal.ceramic(0x75634d):metal.ceramic(0x897e69)
    const slat:V=b.point(0,-.008)
    const points:[number,number,number,number,number,number][]=[]
    for(const u of fine?[-1,-.987,-.955,-.738,-.44,0,.44,.738,.955,.987,1]:[-1,-.7,0,.7,1]){
      const h=Math.abs(u)===1?.011:thick
      const r=Math.abs(u)===1?.315:.397
      const l=dot(sub(b.point(u*.298,-.008),slat),b.n)
      points.push([u*w,h,pitch*r,l,0,3.16])
    }
    forge(g,stock,slat,axes,points,fine?24:6,(k,c)=>{
      if(k===0||k===points.length-1)return weathered
      const fleck=.021*Math.sin(j*15.3+k*59.737+c*1.779)
      return shade(stock,1+fleck-.076*Math.exp(-.4*Math.min(k,points.length-1-k)))
    })
    if(fine)for(const s of sides){
      // Each extrusion seats in a square-ended bushing with a recessed
      // fixing. The cap protects the cut end from grit and UV damage.
      const axis:Axes=[mul(X,s),mul(b.n,s),axes[2]]
      const p=b.point(s*.298,-.008)
      forge(g,carbon,p,axis,[
        [-.003,.013,pitch*.336],[.001,.013,pitch*.336],[.002,.011,pitch*.29],
      ],16)
      g.band(binding,p,.0005,.0028,.009,0,.0003,12,axis)
      socketHead(g,add(p,[.0028*s,0,0]),axis[0],.0045)
    }
  }
}

export function seat(g:Shell,theme:PortTheme,fine:boolean){
  if(theme==='alpine')ash(g,fine)
  else if(theme==='ice')quilt(g,fine)
  else louvres(g,fine)
  const shellEnd=theme==='badlands'?10.3:end
  // Glass-fibre spring ribs between the pan and the two crossbars.
  for(const s of sides){
    const u=.176*s,n=theme==='badlands'?(fine?34:11):(fine?64:18),m=fine?12:6
    const rows=Array.from({length:n+1},(_,j)=>{
      const t=.71+(shellEnd-1.42)*j/n,b=basis(t),p=b.point(u,-.042)
      const local:Axes=[b.along,X,b.n]
      return Array.from({length:m},(_,k)=>{
        const a=-tau*k/m
        const c=Math.cos(a),d=Math.sin(a),r=(c**4+d**4)**(-.25)
        return coordinate(p,local,0,c*r*.027,d*r*.025)
      })
    })
    skin(g,rows,(_i,k)=>fine&&k===2?shade(carbon,1.55):carbon,true)
    for(const j of [0,n])g.face(rows[j],carbon,mul(basis(j===0?.71:shellEnd-.71).along,j===0?-1:1))
    if(fine){
      const race=Array.from({length:48},(_,j)=>onSeat(2+(shellEnd-3.7)*j/47,u+s*.022,-.062))
      strand(g,seal,race,.0038,6)
    }
  }
  for(const t of (theme==='badlands'?[3.8,7.9]:[3.8,7.9,11.81,15.91])){
    const b=basis(t)
    // Slight camber follows the face of the lamination, including the two
    // extreme staves. All seat sections are captured on the same subframe.
    const path=Array.from({length:fine?15:7},(_,j)=>b.point(-.281+.562*j/(fine?14:6),-.036))
    strand(g,carbon,path,.022,fine?12:6)
    if(fine){
      for(const s of sides){
        const p=b.point(s*.281,-.036)
        g.band(alloy,p,-.006,.006,.021,0,.002,12)
        socketHead(g,add(p,[s*.006,0,0]),[s,0,0],.008)
      }
    }
  }
  if(fine&&theme==='alpine'){
    // Two flush retainers per stave; sealed holes from the back on the
    // other spars so the sitter never rests on metal in the contact zone.
    for(let k=-3;k<=3;k++)for(const t of [3.8,15.91]){
      const b=basis(t),p=b.point(.0855*k,.0034)
      socketHead(g,p,b.n,.0056,binding)
    }
  }
}
