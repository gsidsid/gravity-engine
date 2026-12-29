import { lightfall } from './diningLightfall'
import { type Bench, pair, seal, soot, strip, zinc } from '../tenants/workbench'
import { ash, brass, chalk, clay, coal, elm, flax, jade, milk, nickel, olive, paper,
  rust, steel, tea, warm } from './diningRoom'

// Each run is backed onto the rear seat at z=.08. Keep a continuous
// through aisle between z=.84 and 1.43 even across the widest station.
function serviceDoor(b:Bench,x:number,w:number,scheme:number){
  const {box,ice,dry,lod,fine,at,t}=b
  const width=Math.min(1.698,w-.083)
  const paint=ice?jade:dry?rust:scheme===1?tea:olive
  box(coal,x,1.225,.112,width,2.424,.124)
  box(zinc,x,2.394,.182,width+.037,.078,.113)
  const u=x-.093
  box(paint,u,1.191,.178,width-.257,2.263,.093)
  box(nickel,u,.313,.213,width-.321,.391,.046)
  box(soot,x+width*.392,1.309,.198,.166,2.106,.104)
  box(ice?milk:warm,x+width*.389,1.414,.247,.038,.164,.021)
  box(steel,u,1.597,.217,width-.497,.567,.047)
  box(soot,u,1.597,.247,width-.601,.466,.038)
  // Chipped edge protection and a sprung push bar below the louvres.
  box(ice?chalk:elm,u,1.571,.268,width-.648,.377,.021)
  box(coal,u,1.051,.224,width-.496,.166,.036)
  for(const s of pair)box(steel,u+s*(width*.5-.336),1.05,.254,.068,.12,.111)
  t.pipe(nickel,at(u-width*.5+.258,1.057,.294),at(u+width*.5-.258,1.057,.294),.034,lod?10:6)
  if(!lod)return
  for(let i=0;i<6;i++)box(i===5?zinc:paint,u,1.439+.054*i,.277,width-.659,.029,.024)
  for(const y of [.422,1.156,1.975])box(nickel,u-width*.5+.151,y,.22,.054,.207,.053)
  if(fine)b.wear(u,.458,.236,width-.623,.039,7,x)
}

function pass(b:Bench,x:number,w:number,scheme:number){
  const {box,lod,fine,ice,dry}=b
  const first=b.t.pos.length/3
  const paint=scheme===0?tea:scheme===1?elm:scheme===3?rust:ice?steel:dry?ash:olive
  box(paint,x,.487,.289,w-.036,.942,.449)
  box(seal,x,.173,.505,w-.076,.168,.047)
  box(steel,x,1.02,.367,w-.01,.137,.621)
  box(soot,x,1.567,.118,w-.043,1.052,.106)
  box(ice?jade:dry?clay:elm,x,1.483,.172,w-.23,.913,.048)
  box(paint,x,2.022,.291,w-.044,.421,.428)
  box(steel,x,1.783,.379,w-.097,.123,.529)
  strip(b,x,1.734,.573,w-.258,warm)
  for(const s of pair){
    const u=x+(w*.5-.097)*s
    box(zinc,u,1.461,.348,.113,.786,.388)
    if(!lod)continue
    const root=u-s*.048
    box(ice?steel:brass,root,1.529,.244,.041,.358,.137)
    b.t.beam(zinc,b.at(root,1.409,.278),b.at(root,1.758,.52),.041,.038)
    if(fine)box(nickel,root,1.463,.292,.057,.036,.059)
    const a=x+(w*.254-.036)*s
    box(ice?chalk:dry?ash:tea,a,.589,.523,w*.48-.093,.523,.048)
    box(coal,a,.756,.548,.31,.069,.033)
    if(fine)box(nickel,a,.767,.569,.229,.026,.033)
  }
  // A vented trolley bay with a few returned trays, deliberately leaving
  // the other end of the shelf open. No product display in this recess.
  const a=x-.229*w
  for(let j=0;j<(lod?3:1);j++){
    const u=a+.039*(j%2),z=.397+(j%2)*.007
    box(j===0?brass:steel,u,1.105+.033*j,z,.603,.039,.366)
    if(fine)box(soot,u,1.123+.033*j,z+.176,.438,.014,.034)
  }
  if(lod){
    box(coal,x+w*.221,1.177,.339,.398,.204,.312)
    box(steel,x+w*.221,1.281,.388,.431,.041,.291)
    box(paper,x+w*.211,1.324,.417,.237,.071,.103)
    box(soot,x,2.011,.498,w-.208,.169,.047)
    const n=Math.ceil((w-.36)/.183)
    for(let j=0;j<n;j++)box(zinc,x+(w-.317)*((j+.5)/n-.5),2.018,.523,.033,.106,.029)
  }
  lightfall(b,first,x,1.724,.614,w*.631,true)
}

