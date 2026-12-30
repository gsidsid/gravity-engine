import type { Site } from '../../urban/fronts/site'
import { metal } from '../../port/metalwork'
import { type Axes, X, Y, Z, roll } from '../../vessel/geometry'
import {
  type Bench, bench, brass, felt, green, gun, hands, iron, nickel,
  oxide, porcelain, seal, shell, steel,
} from './supportsKit.ts'

const timber=metal.grit(0x846246),weather=metal.satin(0x4e635b)
const patina=metal.satin(0x886843),chalk=metal.enamel(0x9eaba7)
const lining=metal.grit(0x513427),opal=metal.optic(0xffd6a2)
const up:Axes=[Y,Z,X]

type Porch=Bench&{b:Site;h:number;r:number;d:number;s:number;seat:number;auditorium:boolean}

// Between the two tenancies the street line steps back. Carry the
// trimmer onto the existing inner column seats at .634 of the porch
// depth. Nothing projects through the civic sign over the entrance.
export function porch(b:Site){
  const {id,ice,dry,front,ceiling:h,fine,plan}=b
  const theme=ice?'ice':dry?'badlands':'alpine'
  const r=plan.porch,seat=.634*r
  const auditorium=plan.street[0][1]==='ticket'
  const s=(id===0||id===3||id===5||id===7||id===11)?1:-1
  const d=Math.min(h-5.126,auditorium?1.083:id>=9?.868:.721)
  const a=bench(b.t,theme,plan.street[0][0]+' porch',0,front,fine)
  if(fine){
    // Each optic face is a source for urban/illuminance. The diffuser
    // is the lower face alone, including the two pitched projector
    // lenses. Keep the non-luminous enamel rim and back in the mesh.
    // The fine bench has its own writer. Never patch the street shell.
    const finish=a.t.vertex
    a.t.vertex=(p,n,m,u,v,c)=>finish(p,n,m[2]===70&&n[1]>-.86?porcelain:m,u,v,c)
  }
  const {box}=a
  const body=dry?iron:ice?shell:b.p.frame
  const job={...a,b,h,r,d,s,seat,auditorium}
  box(body,0,h-.244*d,seat,9.088,.484*d,ice?.554:.321)
  box(dry?oxide:ice?steel:timber,0,h-.482*d,seat,8.667,.131*d,.448)
  for(const k of hands){
    // Back chord continues the longitudinal girders to the jamb. Stop
    // the front shoe well inside the back of the wayfinding lightbox.
    const x=k*2.738
    box(body,x,h-.227*d,r*.5-.31,.423,.413*d,r-.576)
    box(b.p.flank,k*3.879,h-.212*d,seat,.873,.374*d,.721)
    if(fine){
      const c=seat-.298
      box(steel,x,h-.397*d,c,.536,.304*d,.176)
      box(gun,k*3.873,h-.417*d,seat+.113,.419,.335*d,.582)
      box(dry?b.ink:ice?chalk:weather,k*3.873,h-.584*d,seat+.146,.311,.102*d,.487)
      box(nickel,k*3.869,h-.62*d,seat+.261,.174,.092*d,.087)
    }
  }
  if(ice)throat(job)
  else if(dry)rigging(job)
  else rain(job)
}

