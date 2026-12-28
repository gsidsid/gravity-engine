import { type V, type Axes, Y, Z, unit } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { brass, carbon, ceramic, fore, glass, joint, lip, pair, steel, type Vessel } from './exhibit'
import { blanket, graphite, nickel, oxide, soot, tool } from './yardTooling'

const alumina=metal.ceramic(0xb7a783)
const char=metal.grit(0x473c33)
const iridium=metal.satin(0x76685c)
const dark=metal.carbon(0x262326)
const brassOxide=metal.turned(0x866133)
const sweep=.397
const at=(u:number)=>19.71-(u-3)*sweep

/** Solstice's leaves pivot at the rear of a fixed conducting spar.
 * All forward fasteners and release straps lie on the hot mould line.
 * Keep the viewer's right-hand bay clear for the original manufacturer. */
export function heliostat(p:Vessel,k:number) {
  const {t,detail}=p
  const u=unit([k,0,-sweep]),n=unit([k*sweep,0,1])
  const surface=(x:number,y:number,z:number)=>tool(p,[k*x,6.81+y,at(x)+z],u,Y,n)
  for(const [i,x] of [5.118,9.369,13.887].entries()){
    const f=surface(x,0,0)
    // The centre web lies below the existing straps. Bronze clevises
    // take the shear where the small reversible motor throws its latch.
    const top=i===2?4.16:4.902
    for(const s of pair){
      const h=s>0?top:top-.164
      f.pad(char,0,s*(h+.657)*.5,.142,h-.657,-.156,.318)
      f.pad(i===2?brassOxide:iridium,0,s*(h+.741)*.5,.071,h-.807,.294,.363)
      if(!detail)continue
      const c=s*(h-.791)
      f.pad(soot,.01,c,.661,.405,.211,.497,.094)
      f.pad(i===1?brass:steel,.014,c,.524,.337,.472,.538,.061)
      f.pad(dark,.011,c,.097,.238,.519,.576)
      for(const side of pair)f.bolt(.012+side*.162,c,.538,.05)
      f.pad(oxide,-.013,s*2.703,.253,.869,.308,.469,.064)
      f.pad(lip,-.025,s*2.746,.071,.481,.45,.502)
    }
    // A buried vertical trunnion, a heated return and two stop shoes.
    const y0=i===2?3.04:2.321, y1=i===2?10.531:11.407
    const a=f.point(0,y0-6.81,-1.319),b=f.point(0,y1-6.81,-1.319)
    t.pipe(dark,a,b,.419,detail>1?18:12)
    for(const s of pair){
      const h=s*(i===2?2.977:3.819)
      f.pad(steel,0,h,1.228,.694,-1.597,-.938,.164)
      f.pad(oxide,.082,h,.864,.413,-1.824,-1.475,.098)
      if(detail){
        t.pipe(i===1?brassOxide:oxide,f.point(0,h-.211,-1.319),f.point(0,h+.211,-1.319),.501,16)
        f.pad(joint,-.041,h,.498,.221,-1.919,-1.784)
        for(const q of pair)t.pipe(nickel,f.point(.237*q,h,-1.768),f.point(.237*q,h,-1.941),.073,6)
      }
    }
  }

  // Quilted tip boots carry the harness from the rigid shield into the
  // outboard caps. The hotter wing tip has an extra layer of foil.
  for(const s of pair){
    const outer=surface(15.182,s*(s>0?1.642:1.553),s>0?.402:.364)
    blanket(outer,0,0,1.714,1.313,-.006,5,4,p.theme!=='ice')
    for(const v of pair){
      outer.pad(v===s?brassOxide:steel,.008,v*.713,1.891,.079,-.049,.085)
      if(detail>1)for(const a of pair)outer.bolt(.73*a,.713*v,.085,.035)
    }
    const tip=surface(16.679,0,0)
    tip.pad(soot,0,s*.967,.652,.551,.223,.472,.099)
    tip.pad(s>0?alumina:iridium,.017,s*.989,.466,.349,.451,.521,.062)
    if(detail)tip.pad(brassOxide,.041,s*.997,.271,.086,.487,.542)
  }
  const vent=surface(16.631,0,0)
  vent.pad(oxide,.066,-.041,1.084,.856,-.056,.45,.146)
  vent.grille(.061,-.041,.911,.664,.446,6)
  // A corrugated heat-pipe manifold under the broad revolving leaf.
  // Its long ceramic shoe doubles as a discontinuity in the tile field.
  const service=surface(11.652,-3.197,.364)
  service.pad(graphite,0,0,3.6,1.587,-.073,.119,.126)
  service.pad(iridium,0,.033,3.384,1.361,.104,.158,.131)
  service.pad(soot,0,.044,3.138,1.147,.136,.187,.149)
  if(detail){
    const cols=p.theme==='ice'?7:p.theme==='badlands'?12:9
    for(let i=0;i<cols;i++){
      const step=2.864/cols
      const q=step*(i-(cols-1)*.5)
      service.pad(i===0||i===cols-1?brassOxide:char,q,.029,step-.029,.969,.172,.206)
      service.pad(i%4?alumina:iridium,q,.111,step-.074,.671,.199,.253)
    }
    for(const v of pair){
      service.pad(nickel,.093,.612*v,2.763,.043,.146,.197)
      service.pad(oxide,-1.562,v*.346,.398,.212,.117,.249,.052)
      service.bolt(-1.513,v*.346,.249)
    }
  }
  if(k<0){
    const monitor=surface(7.073,2.872,.402)
    monitor.pad(char,0,0,2.83,2.197,-.123,.091,.227)
    monitor.pad(oxide,0,.043,2.637,1.841,.078,.138,.202)
    monitor.pad(graphite,0,.068,2.422,1.566,.119,.185,.146)
    for(const s of pair){
      monitor.pad(brassOxide,.558*s,.059,1.018,1.392,.151,.225,.091)
      monitor.pad(glass,.558*s,.127,.838,1.088,.209,.277)
      if(detail){
        for(const v of pair)monitor.pad(nickel,s*.558,v*.311,.917,.042,.268,.313)
        monitor.pad(p.accent,.559*s,-.539,.716,.067,.211,.252)
      }
    }
  }
  if(!detail)return
  // Sliding guides for the detector bar remain below the front sight.
  for(const x of [4.133,6.276,8.191,10.407,12.773]){
    const f=surface(x,-.491,.148)
    f.pad(soot,0,0,.649,.186,-.207,.233,.048)
    f.pad(nickel,0,.006,.501,.091,.221,.263)
    f.bolt(.132,.008,.263,.032)
    f.bolt(-.132,.008,.263,.032)
  }
}

