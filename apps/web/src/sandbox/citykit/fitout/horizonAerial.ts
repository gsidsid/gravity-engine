import type { Face, Opening } from '../../urban/estates/elevation'
import { type Edge, horizonEdge, traverse, airGap, lead, clamp, joint } from './horizonEdge'

// Split solar shelves. The gasket behind the removable fascia pieces
// continues through each expansion joint. The mounting brackets line up
// with real floor plates and stop short of the neighbouring core.
function shelves(e:Edge, l:number, r:number, y:number, out:number, split:number, two=false) {
  const {box,fine,blade,alloy,cover,edge,paint}=e
  const span=r-l, centre=(l+r)*.5
  const seam=l+span*split
  box(airGap,centre,y-.026,.021,span+.273,.409,.401)
  for(const [start,end] of [[l-.091,seam-.039],[seam+.039,r+.091]]) {
    blade(start,end,y,.102,out,start<l?alloy:cover)
    if(two)blade(start,end,y+.647,.127,out*.813,edge,.086)
  }
  for(const x of [l,seam,r]){
    const inner=x===seam
    const h=two?1.087:.568
    box(lead,x,y+(two?.266:-.025),.223,inner?.188:.256,h,.401)
    if(!fine)continue
    box(edge,x,y-.212,.39,.127,.128,.443)
    if(!inner){
      box(paint,x,y-.481,.041,.363,.589,.24)
      box(clamp,x,y-.562,.163,.152,.093,.095)
      e.strut(lead,[x,y-.574,.106],[x,y-.119,out*.749],.11,.146)
    }
  }
  if(!fine)return
  for(const [start,end] of [[l+.29,seam-.392],[seam+.32,r-.31]]){
    const width=end-start
    box(joint,(start+end)*.5,y-.194,out-.011,width,.047,.035)
    box(lead,start+width*.27,y-.147,.342,width*.39,.103,.344)
  }
}

// Unitised curtain-wall rain heads register on the edge seal of a
// storey, behind the external solar shades. Exposed ends retain a short
// zinc toe; one cassette at the south end is a replacement pressing.
function transoms(e:Edge,l:number,r:number,y:number,rear:number,count:number) {
  const {box,paint,cover,edge,fine}=e
  const width=(r-l)/count, x=(r+l)*.5
  box(airGap,x,y+.012,-rear*.5,r-l,.383,rear+.104)
  if(!fine){
    box(cover,x,y+.124,.071,r-l-.091,.158,.126)
    return
  }
  for(let i=0;i<count;i++) {
    const a=l+width*(i+.5)
    box(i===count-1?paint:cover,a,y+.042,.083,width-.057,.267,.167)
    box(edge,a,y+.154,.192,width-.129,.04,.137)
  }
}

// Radio House's west studios black out with hanging baffles; smaller
// technical rooms face the galleries on the adjoining receiver tower.
function broadcast(e:Edge,f:Face,o:Opening) {
  const {sill,high,storey,flare,depth}=o
  const y=(i:number)=>sill+i*storey
  const l=o.left-flare-.17, r=o.right+flare+.17
  if(f.front) {
    shelves(e,l,r,y(3),1.317,.674)
    traverse(e,l-.043,r+.032,y(6),-depth-.027,1.562)
    shelves(e,l,r,y(8)+.162,1.749,.353,true)
    shelves(e,l,r,y(11),1.174,.353)
    if(e.fine)for(const k of [2,4,7,10,12])transoms(e,o.left,o.right,y(k),depth+.036,5)
    return
  }
  for(const k of [3,6,10,13]) {
    shelves(e,l,r,y(k),k===6?1.624:1.239,k>7?.649:.388,k===3||k===10)
  }
  // A deep return screen on the afternoon side. Instead of covering
  // each window, paired blades shadow a narrow stack of console bays.
  const x=f.facing?r-1.093:l+1.093
  for(const [low,top] of [[y(3)+.186,y(6)-.217],[y(6)+.234,y(10)],[y(10)+.464,y(13)]]) {
    e.box(airGap,x,(low+top)*.5,.126,.56,top-low+.369,.546)
    for(const sign of [-1,1]) {
      const a=x+sign*.224
      e.box(e.alloy,a,(low+top)*.5,.668,.147,top-low+.204,.779)
      if(e.fine)e.box(e.edge,a,(low+top)*.5,1.059,.085,top-low-.13,.061)
    }
  }
  if(e.fine)for(const k of [2,4,5,7,8,9,11,12])transoms(e,o.left,o.right,y(k),depth+.022,3)
  e.box(e.paint,(l+r)*.5,high+.421,.147,r-l+.19,.346,.508)
  e.blade(l-.184,r+.192,high+.379,.201,1.129,e.edge)
}