// A progressive fall in the pans from the opening to the collector.
// Each pan has an opaque back and a folded foot. At the workshops,
// the strips are recessed into the service side of the drain.
function rain(a:Porch){
  const {b,h,d,s,seat,at,t,box,fine,auditorium}=a
  const workshop=b.id>=9
  const q=auditorium?2.127:workshop?1.859:1.648
  // The falling edge bears 61 mm onto the receiver. At the other end
  // a transverse angle takes the load back to both longitudinal rails.
  const forward=seat-.302,back=.178,z=(forward+back)*.5
  const w=(forward-back)*.5,lip=seat-.184
  box(weather,0,h-.247*d,back+.034,2*q+1.048,.336*d,.192)
  for(const k of hands){
    const x=k*(q+.714)*.5
    const span=q-.289
    const skin=workshop?k===s?weather:steel:auditorium?lining:k===s?timber:b.woodwork
    t.loft(skin,[
      [back,.472*span,.169*d,0,0,-.183*d],[back+.371,.473*span,.221*d,0,0,-.242*d],
      [forward-.169,.477*span,.249*d,0,0,-.357*d],[forward,.477*span,.29*d,0,0,-.399*d],
    ],at(x,h,0),[Z,X,Y])
    box(weather,k*(q+.392),h-.376*d,z,.239,.607*d,2*w+.307)
    if(!fine)continue
    const lock=k*(q+.03)
    t.pipe(steel,at(lock,h-.353*d,back+.047),at(lock,h-.55*d,back+.047),.068,6)
    box(patina,lock,h-.552*d,back+.047,.084,.055*d,.021)
    box(iron,k*(q+.391),h-.677*d,z-.076,.278,.134*d,2*w+.171)
    const lens=auditorium?brass:k===s?b.light:patina
    box(lens,k*(q+.397),h-.738*d,z-.079,.109,.074*d,1.626*w)
    for(const e of hands){
      const u=k*(q+.396)+e*.152
      box(brass,u,h-.641*d,z+.041,.045,.169*d,2*w+.078)
    }
    if(!auditorium&&(!workshop||s!==k))
      t.loft(gun,[[back+.104,.049,.088*d,0,0,-.437*d],[forward-.075,.049,.088*d,0,0,-.622*d]],
        at(x-.184*k,h,0),[Z,X,Y])
  }
  box(iron,0,h-.446*d,lip,7.129,.482*d,.358)
  box(weather,s*.219,h-.692*d,lip,.44+q*2,.142*d,.383)
  if(auditorium)soundingBoard(a,z,w)
  if(workshop)strainer(a,z,w)
  if(!fine)return
  for(const k of hands){
    const u=k*3.063
    box(green,u,h-.577*d,lip,.686,.394*d,.559)
    box(felt,u,h-.763*d,lip,.537,.112*d,.397)
    for(const v of hands)box(brass,u+v*.106,h-.835*d,lip,.054,.093*d,.432)
    box(patina,u,h-.54*d,seat+.298,.352,.185*d,.577)
  }
  if(d<.34)return
  const u=2.811*s,y=h-.641*d
  t.pipe(patina,at(u,y,seat+.277),at(3.864*s,y,seat+.277),.12*d,9)
  t.pipe(steel,at(3.383*s,y,seat+.277),at(3.519*s,y,seat+.277),.146*d,9)
  // One stop valve and a sacrificial check plate, reachable from below.
  t.pipe(gun,at(u,y+.187*d,seat+.277),at(u,y-.209*d,seat+.277),.182*d,10,.154*d)
  t.pipe(brass,at(u,y-.187*d,seat+.277),at(u,y-.267*d,seat+.277),.124*d,10)
  box(green,u,y-.26*d,seat+.276,.084,.064*d,.418)
}

// A suspended acoustic raft at the ticket doors. Across the throat
// the rear edges are deeper, so a low street view sees the edge glow
// through the cut-away noses. The centre is a recessed opal trough.
function soundingBoard(a:Porch,z:number,w:number){
  const {h,d,b,box,at,t,fine}=a
  const count=b.id===4?5:b.id===5?3:4
  const length=b.id===5?1.862:2.192
  for(let i=0;i<count;i++){
    const q=i/(count-1),v=z+w*(q-.5)*1.389
    const y=h-(.614+.195*q)*d
    const m=length-.401*q
    t.loft(i===0?patina:i%2?timber:b.woodwork,[
      [-m,.108*d,.079,0,.169*d],[-m+.358,.186*d,.079,0,.035*d],
      [m-.358,.186*d,.079,0,.035*d],[m,.108*d,.079,0,.169*d],
    ],at(0,y,v))
    if(fine){
      for(const k of hands)box(brass,k*(m-.427),y-.076*d,v,.083,.195*d,.197)
    }
  }
  box(gun,0,h-.683*d,z,.496,.541*d,1.701*w)
  if(!fine)return
  box(patina,0,h-.942*d,z,.444,.096*d,1.651*w)
  box(opal,0,h-.984*d,z,.279,.061*d,1.434*w-.079)
  for(const k of hands)box(nickel,0,h-.981*d,z+.717*k*w,.395,.089*d,.074)
}

