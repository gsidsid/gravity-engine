import { metal } from '../../port/metalwork'
import { type Yard, sides, ink, zinc, rib } from '../../urban/admiralty/works'
import { type Bench, bench } from '../tenants/workbench'
import { pad, cast, recess, weld } from './armour'

const rubber=metal.elastic(0x25282b)
const cloth=metal.cord(0x4a514e)
const parchment=metal.ceramic(0xc9c2ad)
const heat=metal.satin(0x97643e)
const oxide=metal.enamel(0x894933)
const green=metal.enamel(0x35594f)
const ice=metal.ceramic(0xc3cccb)
const lead=metal.enamel(0x394756)
const mesh=metal.grate(0x32393b)
const bronze=metal.satin(0x88755e)

// Each wall has a right-handed shop drawing. Depth is measured from the
// booth centre, so the two service faces share the same belt and jamb cuts.
type Route='RETURN'|'DISPATCH'|'LOAD'|'LOCKERS'
const counters={RETURN:'BAG RETURN',DISPATCH:'BAG DROP',LOAD:'TRANSFER',LOCKERS:'CHECK IN'}

// Soft case and hard flight case. The ticket wraps the forward corner of
// the webbing. Both feet of the handle are let into the shell.
function casework(b:Bench,x:number,z:number,base:number,hard:boolean) {
  const {box,pan,lod,fine}=b
  const w=hard?.768:1.032,h=hard?.693:.494,d=hard?.416:.523
  const y=base+h/2-.008,f=z+d/2
  pan(hard?lead:cloth,x,y,z,w,h,d,hard?.054:.091)
  if(!lod)return
  for(const s of sides) {
    const a=x+s*w*.293
    box(hard?weld:rubber,a,y+.008,z,.062,h+.046,d+.037)
    box(ink,x+s*.116,y+h*.5+.021,z,.042,.074,.059)
    if(fine)box(hard?zinc:bronze,a,y+.073,f+.023,.074,.081,.031)
  }
  box(rubber,x,base+h+.045,z,.258,.041,.056)
  box(parchment,x+w*.301,y-.058,f+.026,.105,.151,.023)
  if(!fine)return
  box(ink,x+w*.301,y-.071,f+.039,.079,.047,.009)
  if(hard) {
    box(cast,x,y+.024,f,.244,.129,.038)
    box(zinc,x,y+.041,f+.018,.182,.038,.021)
  } else {
    pan(green,x-.003,y-.037,f,.473,.284,.073,.036)
    box(ink,x-.003,y+.039,f+.038,.401,.019,.016)
  }
}

// Left luggage has individual lockable wells, the lower one with a
// pull-out cradle. The other three bays have deeply inset delivery belts.
function lockers(d:Yard,b:Bench) {
  const {box,pan,lod,fine}=b
  pan(cast,0,1.792,3.143,5.316,2.806,1.557,.171)
  for(const q of sides) {
    const x=q*1.763
    pan(d.hull,x,1.803,3.931,1.654,2.478,.223,.149)
    if(!lod)continue
    box(ink,x-q*.534,1.806,4.047,.217,1.207,.099)
    box(zinc,x-q*.539,1.635,4.093,.097,.542,.118)
    box(d.dim,x-q*.537,2.231,4.102,.128,.057,.044)
    if(fine)for(const h of [1.109,2.542])
      box(weld,x+q*.711,h,4.036,.142,.219,.113)
  }
  box(recess,0,1.667,3.918,1.769,2.317,.105)
  pan(d.spine,0,2.513,3.984,1.668,.988,.218,.076)
  pan(rib,0,.741,4.299,1.673,.294,.813,.093)
  box(weld,0,.88,4.336,1.534,.083,.662)
  casework(b,0,4.243,.9215,true)
  if(lod) {
    box(d.light,0,2.038,4.107,1.418,.063,.095)
    box(ink,0,2.342,4.096,.556,.093,.129)
  }
}

