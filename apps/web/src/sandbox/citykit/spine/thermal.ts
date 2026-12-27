import { ink, up } from '../../urban/admiralty/works'
import { tile } from '../../port/kit'
import type { Coating, V } from '../../vessel/geometry'
import type { Plate } from './platen'

/** A row of glazed smoke vents, blast shutters or enclosed service
 * trunks. Each tooth starts on the liner and its return reaches that
 * liner again. No hidden second roof across the open well. */
export function thermal(f: Plate) {
  const {d,use,key,l,r,back,face,cut,at}=f
  const {dry,ice,mid,fine}=d
  const light=use==='operations'||use==='public'
  const trunk=use==='platform'
  // Fold the cold northlights across the wind. The desert shutters
  // traverse the short rail to keep their scroll motors inside the rib.
  const along=ice ? use!=='public' : dry ? !light : use==='operations'||trunk
  const x=l+cut,z=back+cut,w=r-l-2*cut,depth=face-back-2*cut
  const across=along?depth:w,run=along?w:depth
  const point=(a: number,b: number,h: number)=>along?at(x+b,z+a,h-cut):at(x+a,z+b,h-cut)
  const glass=ice?d.sheen:d.glass
  const metal=dry?d.service:ice?d.spine:d.lip
  const pitch=trunk?15.3:light?13.8:6.67
  const n=mid?Math.max(1,Math.min(11,Math.round(across/pitch))):Math.max(1,Math.min(3,Math.round(across/31)))
  const step=across/n
  const h=Math.min((mid?cut+.59:cut*.96),step*(trunk?.217:ice?.384:light?.303:.494))
  const outward: V=along?[1,0,0]:[0,0,1]
  const inward: V=along?[-1,0,0]:[0,0,-1]
  for(let j=0;j<n;j++) {
    const p=j*step,q=(j+1)*step
    const forward=(dry&&light)||(ice&&!light)||(key+j)%3===1
    const split=p+step*(trunk?.223:ice?.384:light?forward?.283:.653:.216)
    const end=split+step*(trunk?.554:ice?.232:light?.064:.097)
    const low=point(p,0,0),high=point(p,run,0)
    const brake=point(split,0,h),rim=point(split,run,h)
    const sole=point(q,0,0),foot=point(q,run,0)
    const panel=(m: Coating,a: V,b: V,c: V,e: V,grille=false)=>{
      if(grille&&mid)d.g.sheet(tile.vent,dry?0x584a40:ice?0x546572:0x425050,[a,b,c,e],up)
      else d.quad(m,a,b,c,e,up)
    }
    const skin=light?glass:trunk?d.p.frame:ink
    const a=forward&&!trunk?metal:skin,b=forward||trunk?skin:metal
    const lobe=mid?point(end,0,h):brake
    const hinge=mid?point(end,run,h):rim
    panel(a,low,high,rim,brake,!light&&!trunk&&!forward)
    if(mid)d.quad(trunk?metal:j%3===1?d.spine:d.lip,brake,rim,hinge,lobe,up)
    panel(b,lobe,hinge,foot,sole,!light&&!trunk&&forward)
    d.t.face(mid?[low,brake,lobe,sole]:[low,brake,sole],d.p.frame,inward)
    d.t.face(mid?[high,rim,hinge,foot]:[high,rim,foot],d.spine,outward)
  }
  if(!mid||run<21)return
  // Transverse travel rails descend into the well at both ends. Their
  // shoe is deep enough to meet every tooth, including the first one.
  const count=Math.min(fine?7:3,Math.max(1,Math.round(run/(fine?19.8:32.4))-1))
  const width=Math.min(.742,across*.072)
  for(let i=0;i<count;i++) {
    const u=run*(i+1)/(count+1)
    const x=u-width*.5,y=u+width*.5
    const base=-.059,top=h+.214
    const a=point(0,x,top),b=point(across,x,top),c=point(across,y,top),e=point(0,y,top)
    d.quad(d.lip,a,b,c,e,up)
    d.quad(d.p.frame,a,b,point(across,x,base),point(0,x,base),inward)
    d.quad(ink,c,e,point(0,y,base),point(across,y,base),outward)
    const stop: V=along?[0,0,1]:[1,0,0]
    d.quad(metal,b,c,point(across,y,base),point(across,x,base),stop)
    d.quad(metal,e,a,point(0,x,base),point(0,y,base),[-stop[0],0,-stop[2]])
  }
}