// Workshops catch grit below the screened sump in a slide-out basket.
// The travel handle is stowed between two rails along the long axis.
function strainer(a:Porch,z:number,w:number){
  const {t,at,h,d,s,box,fine}=a
  const x=s*1.258
  t.loft(iron,[
    [-.786*w,.151*d,.354,0,.108*d],[-.487*w,.226*d,.603,0],
    [.582*w,.196*d,.603,0,-.049*d],[.841*w,.121*d,.339,0,-.023*d],
  ],at(x,h-.634*d,z),[Z,Y,X])
  box(felt,x,h-.852*d,z,1.057,.109*d,1.103*w)
  if(!fine)return
  for(const k of hands){
    const u=x+.466*k
    box(patina,u,h-.84*d,z,.103,.228*d,1.348*w)
    box(nickel,u,h-.931*d,z+.408*w,.128,.074*d,.187)
    box(steel,x+.209*k,h-.876*d,z-.349*w,.047,.152*d,.107)
  }
  t.pipe(brass,at(x-.231,h-.943*d,z-.349*w),at(x+.231,h-.943*d,z-.349*w),.041,8)
  for(let i=0;i<3;i++)box(gun,x,h-.898*d,z+w*(i*.219-.064),.878,.083*d,.046)
}

// A sealed insulated supply and a separate recirculation intake.
// The removable round screen reveals a dark annulus and shallow
// fixed guide vanes, with its guard keyed through the steel rim.
function throat(a:Porch){
  const {b,h,d,r,s,seat,box,at,t,fine,auditorium}=a
  const z=.303*r,x=s*.947
  const R=Math.min(.864,.211*r)
  const l=r*.222
  const skin=b.id===7?porcelain:chalk
  t.loft(shell,[
    [-2.939,l*.692,d*.164,.038,0,-d*.231],
    [-2.291,l,d*.279,.069,0,-d*.283],
    [2.392,l,d*.279,.069,0,-d*.283],
    [2.902,l*.696,d*.147,.022,0,-d*.22],
  ],at(0,h,z),[X,Z,Y])
  if(auditorium)return airDoors(a,z,l)
  if(b.id>=9)return exchange(a,z,l)
  box(skin,-s*1.064,h-.55*d,z,2.212,.258*d,2*l-.048)
  box(gun,-s*1.107,h-.664*d,z,1.973,.093*d,1.566*l)
  if(!fine){
    t.pipe(steel,at(x,h-.739*d,z),at(x,h-.509*d,z),R,10)
    return
  }
  const back=at(x,h,z)
  t.pipe(iron,at(x,h-.674*d,z),at(x,h-.472*d,z),R,16)
  t.band(skin,back,-.829*d,-.632*d,R+.063,R-.124,0,16,up)
  t.pipe(steel,at(x,h-.89*d,z),at(x,h-.626*d,z),R*.214,10)
  for(let i=0;i<7;i++){
    const a=i*2*Math.PI/7+.22*b.id
    const u=x+Math.cos(a)*R*.16,v=z+Math.sin(a)*R*.16
    const q=x+Math.cos(a+.364)*R*.887,e=z+Math.sin(a+.364)*R*.887
    t.beam(i===0?b.ink:gun,at(u,h-.751*d,v),at(q,h-.733*d,e),.121*d,.152*R)
  }
  for(const k of hands){
    const u=x+k*R*.367
    box(steel,u,h-.844*d,z,.043,.052*d,1.826*R)
    box(iron,x,h-.817*d,z+k*R*.318,1.896*R,.051*d,.041)
    const q=-s*1.103+k*.795
    box(nickel,q,h-.69*d,z,.133,.154*d,1.747*l)
  }
  t.pipe(b.ink,at(x,h-.948*d,z),at(x,h-.875*d,z),.099,8)
  for(let i=-2;i<=2;i++){
    const u=z+l*i*.269
    box(i===-2?b.light:i===2?steel:shell,-s*1.112,h-.717*d,u,i===-2?1.429:1.624,.096*d,.116*l)
  }
  box(gun,-s*.774,h-.559*d,seat,2.885,.193*d,.622)
  box(steel,-s*.746,h-.621*d,seat,2.603,.136*d,.472)
  box(b.light,-s*.75,h-.692*d,seat,2.316,.069*d,.107)
}

