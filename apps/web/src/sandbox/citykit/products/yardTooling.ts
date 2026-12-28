import { add, cross, dot, mul, sub, unit, type Axes, type Coating, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { carbon, joint, lip, pair, steel, type Vessel } from './exhibit'

export const soot=metal.grit(0x282826)
export const oxide=metal.satin(0x655748)
export const nickel=metal.turned(0x9b9c91)
export const graphite=metal.carbon(0x23292e)

// The left-handed tool picks up a port face just as the right-handed
// tool picks up starboard. Positive depth is always out of the skin.
// A plate's heel is embedded, with the toe cut back over its four lands.
export function tool(p:Vessel,base:V,u:V,v:V,n:V) {
  const {t,detail}=p
  const frame:Axes=[u,v,n],die:Axes=[n,u,v]
  const point=(x:number,y:number,h:number):V=>add(base,add(mul(u,x),add(mul(v,y),mul(n,h))))
  function pad(m:Coating,x:number,y:number,w:number,h:number,a:number,b:number,c=0){
    if(c&&detail){
      const bevel=Math.min((b-a)*.39,c*.43,.029)
      const stock:[number,number,number,number][]=[[a,w*.5,h*.5,c],[b-bevel,w*.5,h*.5,c],
        [b,w*.5-bevel,h*.5-bevel,c-bevel*.51]]
      t.loft(m,stock,point(x,y,0),die)
    }else t.box(m,point(x,y,(a+b)*.5),[w,h,b-a],0,frame)
  }
  function bolt(x:number,y:number,h:number,r=.047,alloy=nickel){
    if(detail<2)return
    // Counterbored socket in a six-sided head with a dark dust cap.
    t.turn(alloy,point(x,y,h),[[-.014,0],[-.014,r],[.021,r*.84],[.021,r*.42]],6,die,0,Math.PI*2,true)
    t.face(Array.from({length:6},(_,j)=>point(x+Math.cos(j*Math.PI/3)*r*.42,
      y+Math.sin(j*Math.PI/3)*r*.42,h+.021)),joint,n)
  }
  function grille(x:number,y:number,w:number,h:number,a:number,count:number,finish=steel){
    pad(joint,x,y,w,h,a-.037,a+.042,.085)
    if(!detail)return
    const step=(w-.146)/count
    for(let i=0;i<count;i++){
      const c=x+step*(i-(count-1)*.5)
      t.loft(i===0?lip:finish,[[-h*.386,.043,step*.328,0],[h*.386,.043,step*.328,0]],point(c,y,a+.079),
        [v,unit(add(n,mul(u,.496))),unit(add(u,mul(n,-.496)))])
    }
    if(detail>1)for(const k of pair){
      pad(graphite,x,y+k*(h*.39),w-.112,.052,a+.038,a+.128)
      pad(lip,x,y+k*(h*.398),w-.188,.019,a+.112,a+.14)
    }
  }
  return {p,frame,die,point,pad,bolt,grille}
}
export type Tool=ReturnType<typeof tool>

// Axes parallel to the true fore/aft seam and across an actual tapered
// flat. A bolt measured at one end stays equally proud at the other.
export function seam(p:Vessel,a:V,b:V,across:V,out:V) {
  const v=unit(across),q=unit(cross(sub(b,a),v))
  const n=dot(q,out)<0?mul(q,-1):q
  const u=unit(sub(sub(b,a),mul(v,dot(sub(b,a),v))))
  return tool(p,mul(add(a,b),.5),u,v,n)
}

// Annealed foil held flat at the perimeter and stitched through each
// mattress. The diagonal tuck is a crease in the film, with a few mm
// of set at the seam. No emissive or transparent surfaces.
export function blanket(f:Tool,x:number,y:number,w:number,h:number,level:number,
  cols:number,rows:number,warm=false){
  const {t,detail}=f.p,normal=f.frame[2]
  const dark=warm?metal.satin(0x7a5d3c):metal.satin(0x475555)
  const sheen=warm?metal.satin(0x9d784d):metal.satin(0x647475)
  f.pad(carbon,x,y,w,h,level-.028,level+.039,.082)
  if(!detail)return
  const nx=detail>1?cols:Math.ceil(cols*.617)
  const ny=detail>1?rows:Math.ceil(rows*.71)
  const u=(w-.105)/nx,v=(h-.095)/ny
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
    const a=x+(i-(nx-1)*.5)*u,b=y+(j-(ny-1)*.5)*v
    const s=(i+j)%2?1:-1
    const z=level+.036
    const r=u*.48,k=v*.476
    const corners=[f.point(a-r,b-k,z),f.point(a+r,b-k,z),f.point(a+r,b+k,z),f.point(a-r,b+k,z)]
    const ridge=[f.point(a-r*.39,b-s*k*.24,z+.052),f.point(a+r*.38,b+s*k*.27,z+.047)]
    const [ll,lr,ur,ul]=corners,[l,rh]=ridge
    for(const [n,face] of [[ll,lr,l],[l,lr,rh],[lr,ur,rh],[ur,ul,rh],[rh,ul,l],[ul,ll,l]].entries())
      t.face(face,n===2||n===5||(i*5+j*7)%9===1?dark:sheen,normal)
  }
  for(const k of pair){
    f.pad(warm?oxide:steel,x,y+k*(h*.5-.038),w-.117,.051,level+.032,level+.074)
    if(detail>1)f.pad(nickel,x+k*(w*.5-.053),y,.049,h-.164,level+.024,level+.079)
  }
}