function headframe(e:Edge,f:Face,o:Opening){
  const {box,blade,fine,access,cover,edge,paint,alloy}=e
  const mid=f.span*.5
  const y=f.top-.544
  box(airGap,mid,y-.128,.137,f.span-.148,.662,.508)
  blade(.059,f.span-.072,y+.062,.128,1.127,edge,.066)
  const left=o.left-o.flare,right=o.right+o.flare
  const x=left>f.span-right?left*.5:(f.span+right)*.5
  const louvre=Math.max(left,f.span-right)*.689
  const base=f.lo+1.284
  box(lead,x,base+3.191,.142,louvre+.167,6.402,.529)
  box(joint,x,base+4.72,.397,louvre,2.906,.254)
  const count=fine?7:4
  for(let i=0;i<count;i++)blade(x-louvre*.483,x+louvre*.483,base+3.496+i*2.397/(count-1),.472,.987,alloy,.059)
  if(fine){
    box(cover,x,base+1.582,.453,louvre-.077,3.08,.317)
    access(x,base+1.542,.593,louvre-.281,2.81,paint)
    for(const a of [.235,f.span-.235])
      box(edge,a,y-.463,.291,.21,.782,.232)
    const top=base+6.213
    box(cover,x,top,.402,louvre+.332,.188,.997)
    e.strut(lead,[x,top,.464],[x,y-.158,.266],.229,.197)
  }
}

function terraces(e:Edge,f:Face,o:Opening) {
  const y=(i:number)=>o.sill+o.storey*i
  const l=o.left-o.flare-.168,r=o.right+o.flare+.168
  if(f.skin==='home' && f.top>59) {
    // The stair motor room directly above feeds both rails.
    traverse(e,l,r,o.high-.627,-o.depth-.052,1.419)
    shelves(e,l,r,y(6),1.152,.631,true)
    if(e.fine)for(const k of [3,5,7,8])transoms(e,o.left,o.right,y(k),o.depth+.073,3)
    return
  }
  const a=f.skin==='screen'
  const k=f.skin==='garden'?3:a?2:4
  shelves(e,l,r,y(k),a?1.641:1.286,a?.723:.435,!a)
  if(e.fine)for(let i=1;i<o.floors;i++){
    if(i!==k && i%2!==0)transoms(e,o.left,o.right,y(i),o.depth+.058,3)
  }
  if(a)traverse(e,l,r,y(o.floors-1),-o.depth-.032,1.511)
}

export function horizonAerial(f:Face,o:Opening) {
  const {site,n}=f
  const name=site.lease.name
  if(name!=='Radio House'&&name!=='Siskin'&&name!=='Rivage')return
  const edge=()=>horizonEdge(site.g,site.theme,site.lod,f.point(0,0),n)
  if(name==='Radio House'){
    if(f.skin==='screen'&&(n[0]<-.999||n[2]>.999))broadcast(edge(),f,o)
  } else if(name==='Siskin'){
    if(f.skin==='lift'&&(n[0]<-.999||n[2]>.999))headframe(edge(),f,o)
    if(f.home&&f.top>59&&n[0]<-.999)terraces(edge(),f,o)
  } else if(f.lo>=30&&n[0]>.999)terraces(edge(),f,o)
}