// The ticket lobby gets a pair of full-width air knives. One throws
// inward, the other out toward the wind. Inboard access is through the
// long hatch in the gap, under a single pivot arm on the service side.
function airDoors(a:Porch,z:number,l:number){
  const {h,d,s,t,box,at,b,fine}=a
  const width=b.id===5?1.997:2.238
  for(const k of hands){
    const y=h-(k===1?.657:.583)*d,v=z+k*l*.563
    const material=k===1?porcelain:chalk
    t.loft(material,[
      [-l*.401,.129*d,width-.185,.062,.103*d],
      [-l*.219,.194*d,width,.078],
      [l*.265,.198*d,width,.081,-.023*d],
      [l*.374,.132*d,width-.179,.057,.031*d],
    ],at(0,y,v),[Z,Y,X])
    box(iron,0,y-.211*d,v+.036*l,2*width-.342,.099*d,.427*l)
    if(!fine)continue
    const skin=roll(k*.319)
    for(let i=-1;i<=1;i++){
      const j=v+l*(i*.124+.035)
      t.box(i===k?nickel:steel,at(0,y-.295*d,j),[2*width-.512,.128*d,.067*l],0,skin)
    }
    for(const e of hands){
      const u=e*(width-.187)
      box(shell,u,y-.184*d,v,.208,.187*d,.533*l)
      box(steel,u,y-.27*d,v+.106*l,.118,.097*d,.207*l)
    }
    box(gun,.096*s,y-.191*d,v-l*.293,2*width-.633,.146*d,.12*l)
    box(k===1?b.light:nickel,.096*s,y-.258*d,v-l*.296,2*width-.754,.075*d,.069*l)
  }
  box(gun,0,h-.578*d,z-.015*l,3.312,.231*d,.341*l)
  if(!fine)return
  box(steel,0,h-.684*d,z-.012*l,3.028,.143*d,.248*l)
  const x=2.452*s
  box(b.p.flank,x,h-.552*d,z,.474,.383*d,1.396*l)
  box(b.ink,x,h-.719*d,z-l*.196,.387,.138*d,.843*l)
  t.pipe(steel,at(x,h-.713*d,z+.223*l),at(x,h-.907*d,z+.223*l),.204,10)
  box(shell,x-s*.148,h-.921*d,z+.223*l,.529,.103*d,.204)
  t.pipe(nickel,at(x,h-.951*d,z+.223*l),at(x,h-1.003*d,z+.223*l),.086,6)
}

