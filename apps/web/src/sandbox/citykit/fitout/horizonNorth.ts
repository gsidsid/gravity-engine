import type { Drawing, Use } from '../../urban/precincts/drawing'
import { type V, Y } from '../../vessel/geometry'
import { type Edge, horizonEdge, airGap, clamp, lead, joint } from './horizonEdge'

// A section of the light trap. Pivoting blades alternate with broad
// unshaded studio bays. Their axle saddles are captive in the carrier.
function baffles(e:Edge,n:V,x:number,width:number,y:number,h:number,rear:number,
  count:number,hand:number) {
  const {box,at,g,hot,fine,edge,paint,cover}=e
  const w=width/count
  const sine=hand*(hot?.481:.292), cosine=Math.sqrt(1-sine*sine)
  const u:V=[n[2]*cosine-n[0]*sine,0,-n[0]*cosine-n[2]*sine]
  const v:V=[n[0]*cosine+n[2]*sine,0,n[2]*cosine-n[0]*sine]
  const reach=hot?1.471:1.127
  for(const z of [y,y+h]) {
    box(airGap,x,z,(rear+1.09)*.5,width+.347,.463,1.16-rear)
    if(fine)box(edge,x,z+.126,1.132,width+.41,.121,.114)
  }
  for(let j=0;j<count;j++) {
    const a=x+(j-(count-1)*.5)*w
    g.g.box(j===0?paint:cover,at(a,y+h*.5,.896),[.261,h-.303,reach],0,[u,Y,v])
    if(!fine)continue
    const tip=reach*.5
    g.g.box(edge,at(a+tip*sine,y+h*.5,.896+tip*cosine),[.291,h-.567,.112],0,[u,Y,v])
    box(lead,a,y+.309,.896,.445,.211,.445)
    box(clamp,a,y+.312,1.091,.16,.124,.117)
  }
}

// The gallery bridge has inspection recesses under the floor. Girders
// stop before the gallery entry and land on the two masonry shoulders.
function undercroft(e:Edge,x:number,y:number) {
  const {box,blade,cover,fine,edge,alloy,strut}=e
  box(airGap,x,y-.33,-.693,74.271,1.044,2.284)
  box(cover,x,y+.061,.473,73.721,.476,.448)
  blade(x-36.643,x+36.643,y+.801,-.171,1.292,alloy,.197)
  for(const [a,b] of [[-35.44,-12.85],[-11.78,11.79],[12.83,35.53]]){
    const c=x+(a+b)*.5
    box(lead,c,y-1.327,-.028,b-a,.288,1.021)
    for(const sign of [-1,1]) {
      const end=c+sign*(b-a)*.45
      strut(cover,[end,y+.012,.216],[c+sign*(b-a)*.217,y-1.339,.242],.273,.284)
      box(airGap,end,y-.624,.191,.477,1.557,.986)
      if(!fine)continue
      box(edge,end,y-.682,.71,.394,1.295,.132)
      for(const h of [-1.105,-.426])box(clamp,end,y+h,.805,.211,.143,.129)
    }
    if(!fine)continue
    box(airGap,c,y-1.247,-.286,3.945,.962,1.17)
    box(alloy,c,y-1.257,.303,3.421,.563,.215)
    box(joint,c,y-1.249,.436,3.064,.259,.071)
  }
}

// Recessed shadow, stepped cap and service risers on the front of
// Northlight's two parallel studio wings. Leave the existing long
// control rails at +/-13 m clear, including their obstruction beacons.
function studio(e:Edge,x:number,low:number,h:number,rear:number,sign:number) {
  const {box,fine,blade,edge,paint,cover,alloy}=e
  const unit=h/20
  const high=low+h
  const axis=x+sign*3.219
  box(lead,axis,(low+high)*.5,rear*.5+.184,.357,h+.413,.478-rear)
  for(const i of [1,4,8,13,18]) {
    const y=low+i*unit
    box(airGap,x,y,(rear+.258)*.5,23.231,.363,.34-rear)
    if(i===1 || i===8 || i===18) {
      blade(x-11.712,axis-.181,y+.093,.145,1.436,cover)
      blade(axis+.185,x+11.723,y+.093,.131,1.687,alloy,.141)
    }
    if(!fine)continue
    box(edge,axis,y+.162,.519,.774,.644,.471)
    box(joint,axis,y+.167,.787,.526,.184,.118)
    for(const [l,r] of [[x-11.516,axis-.364],[axis+.364,x+11.524]]) {
      const c=(l+r)*.5
      box(paint,c,y-.258,.147,r-l,.254,.469)
      box(lead,c,y-.252,.392,r-l-.344,.144,.113)
    }
  }
  if(!fine)return
  const seam=x+sign*10.477
  for (const i of [2,11]) {
    const y=low+unit*i
    box(airGap,seam,y+1.744,rear*.5+.063,1.89,3.847,.246-rear)
    e.access(seam,y+1.734,.149,1.726,3.595,paint)
  }
}

