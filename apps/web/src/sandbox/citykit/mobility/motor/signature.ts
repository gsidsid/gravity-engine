import { type V, mul } from '../../../vessel/geometry'
import { type Car, sides, seal, steel, iron, alloy } from '../../../urban/fleet/schedule'
import { diode, brake } from '../../../motorpool/shop'
import { black, obsidian, mix, sheet, lens } from './die'

type Rim = [u:number,y:number][]
const hire: Rim = [[.247,.568],[.566,.504],[.798,.504],[.839,.545],[.839,.611],[.779,.671],[.278,.648],[.247,.617]]
const boot: Rim = [[.265,.556],[.686,.518],[.836,.518],[.87,.552],[.87,.649],[.823,.696],[.297,.674],[.265,.642]]
const wagon: Rim = [[.315,.536],[.393,.465],[.726,.46],[.813,.528],[.818,.679],[.783,.717],[.344,.724],[.315,.7]]
const tail: Rim = [[.38,.531],[.414,.497],[.793,.497],[.839,.543],[.839,.785],[.788,.836],[.459,.836],[.38,.757]]
const tram: Rim = [[.408,.623],[.658,.51],[.888,.51],[.949,.571],[.949,.724],[.917,.756],[.444,.756],[.408,.72]]
const saloon: Rim = [[.425,.542],[.473,.494],[.9,.494],[.952,.546],[.952,.752],[.91,.794],[.485,.794],[.425,.734]]

// Deep gasket, bright return and recessed optical tray. Every circuit
// still resolves exactly at the surveyed front or rear spill plane.
export function signature(b:Car,s:number) {
  const {model,t,fine,mid,nose}=b
  const mast=model===4, bus=model===3
  const outline = s>0 ? bus?tram:mast?wagon:hire : bus?saloon:mast?tail:boot
  const material=s>0?diode:brake
  const out:V=[0,0,s]
  for(const q of sides) {
    const at=(x:number,y:number,d=.005):V=>[q*x,y,s*(nose-d)]
    const u=outline.reduce((v,p)=>v+p[0]/outline.length,0)
    const v=outline.reduce((v,p)=>v+p[1]/outline.length,0)
    const rim=(d:number,k:number)=>outline.map(([x,y])=>at(u+(x-u)*k,v+(y-v)*k,d))
    const rows= fine ? [[.319,1],[.041,1],[.018,.955],[.018,.896],[.047,.849]] :
      mid ? [[.319,1],[.021,.98],[.043,.866]] : [[.319,1],[.037,.971]]
    let last=rim(rows[0][0],rows[0][1])
    t.face(last,iron,mul(out,-1))
    for(let j=1;j<rows.length;j++) {
      const next=rim(rows[j][0],rows[j][1])
      for(let k=0;k<last.length;k++) {
        const i=(k+1)%last.length
        const a=last[k], c=last[i]
        const dir=Math.sign(rows[j-1][0]-rows[j][0])
        const hint:V=dir?[q*dir*(c[1]-a[1]),q*dir*(a[0]-c[0]),0]:out
        sheet(b,j===1?black:j===2?steel:j===3?seal:iron,a,c,next[i],next[k],hint)
      }
      last=next
    }
    t.face(last,obsidian,out)
    const strip=(x:number,y:number,a:number,h:number,dy:number,turn=false)=>{
      const p=[at(x,y+dy),at(a,h+dy),at(a,h),at(x,y)]
      b.rig.skin(turn?0xffb041:s>0?0xdaf8ff:0xff3926,p,out,turn?9:material)
      for(let i=0;i<4;i++){
        const v=p[i],w=p[(i+1)%4]
        const d=(k:V):V=>[k[0],k[1],s*(nose-.053)]
        const hint:V=[[0,1,0],[q,0,0],[0,-1,0],[-q,0,0]][i] as V
        t.face([v,w,d(w),d(v)],i===0?alloy:iron,hint)
      }
    }
    const projector=(x:number,y:number,r:number)=>{
      if(!mid)return
      const p=(d:number)=>at(x,y,d)
      t.pipe(iron,p(.056),p(.026),r,fine?18:10)
      t.pipe(alloy,p(.032),p(.019),r*.827,fine?18:10)
      if(!fine)return
      t.pipe(seal,p(.023),p(.014),r*.741,18)
      t.pipe(lens,p(.016),p(.009),r*.644,18,r*.562)
      const a=at(x-r*.295,y+r*.213,.007),c=at(x+r*.212,y+r*.217,.007)
      t.beam(steel,a,c,.006,.006)
      t.pipe(black,mix(a,c,.813),at(x+r*.115,y+r*.216,.012),.003,6)
    }
    if(mast && s>0) {
      // Tapered driving light. A narrow return brings the indicator to
      // the corner. Keep all optical slots on the calibrated lamp plane.
      strip(.356,.655,.731,.642,.019)
      strip(.735,.639,.774,.612,.017,true)
      strip(.747,.544,.773,.544,.056,true)
      for(const [x,h,r] of [[.442,.564,.067],[.611,.554,.052]]){
        projector(x,h,r)
        strip(x-.37*r,h-.005,x+.37*r,h-.009,.012)
        if(!fine)continue
        // Smoked stops shade the projector from overhead spill.
        t.beam(iron,at(x-r*.84,h+r*.645,.021),at(x+r*.685,h+r*.675,.022),.008,.014)
      }
      if(mid){
        t.beam(steel,at(.387,.684,.046),at(.718,.674,.041),.009,.018)
        for(let i=0;i<(fine?4:2);i++){
          const x=.659+i*.018
          t.beam(seal,at(x,.601,.047),at(x+.021,.627,.031),.008,.017)
        }
      }
    } else if(mast) {
      // A low marker on a common collector and a bank of individual
      // brake guides. The guide ribs stay dark between the two optics.
      strip(.422,.738,.743,.704,.022)
      strip(.444,.559,.699,.56,.017)
      strip(.75,.577,.775,.584,.104,true)
      const n=mid?5:3,pitch=.257/n
      for(let j=0;j<n;j++){
        const x=.449+j*pitch
        strip(x,.607,x+pitch-.01,.607,.077-.006*j)
        if(fine)t.beam(steel,at(x,.597,.049),at(x+pitch-.012,.594,.032),.008,.019)
      }
    } else if(bus && s>0) {
      strip(.497,.664,.816,.664,.037)
      strip(.828,.664,.887,.664,.037,true)
      for(const x of [.722,.821]) {
        projector(x,.588,.043)
        strip(x-.022,.58,x+.022,.58,.016)
      }
    } else if(bus) {
      strip(.49,.692,.784,.692,.048)
      strip(.516,.593,.768,.593,.046)
      strip(.826,.577,.883,.577,.16,true)
    } else if(s>0) {
      strip(.32,.593,.696,.612,.024)
      strip(.726,.609,.779,.609,.026,true)
      strip(.569,.54,.711,.54,.018)
      projector(.762,.561,.029)
    } else {
      strip(.329,.616,.758,.64,.025)
      strip(.766,.642,.819,.642,.026,true)
      strip(.582,.571,.785,.562,.021)
    }
  }
}