// Bolt-on dust separator under the workshop duct. A worn bottom door
// pivots off the rear hinge. Pair the latches with a stowed pull bar,
// then keep a narrow clean side for the return slot and inspection lamp.
function exchange(a:Porch,z:number,l:number){
  const {h,d,s,b,at,box,t,fine}=a
  const x=-s*.683,u=s*1.631
  t.loft(steel,[
    [-.816*d,.682*l,1.231,.041],[-.674*d,.873*l,1.528,.12],[-.456*d,.9*l,1.569,.13],
  ],at(x,h,z),up)
  box(seal,x,h-.815*d,z,2.413,.091*d,1.268*l)
  box(chalk,x,h-.856*d,z,2.306,.086*d,1.19*l)
  box(gun,u,h-.598*d,z,1.234,.304*d,1.826*l)
  box(felt,u,h-.749*d,z,1.093,.152*d,1.453*l)
  if(!fine)return
  for(let i=-1;i<=1;i++){
    box(i===-s?b.light:steel,u+.297*i,h-.823*d,z+.014*l,.087,.096*d,1.351*l)
  }
  for(const e of hands){
    const q=x+.936*e
    box(iron,q,h-.869*d,z-.566*l,.281,.149*d,.232*l)
    t.pipe(steel,at(q-.178,h-.936*d,z-.587*l),at(q+.173,h-.936*d,z-.587*l),.076*d,8)
    box(shell,q,h-.921*d,z+.516*l,.134,.14*d,.287*l)
    box(nickel,q,h-.987*d,z+.49*l,.077,.056*d,.14*l)
    box(steel,x+e*.309,h-.943*d,z+.282*l,.059,.152*d,.093)
  }
  t.pipe(brass,at(x-.322,h-.998*d,z+.282*l),at(x+.334,h-.998*d,z+.282*l),Math.min(.033,.083*d),8)
  box(b.ink,x-s*.528,h-.884*d,z-.294*l,.544,.079*d,.202*l)
}

// An open trolley lane with upper flange, opposed heel stops and
// trussed lead-in. Keep a fixed service reel in its locked cradle.
// In the two shallow workshop porches this is a fixed cable trough.
function rigging(a:Porch){
  const {d,h,s,box,at,t,b,fine,seat,auditorium}=a
  const z=seat-.548,walk=h-.529*d
  box(iron,0,h-.263*d,z,6.472,.441*d,.116)
  box(oxide,0,walk,z,6.762,.123*d,.334)
  for(const k of hands){
    const x=k*2.648
    box(steel,x,h-.194*d,z,.364,.279*d,.632)
    box(gun,k*3.193,h-.39*d,z,.199,.375*d,.46)
    if(fine){
      const v=.241
      t.beam(iron,at(x,h-.324*d,v),at(k*.61,h-.361*d,z),.181*d,.149)
      box(brass,x,h-.282*d,v,.347,.336*d,.24)
      box(steel,k*.609,h-.34*d,z,.195,.239*d,.348)
    }
  }
  if(auditorium)return flies(a,z)
  if(b.id===0||b.id===2||b.id===3)return awning(a,z)
  const x=s*.957
  box(gun,x,h-.562*d,z,1.306,.178*d,.716)
  box(steel,x,h-.617*d,z,1.433,.101*d,.612)
  if(!fine)return
  const u=-s*1.542
  box(b.ink,u,h-.446*d,z+.178,1.241,.384*d,.322)
  box(seal,u,h-.637*d,z+.262,1.055,.103*d,.171)
  box(b.light,u,h-.688*d,z+.277,.735,.064*d,.067)
  if(d<.474){
    box(felt,x,h-.657*d,z,1.091,.138*d,.543)
    for(const k of hands)box(brass,x+k*.39,h-.72*d,z,.106,.132*d,.636)
    return
  }
  const y=h-.746*d,drum=at(x,y,z),radius=.203*d
  t.pipe(seal,at(x-.498,y,z),at(x+.454,y,z),.158*d,11)
  for(const k of hands){
    const u=x+.548*k
    box(iron,u,h-.66*d,z,.118,.387*d,.342)
    t.pipe(steel,at(x+k*.396,y,z),at(x+k*.642,y,z),radius*.479,8)
    t.pipe(brass,at(x+k*.401,y,z),at(x+k*.477,y,z),radius,11)
  }
  for(let i=0;i<5;i++){
    const p=-.347+i*.148
    t.band(i===3?oxide:gun,drum,p,p+.112,.171*d,.149*d,0,9)
  }
  const terminal=x+.274*s
  t.pipe(iron,at(terminal,y+.033*d,z-.102*d),at(terminal+s*.123,h-.431*d,.217),.031,7)
  box(gun,terminal+s*.107,h-.253*d,.196,.223,.48*d,.203)
  box(b.ink,terminal+s*.119,h-.463*d,.188,.147,.131*d,.157)
}