export function horizonNorth(d:Drawing,a:V,n:V,use:Use,index:number,w:number,
  l:number,r:number,sill:number,h:number,rear:number) {
  const mid=w*.5
  if(d.id===1) {
    if(use==='span'&&a[1]===61&&index===0)
      return undercroft(horizonEdge(d.g,d.theme,d.lod,a,n),mid,a[1])
    if(use!=='exchange'||a[1]!==49)return
    const sign=a[0]>0?1:-1
    const e=horizonEdge(d.g,d.theme,d.lod,a,n)
    if(index===0)return studio(e,mid,sill,h,rear,sign)
    if(sign*n[0]<.999)return
    const {box,fine,edge,cover,paint,blade}=e
    const pitch=h/20
    const station=(x:number)=>sign>0?x:w-x
    // Carriers piggyback on the slab nibs. Slide the upper sun screen
    // across one bay to shade late afternoon work at the drawing tables.
    for(const i of [1,5,12]){
      const x=station(i===5?38.34:17.583)
      baffles(e,n,x,i===5?14.279:19.428,sill+pitch*i,pitch*2.962,rear,i===5?5:7,sign)
    }
    const s=station(4.751)
    box(airGap,s,sill+h*.5,rear*.5+.121,1.651,h+.379,.325-rear)
    for(const [low,high] of [[sill,sill+pitch*5],[sill+pitch*5.061,sill+pitch*14],[sill+pitch*14.07,sill+h]]) {
      box(cover,s,(low+high)*.5,.437,1.389,high-low,.529)
      if(fine)box(edge,s+sign*.471,(low+high)*.5,.698,.085,high-low-.241,.111)
    }
    if(fine){
      for(const i of [2,4,6,9,12,16,19]) {
        const y=sill+i*pitch
        const end=station(51.55)
        box(airGap,end,y,rear*.5-.193,27.165,.296,-rear+.502)
        box(paint,end,y+.061,.067,26.662,.182,.166)
        box(edge,end,y+.143,.169,26.288,.052,.133)
      }
      e.access(s,sill+pitch*2.552,.673,1.308,3.258,paint)
    }
    blade(l-.181,r+.205,sill+h+.859,-.159,1.571,edge)
    return
  }
  if(use!=='exchange'||index!==0||a[1]!==39&&a[1]!==162)return
  const e=horizonEdge(d.g,d.theme,d.lod,a,n)
  const {box,edge,cover,blade,fine}=e
  const head=sill+h
  const unit=(r-l)/3
  for(const sign of [-1,1]){
    const q=mid+sign*unit*1.195
    baffles(e,n,q,unit*.391,head-h*.757,h*.656,rear,4,sign)
    const x=mid+sign*unit*.827
    box(cover,x,sill+h*.5,(rear+.831)*.5,1.041,h+.794,.957-rear)
    if(fine)box(edge,x-sign*.314,sill+h*.5,.954,.167,h-.851,.199)
  }
  for(const k of [.28,.69,.898]){
    const y=sill+k*h
    box(airGap,mid,y,rear*.5+.097,unit*1.613,1.191,.317-rear)
    blade(mid-unit*.808,mid+unit*.808,y+.091,.116,1.913,cover,.148)
    if(fine)blade(mid-unit*.781,mid+unit*.781,y+.462,.093,1.612,edge,.122)
  }
}