function booth(b:Bench,x:number,w:number,scheme:number){
  const {box,ice,dry,fine,lod}=b
  const trim=ice?nickel:dry?brass:ash
  const fabric=scheme===0?flax:ice?jade:dry?rust:olive
  box(trim,x,1.191,.117,w-.011,2.353,.089)
  box(soot,x,1.53,.179,w-.212,1.314,.088)
  box(ice?chalk:dry?elm:tea,x,1.429,.216,w-.417,.984,.056)
  box(fabric,x,1.876,.249,w-.282,.562,.063)
  box(trim,x,1.607,.277,w-.22,.052,.081)
  // Recess the toe 22 mm above the floor brackets and clear the wall lining.
  box(coal,x,.435,.219,w-.029,.782,.273)
  box(fabric,x,.706,.343,w-.1,.311,.105)
  box(brass,x,.864,.286,w-.061,.054,.286)
  box(ice?steel:ash,x,.411,.432,w-.195,.171,.628)
  b.pan(fabric,x,.488,.486,w-.148,.127,.493,.042)
  const first=b.t.pos.length/3
  box(trim,x,2.216,.329,w-.116,.112,.306)
  box(warm,x,2.153,.38,w*.721,.024,.091)
  if(lod){
    const bays=Math.min(4,Math.max(2,Math.floor(w/.753)))
    for(let i=0;i<bays;i++){
      const u=x+(w-.311)*((i+.5)/bays-.5)
      b.pan(fabric,u,1.239,.255,(w-.311)/bays-.042,.481,.072,.043)
      if(fine)box(brass,u,1.242,.29,.022,.024,.022)
    }
    for(const s of pair){
      const u=x+s*(w*.5-.204)
      box(trim,u,2.082,.338,.062,.232,.124)
      b.t.beam(zinc,b.at(u,1.961,.297),b.at(u,2.194,.447),.029,.037)
    }
  }
  lightfall(b,first,x,2.165,.417,w*.421,true)
  for(const s of pair){
    const a=x+s*(w*.5-.238)
    box(steel,a,.228,.518,.082,.412,.343)
    if(lod)box(trim,a,1.385,.249,.048,.564,.171)
  }
  if(!lod)return
  const sections=Math.max(2,Math.floor(w/.817))
  for(let i=1;i<sections;i++){
    const a=x+w*(i/sections-.5)
    box(trim,a,1.884,.283,.018,.44,.013)
    box(soot,a,.516,.501,.012,.079,.441)
  }
  if(fine){
    const u=x+w*.214
    box(paper,u,.551,.514,.319,.013,.218)
    box(ash,u,.557,.528,.264,.014,.186)
    box(flax,u,.566,.518,.257,.013,.177)
  }
}

function wash(b:Bench,x:number,w:number,scheme:number){
  const {box,t,at,fine,lod,ice,dry}=b
  const finish=ice?steel:dry?clay:scheme===2?ash:jade
  const sink=Math.min(w-.223,1.31)
  box(steel,x,.53,.36,w-.041,1.038,.566)
  box(finish,x,.549,.629,w-.127,.817,.083)
  box(soot,x,.807,.666,w-.366,.073,.04)
  box(steel,x,1.027,.367,w-.018,.105,.619)
  box(seal,x,1.082,.389,sink,.024,.433)
  box(tea,x,1.092,.398,sink-.086,.021,.353)
  box(finish,x,1.721,.128,w-.063,1.456,.098)
  const u=x-.22
  t.pipe(nickel,at(u,1.008,.236),at(u,1.618,.236),.039,lod?11:6)
  t.pipe(brass,at(u,1.583,.227),at(u,1.583,.518),.026,lod?11:6)
  t.pipe(steel,at(u,1.527,.471),at(u,1.598,.471),.046,8)
  box(nickel,x,1.956,.307,w-.097,.109,.401)
  box(ice?milk:warm,x,1.906,.386,w-.248,.044,.157)
  if(!lod)return
  for(const s of pair)box(soot,x+s*(w*.5-.19),1.84,.252,.054,.406,.234)
  const a=x+w*.26
  box(soot,a,1.34,.214,.276,.443,.181)
  box(paper,a,1.376,.289,.196,.292,.111)
  box(steel,a,1.255,.342,.172,.058,.029)
  if(fine)for(let i=-3;i<=3;i++)box(zinc,x+i*.083,1.101,.372,.027,.017,.397)
}