function belt(d:Yard,b:Bench,route:Route) {
  const {box,pan,lod,fine,at,t}=b
  const returned=route==='RETURN', load=route==='LOAD'
  const width=returned?4.936:load?3.116:3.824
  const top=returned?.719:load?.982:.828
  // A conveyor bed with recessed nose drum and two crash rails.
  pan(d.spine,0,(top+.201)/2,3.527,width,top-.201,2.331,.117)
  box(rubber,0,top-.037,3.594,width-.25,.108,2.273)
  pan(cast,0,1.736,2.4885,5.418,2.862,.304,.249)
  box(recess,0,1.881,2.667,width-.196,2.252,.176)
  for(const q of sides) {
    const x=q*width/2
    pan(weld,x,top-.064,3.621,.243,.342,2.343,.086)
    if(!returned){
      const a=q*(width*.25+1.307)
      pan(d.hull,a,1.811,3.22,2.776-width*.5,2.845,1.687,.147)
      box(ink,a,1.779,4.052,.256,1.924,.142)
      if(lod)box(load?heat:d.lip,a,1.813,4.121,.092,1.66,.101)
    }
    if(!lod)continue
    box(d.lip,x,top+.105,3.593,.097,.044,2.174)
    box(rubber,x,top-.049,4.778,.179,.151,.108)
    if(fine)box(zinc,x,top-.036,4.828,.072,.053,.021)
  }
  if(returned) {
    casework(b,-.992,4.17,top+.017,false)
    casework(b,.86,3.421,top+.017,true)
  } else if(load) {
    // The through-load position employs a sliding overhead shutter.
    pan(d.service,0,2.829,3.292,3.269,.711,1.194,.169)
    box(d.lip,0,2.479,3.894,2.928,.149,.179)
    casework(b,-.091,3.831,top+.017,true)
    if(lod)for(const q of sides) {
      box(ink,q*1.389,1.891,3.945,.172,1.886,.211)
      box(d.dim,q*1.39,1.963,4.057,.044,.732,.049)
    }
  } else {
    // A separate scale deck across the mouth of the dispatch tunnel.
    box(zinc,0,top+.023,4.183,3.284,.046,.873)
    box(mesh,0,top+.046,4.172,3.145,.015,.765)
  }
  if(!lod)return
  if(load) {
    const n=fine?5:3
    for(let i=0;i<n;i++)box(weld,0,2.607+i*.452/(n-1),3.919,2.642,.056,.095)
  } else {
    // Rubber flaps, individually hung behind the baggage, under a
    // continuous bar. Keep the dark slot visible below the skirt.
    const n=fine?13:7, pitch=(width-.357)/n
    for(let i=0;i<n;i++){
      const h=1.611-.054*(i%3)
      box(i%3===0?cast:rubber,(i-(n-1)*.5)*pitch,2.941-h*.5,2.791,pitch-.015,h,.146)
    }
    box(weld,0,2.911,2.869,width-.267,.139,.16)
    if(fine&&!returned)for(let i=0;i<5;i++){
      const z=2.981+i*.157
      t.pipe(weld,at(-1.809,top-.014,z),at(1.807,top-.014,z),.055,8)
    }
  }
}

function delivery(d:Yard,b:Bench,route:Route) {
  const {box,pan,stamp,lod,fine}=b
  for(const q of sides) {
    const a=q*3.067
    pan(d.spine,a,2.109,3.288,1.032,3.793,1.974,.227)
    pan(d.dry?oxide:d.alum,a,2.088,4.284,.707,3.263,.324,.196)
    if(lod) {
      box(ink,a,1.64,4.457,.477,.863,.102)
      box(d.sheen,a,1.751,4.509,.389,.429,.047)
      box(q===1?d.light:weld,a,1.429,4.538,.275,.059,.109)
      box(rubber,a,.767,4.446,.539,.344,.163)
      if(fine){
        box(ink,a,1.622,4.541,.261,.041,.049)
        for(const h of [2.656,3.394])box(zinc,a,h,4.458,.165,.073,.072)
      }
    }
  }
  pan(d.service,0,3.414,3.369,5.821,1.162,2.091,.243)
  pan(ink,0,3.609,4.426,6.566,.742,.23,.129)
  box(d.light,0,2.925,4.422,4.763,.073,.131)
  stamp(route,d.light,0,3.614,4.541,.468)
  if(route==='LOCKERS')lockers(d,b)
  else belt(d,b,route)
}

// The screen is set behind a raised card reader. Paper comes forward
// through a stainless mouth on the opposite half of the reader shelf.
function reader(d:Yard,b:Bench,x:number) {
  const {box,pan,fine}=b
  pan(cast,x,1.484,4.641,1.127,.713,.329,.105)
  box(d.sheen,x,1.572,4.811,.981,.431,.071)
  box(d.light,x-.189,1.674,4.849,.478,.041,.022)
  box(weld,x,1.249,4.827,1.048,.096,.367)
  if(!fine)return
  box(ink,x+.282,1.338,4.88,.341,.112,.269)
  box(zinc,x+.282,1.387,4.887,.265,.028,.207)
  box(ink,x-.205,1.384,4.859,.435,.092,.153)
  box(parchment,x-.206,1.363,4.939,.314,.021,.107)
  for(const q of sides)box(d.lip,x-.16,1.508+q*.041,4.85,.57+q*.094,.022,.016)
}

