import { indoors } from './shelter'
import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Coating, V } from '../../vessel/geometry'
import { bench, type Bench, pair, seal, soot, zinc } from '../tenants/workbench'
import { type ReturnLight, paneBottom } from '../tenants/returnsPlan'
import { kitchen } from './diningKitchen'
import { deliveryFace } from './diningService'
import { ash, bar, brass, chalk, clay, coal, elm, flax, floor, jade, milk, nickel,
  olive, pendant, rust, steel, table, tea, warm } from './diningRoom'

// Lease the full depth between the two street faces. Height is measured
// from the kiosk floor. X increases to the customer's right when looking
// through the -Z elevation. The original hood still exhausts at (.68,.11).
const back=1.275
const out:V=[0,0,-1]
export function kioskPlan(q:ReturnLight){
  const ends=q.bars.map(v=>(v-.5)*q.span)
  const [a,r,l,c]=ends
  const d=back-q.glass
  return {ends,d,back,seat:(a+r)/2,width:r-a,door:(l+c)/2,pickup:(r+l)/2,tray:l-r}
}

function hatch(b:Bench,x:number,w:number,d:number,trim:Coating){
  const {t,box,lod,fine,bolt,at,dry,ice}=b
  const y=1.242
  const base=ice?steel:dry?ash:tea
  box(base,x,.81,d-.239,w-.049,1.615,.421)
  box(soot,x,.121,d-.041,w-.019,.229,.058)
  box(ice?chalk:dry?elm:olive,x,.498,d-.043,w-.083,.581,.142)
  box(nickel,x,1.641,d-.205,w-.033,.121,.514)
  box(seal,x,y,d-.014,w-.109,.519,.059)
  box(trim,x,y-.079,d+.016,w-.156,.281,.066)
  box(steel,x,y+.013,d+.039,w-.218,.117,.044)
  // Surveyed grip is still 79.5 mm proud of the glass. Use two separate
  // guide blocks so the drawer can open without hitting either jamb.
  b.pan(nickel,x,y,d+.055,w-.297,.064,.049,.017)
  for(const s of pair){
    const a=x+s*(w*.5-.128)
    box(steel,a,.556,d+.018,.045,.339,.043)
    if(fine)bolt(a,.699,d+.0395,.008)
  }
  box(coal,x,y+.164,d+.016,w-.177,.154,.029)
  t.pipe(zinc,at(x-.178,y+.166,d+.018),at(x-.178,y+.166,d+.048),.071,lod?14:7)
  t.pipe(ice?milk:warm,at(x-.178,y+.166,d+.043),at(x-.178,y+.166,d+.052),.046,lod?13:6)
  box(dry?brass:zinc,x+.093,y+.155,d+.038,.229,.057,.024)
  box(seal,x+.093,y+.151,d+.052,.197,.017,.012)
  if(lod){
    box(chalk,x+.077,y+.126,d+.059,.091,.055,.012)
    if(fine)for(let i=0;i<4;i++)box(soot,x+.054+i*.014,y+.128,d+.065,.006,.021,.006)
    for(let i=-2;i<=2;i++)box(seal,x+i*.071,.358,d+.029,.039,.131,.021)
    b.wear(x,1.686,d+.052,w-.216,.017,6,1.995)
  }
}

