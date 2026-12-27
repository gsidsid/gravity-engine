import { type V, sub, cross, unit } from '../../vessel/geometry'
import type { Yard } from '../../urban/admiralty/works'
import { basalt } from '../summits/section'
import { capstone, fracture, weather } from '../summits/glacierRock'
import { type Book, type Volume, interval } from './plan'
import { type Bed, type Shelf, buttresses } from './escarpmentPlan'
import { leeBank } from './escarpmentLee'

// Preserve the actual vacancy at street level. A single diagonal around
// a rock shelf can register across a road that is clear of the whole
// shelf. Split only bearings whose enclosing radius could reach the road.
function foundation(rows:Volume[], limits:Shelf, l:number,r:number,b:number,f:number,high:number){
  const [low,left,right,back,front]=limits
  const x=(l+r)/2,z=(b+f)/2
  const road=Math.min(x-left,right-x,z-back,front-z)+9
  if(Math.hypot(x-l,z-b)<=road || Math.max(r-l,f-b)<9){
    rows.push(interval(l,r,b,f,low,high))
  }else if(r-l>f-b){
    foundation(rows,limits,l,x,b,f,high)
    foundation(rows,limits,x,r,b,f,high)
  }else{
    foundation(rows,limits,l,r,b,z,high)
    foundation(rows,limits,l,r,z,f,high)
  }
}

function noise(i:number,j:number,k:number){
  let q=Math.imul(i+1931*k,1290541)^Math.imul(j,1777771)
  q=Math.imul(q^(q>>>16),0x7feb352d)
  return ((q^(q>>>15))>>>0)/2147483648-1
}

