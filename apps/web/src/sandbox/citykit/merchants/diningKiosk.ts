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

// Same transfer module and grip centres, three different service doors.
// Hoses warm the sill, a cleanable intake catches fine sand and the wet
// climate cabinet drains condensate into a narrow bottom trough.
function hatch(b:Bench,x:number,w:number,d:number,trim:Coating){
  const {t,box,pan,lod,fine,bolt,at,dry,ice}=b
  const y=1.242
  box(ice?steel:dry?ash:tea,x,.81,d-.239,w-.049,1.615,.421)
  box(soot,x,.121,d-.041,w-.019,.229,.058)
  box(nickel,x,1.641,d-.205,w-.033,.121,.514)
  box(seal,x,y,d-.014,w-.109,.519,.059)
  box(trim,x,y-.079,d+.016,w-.156,.281,.066)
  box(steel,x,y+.013,d+.039,w-.218,.117,.044)
  // Both guides are outside the drawer opening.
  pan(nickel,x,y,d+.055,w-.297,.064,.049,.017)
  const n=fine?12:7
  if(ice){
    pan(tea,x,.587,d-.038,w-.081,.831,.121,.088)
    box(seal,x,.611,d+.017,w-.119,.494,.062)
    box(zinc,x,.601,d+.046,w-.175,.329,.011)
    // Compact antifreeze return. Its saddles bolt through the
    // backing plate and stop clear of the extraction latch above.
    for(const s of pair){
      const u=x+s*(w*.5-.169)
      box(nickel,u,.596,d+.052,.094,.526,.043)
      t.pipe(brass,at(u,.243,d+.05),at(u,.819,d+.05),.033,n)
      if(lod)for(const level of [.367,.696])
        t.pipe(steel,at(u,level,d+.05),at(u,level+.056,d+.05),.039,n)
      if(fine)bolt(u,.286,d+.084,.011)
    }
    const gap=w*.5-.147
    for(const y0 of [.292,.807])t.pipe(brass,at(x-gap,y0,d+.051),at(x+gap,y0,d+.051),.032,n)
    box(chalk,x,.935,d+.017,w-.162,.119,.073)
    box(coal,x,1.438,d+.019,w-.166,.162,.097)
    box(milk,x-.066,1.436,d+.065,w-.459,.026,.016)
    box(jade,x+w*.5-.185,1.444,d+.068,.091,.089,.022)
  }else if(dry){
    box(ash,x,.611,d-.023,w-.081,.787,.11)
    box(soot,x,.547,d+.023,w-.162,.498,.034)
    const steps=fine?6:4
    for(let j=0;j<steps;j++)box(j===1?steel:rust,x,.356+.38*j/(steps-1),d+.049,w-.239,.058,.066)
    for(const s of pair){
      const u=x+s*(w*.5-.114)
      box(brass,u,.533,d+.038,.054,.594,.069)
      if(lod)for(const y0 of [.329,.731])bolt(u,y0,d+.0725,.012)
    }
    box(trim,x,.909,d+.036,w-.118,.135,.068)
    box(chalk,x-.137,.926,d+.071,.268,.071,.009)
    box(coal,x,1.449,d+.028,w-.133,.126,.047)
    for(const s of pair){
      const u=x+s*.258
      t.pipe(brass,at(u,1.443,d+.019),at(u,1.443,d+.066),.054,n)
      t.pipe(s===1?warm:seal,at(u,1.443,d+.062),at(u,1.443,d+.073),.029,n)
    }
    b.wear(x,.961,d+.07,w-.22,.026,8,1.744)
    if(lod)b.wear(x,1.686,d+.052,w-.216,.017,6,1.995)
  }else{
    box(olive,x,.583,d-.043,w-.088,.807,.139)
    box(tea,x,.679,d+.031,w-.159,.484,.041)
    box(elm,x,.353,d+.021,w-.053,.142,.092)
    box(soot,x,.358,d+.056,w-.157,.083,.051)
    box(nickel,x,.318,d+.064,w-.109,.039,.047)
    if(lod)for(const s of pair){
      const u=x+s*(w*.5-.158)
      box(brass,u,.667,d+.048,.087,.392,.041)
      bolt(u,.809,d+.0685,.011)
    }
    box(coal,x,y+.186,d+.019,w-.197,.127,.039)
    box(chalk,x-.042,1.424,d+.042,.293,.061,.029)
    t.pipe(brass,at(x+.26,1.422,d+.029),at(x+.26,1.422,d+.054),.059,n)
    t.pipe(warm,at(x+.26,1.422,d+.051),at(x+.26,1.422,d+.069),.031,n)
    if(fine)for(let i=0;i<4;i++)box(soot,x-.132+i*.026,1.426,d+.058,.008,.027,.009)
  }
}