function counter(d:Yard,b:Bench,s:number,route:Route) {
  const {box,pan,stamp,at,t,lod,fine}=b
  // Real setback between the edge of the hood and the glazing. The
  // sill and the light shelf both return to the pressure bulkhead.
  pan(ink,0,2.267,3.213,6.447,2.933,.342,.271)
  pan(d.sheen,0,2.332,3.405,5.938,2.427,.148,.196)
  for(const q of sides){
    const x=q*3.176
    pan(d.hull,x,2.218,3.611,.924,3.882,1.319,.246)
    box(d.service,x,2.537,4.271,.521,1.981,.174)
    if(lod){
      box(d.lip,q*1.397,2.391,3.491,.112,2.34,.106)
      box(weld,x,2.518,4.356,.111,1.732,.083)
      if(fine)box(d.light,x,3.147,4.395,.052,.316,.021)
    }
  }
  pan(d.service,0,3.751,3.915,6.861,.87,1.608,.272)
  pan(ink,0,3.769,4.718,6.372,.656,.161,.13)
  stamp(counters[route],d.light,0,3.772,4.7985,.455)
  box(d.light,0,4.228,4.874,7.092,.144,.057)
  const u=-.796*s
  pan(d.spine,u,.676,3.901,5.339,.989,1.356,.158)
  pan(d.alum,u,1.089,4.102,5.853,.232,1.951,.086)
  box(ink,u,.759,4.585,4.892,.316,.137)
  // 931 mm accessible worktop. Only the back spine and the outboard
  // stile support this end. The clear knee pocket opens to the apron.
  pan(d.service,2.763*s,.532,4.008,1.429,.738,.542,.113)
  box(d.lip,3.533*s,.564,4.617,.169,.575,.781)
  pan(d.alum,2.958*s,.861,4.793,1.578,.14,1.332,.046)
  if(!lod)return
  box(weld,u,1.016,5.069,5.425,.067,.068)
  box(rubber,2.969*s,.937,4.968,.916,.036,.497)
  box(zinc,2.962*s,.944,5.129,.538,.041,.077)
  box(ink,3.115*s,1.302,4.282,.539,.719,.247)
  box(d.sheen,3.113*s,1.361,4.403,.437,.401,.046)
  box(d.dim,3.119*s,1.08,4.405,.296,.044,.074)
  reader(d,b,s*.557)
  if(s>0)reader(d,b,-1.998)
  else {
    // Short weighing bed at the two bag desks, fed across the
    // counter between rubber cheeks. The lowered desk stays clear.
    box(rubber,1.862,1.216,4.173,1.678,.067,1.591)
    for(const q of sides)box(weld,1.862+q*.878,1.241,4.166,.127,.168,1.652)
    if(route==='DISPATCH')casework(b,1.857,4.111,1.2495,false)
    if(fine)for(let i=0;i<6;i++){
      const z=4.534+i*.073
      t.pipe(zinc,at(1.021,1.243,z),at(2.706,1.243,z),.029,8)
    }
  }
  if(!fine)return
  // Keep the two original queue stops and optical caps at their
  // surveyed station. These are material inserts, with no point lamps.
  for(const q of sides) {
    const x=q*1.451
    t.pipe(d.lip,at(x,0,5.851),at(x,.972,5.851),.089,8)
    t.pipe(ink,at(x,.942,5.851),at(x,1.115,5.851),.116,12)
    box(d.light,x,1.124,5.851,.193,.027,.129)
  }
}

// The moving-walk elevation is the sliding inspection window looking
// into the dispatch lane. Numbers read in sequence from the hall out.
function inspection(d:Yard,b:Bench,s:number,route:Route) {
  const {box,pan,stamp,lod,fine}=b
  const a=-s*2.367,x=s*.899
  const number=route==='RETURN'?'03':route==='DISPATCH'?'01':route==='LOAD'?'02':'04'
  pan(d.ice?ice:d.dry?d.alum:d.hull,a,2.228,3.931,1.807,3.569,.487,.284)
  pan(d.service,a,2.548,4.189,1.561,1.604,.178,.188)
  stamp(number,d.alum,a,2.557,4.278,.749)
  pan(ink,x,2.491,3.883,4.684,2.166,.359,.283)
  pan(d.sheen,x,2.497,4.059,4.179,1.732,.164,.146)
  box(d.lip,x,1.437,4.072,4.799,.179,.44)
  box(d.spine,x,.911,3.968,4.591,.847,.369)
  if(!lod)return
  box(weld,x+s*.393,2.502,4.149,.147,1.841,.159)
  box(ink,x,3.524,4.057,4.359,.248,.246)
  box(d.light,x,3.536,4.181,3.762,.056,.067)
  box(rubber,x,.969,4.152,4.19,.135,.188)
  box(ink,a,1.168,4.161,.81,.242,.162)
  box(zinc,a,1.152,4.235,.642,.084,.068)
  if(!fine)return
  for(const q of sides){
    box(zinc,x+s*.393,2.503+q*.696,4.231,.069,.203,.033)
    box(d.lip,x+q*1.729,.969,4.239,.116,.202,.088)
  }
}

