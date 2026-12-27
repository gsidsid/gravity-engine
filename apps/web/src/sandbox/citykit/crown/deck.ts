import { type Drawing } from '../../urban/estates/drawing'
import { type V } from '../../vessel/geometry'
import { type Shop,type Plot,shop,casing,sides,zinc,iron,steel,seal,cast,charcoal,copper,caution } from './shop'
import { type Landing,landing } from './landing'
import { dockside } from './dockside'

// A full floor of open bracing below the plate gives the transfer lift
// room to descend, and keeps the hot exhaust away from the clinical rooms.
function frame(a:Shop,d:Landing,bottom:number){
  const { block,bar,near,cold,hot,seam,paint }=a
  const { x,z,width:l,depth:w,medical }=d
  const edge=l*.5-2.24,e=w*.5-1.784,arm=bottom-.614
  const u=cold?l-5.85:hot?l*.514:l*.644
  const v=cold?w-6.346:medical?w*.579:w*.493
  casing(a,x,z,[[0,u,v,1.587,seam],[bottom,u,v,1.587,charcoal]],iron)
  for(const s of sides){
    const Z=z+e*s
    // Bracket seats on the two drag beams, clear of the weather gutter.
    block(iron,x,arm+.327,Z,2*edge+.994,.675,.849)
    const n=medical?4:3,pitch=edge*2/(n-1)
    for(let i=0;i<n;i++){
      const u=x-edge+i*pitch,k=i*2<n?1:-1
      casing(a,u,Z,[[0,1.713,1.641,.267,cast],[.286,1.713,1.641,.267,zinc],
        [.618,1.063,.991,.147,iron],[arm+.029,1.063,.991,.147,paint]],seam)
      if(!near)continue
      block(steel,u,arm-.205,Z,1.207,.207,1.095,.04)
      block(paint,u,arm*.526,Z+s*.452,.557,arm*.659,.147,.024)
      block(cold?copper:caution,u,arm*.767,Z+s*.512,.429,.187,.059)
      const q=u+k*(pitch*.294)
      bar(hot?seam:cast,[u,1.197,Z],[q,arm+.205,Z],.391,.338,.035)
      bar(zinc,[u,.74,Z],[u,arm+.062,Z-s*2.51],.239,.236)
      if(i===n-1)continue
      const cx=u+pitch*.5
      block(charcoal,cx,arm+.322,Z+s*.406,pitch-1.257,.332,.129)
      block(steel,cx,arm+.267,Z+s*.475,pitch-1.587,.072,.033)
    }
    if(!near)continue
    // Rising bus from the machinery room out to the perimeter switchgear.
    const rail=z+s*(e-.922)
    block(seam,x,arm+.249,rail,2*edge-.405,.444,.521,.042)
    for (const dir of sides) {
      const U=x+dir*(edge-.557)
      bar(iron,[U,arm+.214,rail],[U,arm+.215,z+v*.478*s],.411,.764)
      block(steel,U,arm+.154,rail,.148,.528,.602)
      block(cast,U,arm+.498,rail,.246,.312,.374)
      block(zinc,U,arm+.574,rail,.429,.092,.512)
      block(hot?iron:copper,U,arm-.03,rail,.094,.111,.963)
    }
    // Clear between the two truss lines for plant and protected intake.
    block(iron,x+u*.5*s,bottom*.525,z,.176,bottom*.678,v-3.624)
    const nvent=medical?8:5,step=(v-3.935)/nvent
    for(let j=0;j<nvent;j++){
      const q=z+step*(j+.5-nvent*.5)
      block(cold?paint:j%3?cast:seam,x+s*(u*.5+.078),bottom*.511,q,.23,bottom*.621,step-.073)
      if(j%3===0)block(steel,x+s*(u*.5+.183),bottom*.601,q,.079,.066,step*.594)
    }
  }
}

