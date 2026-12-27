import { metal } from '../../port/metalwork'
import { type Coating, type V, add, mul, tau, Y } from '../../vessel/geometry'
import { type Job, radial, signs } from './fabrication.ts'
import { tint } from './joinery.ts'
import { noise } from './wear.ts'
import { leaf, stem } from './botany.ts'

const damp=metal.grit(0x333933)
const lime=metal.grit(0x948f7f)
const silt=metal.grit(0x5a5145)
const iron=metal.grit(0x69503e)
const drywood=metal.grit(0x6c5743)
const fibre=metal.grit(0x524238)
const bark=metal.grit(0x3e342c)
const pith=metal.grit(0x9e8968)
const rot=metal.grit(0x493d2e)
const lichen=metal.grit(0x566045)
const moss=metal.grit(0x495239)
const iceMoss=metal.grit(0x424e40)

// Sheared bedrock. Closely spaced shoulders define the lips of the
// laminations. Slabs tilt in the prevailing wind direction. Frozen
// outcrops have a scoured flat crown and a much shorter lee face.
export function outcrop(job:Job,at:V,r:number,h:number,phase:number,paint:Coating) {
  const {g,ice,dry,fine}=job
  const count=fine?ice?12:dry?13:14:7
  const stratum=dry?
    [[0,.967],[.246,.913],[.258,.819],[.349,.811],[.392,.874],[.511,.786],[.549,.73],
      [.57,.805],[.592,.821],[.769,.677],[.789,.587],[.811,.635],[.896,.536],[.98,.44]]:
    ice?[[0,1],[.381,.96],[.457,.921],[.681,.789],[.702,.676],[.769,.669],[.783,.746],[.94,.674],[.969,.537]]:
    [[0,.897],[.264,.993],[.371,.923],[.483,.868],[.504,.779],[.526,.852],[.731,.749],[.9,.668],[.972,.407]]
  const levels=fine?stratum:stratum.filter((_,i)=>i===0||i===stratum.length-1||i%3===1)
  const yscale=(dry?1.166:ice?.875:1.033)*r*h
  const dir=phase*(dry?.104:.467)
  const point=(a:number,k:number):V=>{
    const [t,width]=levels[k]
    const j=Math.floor(a+.1)%count
    const u=tau*j/count
    const angle=u+.137*Math.cos(phase+j*1.147)+dir
    const size=(.719+.243*noise(phase*.753+j*5.218)+.046*noise(phase*k+j))*width
    const u1=r*size*(dry?1.082:ice?1.113:1.02)
    const drop=1+.189*Math.cos(phase-1.91*u)+.026*noise(phase+u*2.621)
    const dx=(dry?.561:ice?.183:.297)*r*t
    const dz=(ice?.128:-.186)*r*t
    return add(at,[dx+u1*Math.sin(angle),t*yscale*drop*.873,dz+r*size*(dry?.737:ice?.871:.973)*Math.cos(angle)])
  }
  const last=levels.length-1
  const centre=add(at,[r*(dry?.466:ice?.104:.273),yscale*.921,r*(ice?.084:-.141)])
  for(let i=0;i<count;i++) {
    const a=tau*(i+.5)/count+dir
    const d=radial(a)
    const colour=tint(paint,.781+.361*noise(phase+i*.133))
    for(let k=1;k<levels.length;k++) {
      const p=point(i,k-1),q=point(i+1,k-1),u=point(i,k),v=point(i+1,k)
      const seam=fine&&(k===5||k===11)
      const c=seam?tint(dry?iron:ice?lime:damp,.693+.099*noise(k+i)):tint(colour,.924+.168*noise(phase+k*.30))
      g.face([p,q,u],c,d)
      g.face([u,q,v],tint(c,.943+.092*noise(i*k+phase)),d)
      if(!fine||k!==levels.length-3||i%3!==0||r<.26)continue
      // Split at the softer seam with a small flake lifted at its tip.
      const lip=add(u,mul(d,.017))
      const foot=add(p,mul(d,-.008))
      const side=add(mul(add(p,q),.5),mul(d,-.01))
      g.face([foot,lip,side],dry?iron:ice?lime:silt,d)
      g.face([lip,side,v],tint(colour,1.134),d)
    }
    g.face([point(i,last),point(i+1,last),centre],tint(colour,1.167),Y)
  }
}

// Staggered lifted scales over the continuous log core. Each angular strip
// cuts back through the heartwood at either end, exposing a thin inner
// layer. Fungal fans sprout in the uncut seams between the longer scales.
export function delaminate(job:Job,origin:V,seed:number) {
  const {g,fine,ice,dry}=job
  const n=fine?24:13
  const c=ice?iceMoss:dry?drywood:moss
  for(let i=0;i<n;i++) {
    const a=(i+.11)*tau/n+.393
    const span=tau/n*(.773+.174*noise(seed+i*.297))
    const point=(x:number,t:number,h:number):V=>{
      const u=a+span*t+.031*Math.sin(x*3.512+i*1.427)
      const r=.1674-.033*x+h
      return add(origin,[x,r*Math.cos(u),r*Math.sin(u)])
    }
    const outward:V=[0,Math.cos(a+.5*span),Math.sin(a+.5*span)]
    const k=fine?3+Math.floor(4*noise(1.313*i+seed)):2
    const finish=i%4===1?rot:i%3===2?drywood:fibre
    for(let j=0;j<k;j++) {
      const phase=seed+i*3.197+j*.497
      const left=-.643+1.269*(j+.086*noise(phase))/k
      const right=left+1.196/k
      const start=point(left,.117,-.022),end=point(right,.628,-.023)
      const low=point(left+.056/k,.934,.004)
      const crest=point(left+.264/k,.438,.013+.014*noise(phase+.517))
      const edge=point(right-.093/k,.129,.007+.013*noise(phase+.417))
      const under=point(right,.129,-.014)
      const dip=point(left,.936,-.023)
      const stock=tint(finish,.808+.343*noise(phase+.717))
      g.face([start,low,crest],stock,outward)
      g.face([start,crest,edge],tint(stock,1.167),outward)
      g.face([low,end,crest],stock,outward)
      g.face([crest,end,edge],tint(stock,.94),outward)
      g.face([low,end,dip],bark,outward)
      g.face([dip,start,low],pith,outward)
      g.face([start,edge,under],bark,outward)
      g.face([edge,under,end],rot,outward)
      if(!fine||noise(phase+.613)<.707)continue
      const tip=point(left+.09/k,.644,.041)
      g.face([start,crest,tip],tint(c,.911),outward)
      g.face([tip,crest,low],c,outward)
    }
  }
  for(const s of signs) {
    const at=add(origin,[.328*s,.096,-.067])
    const elbow=add(at,[.067*s,.088,-.018])
    const end=add(at,[.129*s,.136,-.097])
    stem(job,[at,elbow,end],[.051,.036,.027],bark,seed+s*2.911,fine?10:6,.149)
    g.pipe(pith,add(end,[-.019*s,-.017,.023]),add(end,[.007*s,.005,-.006]),.024,8,.022)
    if(!fine||dry)continue
    for(let i=0;i<9;i++) {
      const p=add(at,[.049*s,.068,0])
      const q=add(p,radial(i*2.311+seed,.073+.036*noise(i),.073-.014*i))
      leaf(job,p,q,.021,c,lichen,i+seed,.029,4,.021)
    }
  }
}