// Rainwater passes from the projecting eave to a grit basket below the
// paired downpipes. The green awning shelters the mesh beside the drain.
function rainScreen(d:Yard,b:Bench,s:number) {
  const {box,pan,at,t,lod,fine}=b
  const a=s*2.795,x=s*.389
  pan(d.hull,x,2.109,3.954,3.534,3.109,.443,.286)
  pan(mesh,x,2.277,4.162,2.966,1.822,.168,.142)
  pan(green,x,3.418,4.183,3.813,.487,.639,.213)
  pan(rib,a,.893,4.053,1.063,.989,.724,.209)
  pan(green,a,3.794,4.076,1.104,.798,.752,.187)
  for(const q of sides) {
    const u=a+q*.197
    if(lod)t.pipe(q<0?bronze:d.lip,at(u,1.178,4.147),at(u,3.541,4.147),.118,fine?12:8)
    else box(weld,u,2.337,4.137,.189,2.394,.217)
  }
  if(!lod)return
  box(weld,x,1.294,4.245,3.135,.158,.39)
  box(ink,a,.919,4.429,.717,.435,.072)
  box(zinc,a,1.019,4.477,.464,.067,.062)
  for(const y of [1.526,3.249]) {
    box(weld,a,y,4.032,.879,.157,.546)
    if(fine)box(ink,a,y,4.298,.356,.078,.089)
  }
  for(const q of sides) {
    const u=x+q*1.218
    box(d.alum,u,2.229,4.304,.132,1.872,.222)
    if(fine)for(const y of [1.551,3.014])box(bronze,u,y,4.414,.09,.073,.046)
  }
  if(fine)for(let j=0;j<5;j++)box(cast,x,1.681+j*.297,4.241,2.135,.064,.121)
}

// Split defroster cartridge. The white cheeks stand well forward of the
// radiator, exposing a warm return between separate pairs of copper shoes.
function defroster(d:Yard,b:Bench,s:number) {
  const {box,pan,lod,fine}=b
  const x=.973*s
  pan(lead,x,2.224,3.913,4.651,3.825,.424,.311)
  pan(ink,x,2.202,4.147,2.916,2.894,.243,.543)
  for(const q of sides) {
    const u=x+q*1.739
    pan(ice,u,2.257,4.197,.921,3.191,.472,.409)
    box(d.lip,u,.936,4.437,.457,.489,.103)
    box(heat,x,2.159+q*1.035,4.283,2.714,.261,.256)
    if(!lod)continue
    box(ink,u,2.899,4.411,.247,1.23,.146)
    box(d.light,u,2.919,4.49,.102,.938,.062)
    pan(d.hull,x+q*.553,2.164,4.281,.925,1.982,.185,.186)
    if(fine)for(const y of [1.286,3.028]){
      const a=x+q*1.136
      box(weld,a,y,4.422,.241,.364,.121)
      box(zinc,a,y,4.477,.112,.127,.054)
    }
  }
  if(!lod)return
  box(heat,x,2.096,4.314,.169,1.826,.198)
  const n=fine?7:4
  for(let i=0;i<n;i++) {
    const y=1.511+1.285*i/(n-1)
    box(weld,x,y,4.355,1.925,.102,.139)
    if(fine)box(ink,x,y,4.405,.482,.133,.091)
  }
}

