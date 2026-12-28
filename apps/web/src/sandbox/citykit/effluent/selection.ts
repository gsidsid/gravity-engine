import type { PortTheme } from '../../berths/reserve'
import type { Eye } from '../../metropolis/intercity'
import type { Air, Outlet } from './ports'

// The gallery heat exchangers retain their own 27 slots. Only the roof
// discharges in active, installed house draws compete for these positions.
export const slots=18
const clamp=(v:number)=>Math.min(1,Math.max(0,v))

// Cooling and the specific moisture in the intake air govern how much
// of a discharge is visible. Wet air condenses longer, and falling water
// scavenges dust. Copper's soot never takes on the colour of water vapour.
export function climate(theme:PortTheme,sky?:Air){
  const frost=theme==='ice',kiln=theme==='badlands'
  const wet=clamp(sky?.precipitation??0)
  const cloud=clamp(sky?.cloud??0)
  const humidity=clamp(sky?.humidity??(.47+.35*cloud))
  const kelvin=sky?.temperature??(frost?257:kiln?304:284)
  const chill=clamp((302-kelvin)/42)
  const fog=clamp(1900/Math.max(90,sky?.visibility_m??60000))
  const condensate=clamp(.51*chill+.341*humidity+.11*cloud+.088*wet+.119*fog)
  const mass=kiln?.292*(1-.69*wet):frost?.421+.398*condensate:.103+.335*condensate
  const depth=Math.max(.000047,Math.min(.0023,2.1/Math.max(40,sky?.visibility_m??80000)))
  return [mass,condensate,cloud,depth] as const
}

// Quantise only the valve identity. A reversed plot or a rotated block
// keeps its own timing across model changes, winding and thin instance order.
function phase(x:number,y:number,z:number){
  let h=Math.imul(Math.round(x*16),0x86ce7319)^Math.imul(Math.round(z*16),0x7cf67b3d)
  h^=Math.imul(Math.round(y*8),0x23c3271d)
  h=Math.imul(h^(h>>>16),0x7feb352d)
  h=Math.imul(h^(h>>>15),0x846ca68b)
  return ((h^(h>>>16))>>>8)/16777216
}

type Visible=(x:number,y:number,z:number,reach:number)=>boolean
export function selection(theme:PortTheme,visible:Visible) {
  const frost=theme==='ice',kiln=theme==='badlands'
  const matrices=new Float32Array(slots*16)
  const duty=new Float32Array(slots*4)
  const rank=new Float64Array(slots)
  const lens=new Float64Array(slots)
  for(let i=0;i<matrices.length;i+=16)
    matrices[i]=matrices[i+5]=matrices[i+10]=matrices[i+15]=1
  let size=0,last=0,cut=1,eye:Eye
  function begin(at:Eye){
    eye=at
    size=last=0
    cut=1
  }
  function offer(row:readonly Outlet[],m:Float32Array,k:number){
    const x=m[k+12],y=m[k+13],z=m[k+14]
    if((x-eye.x)**2+(z-eye.z)**2>920**2)return
    // One valve per installed building. Adjacent return cells do not
    // operate in lockstep, even if their housings share an address.
    let best=-1,xx=0,yy=0,zz=0,s=0,r=0,h=0,reach=0,d2=0
    for(let i=0;i<row.length;i++){
      const port=row[i],a=port[0],b=port[1],c=port[2],source=port[4]
      if(kiln&&source!==2||source===0&&!frost)continue
      const X=x+a*m[k]+b*m[k+4]+c*m[k+8]
      const Y=y+a*m[k+1]+b*m[k+5]+c*m[k+9]
      const Z=z+a*m[k+2]+b*m[k+6]+c*m[k+10]
      const distance=(X-eye.x)**2+(Z-eye.z)**2+(Y+2.4-eye.y)**2
      const heavy=source===2
      const radius=Math.min(port[3],heavy?2.154:.947)
      const far=Math.min(655,(heavy?278:148)+radius*211)
      if(distance>=far*far)continue
      const q=phase(X,Y,Z),score=phase(Z,X,Y)+Math.min(.34,radius*.22)
      if(score<=best)continue
      const rise=(heavy?6.14+4.41*radius:3.72+5.42*radius)*
        (frost?1.067:kiln?.832:.912)*(.847+.303*q)
      if(!visible(X,Y+rise*.5,Z,radius+1.47*rise))continue
      best=score;xx=X;yy=Y;zz=Z;s=q;r=radius;h=rise;reach=far;d2=distance
    }
    if(best<0)return
    const score=d2/(reach*reach)
    if(size===slots){
      if(score>=rank[last]){
        cut=Math.min(cut,score)
        return
      }
      cut=Math.min(cut,rank[last])
    }
    const j=size<slots?size++:last
    rank[j]=score;lens[j]=d2
    const t=j*16,u=j*4
    matrices[t+12]=xx;matrices[t+13]=yy;matrices[t+14]=zz
    duty[u]=s;duty[u+1]=r;duty[u+2]=h;duty[u+3]=reach
    if(size===slots){
      last=0
      for(let i=1;i<size;i++)if(rank[i]>rank[last])last=i
    }
  }
  // Back-to-front within the shared transparent draw. The first
  // rejected normalized range fades the fringe before a change of rank.
  function finish(){
    const end=Math.sqrt(cut)
    for(let i=0;i<size;i++){
      duty[i*4+3]*=end
      for(let j=i;j>0&&lens[j]>lens[j-1];j--){
        const t=lens[j]
        lens[j]=lens[j-1];lens[j-1]=t
        for(let q=0;q<4;q++){
          const k=4*j+q,f=duty[k]
          duty[k]=duty[k-4];duty[k-4]=f
        }
        for(let q=12;q<15;q++){
          const k=16*j+q,f=matrices[k]
          matrices[k]=matrices[k-16];matrices[k-16]=f
        }
      }
    }
    return size
  }
  return {matrices,duty,begin,offer,finish}
}
