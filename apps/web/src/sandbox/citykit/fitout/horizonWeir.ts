import type { Wall } from '../../urban/commons/district'
import { Z } from '../../vessel/geometry'
import { horizonEdge, type Edge, airGap, joint, lead, clamp } from './horizonEdge'

// The eastern ledger court and the weaving cooperative have different
// crowns. Work in the already turned wall frame, before district.install
// carries this assembly and its opening onto the surveyed perimeter.
function trellis(e:Edge,l:number,r:number,y:number,top:number,rear:number) {
  const {box,blade,cover,alloy,edge,fine}=e
  const span=r-l
  const zw=(rear+.431)*.5
  for(const h of [y,top]) {
    box(airGap,(l+r)*.5,h,zw,span,.614,.552-rear)
    blade(l-.117,r+.161,h+.095,.275,1.681,alloy)
  }
  const n=Math.max(2,Math.round(span/4.46))
  for(let i=0;i<=n;i++){
    const x=l+.217+i*(span-.434)/n
    box(i%3===0?cover:lead,x,(y+top)*.5,.548,.39,top-y-.165,.724)
    if(!fine)continue
    box(edge,x+.114,(y+top)*.5,.911,.083,top-y-.484,.126)
    for(const v of [y+.444,top-.464])
      box(clamp,x,v,.647,.499,.193,.574)
  }
}

function lintel(e:Edge,l:number,r:number,y:number,out:number) {
  const {box,edge,paint,cover,blade,fine}=e
  const w=r-l,x=(r+l)*.5
  box(joint,x,y-.374,.21,w,.937,.717)
  box(cover,x,y-.564,.599,w-.151,.42,.267)
  blade(l-.043,r+.072,y-.089,.124,out,edge)
  if(!fine)return
  const n=Math.ceil(w/5.413)
  for(let i=0;i<n;i++) {
    const c=l+(i+.5)*w/n
    box(paint,c,y-.535,.779,w/n-.131,.327,.108)
    box(clamp,c-w/n*.411,y-.51,.842,.152,.431,.111)
  }
}

// Weir Court's west stair wall is an unglazed return. A recessed
// smoke discharge, bonded inspection leaves and a vertical heater
// spine occupy it without taking a single opening from the sun room.
function stairBay(e:Edge,l:number,r:number,lo:number,high:number) {
  const {box,blade,edge,alloy,cover,paint,fine}=e
  const x=(l+r)*.5,w=r-l,h=high-lo,top=high-.388
  box(airGap,x,(lo+high)*.5,.189,w-.411,h-.287,.582)
  const left=l+.709,right=l+w*.664
  const seam=lo+h*.527,c=(left+right)*.5
  box(joint,c,(seam+top)*.5,.551,right-left+.259,top-seam,.379)
  const n=fine?8:5
  for(let i=0;i<n;i++) {
    const y=seam+.56+i*(top-seam-.982)/(n-1)
    blade(left,right,y,.62,1.462,i===0?alloy:cover,.186)
  }
  const rail=r-w*.182
  box(paint,rail,(lo+high)*.5,.547,w*.216,h-.783,.639)
  box(alloy,rail-.471,(lo+high)*.5,.909,.419,h-.938,.275)
  box(cover,c,(lo+seam)*.5,.51,right-left,seam-lo-.975,.381)
  for(const y of [lo+.751,seam,top]) {
    box(lead,x,y,.706,w-.212,.538,1.194)
    blade(l+.041,r-.13,y+.145,.882,1.835,edge,.181)
  }
  if(!fine)return
  e.access(c,(lo+seam)*.5,.657,right-left-.689,seam-lo-2.612,paint)
  for(const y of [lo+.173*h,lo+.397*h,lo+.619*h,lo+.851*h]){
    box(lead,rail,y,.964,1.482,.562,.451)
    box(clamp,rail+.385,y,1.189,.234,.216,.14)
  }
}

export function horizonWeir(wall:Wall,l:number,r:number,rear:number,low:number,high:number) {
  const {b,d,w,cos,sin}=wall
  if(b.lo<32 || cos<.999&&sin>-.999)return
  const street=cos>.999,spinners=d.role===3
  if(spinners&&!(b.lo===52||b.long))return
  const e=horizonEdge(d.g,d.ice?'ice':d.dry?'badlands':'alpine',d.fine?2:1,[0,0,0],Z)
  const {box,blade,cover,edge,paint,fine}=e
  const span=r-l,h=high-low
  const x=(l+r)*.5
  if(b.use==='homes') {
    // Weir's two high bars bear on this inhabited bridge. A longer
    // weather cowl covers the side entrance to the upper galleries.
    if(street){
      lintel(e,-w+.416,w-.343,b.top-.117,1.49)
      for(const u of [-49.17,3.76,47.17]) {
        box(airGap,u,(low+high)*.5,rear*.5+.021,1.64,h+.387,.165-rear)
        box(cover,u,(low+high)*.5,.389,1.128,h+.07,.721)
        if(fine)box(edge,u+.396,(low+high)*.5,.759,.241,h-.539,.173)
      }
      return
    }
    const u=(l-w)*.5, width=l+w
    box(airGap,u,(low+high)*.5,.167,width-.356,h-.321,.641)
    for(let i=0;i<3;i++) {
      const z=low+(i+.5)*h/3
      box(i===1?cover:paint,u,z,.489,width-.601,h/3-.819,.59)
      if(fine)e.access(u,z,.756,width*.661,5.811)
    }
    trellis(e,l+.12,r-.183,low+.273*h,low+.676*h,rear)
    lintel(e,-w+.332,w-.372,b.top-.264,2.27)
    return
  }
  const out=spinners?2.443:b.sun?1.993:1.391
  lintel(e,-w+.44,w-.392,b.top-.127,out)
  if(b.sun) {
    if(!street&&!spinners)stairBay(e,-w+.247,l-.167,low,high)
    // Window washing beam and offset blades. The wider western bank
    // deliberately opens up into the unshaded sun room.
    const mid=l+span*(spinners?.417:.633)
    trellis(e,l+.611,mid-.424,low+.156*h,low+.748*h,rear)
    for(const y of [low+h*.25,low+h*.68]){
      const a=mid+.104,stop=r-.256
      box(airGap,(a+stop)*.5,y,(rear+.287)*.5,stop-a,.559,.428-rear)
      blade(a-.041,stop+.078,y+.041,.149,out*.819,cover)
      if(fine)blade(a-.053,stop+.049,y+.593,.136,out*.664,edge)
      if(fine)box(lead,mid+.516,y+.311,.473,.246,.926,1.61)
    }
    return
  }
  for(const k of [.32,.628]){
    const y=low+h*k
    box(airGap,x,y,rear*.5+.234,span-.316,.683,.542-rear)
    blade(l,r,y+.053,.292,out,cover)
  }
}