// A bed follows its own geological strike. The low courses bear directly
// on terrain. Further up the exposed rock rotates into the deep caisson.
// Use common section boundaries in every drawing and in the flight book.
function outcrop({seed,rows,scree,ridge}:Bed,solid:Volume[],lee:boolean){
  const base=rows[0],last=rows.at(-1)!,spring=rows.at(-2)!,rise=last[0]-spring[0]
  const length=last[2]-last[1],breadth=last[4]-last[3]
  const relief=Math.min(rise*.71,98,12+.245*(length+breadth))
  const axis=seed*.717+noise(seed,213,1)*.93
  const pitchX=Math.sin(axis),pitchZ=Math.cos(axis)
  const width=Math.max(...rows.map(([,l,r,b,f])=>r-l+f-b))
  const fan=scree&&rows.every(([,l,r,b,f],j)=>!j||(
    l>=rows[j-1][1]&&r<=rows[j-1][2]&&b>=rows[j-1][3]&&f<=rows[j-1][4]))
  const centres=lee&&fan?new Map<V,[number,number]>():undefined
  // On the narrow diagonal watershed the long axis of the snow line
  // follows the street cut. It falls away from bed 65 on both sides.
  const spur=base[4]<-1212&&base[1]<-1850
  const descending=seed===63?-1:seed===65?0:1
  const reach=Math.min(rise*.778,113,.53*(length+breadth))
  const retreats:{p:V,dx:number,dz:number}[]=[]
  const bearings=new Set<V>()
  const n=ridge?Math.min(49,Math.max(23,Math.ceil(width/19)))
    :fan?Math.min(68,Math.max(26,Math.ceil(width/14)))
    :scree?Math.min(54,Math.max(24,Math.ceil(width/26))):18+seed%7
  const rays=Array.from({length:n},(_,i)=>{
    const a=(i+.24*noise(i,1,seed))*Math.PI*2/n+seed*.139
    const s=Math.sin(a),c=Math.cos(a),corner=1/Math.sqrt(Math.hypot(s*s,c*c))
    const k=fan?.34+.66*corner:scree?.67+.33*corner:corner
    const seam=.033*Math.cos(a*3+seed)+.019*Math.sin(a*7-seed)
    const vein=noise(i,101,seed)
    // A weather side and a lee side to each broken upper bed. Cut
    // obliquely into the last course, deepening the exposed notches.
    const slope=s*pitchX+c*pitchZ,crossing=s*pitchZ-c*pitchX
    const rake=.391+.362*slope+.219*Math.abs(crossing+.28*slope)+.137*vein
    const fall=relief*Math.max(.059,Math.min(.987,rake))
    const lip=.705*(s+c),flank=.705*(s-c)
    const roll=.136+.795*Math.max(0,-descending*lip)+.292*Math.abs(flank)
    const shoulder=spur?reach*Math.max(.058,Math.min(.987,roll+.124*vein+.111*slope)):fall
    return {s:s*k,c:c*k,vein,seam,fall,shoulder}
  })
  function section(start:Shelf,end:Shelf,j:number,count:number,top:boolean,ledge=0):V[]{
    return rays.map(({s,c,vein,seam,fall,shoulder},i)=>{
      const offset=noise(i,j+1,seed)
      const layer=seed+start[0]*.0137+j*.717
      const tip=.178*Math.sin(layer+s*3.8)+.105*Math.cos(2.16*layer+5*c)
      const shear=fan?tip+.117*offset:.32*offset
      const p=(j+(j>0 && j<count ? shear : 0))/count
      // The bank at street level is broken into short shelves. Both
      // sides share each lip. Wind packs snow into the upward faces
      // between the dark vertical backs of the loosened slabs.
      const lapse=scree?p*(1-p)*(.28*vein+2.77*seam):0
      const at=(k:number)=>start[k]+(end[k]-start[k])*(k?p+lapse:p)
      const l=at(1),r=at(2),b=at(3),f=at(4)
      const pitch=(end[0]-start[0])/count
      const y=at(0)-(top?fall*p:0)
        -ledge*Math.min(pitch*.074,.83+.36*vein)
      const drift=.041*Math.sin(.027*y+6*c+seed)+.028*Math.cos(.051*y+12*s)
      const radius=scree?.853+.046*vein+seam+.451*drift+.016*offset:.829+.074*vein+drift+.026*offset
      if(fan){
        // Wider fields of fluted stone behind the summit. The same
        // radial fissure appears at each height, including the toe.
        const face=ridge?.901+.058*vein+.87*seam:.918+.021*vein+.48*seam
        const rubble=Math.min(1,Math.max(0,(-y-382)/212))
        const edge=1/Math.max(.024,.5*Math.hypot(s*(r-l),c*(f-b)))
        const cleave=Math.max(0,Math.min(1,.057+.74*Math.sin(4*s-6*c+layer)+.39*vein))
        const shelf=ledge*cleave*(2.64+1.29*rubble)
        const fault=offset*(1.84+1.09*rubble)-3.78*Math.max(0,.33-vein+tip)
        // Oblique flutes change width along the old ice flow. They
        // erode the core and fade into loose rock at the foot.
        const comb=Math.max(0,1-2.57*Math.abs(s*pitchZ-c*pitchX+.27*Math.sin(.012*y+axis)))
        const split=Math.max(0,.44-.49*vein+tip+offset*.29)
        const scour=Math.min(1,Math.max(0,(y+751)/241))*(9.15*comb+4.01*split)
        // Scree settles in the deeper clefts faster than on projecting
        // ribs. Fan the lowest five beds into the street-level deposit.
        const gravel=ridge?Math.min(1,Math.max(0,(-y-679)/116)):0
        const relief=(shelf+fault)*(1-.72*gravel)+6.35*gravel-scour
        const section=Math.max(.714,Math.min(.989,face+edge*relief))
        const dx=s*section*(r-l)*.5,dz=c*section*(f-b)*.5
        const point:V=[(l+r)*.5+dx,y+(top?(fall-shoulder)*p:0),(b+f)*.5+dz]
        centres?.set(point,[(l+r)*.5,(b+f)*.5])
        if(y> -645){
          // Rake broad gullies across the old flutes. Their strike
          // traverses several ribs, and fades before the street toe.
          const [x,,z]=point
          const slip=Math.sin(.0128*y+.016*x-.007*z)
          const bend=Math.cos(.036*y-.019*x+.034*z)
          const trace=.024*x-.031*z+.009*y+.79*slip+.32*bend
          const notch=Math.max(0,.67*Math.sin(trace)+.26*bend+.26*slip-.049)
          const out=spur?Math.min(1,.57*(s-c)**2):.76
          const run=out*Math.min(1,(y+645)/113)*notch
          const depth=run*Math.min(.193,21/(Math.hypot(dx,dz)+1))
          if(depth>0)retreats.push({p:point,dx:dx*depth,dz:dz*depth})
        }
        return point
      }
      return [(l+r+s*radius*(r-l))*.5,y,(b+f+c*radius*(f-b))*.5]
    })
  }
  const rings=[section(base,base,0,1,false)]
  let upper=0
  // Keep the buried heel at the survey datum. An inclined fracture
  // climbs from it to each point on the toe. Interlocking beds then
  // share bedrock without laying two flat caps on the same plane.
  rings[0].forEach((p,i)=>{p[1]+=8.6+4.4*noise(i,37,seed)})
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j]
    const pitch=ridge?(a[0]<-520?24:29):fan?(a[0]<-520?18:25):32
    const count=Math.max(2,Math.round((b[0]-a[0])/pitch))
    let low=Infinity,high=-Infinity,back=Infinity,front=-Infinity
    const first=rings.length-1
    if(b===last)upper=first
    for(let i=1;i<=count;i++){
      const split=fan&&i<count&&b!==last&&a[0]<-369&&noise(i,j+273,seed)<(a[0]<-614?-.25:-.64)
      if(split)rings.push(section(a,b,i,count,false,1))
      rings.push(section(a,b,i,count,b===last,split?-1:0))
    }
    for(let i=first;i<rings.length;i++)for(const [x,,z] of rings[i]){
      low=Math.min(low,x); high=Math.max(high,x)
      back=Math.min(back,z);front=Math.max(front,z)
    }
    // Each limit is an actual bearing in the contact book. An edge
    // common to two courses must retain the extremes of both.
    for(let i=first;i<rings.length;i++)for(const p of rings[i]){
      if(p[0]===low||p[0]===high||p[2]===back||p[2]===front)bearings.add(p)
    }
    if(j===1)foundation(solid,base,low,high,back,front,b[0])
    else solid.push(interval(low,high,back,front,a[0],b[0]))
  }
  for(const {p,dx,dz} of retreats){
    if(bearings.has(p))continue
    p[0]-=dx
    p[2]-=dz
  }

  const heel:V=[(base[1]+base[2])/2,base[0],(base[3]+base[4])/2]
  const summit:V=[(last[1]+last[2])/2,last[0],(last[3]+last[4])/2]
  // Wind-scoured benches turn to long shoulders. Keep the old key into
  // the caisson and the full run of the adjacent rail corridor clear.
  // Each intervening sample is strictly inside its own rim, including
  // the recesses of the irregular polygon.
  const lipIndex=rings.length-1,rim=rings[lipIndex]
  const steps=Math.max(3,Math.min(9,Math.ceil(Math.max(length,breadth)/33)))
  const shoulder=rim.map((p,i)=>{
    const height=(j:number)=>rim[(i+n+j)%n][1]
    return summit[1]-(.34*p[1]+.22*(height(-1)+height(1))+.11*(height(-2)+height(2)))
  })
  for(let j=1;j<steps;j++){
    rings.push(rim.map(([x,y,z],i):V=>{
      // The exposed lip is jagged. Across the upper snow field derive
      // folds from ground coordinates, so relief tapers continuously
      // even where twenty samples converge in a few metres of crest.
      const t=(1-j/steps)*(1-.11*noise(i,j+718,seed)/steps)
      const u=summit[0]+(x-summit[0])*t,v=summit[2]+(z-summit[2])*t
      const wash=Math.sin(u*.041-.058*v+axis)+.41*Math.cos(.117*u+.069*v)
      const lip=summit[1]-y
      const fall=shoulder[i]+(lip-shoulder[i])*t**3
      const fold=wash*(1-t)*Math.min(12,.35*fall)
      return [u,summit[1]-t*t*((1.63-.63*t)*fall+fold),v]
    }))
  }
  if(centres)leeBank(rings,centres,bearings,upper,lipIndex,last,relief)
  weather(rays.map((_,i)=>rings.map(ring=>ring[i])),true)
  return (d:Yard)=>{
    const first=rings[0],top=rings.at(-1)!
    for(let i=0;i<n;i++){
      const k=(i+1)%n
      const down=unit(cross(sub(first[k],heel),sub(first[i],heel)))
      d.t.face([heel,first[k],first[i]],basalt,down,[down,down,down])
      for(let j=1;j<rings.length;j++){
        const a=rings[j-1],b=rings[j]
        fracture(d,a[i],a[k],b[k],b[i],seed*33+i*71+j*13)
      }
      capstone(d,top[i],top[k],summit)
    }
  }
}

/** The four faces of the excavation share a below-grade datum and stream
 * by district. Their natural silhouettes stay intact across detail changes. */
export function escarpment(book:Book){
  for(const {name,beds} of buttresses){
    const solid:Volume[]=[]
    const draw=beds.map(bed=>outcrop(bed,solid,name==='lee moraine'))
    book(name,solid,d=>{ for(const body of draw)body(d) })
  }
}
