import { type V, sub, cross, unit } from '../../vessel/geometry'
import type { Yard } from '../../urban/admiralty/works'
import { basalt } from '../summits/section'
import { capstone, fracture, weather } from '../summits/glacierRock'
import { type Book, type Volume, interval } from './plan'
import { type Bed, type Shelf, buttresses } from './escarpmentPlan'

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
function outcrop({seed,rows,scree,ridge}:Bed,solid:Volume[]){
  const base=rows[0],last=rows.at(-1)!,spring=rows.at(-2)!,rise=last[0]-spring[0]
  const length=last[2]-last[1],breadth=last[4]-last[3]
  const relief=Math.min(rise*.71,98,12+.245*(length+breadth))
  const axis=seed*.717+noise(seed,213,1)*.93
  const pitchX=Math.sin(axis),pitchZ=Math.cos(axis)
  const width=Math.max(...rows.map(([,l,r,b,f])=>r-l+f-b))
  const fan=scree&&rows.every(([,l,r,b,f],j)=>!j||(
    l>=rows[j-1][1]&&r<=rows[j-1][2]&&b>=rows[j-1][3]&&f<=rows[j-1][4]))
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
    const slope=s*pitchX+c*pitchZ,spur=s*pitchZ-c*pitchX
    const rake=.391+.362*slope+.219*Math.abs(spur+.28*slope)+.137*vein
    const fall=relief*Math.max(.059,Math.min(.987,rake))
    return {s:s*k,c:c*k,vein,seam,fall}
  })
  function section(start:Shelf,end:Shelf,j:number,count:number,top:boolean,ledge=0):V[]{
    return rays.map(({s,c,vein,seam,fall},i)=>{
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
        return [(l+r+s*section*(r-l))*.5,y,(b+f+c*section*(f-b))*.5]
      }
      return [(l+r+s*radius*(r-l))*.5,y,(b+f+c*radius*(f-b))*.5]
    })
  }
  const rings=[section(base,base,0,1,false)]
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
    for(let i=1;i<=count;i++){
      const split=fan&&i<count&&b!==last&&a[0]<-369&&noise(i,j+273,seed)<(a[0]<-614?-.25:-.64)
      if(split)rings.push(section(a,b,i,count,false,1))
      rings.push(section(a,b,i,count,b===last,split?-1:0))
    }
    for(let i=first;i<rings.length;i++)for(const [x,,z] of rings[i]){
      low=Math.min(low,x); high=Math.max(high,x)
      back=Math.min(back,z);front=Math.max(front,z)
    }
    if(j===1)foundation(solid,base,low,high,back,front,b[0])
    else solid.push(interval(low,high,back,front,a[0],b[0]))
  }

  const heel:V=[(base[1]+base[2])/2,base[0],(base[3]+base[4])/2]
  const summit:V=[(last[1]+last[2])/2,last[0],(last[3]+last[4])/2]
  // Wind-scoured benches turn to long shoulders. Keep the old key into
  // the caisson and the full run of the adjacent rail corridor clear.
  // Each intervening sample is strictly inside its own rim, including
  // the recesses of the irregular polygon.
  const rim=rings.at(-1)!
  const steps=Math.max(3,Math.min(9,Math.ceil(Math.max(length,breadth)/33)))
  for(let j=1;j<steps;j++){
    rings.push(rim.map(([x,,z],i):V=>{
      const t=1-(j+.161*noise(i,j+718,seed))/steps
      const cut=2.15*t*(1-t)*noise(i,j+32,seed)
      const fall=rays[i].fall*t*(.21+.79*t)+cut*relief*.196
      return [summit[0]+(x-summit[0])*t,summit[1]-Math.max(.13,fall),summit[2]+(z-summit[2])*t]
    }))
  }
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
    const draw=beds.map(bed=>outcrop(bed,solid))
    book(name,solid,d=>{ for(const body of draw)body(d) })
  }
}