// All blades and heat exchangers are on the dry side of the existing
// film. The visible shutter head can be removed from inside the stall.
function screen(b:Bench,x:number,w:number,d:number,h:number,i:number){
  const {t,box,lod,ice,dry,fine,at}=b
  if(ice){
    // Thermally broken casing above each heater, vertical inlet down
    // one side of the dining bay next to the pickup hatch.
    box(tea,x,h-.228,d-.117,w-.11,.151,.151)
    box(nickel,x,h-.253,d-.057,w-.172,.047,.053)
    if(i===0){
      const u=x+w*.5-.135
      box(coal,u,1.544,d-.084,.129,2.51,.092)
      box(chalk,u,1.559,d-.043,.068,2.438,.044)
      if(lod)for(const y of [.535,2.446])box(zinc,u,y,d-.027,.141,.117,.033)
    }
    if(lod)for(const s of pair)box(steel,x+s*(w*.5-.125),h-.232,d-.047,.074,.16,.041)
  }else if(dry){
    const reach=i===0?.531:i===1?.46:.318
    for(const s of pair)box(ash,x+s*(w*.5-.079),h-reach*.5,d-.092,.067,reach+.035,.109)
    const count=i===2?2:fine?5:3
    for(let j=0;j<count;j++)
      box(j===0?brass:elm,x,h-.229-(reach-.229)*j/(count-1),d-.106,w-.084,.043,.153)
    if(i===0)box(coal,x,h-reach-.011,d-.051,w-.104,.064,.048)
  }else{
    const leg=i===0?.496:.289
    box(tea,x,h-leg,d-.044,w-.068,.043,.064)
    const n=i===0?5:i===1?3:4
    for(let j=1;j<n;j++)box(elm,x+w*(j/n-.5),h-leg*.51,d-.042,.035,leg+.017,.052)
    if(i===0&&lod){
      for(const a of pair){
        const u=x+a*(w*.5-.11)
        t.beam(steel,at(u,h-leg,d-.056),at(u-a*(w/n-.11),h-leg+w/n-.11,d-.056),.028,.033)
      }
    }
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
    box(warm,v,top-.163,d-.206,w-.194,.032,.073)
    screen(b,v,w,d,top,j)
    const low=paneBottom(q,j)
    if(j===1)hatch(b,pickup,tray,d,trim)
    else if(j===0){
      box(ice?tea:dry?clay:elm,v,.144,d-.063,w-.048,.271,.166)
      box(ice?nickel:dry?brass:tea,v,low-.024,d-.032,w-.01,.072,.178)
      if(ice){
        box(steel,v,.118,d+.017,w-.113,.19,.056)
        for(const sign of pair)box(seal,v,.113+.035*sign,d+.044,w-.224,.026,.019)
      }else if(dry){
        box(ash,v,.134,d+.021,w-.164,.114,.052)
        box(chalk,v,.131,d+.046,w-.374,.043,.013)
        if(fine)b.wear(v,.146,d+.0525,w-.454,.017,7,1.71)
      }else if(lod)for(const sign of pair)
        box(tea,v+sign*.236*w,.124,d+.024,w*.427,.149,.072)
    }else{
      box(coal,v,low-.073,d-.143,w-.022,.184,.338)
      box(steel,v,low-.029,d+.019,w-.047,.082,.091)
      box(milk,v,low-.076,d+.025,.312,.047,.043)
    }
  }
  // The rightmost bay is deliberately open up to the transom. Leave the
  // original door width in the clear, including at the low-detail draw.
  const entry=ends[3]-ends[2]
  const inset=ice?.438:dry?.312:.249
  box(dry?ash:ice?zinc:nickel,door,.024,d-inset*.5,entry-.119,.027,inset+.109)
  if(lod)for(let i=0;i<(ice?5:2);i++)box(ice?seal:brass,door,.037,d-.057-.062*i,entry-.198,.014,.022)
  for(const s of pair){
    const u=door+s*(entry*.5-.079)
    box(frame,u,1.181,d-inset*.5,.091,2.36,inset+.031)
    if(ice){
      box(tea,u,1.202,d-.368,.116,2.367,.139)
      box(milk,u-s*.05,1.378,d-.362,.031,1.297,.053)
    }else if(dry){
      box(brass,u,.641,d-.083,.099,1.232,.165)
      box(ash,u,1.554,d-.176,.114,.562,.201)
      if(lod)t.pipe(steel,at(u,1.426,d-.276),at(u,1.426,d-.319),.053,9)
    }else if(lod){
      // Land the strike plate across the inside face of the 249 mm jamb.
      box(steel,u,.984,d-.273,.084,.622,.049)
      box(s===-1?warm:jade,u,1.842,d-.248,.043,.157,.052)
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