// A return door on every long lease. Larger dining rooms have a hot
// pass plus a scullery and a place to wait across from the windows.
// Do not stretch all four stations to fit the longest façades.
export function stations(b:Bench,from:number,to:number,side:number,scheme:number,seed:number){
  const span=to-from
  const margin=.163
  if(span<1.63)return
  const room=span-2*margin,start=from+margin
  if(room<2.2){serviceDoor(b,side*(from+to)*.5,room,scheme);return}
  const n=Math.max(1,Math.round(room/3.272))
  const pitch=room/n
  const door=n>2?Math.min(n-1,1+((scheme+seed)%3)):n-1
  for(let j=0;j<n;j++){
    const x=side*(start+(j+.5)*pitch),w=pitch-.117
    if(j===door)serviceDoor(b,x,w,scheme)
    else if(j===0||j===door+3)pass(b,x,w,scheme)
    else if(j===n-1||j===door+1)wash(b,x,w,scheme)
    else if((j+seed)%3!==0)booth(b,x,w,scheme)
    else{
      // A gap for return carts, with a recessed rubber buffer at handle
      // height and a cable raceway above the trolley envelope.
      const {box}=b
      box(soot,x,1.004,.126,w-.137,.229,.103)
      box(elm,x,1.023,.174,w-.166,.103,.054)
      box(b.ice?steel:brass,x,2.207,.119,w-.086,.147,.164)
      for(const s of pair)box(coal,x+s*(w*.5-.13),2.136,.116,.069,.418,.106)
    }
  }
}

// In the long glazed room leave a seat at the window where a case
// can be stowed, instead of continuing the line of bar stools.
export function waitingBench(b:Bench,x:number,w:number,d:number,scheme:number){
  const {box,ice,dry,fine}=b
  const stain=ice?steel:dry?ash:elm,fabric=scheme===1?rust:scheme===3?olive:tea
  const centre=d-.483
  box(stain,x,.341,centre,w-.122,.124,.61)
  box(ice?jade:flax,x,.428,centre,w-.113,.139,.581)
  b.pan(fabric,x,.683,d-.216,w-.108,.477,.119,.037)
  if(b.lod){
    const n=Math.max(2,Math.floor(w/.716))
    for(let j=0;j<n;j++){
      const a=x+(w-.147)*((j+.5)/n-.5)
      b.pan(ice?jade:flax,a,.848,d-.17,(w-.147)/n-.033,.186,.127,.033)
    }
    box(nickel,x,.953,d-.165,w-.151,.059,.091)
  }
  for(const s of pair){
    const u=x+(w*.5-.231)*s
    box(steel,u,.198,centre,.154,.367,.522)
    box(nickel,u,.559,d-.342,.064,.302,.082)
    box(brass,u,.713,d-.467,.096,.058,.375)
  }
  if(!fine)return
  const u=x-.162*w
  box(coal,u,.141,centre,.417,.252,.277)
  box(ash,u,.134,centre-.136,.369,.161,.041)
  box(steel,u,.143,centre-.139,.041,.128,.053)
}

// The inlet blanks can be removed individually from the maintenance
// walk. Some carry sound attenuators or a local condensing fan. Break
// the run at equipment seams, never in the middle of a single fan.
export function plenum(b:Bench,lo:number,end:number,side:number,scheme:number){
  const {box,lod,fine,ice,dry,t,at,view}=b
  const w=end-lo,x=(lo+end)*.5*side
  const skin=dry?clay:ice?steel:olive
  box(skin,x,3.721,1.172,w-.066,.959,2.343)
  const count=Math.max(1,Math.ceil(w/(ice?2.776:dry?3.929:3.397)))
  const q=w/count
  for(let i=0;i<count;i++){
    const u=side*(lo+(i+.5)*q)
    const blank=i>0&&(i+scheme)%4===1
    const fan=!blank&&i<count-1&&(i+scheme)%5===2
    box(seal,u,3.71,2.347,q-.165,.617,.131)
    if(blank){
      box(ice?jade:dry?elm:ash,u,3.715,2.413,q-.218,.551,.138)
      if(lod){
        box(coal,u-.19,3.758,2.486,.616,.134,.024)
        box(warm,u-.366,3.76,2.498,.111,.039,.028)
        box(zinc,u+.256,3.614,2.485,.222,.064,.054)
      }
    }else if(fan){
      box(ice?steel:dry?ash:tea,u,3.712,2.418,q-.192,.588,.121)
      for(const s of pair){
        const v=u+.222*q*s
        const n=fine?18:9
        t.band(nickel,at(v,3.717,0),2.436,2.535,.278,.238,.004,n,view)
        t.pipe(soot,at(v,3.717,2.451),at(v,3.717,2.498),.248,n)
        if(lod)for(let j=-2;j<=2;j++)box(steel,v,3.719+.081*j,2.506,.569,.029,.042)
      }
    }else{
      const slots=lod?6:3
      for(let j=0;j<slots;j++)
        box(j%3===0?zinc:coal,u,3.491+j*(lod?.083:.169),2.415,q-.238,.054,.108)
    }
    for(const s of pair)box(ice?nickel:brass,u+s*(q*.5-.091),3.714,2.449,.073,.719,.119)
  }
}
