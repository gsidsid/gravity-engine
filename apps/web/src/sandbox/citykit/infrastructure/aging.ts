/** Exposure passes for welded and pressure equipment. A stain starts at a
 * specific penetration and falls in the local -v direction. Different layers
 * have their own finish so light catches salt and tar differently. */
import { type Axes, type Coating, type V, add, mul } from '../../vessel/geometry.ts'
import { metal } from '../../port/metalwork.ts'
import { type Stock, oil, signs } from './stock.ts'
import {
  type XY, bolt, carbide, clip, grease, grime, oxide, scuff, spot, stamp, tone, zinc,
} from './precision.ts'

export const carbon=metal.grit(0x212423), bitumen=metal.elastic(0x282624)
export const pickling=metal.satin(0x5c6258), copperOxide=metal.satin(0x556862)
export const coal=metal.carbon(0x383836), weld=metal.turned(0x757974)
export const bluing=metal.satin(0x444a50), repair=metal.grit(0x4f554b)
export const rust=metal.grit(0x70503d), salt=metal.grit(0x878d83)

export function bleed(a:Stock,p:V,b:Axes,w:number,h:number,ground:Coating,wet=oxide) {
  if(!a.fine)return
  const fall=(shape:XY[],d:number,t:number,m:Coating)=>{
    const s=tone(ground,m,t)
    stamp(a,s,spot(p,b,0,0,d),b,shape.map(([u,v]):XY=>[u*w,-v*h]),d+.00047+d*.132,0,s,s)
  }
  fall([[-.493,-.044],[.457,-.036],[.399,.247],[.227,.429],[-.326,.502],[-.47,.31]],.00076,.36,wet)
  fall([[-.334,.17],[-.094,.09],[-.134,.71],[-.243,.997],[-.312,.734]],.00112,.57,wet)
  fall([[.096,.243],[.314,.19],[.293,.554],[.193,.749]],.00097,.48,wet)
  fall([[-.323,.003],[.287,.002],[.162,.147],[-.117,.298],[-.237,.229]],.00151,.48,grease)
  fall([[-.251,.14],[-.147,.019],[-.187,.696],[-.222,.803]],.00182,.81,wet)
  fall([[.132,.072],[.217,.006],[.231,.33],[.182,.481]],.00167,.73,wet)
}

/** Stitched repair plate. A belt grinder has stripped the area occupied by
 * each weld and a few centimetres at either end of the stitch. */
export function patch(a:Stock,p:V,b:Axes,w:number,h:number,m:Coating=repair) {
  if(!a.fine)return
  const {g}=a,k=Math.min(w,h)
  const at=(u:number,v:number,d:number)=>spot(p,b,u*w,v*h,d)
  const land=clip(w,h,[.07*k,.147*k,.078*k,.033*k])
  stamp(a,oxide,at(0,0,.0046),b,land,.008,.0011)
  stamp(a,m,at(-.002,0,.014),b,clip(w-.063*k,h-.049*k,[.092*k,.161*k,.043*k,.025*k]),.012,.003)
  for(const s of signs){
    for(const x of signs){
      const lo=x*.253-.105,hi=x*.253+.109,v=.455*s
      g.beam(x>0?grime:scuff,at(lo-.044,v,.014),at(hi+.039,v,.014),.003,.034*k)
      g.pipe(s<0?carbide:weld,at(lo,v,.014),at(hi,v,.014),k*.028,6)
    }
    bolt(a,at(-.387,s*.281,.014),b,.061*k,zinc)
    bolt(a,at(.371,s*.298,.014),b,.056*k,s>0?weld:oil)
  }
  bleed(a,at(-.386,.268,.014),b,.108*k,.378*h,m,a.frost?salt:rust)
}

/** Each rectangular piece follows one flat between consecutive generators on
 * a revolved surface. The stock edge can be spliced without floating decals. */
export function tangent(p:V,b:Axes,r:number,n:number,i:number,y=0) {
  const t=2*Math.PI*(i+.5)/n
  const out=add(mul(b[1],Math.cos(t)),mul(b[2],Math.sin(t)))
  const u=add(mul(b[1],-Math.sin(t)),mul(b[2],Math.cos(t)))
  const axes:Axes=[out,u,b[0]]
  const c=add(add(p,mul(b[0],y)),mul(out,r*Math.cos(Math.PI/n)))
  return {c,axes,w:2*r*Math.sin(Math.PI/n)}
}

/** Weld bead on an accessible butt joint with heat tint on either side. */
export function seam(a:Stock,start:V,end:V,r:number) {
  if(!a.fine)return
  a.g.pipe(bluing,start,end,r,7)
  a.g.pipe(weld,add(mul(start,.973),mul(end,.027)),add(mul(start,.032),mul(end,.968)),r*1.21,7)
}