// Two running rails bridge the theatrical stock. Each truck
// carries a short travel spot in a steel fork. A
// screened lead runs from the rear contact shoe to the lamp neck.
function flies(a:Porch,z:number){
  const {t,box,at,s,h,d,b,fine}=a
  const j=z-1.075
  box(gun,0,h-.244*d,j,5.949,.395*d,.114)
  box(steel,0,h-.472*d,j,6.017,.129*d,.283)
  const centres=b.id===4?[-1.621,.832]:b.id===5?[-.86,.861]:[-.355,1.68]
  for(const [index,x] of centres.entries()){
    const k=index?1:-1,y=h-.897*d,v=j+(index?.602:.454)
    box(iron,x,h-.578*d,z-.544,.459,.216*d,1.456)
    box(oxide,x,h-.683*d,v,.597,.108*d,.523)
    if(!fine){
      box(steel,x,y+.04,v,.389,.299,.411)
      continue
    }
    for(const e of hands){
      const u=x+.249*e
      box(nickel,u,y+.119,v,.068,.347,.197)
      t.pipe(gun,at(x+.133*e,y,v),at(x+.316*e,y,v),.074,8)
    }
    // Aim one into the passage and one back over the ticket queue.
    const pitch=k===s?.274:-.438
    const base=at(x,y,v)
    const [,axis,edge]=roll(pitch)
    const frame:Axes=[axis,edge,X]
    t.turn(gun,base,[[-.17,0],[-.17,.204],[-.114,.204],[.039,.166],[.159,.143],[.159,0]],10,frame)
    t.band(brass,base,-.195,-.134,.231,.177,0,10,frame)
    t.band(opal,base,-.179,-.152,.173,0,0,10,frame)
    box(b.ink,x,h-.619*d,j,.648,.239*d,.424)
    box(brass,x,h-.724*d,j,.476,.113*d,.236)
    t.pipe(seal,at(x+.081,y+.119,v-.059),at(x+.106,h-.753*d,j+.045),.034,7)
  }
  if(!fine)return
  for(const e of hands){
    box(steel,e*2.684,h-.415*d,j,.425,.312*d,.448)
    box(brass,e*2.625,h-.573*d,j,.286,.146*d,.214)
  }
}

// Produce and cloth traders hang a replaceable dust screen from a
// shallow return beneath the lead-in truss. Folded canvas sits above
// the closed pull bar, with a side gear accessible from the apron.
function awning(a:Porch,z:number){
  const {s,t,h,d,b,at,box,fine}=a
  const left=b.id===3?2.198:1.86,x=-s*.154
  const y=h-.699*d
  box(iron,x,h-.611*d,z,left*2+.192,.216*d,.474)
  const cloth=b.id===0?weather:b.id===2?patina:b.p.flank
  t.loft(cloth,[
    [-left,.101*d,.171,0],[-left+.343,.115*d,.221,0,-.023*d],
    [left-.297,.119*d,.219,0,-.041*d],[left,.102*d,.181,0],
  ],at(x,y-.043*d,z))
  box(steel,x,h-.881*d,z,left*2+.077,.118*d,.241)
  if(!fine)return
  const u=x+s*(left+.218)
  box(oxide,u,h-.631*d,z,.331,.436*d,.521)
  t.pipe(gun,at(u-s*.134,y,z),at(u+s*.287,y,z),.233*d,10)
  t.pipe(nickel,at(u+s*.258,y,z),at(u+s*.332,y,z),.121*d,8)
  for(const k of hands){
    const q=x+k*(left-.321)
    box(brass,q,h-.754*d,z,.119,.398*d,.522)
    box(iron,q,h-.931*d,z,.197,.077*d,.331)
  }
  box(gun,x,h-.546*d,z+.294,2.481,.199*d,.225)
  box(b.light,x,h-.648*d,z+.358,2.104,.089*d,.073)
}
