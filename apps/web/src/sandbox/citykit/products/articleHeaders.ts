import { metal } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import { brass, carbon, ceramic, joint, lip, pair, steel } from './exhibit'
import { graphite, nickel, oxide, soot, type Tool } from './yardTooling'
import { fittings } from './articleHardware'

const returnPipe=metal.satin(0x985c3f)
const flow=metal.satin(0xb07a54)
const shield=metal.ceramic(0xaaa18b)
const tell=metal.glass(0x76381b)

// Solstice. A horizontal vapour header and condensate header feed the
// lower leaf. The individual loops leave an open gap over the absorber.
// The four raised bands take load back to the main carbon frame.
export function headers(f:Tool){
  const {theme,detail}=f.p
  const {cap,collar,gauge,tube,run,yoke}=fittings(f)
  const cold=theme==='ice',dry=theme==='badlands'
  f.pad(graphite,0,0,3.6,1.565,-.084,.093,.157)
  f.pad(soot,-.008,.013,3.373,1.377,.079,.13,.133)
  const end=1.456, d=.274
  for(const s of pair){
    const y=s*.385
    const start:V=[-end,y,d],finish:V=[end,y,d]
    // Ceramic feet are visible in the air gap under both headers.
    f.pad(oxide,0,s*.663,3.065,.124,.069,.207,.024)
    f.pad(s>0?shield:carbon,-.049,s*.669,2.21,.049,.196,.23)
    f.pad(steel,s*1.506,0,.303,1.216,.107,.188,.07)
    tube(s>0?returnPipe:brass,start,finish,s>0?.099:.117,detail>1?20:12)
    for(const k of pair){
      const x=1.434*k
      f.pad(carbon,x,y,.254,.287,.121,.328,.071)
      cap(k===s?brass:steel,x,y,.29,.393,.126,0,.013,detail>1?16:10)
      if(!detail)continue
      cap(nickel,x,y,.379,.419,.089,.052,.005,12)
      cap(joint,x,y,.389,.404,.063,0,0,8)
      cap(oxide,x,y,.391,.432,.04,0,.004,6)
      collar(steel,start,finish,end+k*1.238,.135,.113)
      collar(lip,start,finish,end+k*1.147,.124,.029)
      yoke(k*.747,y,d,.119,.103,k===s?steel:shield)
      f.bolt(k*1.331,s*.674,.207,.04)
      if(detail>1){
        f.pad(graphite,k*1.564,s*.108,.124,.193,.145,.221,.031)
        f.bolt(k*1.565,s*.128,.221,.024)
      }
    }
  }
  if(!detail){
    for(let i=-1;i<=1;i++)tube(flow,[i*.84,-.379,d],[i*.84,.371,d],.083)
    return
  }
  // Two parallel flattened conductors per service bay. Small changes in
  // the bend and the attachment stagger separate supply from return.
  const pairs=cold?3:dry?5:4
  const spacing=cold?.764:dry?.457:.557
  for(let i=0;i<pairs;i++){
    const centre=(i-(pairs-1)*.5)*spacing
    for(const s of pair){
      const x=centre+s*(cold?.108:.083),front=s>0?.38:.366
      const a:V=[x,-.385,d],b:V=[x,-.385+(front-d),front]
      const c:V=[x,.385-(front-d),front],e:V=[x,.385,d]
      const r=cold?.064:dry?.043:.052
      run(s>0?flow:returnPipe,[a,b,c,e],r)
      if(detail>1){
        collar(s>0?brass:oxide,b,c,.069,r*1.26,.054,8)
        collar(nickel,b,c,.429,r*1.19,.028,10)
      }
    }
    if(cold){
      // Split frost shields clamp over the conductor pair.
      f.pad(joint,centre,0,.443,.349,.33,.438,.056)
      f.pad(ceramic,centre,.01,.398,.258,.426,.478,.04)
      f.pad(lip,centre,-.033,.425,.06,.462,.492)
      f.bolt(centre-.146,-.031,.492,.022)
      f.bolt(centre+.146,-.031,.492,.022)
    }else{
      // Flexible copper straps protect the oxide braze. In blowing grit
      // a replaceable vane guards just the leading edge of each pair.
      const y=i%2===0?.047:-.04
      f.pad(dry?shield:oxide,centre,y,.307,.091,.343,.448,.023)
      f.pad(i%2?brass:steel,centre,y,.248,.043,.436,.463)
      f.bolt(centre,y,.463,.028)
      if(dry){
        f.pad(graphite,centre+.161,0,.034,.47,.119,.467)
        f.pad(shield,centre+.137,.013,.096,.433,.454,.483,.013)
      }
    }
  }
  // Flanged root return below the test point. The smaller recovery line
  // is isolated from the contact face with a non-conducting stand-off.
  const rail:V[]=[[-1.414,-.312,.281],[-1.583,-.143,.281],[-1.583,.143,.281],[-1.414,.312,.281]]
  run(returnPipe,rail,.063)
  collar(nickel,rail[1],rail[2],.146,.085,.136)
  cap(graphite,1.414,.005,.152,.302,.148,0,.016)
  gauge(1.414,.005,.286,.127,tell)
  if(detail>1){
    f.pad(oxide,1.417,-.002,.142,.028,.309,.329)
    f.pad(brass,1.424,.017,.027,.062,.316,.342)
    for(const s of pair){
      f.pad(nickel,.064+s*.907,-.664,.244,.073,.215,.248,.013)
      f.bolt(.064+s*.933,-.661,.248,.022)
    }
  }
}