export function diningKiosk(g:Works,theme:PortTheme,lod:number,q:ReturnLight,trim:Coating){
  const b=bench(g,theme,lod,[0,0,back],out)
  const {box,at,t,ice,dry,fine,bolt}=b
  const {d,seat,width,door,tray,pickup,ends}=kioskPlan(q)
  const top=q.head
  const frame=dry?ash:ice?nickel:tea
  const style=3
  const h=top+.089
  // The thin perimeter liner no longer cuts through the work volume.
  indoors(g,()=>{
    floor(b,0,4.282,d-.066,h,dry?flax:ice?steel:elm)
    kitchen(b,-.68,style,h,2.506,'BROTH')
  })
  deliveryFace(g,theme,lod,back+.012)
  // A round takeoff in a fitted rectangular chase. The retained duct
  // terminates inside the very same rooftop exhaust boot.
  t.pipe(steel,at(-.68,h-.097,.314),at(-.68,4.117,.314),.167,fine?18:9)
  box(steel,-.681,4.017,.716,.506,.468,1.287)
  t.pipe(coal,at(-.68,3.967,1.165),at(-.68,4.94,1.165),.216,fine?21:10)
  t.pipe(nickel,at(-.68,4.262,1.165),at(-.68,4.382,1.165),.246,lod?14:8)
  box(ice?steel:dry?clay:olive,0,(4.93+top)*.5,.014,4.393,4.99-top,.206)
  // This is the structural wall for the existing merchant crest. Its
  // face remains at z=-1.369, with the shop glass on its own outer stop.
  box(dry?ash:ice?chalk:coal,0,(top+4.914)*.5,d-.179,4.427,4.964-top,.224)
  box(trim,0,top+.079,d-.034,4.482,.159,.099)
  for(const s of pair){
    const u=2.141*s
    box(frame,u,2.483,d*.471,.166,4.951,d*.963)
    box(trim,u,1.562,d-.052,.231,3.12,.197)
    if(lod){
      box(ice?nickel:brass,u,1.556,d+.046,.113,3.016,.026)
      for(const y of [.297,2.795])bolt(u,y,d+.059,.013)
    }
  }
  for(let j=0;j<4;j++){
    const x=ends[j]
    box(soot,x,top*.5+.023,d-.047,.088,top+.024,.133)
    box(ice?nickel:dry?elm:rust,x,top*.499,d+.027,.057,top-.014,.045)
    if(lod)box(seal,x-.006,top*.512,d+.046,.013,top-.137,.014)
    if(j===3)break
    const v=(ends[j+1]+x)*.5,w=ends[j+1]-x
    box(steel,v,top+(j===2?.007:-.016),d-.028,w-.063,.077,.186)
    box(soot,v,top-.102,d-.125,w-.066,.127,.169)
    box(warm,v,top-.163,d-.098,w-.194,.032,.073)
    const low=paneBottom(q,j)
    if(j===1)hatch(b,pickup,tray,d,trim)
    else if(j===0){
      box(ice?tea:dry?clay:elm,v,.144,d-.063,w-.048,.271,.166)
      box(nickel,v,low-.024,d-.032,w-.01,.072,.178)
      if(lod)box(soot,v,.082,d+.02,w-.205,.099,.017)
    }else{
      box(coal,v,low-.073,d-.143,w-.022,.184,.338)
      box(steel,v,low-.029,d+.019,w-.047,.082,.091)
      box(milk,v,low-.076,d+.025,.312,.047,.043)
    }
  }
  // The rightmost bay is deliberately open up to the transom. Leave the
  // original door width in the clear, including at the low-detail draw.
  box(nickel,door,.024,d-.177,ends[3]-ends[2]-.119,.027,.438)
  for(const s of pair){
    const u=door+s*((ends[3]-ends[2])*.5-.079)
    box(frame,u,1.181,d-.117,.069,2.36,.158)
    if(lod){
      box(steel,u,.984,d-.209,.061,.622,.049)
      box(s===-1?warm:jade,u,1.842,d-.196,.043,.157,.021)
    }
  }
  indoors(g,()=>{
    // The two ledge seats use the lowered sill. Copper's width instead
    // fits a pair of opposite chairs with room for two covers.
    if(dry)table(b,seat,width-.098,d-.569,4,1)
    else bar(b,seat,width-.043,d-.309,style,2)
    pendant(b,seat,2.12,d-.694,h,style)
    // The fixed wash stand is on the back wall beyond the working aisle.
    const u=1.344
    box(ice?jade:dry?clay:olive,u,.484,.311,1.243,.938,.584)
    box(nickel,u,.958,.341,1.288,.087,.641)
    box(soot,u,1.004,.354,.777,.024,.383)
    t.pipe(brass,at(u-.243,.929,.201),at(u-.243,1.519,.201),.044,lod?12:7)
    t.pipe(steel,at(u-.243,1.494,.192),at(u-.243,1.494,.528),.031,8)
    t.pipe(nickel,at(u-.243,1.416,.483),at(u-.243,1.506,.483),.042,8)
    box(ash,u,2.043,.238,1.25,.596,.459)
    box(trim,u,2.119,.469,1.111,.328,.053)
    box(ice?milk:warm,u,1.736,.391,.964,.044,.106)
    if(lod){
      for(const s of pair)box(steel,u+.083*s,2.037,.487,.043,.226,.052)
      box(steel,u,.517,.601,1.06,.533,.038)
      box(soot,u,.691,.619,.907,.061,.033)
    }
  })
}