/** Split evaporator and condenser. The two broad rows are carried by
 * the central pressure case and the tall collector outboard. The central
 * slot remains clear, revealing the original diagonal tension member. */
export function returnBank(p:Vessel,k:number){
  const {t,detail,theme}=p
  const axes:Axes=[[k,0,0],Y,Z]
  const count=theme==='ice'?3:theme==='alpine'?4:5
  const step=6.209/count
  for(let j=0;j<count;j++){
    const z=-4.089+(j+.5)*step
    const h=step*.419
    const inlet=j===0||j===count-1
    const y=7.494+.179*(j%2)
    const rail:V=[0,y,z]
    t.loft(inlet?oxide:carbon,[
      [5.143,.344,h,.179],[6.492,.322,h,.137,.03,-.232],
      [10.228,.242,h*.884,.108,.419,-1.636],[11.528,.386,h*.829,.169,.436,-1.804]],rail,axes)
    t.beam(joint,[5.467*k,y+.187,z],[11.786*k,y+.558,z-1.852],.245,.476)
    t.beam(inlet?brassOxide:steel,[5.611*k,y+.327,z-.096],[11.577*k,y+.697,z-1.803],.151,.332)
    if(detail){
      for(const s of pair){
        t.pipe(s>0?nickel:brass,[k*5.473,y+.196,z+s*h*.612],
          [k*11.477,y+.564,z-1.817+s*h*.658],.087,8)
        t.box(iridium,[k*(s<0?6.24:10.508),y+(s<0?.392:.623),z-(s<0?.26:1.489)],
          [.243,.471,h*1.776],.069)
      }
    }
  }
  // A lateral transfer case with short coolant bridges into each blade.
  const flank=tool(p,[k*12.722,7.462,-3.244],Z,Y,[k,0,0])
  flank.pad(graphite,.031,-.458,11.708,.518,-.079,.127,.176)
  for(let i=0;i<count;i++){
    const z=-7.63+i*(11.73/count)
    const u=15.12+Math.min(i,count-1-i)*.36
    const ht=theme==='ice'?1.87:theme==='alpine'?2.69:2.93
    const h=7.634+ht
    const blade=tool(p,[(u+1.04)*k,h,z-2.394],Z,Y,[k,0,0])
    blade.pad(oxide,0,.008,1.059,.523,-.127,.071,.118)
    blade.pad(soot,0,.021,.901,.349,.058,.119,.084)
    if(detail){
      blade.pad(i===0?brass:ceramic,.005,.031,.654,.116,.11,.153)
      const rad=z+3.244
      flank.pad(oxide,rad,-.419,.827,.513,-.081,.199,.148)
      flank.pad(joint,rad,-.42,.496,.362,.187,.251,.077)
      flank.bolt(rad,-.418,.251,.107)
      t.pipe(oxide,[k*12.764,7.114,z],[k*u,7.35+ht*.64,z-1.721],.147,10)
      t.pipe(steel,[k*u,7.349+ht*.64,z-1.721],[k*(u+1.013),h-.097,z-2.39],.137,10)
    }
  }
  // Lower cross-slide holds the folded leaves against launch vibration.
  t.beam(char,[5.324*k,4.944,6.904],[12.514*k,5.263,14.402],.651,1.113,.113)
  if(detail){
    for(const s of pair)t.pipe(s>0?brassOxide:steel,[5.392*k,5.083,6.71+s*.278],
      [12.411*k,5.463,14.376+s*.263],.129,10)
    for(let j=0;j<4;j++){
      const r=.173+j*.211
      t.box(j===3?brassOxide:carbon,[k*(5.324+7.19*r),5.122+.319*r,6.904+7.498*r],[.877,.626,.714],.094)
    }
  }
}

/** Smoked measuring window, enclosed by three separate blade carriers.
 * Spring toes are indexed to the actual lens lands between the dogs. */
export function ocular(p:Vessel){
  const {t,detail}=p
  if(!detail)return
  t.band(oxide,[0,6.747,20.475],.153,.338,1.976,1.761,.041,32,fore)
  for(let i=0;i<3;i++){
    const phase=(i*2+1.35)*Math.PI/3
    const a=Math.cos(phase),b=Math.sin(phase)
    const toolhead=tool(p,[1.714*a,6.747+1.714*b,20.475],[-b,a,0],[a,b,0],Z)
    toolhead.pad(graphite,0,0,.884,.393,.247,.948,.116)
    toolhead.pad(nickel,0,.019,.712,.267,.919,1.036,.079)
    toolhead.pad(joint,0,.017,.451,.171,1.013,1.071)
    for(const k of pair)toolhead.bolt(k*.263,.024,1.036,.041)
  }
}
