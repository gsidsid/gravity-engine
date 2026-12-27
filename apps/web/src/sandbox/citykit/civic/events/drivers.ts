// Sectioned loudspeaker and loaded compression horn. The cabinet baffle is
// z=0. The surround stands clear of the paper, and the finger guard bridges
// two metal lips without resting against the suspension.
import { metal, press } from '../../../port/metalwork'
import { type V, tau } from '../../../vessel/geometry'
import { type Yard, nose } from '../../mobility/coachwork.ts'
import { at, cast, charcoal, clock, dark, gun, mix, nickel, rivet, steel, type XY } from '../../mobility/machining.ts'
import { cover } from '../../workshop/tooling.ts'
import { basalt, belt, brassplate, felt, shell, slate, trim } from './stock.ts'

export function cone(a:Yard,p:V,r:number,guard=true,compact=false) {
  const {g,fine,ice,dust}=a,n=!fine?10:compact?20:32
  const paper=ice?metal.carbon(0x434c51):dust?metal.grit(0x4d4237):felt
  const spin=(m:typeof paper,path:XY[])=>g.turn(m,p,path.map(([z,h])=>[z*r,h*r]),n,nose)
  if(!fine) {
    g.band(gun,p,-r*.051,r*.204,r,0,0,n,nose)
    spin(paper,[[.031,0],[.264,.224],[.219,.294],[.219,.76],[.253,.879],[.17,.918]])
    return
  }
  // The pressed frame, compliant roll and cone have different roughness.
  spin(slate,[[-.113,.12],[-.113,.897],[.041,.985],[.187,1],[.224,.96],[.224,.762],[.001,.148],[-.113,.12]])
  spin(steel,[[.183,.964],[.214,.989],[.246,.974],[.247,.853],[.211,.837]])
  spin(dark,[[.194,.885],[.239,.875],[.278,.844],[.288,.801],[.274,.762],[.244,.741],[.21,.736]])
  spin(paper,[[.192,.776],[.251,.753],[.219,.703],[.182,.616],[.144,.459],[.12,.263],[.096,0]])
  spin(ice?trim(a):dust?brassplate:charcoal,[[.115,.301],[.189,.266],[.236,.202],[.273,.116],[.278,0]])
  if(!compact)for(const t of [.521,.59,.667]) {
    const z=.147+(t-.459)*.285
    spin(mix(paper,basalt,.47),[[z-.013,t+.014],[z+.008,t+.014],[z+.014,t],[z-.011,t-.011]])
  }
  for(let i=0;i<(compact?4:8);i++) {
    const b=clock(nose,(i+.5)*tau/(compact?4:8))
    rivet(a,at(p,b,.921*r,0,.246*r),b,.038*r,i===1?nickel:gun)
  }
  if(!guard)return
  // Several loops are welded to an outer ring. A broad stamped guard is
  // used in blowing grit, a woven diagonal screen in wet conditions.
  const bars=compact?4:dust?5:ice?8:9
  spin(cast,[[.174,.992],[.213,1.009],[.374,1.009],[.391,.982],[.391,.935],[.358,.928],[.189,.948]])
  for(let j=-bars;j<=bars;j++) {
    const q=clock(nose,dust?.104:ice?-.389:.51)
    const offset=j*.922*r/bars, span=Math.sqrt((.964*r)**2-offset**2)
    const c=at(p,q,offset,0,.356*r)
    g.box(j%6?gun:steel,c,[.052*r,(dust?.065:.023)*r,span*2],0,q)
  }
  const frame=clock(nose,dust?1.675:ice?1.181:2.081)
  for(let j=-2;j<=2;j++){
    const offset=j*.359*r, span=Math.sqrt((.959*r)**2-offset**2)
    g.box(j?charcoal:steel,at(p,frame,offset,0,.388*r),[.024*r,.027*r,span*2],0,frame)
  }
}

export function horn(a:Yard,p:V,w:number,h:number) {
  const {g,fine}=a, depth=Math.min(w,h)*.29
  if(!fine) {
    cover(a,slate,at(p,nose,0,0,depth),nose,w,h,depth+.006,.009)
    g.box(dark,at(p,nose,0,0,depth),[.781*w,.65*h,.008])
    return
  }
  const r=Math.min(w,h)*.114,d=depth
  press(g,slate,p,[[-.011,w*.938,h*.947,r*.91],
    [d*.165,w,h,r],[d*.863,w,h,r],[d,w*.941,h*.941,r,trim(a)],
    [d,w*.848,h*.809,r*.9,gun],[d*.91,w*.803,h*.756,r*.852,cast],
    [d*.721,w*.711,h*.626,r*.803,slate],[d*.481,w*.532,h*.455,r*.621,basalt],
    [d*.229,w*.338,h*.262,r*.411,felt],[d*.179,w*.17,h*.211,r*.312,dark]],3,true)
  for(let j=-1;j<=1;j++) {
    const x=j*w*.127
    g.beam(j===0?shell(a):belt,at(p,nose,x,-.43*h,.905*d),at(p,nose,x,.43*h,.905*d),.021*w,.074*d)
  }
}
