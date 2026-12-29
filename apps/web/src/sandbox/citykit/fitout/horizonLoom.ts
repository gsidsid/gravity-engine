import type { Opening } from '../../urban/stacks/elevation'
import { horizonEdge, type Edge, airGap, joint, lead, clamp } from './horizonEdge'

// Shuttle Loom. A continuous roof drain at the level where the three
// stacks separate. Short folded coping lengths are released from below,
// with the dark expansion strip and the snow arrestor behind the lip.
function sill(e:Edge,l:number,r:number,y:number,reach:number,count:number) {
  const {box,blade,cover,alloy,paint,edge,fine}=e
  const w=(r-l)/count
  box(airGap,(l+r)*.5,y-.069,.093,r-l,.518,.327)
  for(let i=0;i<count;i++) {
    const a=l+i*w
    blade(a+.036,a+w-.049,y+.031,.164,reach,i===1?paint:alloy,.091)
    if(!fine)continue
    const x=a+w*.5
    box(joint,x,y+.167,.289,w-.381,.068,.273)
    box(edge,x,y+.222,.417,w-.424,.095,.14)
    for(const u of [a+.397,a+w-.395]){
      box(cover,u,y-.287,.316,.263,.279,.813)
      box(clamp,u,y-.324,.738,.114,.135,.093)
    }
  }
}

function chase(e:Edge,x:number,lo:number,high:number,w:number) {
  const {box,edge,cover,fine,alloy,paint}=e
  const c=(lo+high)*.5
  box(airGap,x,c,.083,w,high-lo,.411)
  box(paint,x,c,.267,w*.633,high-lo-.317,.351)
  for(const side of [-1,1]) {
    const a=x+w*.383*side
    box(cover,a,c,.436,w*.156,high-lo-.173,.549)
    if(!fine)continue
    box(edge,a,c,.728,w*.081,high-lo-.462,.081)
  }
  const n=Math.ceil((high-lo)/5.56)
  for(let i=0;i<n;i++) {
    const y=lo+(i+.5)*(high-lo)/n
    box(lead,x,y,.464,w*.54,(high-lo)/n-.271,.106)
    if(!fine)continue
    box(alloy,x,y+.392,.547,w*.452,.432,.147)
    box(joint,x,y+.393,.624,w*.328,.079,.069)
  }
}

export function horizonLoom(o:Opening) {
  const {f,sill:low,high,pitch,a,c,depth,flare}=o
  const {normal:n,site,head,lo,front,span}=f
  const side=n[0]>.999
  if(!front&&!side)return
  const e=horizonEdge(site.g,site.theme,site.lod,f.point(0,lo),n)
  const {box,edge,alloy,fine,cover,paint}=e
  const l=a-flare,r=c+flare
  if(f.b.use==='market'){
    // The existing terracotta beam remains visible between the service
    // joints and the rain head. These are independent of the window UV.
    sill(e,.284,span-.303,head-.626,side?.94:1.116,side?5:11)
    const stop=head-1.074,start=high+.14
    box(paint,span*.5,start,.092,span-.871,.178,.341)
    const n=Math.ceil(span/7.7)
    for(let i=0;i<n;i++) {
      const x=span*(i+.5)/n,w=span/n
      box(joint,x-w*.424,(start+stop)*.5,.073,.16,stop-start+.257,.247)
      if(!fine)continue
      box(alloy,x-w*.424,start+.198,.206,.391,.294,.127)
      if(i!==0&&i!==n-1&&i!==n-3)continue
      box(airGap,x+.143,(start+stop)*.5,.133,w*.742,.763,.362)
      for(let j=-1;j<=1;j++)box(lead,x+.067,(start+stop)*.5+j*.22,.326,w*.662,.077,.173)
      box(edge,x+.132,stop-.176,.293,w*.751,.088,.304)
    }
    return
  }
  // Returns are deep enough here to accept the enclosed water leader.
  const outer=front?(r+span)*.5:l*.47
  chase(e,outer,lo+1.79,high-.388,front?1.786:2.197)
  if(front) {
    const intake=(l-.096)*.5
    e.access(intake,lo+6.072,.014,l-.696,5.279,cover)
    e.blade(.17,l-.147,lo+8.93,-.128,1.638,edge,.242)
    const a=l+.131,b=r-.218
    box(airGap,(a+b)*.5,lo+1.558,.139,b-a,.594,.786)
    box(alloy,(a+b)*.5,lo+1.436,.539,b-a-.248,.177,.246)
    const clips=Math.ceil((b-a)/3.347)
    for(let i=0;i<clips;i++){
      const u=a+(b-a)*(i+.5)/clips
      box(cover,u,lo+1.377,.613,.236,.767,.421)
      if(fine)box(clamp,u,lo+1.156,.864,.14,.201,.091)
    }
  }
  for(const k of [1,3,6,11,16]) {
    const y=low+k*pitch
    if(y>=high-.463)continue
    box(airGap,(l+r)*.5,y-.023,-depth*.5+.093,r-l+.16,.359,depth+.319)
    if(front&&k!==1 || side&&k===3) {
      const x=l+(r-l)*.61
      e.blade(l-.181,x-.084,y+.062,.158,side?1.204:1.787,cover)
      e.blade(x+.047,r+.193,y+.062,.158,side?1.337:1.465,alloy)
    }
    if(!fine)continue
    for(let i=0;i<4;i++){
      const w=(r-l)*.25
      box(i===2?paint:lead,l+(i+.5)*w,y-.171,.229,w-.07,.154,.171)
    }
  }
  sill(e,.236,span-.279,head-.73,side?1.115:1.468,4)
}