// Dust is extracted through a set of downward-facing stainless baffles.
// The two exposed suction pipes continue the paired lines in the vault.
function sandTrap(d:Yard,b:Bench,s:number) {
  const {box,pan,lod,fine,at,t,view:[n,u]}=b
  const x=.937*s
  pan(d.alum,x,1.698,3.997,4.599,2.688,.498,.336)
  pan(rubber,x,1.799,4.211,3.834,1.964,.191,.173)
  pan(cast,x,3.402,3.945,4.522,.975,.552,.219)
  for(const q of sides) {
    const a=x+q*1.782
    pan(oxide,a,3.386,4.181,.578,1.229,.528,.158)
    const y=3.426+q*.183
    if(lod)t.pipe(q<0?bronze:oxide,at(x-1.618,y,4.288),at(x+1.618,y,4.288),.113,fine?12:8)
    else box(d.lip,x,y,4.28,3.281,.192,.204)
    if(lod) {
      box(weld,a,1.798,4.288,.182,1.908,.24)
      box(rib,a,3.528,4.427,.334,.179,.155)
    }
  }
  const count=fine?6:lod?4:3, k=Math.SQRT1_2
  for(let i=0;i<count;i++){
    const y=.971+(i+.5)*1.635/count
    t.box(i===0?d.hull:bronze,at(x,y,4.335),[3.512,.063,fine?.282:.372],0,
      [u,[n[0]*k,k,n[2]*k],[n[0]*k,-k,n[2]*k]])
  }
  if(fine) {
    box(cast,x,1.797,4.424,.127,1.843,.232)
    for(const q of sides)box(zinc,x+q*.828,3.413,4.308,.131,.635,.281)
  }
}

// The optically sealed personnel door is at the counter end, on the
// apron, not in the queue. Equipment is accessed from the same side.
function service(d:Yard,b:Bench,s:number) {
  const {box,pan,lod,fine}=b
  const x=-s*2.368
  pan(ink,x,1.926,3.912,1.808,3.448,.383,.197)
  pan(d.spine,x,1.927,4.1,1.584,3.112,.167,.114)
  pan(d.glass,x,2.485,4.185,1.169,.997,.102,.158)
  box(weld,x,.492,4.188,1.676,.198,.263)
  if(lod){
    box(rib,x+s*.532,1.565,4.185,.259,.747,.102)
    box(zinc,x+s*.525,1.48,4.25,.085,.469,.129)
    box(d.dim,x+s*.531,1.811,4.238,.13,.053,.044)
    if(fine)for(const y of [.946,2.891])
      box(weld,x-s*.778,y,4.161,.141,.2,.136)
  }
  if(d.dry)sandTrap(d,b,s)
  else if(d.ice)defroster(d,b,s)
  else rainScreen(d,b,s)
}

// The eaves sit at the same optical datum under all three vaults. The
// separate top trays stay below the former extract grille at 5.039 m.
function cap(d:Yard,x:number,z:number,s:number) {
  const {box,fine}=d
  pad(d,x,z,9.288,9.791,4.072,4.445,.853,d.ice?ice:d.dry?oxide:green,.069)
  if(d.ice) {
    pad(d,x,z,8.819,9.188,4.361,4.516,.653,lead,.067)
    for(const q of sides) {
      const a=x+q*2.193
      pad(d,a,z,4.169,8.662,4.481,4.675,.677,d.hull,.081)
      if(fine)pad(d,a,z,3.492,6.073,4.625,5.039,.451,ice,.113)
    }
  } else if(d.dry) {
    pad(d,x,z,8.791,9.016,4.371,4.675,.592,d.service,.119)
    if(fine){
      box(mesh,x,4.661,z,5.427,.207,6.739)
      for(let k=-3;k<=3;k++)box(d.lip,x,4.87,z+k*.943,5.558,.338,.361)
    }
  } else {
    pad(d,x,z,8.324,8.359,4.319,4.675,.873,d.alum,.138)
    if(fine){
      pad(d,x-.542*s,z,4.779,6.673,4.622,4.969,.616,d.sheen,.094)
      for(const q of sides)box(weld,x-.542*s,4.941,z+q*1.362,4.997,.196,.117)
    }
  }
}

export function dispatchBooth(d:Yard,s:number,z:number) {
  const x=s*24.815
  const route:Route=s<0?(z<230?'DISPATCH':'RETURN'):(z<230?'LOAD':'LOCKERS')
  const wall=(a:number,c:number)=>bench(d.g,d.theme,d.lod,[x,0,z],[a,0,c])
  pad(d,x,z,8.533,9.024,0,.438,.779,rib,.101)
  // Shorten the centre of the booth on both ends. The front recess
  // receives the desk and the deeper rear notch houses the baggage bed.
  pad(d,x,z+.4,7.143,5.698,.383,4.223,.466,d.service,.091)
  for(const q of sides) {
    const side=wall(q,0)
    side.pan(d.service,0,2.241,3.612,7.581,3.815,.464,.346)
    if(d.mid)for(const k of sides)
      side.pan(d.lip,k*3.556,2.229,3.879,.294,3.791,.517,.126)
  }
  cap(d,x,z,s)
  delivery(d,wall(0,-1),route)
  counter(d,wall(0,1),s,route)
  inspection(d,wall(-s,0),s,route)
  service(d,wall(s,0),s)
}