// Each straight apron end has a band of replaceable impact cassettes.
// Status lights face sideways at the baggage crew, never up a flight path.
function fascia(a:Shop,d:Landing) {
  const { block,near,h,hot,cold }=a
  const { x,z,width:l,depth:w,cut,medical }=d
  for(const across of [false,true]){
    const len=(across?w:l)-2*cut-.486
    const n=near?Math.round(len/(medical?2.386:2.764)):3
    const pitch=len/n
    for(const s of sides) {
      const part=(m:typeof iron,u:number,y:number,v:number,b:number,d:number,t:number,r=0)=>{
        if(across)block(m,x+s*(l*.5+v),h-y,z+u,t,d,b,r)
        else block(m,x+u,h-y,z+s*(w*.5+v),b,d,t,r)
      }
      for(let i=0;i<n;i++){
        const u=pitch*(i+.5-n*.5)
        if(across&&s===-1&&Math.abs(u)<d.gate*.5+pitch*.51)continue
        const cover=i%3===2?a.paint:hot?charcoal:cold?a.insulator:a.seam
        part(cover,u,.376,.072,pitch-.052,.357,.202,near&&i%3===1?.026:0)
        if(!near)continue
        const lamp=i===0||i===n-1||i%5===4
        part(lamp?iron:cast,u,.374,.167,pitch*.872,.236,.081)
        if(lamp){
          part(a.light,u-pitch*.217,.378,.209,pitch*.263,.092,.036)
          part(i%4?seal:a.band,u+pitch*.177,.372,.207,pitch*.312,.074,.013)
        }else {
          for(let j=0;j<5;j++)
            part(j===0?a.band:steel,u-pitch*(.327-j*.166),.385,.21,pitch*.047,.182,.028)
        }
        part(steel,u-pitch*.446,.459,.173,.105,.183,.106)
        part(seal,u-pitch*.445,.531,.18,.081,.154,.088)
      }
    }
  }
  if(!near)return
  // A clipped striker across each diagonal is tied back to the outer
  // frame. All four meet the same 45-degree bearing, even on narrow plots.
  for(const s of sides)for(const k of sides){
    const X=x+s*l*.5,Z=z+k*w*.5
    const point=(t:number,b:number,y:number):V=>[X-s*(cut*t-b),h-y,Z-k*(cut*(1-t)-b)]
    a.bar(iron,point(.064,.035,.473),point(.936,.035,.473),.495,.264,.038)
    a.bar(hot?copper:cold?a.band:zinc,point(.143,.117,.443),point(.857,.117,.443),.193,.119)
    for(const t of [.24,.74])a.bar(steel,point(t-.032,.085,.457),point(t+.032,.085,.457),.372,.251)
  }
}

function build(a:Shop,d:Landing){
  const { h,lod,near,cold,hot }=a
  const { x,z,width:l,depth:w,cut:c }=d
  if(!lod){
    casing(a,x,z,[[0,l-4.24,w-4.24,c,iron],[h-1.21,l-4.24,w-4.24,c,a.seam],
      [h-.511,l,w,c,a.paint],[h,l,w,c,cast]],cast)
  }else{
    const bottom=h-1.14
    frame(a,d,bottom)
    if(near){
      casing(a,x,z,[[bottom,l-1.276,w-1.276,c-.374,seal],
        [h-.934,l-.871,w-.871,c-.255,cold?a.insulator:a.seam],
        [h-.423,l+.151,w+.151,c+.044,iron],
        [h-.213,l+.151,w+.151,c+.044,hot?copper:zinc],
        [h-.165,l+.055,w+.055,c+.016,cast],[h-.032,l+.055,w+.055,c+.016,steel],
        [h,l,w,c,steel]])
    }else casing(a,x,z,[[bottom,l-1.276,w-1.276,c-.374,a.seam],
      [h-.523,l,w,c,iron],[h,l,w,c,steel]])
    landing(a,d)
    fascia(a,d)
  }
  dockside(a,d)
}

// These dimensions are local to fabrication(), after the building turn.
// A service lift remains at the rear of each roof. Conservatory keeps all
// parts in front of v=-14.5. Fairbank leaves the back left corner empty.
export function serviceDeck(site:Drawing,plot:Plot,h:number){
  const medical=site.lease.name==='Conservatory'
  if(!medical&&site.lease.name!=='Fairbank')return false
  if(h<5.34||plot.length<(medical?40:32)||plot.width<(medical?34:19.4))return false
  const a=shop(site,plot,h)
  const cut=medical?(a.cold?2.435:a.hot?3.488:3.167):a.cold?1.123:a.hot?1.692:1.425
  build(a,medical?
    {medical,x:4.2,z:.95,width:29.2,depth:29.5,cut,field:12.025,gate:4.173,track:1.146}:
    {medical,x:5.64,z:0,width:19.2,depth:18.8,cut,field:8.025,gate:3.465,track:.957})
  return true
}
