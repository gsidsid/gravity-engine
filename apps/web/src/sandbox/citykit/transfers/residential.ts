import type { PortTheme } from '../../berths/reserve'
import { type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import { yard, type Yard, sides, ink, zinc, rib } from '../../urban/admiralty/works'
import { inscription, type Drawing } from '../../urban/estates/front'
import { intake, pad, screw, slab, weld } from '../fabric/armour'
import { amber, oxide, reader, service, shoe, slate, warm } from './lockwork'
import { setLine } from '../letterpress/measure'
import { shopline } from './shopline'
import { hasDining } from '../merchants/diningPlan'

// Ground-floor work is measured from the estate's +Z reveal. Keep the
// office, loading and theatre entrances on their own wider door spacing.
// The public strip starts 2.85 m outboard. No imported object uses it.
function streetYard(g:Works,theme:PortTheme,detail:number,face:number) {
  const at=([x,y,z]:V):V=>[x,y,z+face]
  const t:typeof g.g=Object.create(g.g)
  t.vertex=(p,n,m,u,v)=>g.g.vertex(at(p),n,m,u,v)
  t.face=(p,m,n,ns,tag)=>g.g.face(p.map(at),m,n,ns,tag)
  const owner:Works=Object.create(g,{g:{value:t}})
  owner.sheet=(id,tint,p,n,row)=>g.sheet(id,tint,p.map(at),n,row)
  owner.lamp=(p,...options)=>g.lamp(at(p),...options)
  return yard(owner,theme,detail)
}

const green=metal.enamel(0x294940)
const reed=metal.ceramic(0x9eab9e)
const chalk=metal.ceramic(0xe1e2da)
const bronze=metal.turned(0xbd9363)
const tile=metal.grit(0x584941)
const blue=metal.enamel(0x2e4659)
const boiler=metal.enamel(0x884328)
const satin=metal.satin(0xada9a1)
const entry=4.44
type Order={hand:number,index:number,layout:string,line:string,name:string,shops:string[]}

// One cap height for a residential address, even when a short second
// word would fill the sheet at twice the point size of the first. Test
// every wrap against the real bearings. A dark gap of 27% of a cap
// survives the uphill view through a wet canopy and the night bloom.
function addressPlate(d:Yard, name:string, [x,y,z]:V, width:number, height:number) {
  const type=d.standard
  const split=name.trim().toUpperCase().split(/\s+/)
  const candidates=[[split.join(' ')]]
  for(let j=1;j<split.length;j++)candidates.push([split.slice(0,j).join(' '),split.slice(j).join(' ')])
  let lines=candidates[0], em=0
  for(const words of candidates) {
    const h=Math.min(words.length===1?.446:.395, height/(words.length===1?1:2.27))
    const s=Math.min(...words.map(word=>setLine(type,word,width,h,true).scale))
    if(s>em){em=s;lines=words}
  }
  const pitch=em*1312
  for(const [i,line] of lines.entries())
    inscription(d.g,line,[x,y+pitch*((lines.length-1)*.5-i),z],width,em*1100,warm,true,true,0,type)
}

// Both approach and close drawings cut back into the same lobby. A
// top light, long ceiling ribs and the back of the parcel room remain
// visible through an unglazed public vestibule out to walking distance.
function interior(d:Yard,p:Order) {
  const {box,t,fine}=d
  const w=entry
  box(slate,0,2.561,-2.217,8.973,5.122,.186)
  box(d.spine,0,4.029,-.994,8.801,2.138,2.213)
  box(rib,0,2.988,-1.123,8.619,.189,2.243)
  box(d.service,0,.026,-.852,3.153,.052,2.658)
  box(weld,0,.039,.595,3.219,.078,.284)
  for(const s of sides){
    const x=s*(w-.073)
    box(d.hull,x,2.504,-1.109,.21,5.008,2.386)
    box(d.lip,s*1.386,1.475,-1.018,.147,2.926,2.328)
    box(rib,s*1.353,1.624,.164,.16,2.523,.074)
    box(warm,s*1.333,2.087,.207,.042,1.291,.021)
    box(weld,s*.622,1.348,-2.066,1.228,2.61,.171)
    slab(d,[s*.622,1.719,.974,1.542,.104],-2.014,-1.946,d.sheen,.019)
    box(zinc,s*.622,1.401,-1.935,1.08,.11,.054)
    box(d.feature,s*.624,.783,-1.971,1.131,.071,.063)
    box(warm,s*.781,2.852,-1.019,.092,.114,2.074)
    for(let j=0;j<(fine?3:1);j++)box(d.lip,s*(.237+.158*j),2.895,-.987,.039,.062,1.924)
    if(!fine)continue
    for(let j=0;j<4;j++)box(j===3?d.feature:rib,s*.617,.174+j*.106,-1.974,1.041,.044,.062)
    t.pipe(bronze,[s*.124,.787,-1.824],[s*.124,1.736,-1.824],.026,9)
    for(const y of [.884,1.65])
      t.pipe(satin,[s*.124,y,-1.989],[s*.124,y,-1.823],.038,9)
    // RETURN edges at the sill are scraped bright by delivery carts.
    for(let j=0;j<4;j++)box(j%2?zinc:ink,s*.752,.055,.349-j*.142,1.328,.013,.038)
    box(satin,s*1.355,.228,.166,.193,.332,.103)
  }
  box(ink,0,2.747,-2.032,2.551,.222,.281)
  box(amber,0,2.762,-1.889,1.067,.061,.037)
  // Backlit shelter depth is independent of the printed shop fascia.
  box(chalk,0,2.874,-1.028,.227,.092,1.866)
  box(satin,0,2.827,-.817,.137,.051,1.003)
  box(warm,0,2.803,-.817,.049,.025,.673)
  d.g.lamp([0,2.794,-.817],warm[0],1.472,-1)
  const x=p.hand*2.881
  // Long-stay parcels go into individual ventilated steel cabinets.
  box(rib,x,1.449,-1.244,2.704,2.898,1.846)
  const n=fine?5:3
  for(let j=0;j<n;j++){
    const a=x+(j-(n-1)/2)*2.389/n
    const rows=fine?2+(j+p.index)%3:2
    for(let k=0;k<rows;k++){
      const h=2.058/rows, y=.437+h*(k+.5)
      box(k===1&&j===2?d.feature:d.lip,a,y,-.31,2.389/n-.021,h-.029,.087)
      if(fine) {
        box(ink,a,y+.273*h,-.264,.216,.024,.023)
        box(k?slate:amber,a+.14,y,-.259,.051,.051,.027)
      }
    }
  }
  box(warm,x,2.644,-.297,2.203,.062,.094)
  box(d.service,-x,1.533,-1.698,2.681,2.573,1.042)
  box(d.sheen,-x,1.716,-1.159,2.446,1.754,.118)
  box(slate,-x,1.096,-.482,2.554,.127,1.421)
  box(d.alum,-x,.553,-.716,2.396,1.063,.799)
  box(warm,-x,2.644,-1.143,2.181,.065,.178)
  // A key exchange under the secure window, with a return tray and
  // separate speaker grille. No staff or figures are embedded in it.
  const a=-x+.442*p.hand
  box(d.service,a,1.304,-.673,.692,.328,.614)
  box(ink,a,1.321,-.351,.558,.12,.116)
  box(satin,a,1.238,-.268,.621,.051,.263)
  if(fine){
    box(weld,a,2.037,-1.092,.494,.382,.089)
    for(let i=-3;i<=3;i++)box(ink,a+i*.049,2.046,-1.047,.015,.223,.027)
    for(let i=0;i<5;i++)box(d.lip,-x,1.428+.15*i,-1.095,2.13,.042,.073)
  }
}

// Narrow jamb and address card reader at the latch side, delegated
// to the same pin heights as the fare machines outside.
function pier(d:Yard,x:number,depth:number,y:number,m=d.hull) {
  pad(d,x,depth*.5-.034,.432,depth+.154,0,y,.091,m,.039)
  slab(d,[x,y*.512,.344,y-.186,.086],depth-.067,depth+.063,d.service,.021,d.lip)
  shoe(d,x,depth+.063,.402)
  d.box(warm,x,y*.618,depth+.064,.065,y*.509,.036)
  if(d.fine)for(let j=0;j<3;j++)screw(d,x,.617+j*.132,depth+.063,.019)
}

// The wet district has two independent columns, a folded rain tray,
// square collector pockets and an exposed outfall at one side. The
// housing name is enamel pinned to a tall street marker off the axis.
function portico(d:Yard,p:Order) {
  const {box,mid,fine,t}=d
  // Portico rows take roof runoff down the service side. The tall
  // address column stands on the opposite return, in the dry.
  const side=p.line==='portico'?-p.hand:p.hand, x=side*2.988
  const deep=p.layout==='porch', wide=p.layout==='bar'
  const h=deep?3.536:wide?3.996:p.layout==='cascade'?3.817:3.611
  // Keep the full drip line over the door, stepping the porch back
  // in front of the address instead of mitring through its sight line.
  // The rear of the tray still bears on the stone marker by 141 mm.
  const size=deep?6.416:wide?8.92:7.882
  const centre=deep?-1.187*side:wide?0:.452*side
  const lip=deep?2.683:wide?1.918:2.383
  if(deep){
    const tray=-1.742*side
    // Each gutter returns into a scupper. The folded side channel
    // laps the front under a separate, deeper bronze end casting.
    box(slate,centre,h-.046,.788,size,.219,2.123)
    box(reed,centre,h+.098,.863,size+.078,.147,2.002)
    box(slate,tray,h-.021,2.239,5.339,.243,1.013)
    box(reed,tray,h+.127,2.254,5.414,.122,.921)
    box(bronze,tray,h-.063,lip+.069,5.451,.099,.082)
    for(const k of sides){
      const q=tray+k*2.672
      box(bronze,q,h-.047,2.241,.101,.078,.984)
      box(green,q,h-.087,2.741,.173,.161,.157)
      if(fine)screw(d,q,h-.104,2.819,.023)
    }
  }else{
    pad(d,centre,.5*lip-.116,size,lip+.324,h-.15,h+.071,.142,slate,.033)
    pad(d,centre,.5*lip-.042,size+.067,lip+.144,h+.032,h+.173,.174,reed,.03)
    box(bronze,centre,h-.067,lip+.054,size-.261,.068,.087)
  }
  const bank=wide?3.994:deep?3.861:3.189
  // The exposed steel arm supports the wide half over the letterbox.
  pier(d,-side*bank,lip-.197,h,green)
  t.beam(bronze,[-side*bank,h-.776,lip-.331],[-side*bank,h-.101,lip-.331-.675],.139,.124)
  if(deep||wide) {
    pad(d,x,1.022,2.216,2.307,0,4.938,.27,green,.045)
    pad(d,x,1.023,2.351,2.361,.016,.384,.288,d.spine,.038)
    slab(d,[x,2.737,1.986,3.761,[.083,.083,.304,.304]],2.164,2.303,slate,.032,d.lip)
    addressPlate(d,p.name,[x,3.603,2.332],1.575,1.031)
    if(mid){
      service(d,x,1.514,2.303,1.568,.984,green)
      reader(d,x,2.372)
      for(let j=0;j<3;j++)box(j===0?amber:bronze,x,2.369+.137*j,2.315,1.432-.293*j,.061,.031)
    }
  } else {
    pier(d,side*4.104,lip-.339,h)
    slab(d,[x*.17,h+.611,5.258,.947,.183],.044,.516,green,.048,weld)
    inscription(d.g,p.name,[x*.17,h+.601,.549],4.723,.526,warm,true,true)
    pad(d,x,1.087,1.219,.643,0,1.941,.18,d.spine,.036)
    reader(d,x,1.4085)
  }
  if(!mid)return
  // Wet-side drip tube runs all the way into the capture pot.
  const tube=-side*(bank-.372)
  t.pipe(oxide,[tube,.078,lip-.443],[tube,h-.049,lip-.443],.091,fine?16:8)
  for(const y of [.189,1.48,h-.585])
    box(d.lip,tube-side*.181,y,lip-.441,.485,.077,.179)
  box(warm,0,h-.159,.717,2.477,.051,.113)
  for(let i=-2;i<=2;i++)
    box(rib,deep?i*.462-side*.104:i*.513,h-.163,lip*.473,.082,.133,lip-.127)
  if(fine)for(let i=0;i<4;i++)
    box(satin,tube,.261+i*.124,lip-.364,.055,.036,.069)
}

// Short sheltered apartments. Two hollow heater blades support a low
// lintel. The warm-side intercom is under its own cap, with the wind
// screen on the opposite side. Leave the top of the porch open to light.
function heaterPorch(d:Yard,p:Order) {
  const {box,t,fine}=d
  for(const s of sides){
    const q=s*1.863
    box(blue,q,1.707,1.131,.634,3.414,2.493)
    box(d.spine,q,.236,1.218,.788,.472,2.579)
    box(d.lip,q,.429,1.246,.797,.109,2.618)
    box(slate,q,1.846,2.382,.559,2.786,.142)
    // The fin depth increases towards the outer face. The rearmost
    // channel contains the supply tube visible through the lower slot.
    for(let k=0;k<3;k++) {
      const x=q+s*(k-1)*.176
      box(k===1?d.hull:chalk,x,2.009,2.481+k*.036,.064,2.202,.269+k*.039)
      if(fine)t.pipe(k?zinc:bronze,[x,.448,2.423],[x,1.02,2.423],.047,8)
    }
    box(d.hull,q,3.157,1.189,.837,.282,2.686)
    box(satin,q,.85,2.502,.604,.157,.237)
    box(warm,q-s*.279,2.068,2.441,.047,1.881,.173)
    box(chalk,s*1.512,1.654,1.119,.159,2.792,2.382)
    box(amber,s*1.441,2.241,1.104,.058,.068,2.253)
    if(fine)for(const k of sides){
      screw(d,q+k*.192,.831,2.619,.033)
      screw(d,q+k*.293,3.186,2.524,.04)
    }
  }
  // A sealed heat curtain spans the walk. The louvres face down over
  // the clear boarding area and return into the ribbed side housings.
  box(d.service,0,3.707,1.054,4.611,1.087,2.389)
  box(d.hull,0,4.223,1.139,4.769,.193,2.503)
  box(rib,0,3.676,2.287,4.183,.792,.161)
  inscription(d.g,p.name,[0,3.682,2.397],3.91,.492,warm,true,true)
  box(satin,0,3.162,1.072,3.427,.268,2.319)
  box(slate,0,3.037,1.124,2.968,.153,2.026)
  for(let j=0;j<5;j++)box(j===4?warm:zinc,0,2.977,.481+j*.366,2.633,.118,.093)

  const a=p.hand*3.315
  box(d.spine,a,1.438,.938,2.122,2.876,2.117)
  box(blue,a,2.869,1.004,2.078,.227,2.246)
  service(d,a,1.434,2.007,1.679,2.031,d.hull)
  reader(d,a,2.072)
  box(warm,a,2.595,2.011,1.571,.096,.093)
  // Narrow replaceable panes are framed on all sides. Keep the guard
  // free of room charts intended for occupied windows above the street.
  box(blue,-a,.469,.896,2.105,.938,1.941)
  box(d.lip,-a,.937,.963,2.155,.134,1.988)
  for(let i=-1;i<=1;i++) {
    const x=-a+i*.652
    box(d.sheen,x,1.808,1.691,.616,1.694,.113)
  }
  for(let i=0;i<4;i++)box(satin,-a+(i-1.5)*.652,1.821,1.69,.066,1.771,.159)
  box(chalk,-a,2.671,1.688,2.018,.153,.193)
  box(ink,-a,.438,1.854,1.821,.477,.13)
  for(let j=0;j<3;j++)box(zinc,-a,.294+j*.137,1.923,1.569,.063,.084)
}

// Split blocks place the heat exchange equipment in a separate high
// cabinet. The horizontal service duct spans a much wider open return
// than a porch and the opposite post carries a shallow parcel window.
function splitLock(d:Yard,p:Order) {
  const {box,t,fine}=d
  const s=p.hand,a=3.292*s
  box(d.spine,a,2.434,1.169,2.061,4.868,2.578)
  box(blue,a,.253,1.234,2.16,.506,2.782)
  box(satin,a,.489,1.292,2.124,.131,2.757)
  box(d.hull,a,4.702,1.253,2.173,.422,2.794)
  box(slate,a,3.827,2.446,1.948,1.447,.266)
  intake(d,a,3.819,2.594,1.728,1.279,9,zinc)
  for(const k of sides){
    const q=a+k*.937
    box(d.hull,q,1.817,2.451,.192,2.627,.268)
    box(k===s?amber:d.lip,q,1.912,2.585,.089,2.013,.041)
    if(fine)for(const y of [.792,2.897])screw(d,q,y,2.577,.052)
  }
  service(d,a,1.783,2.476,1.524,2.247,blue)
  reader(d,a,2.539)
  const left=-s*2.232
  box(blue,left,1.814,.809,.624,3.628,1.903)
  box(chalk,left,.294,.833,.769,.588,2.002)
  box(d.lip,left,2.006,1.776,.591,2.868,.171)
  box(warm,left,2.125,1.862,.126,2.249,.077)
  box(d.hull,left,3.354,.932,.902,.394,2.173)
  const x=-s*3.393
  box(d.spine,x,1.687,.372,1.869,3.374,.985)
  box(blue,x,1.848,.859,1.575,2.443,.129)
  box(d.sheen,x,2.024,.927,1.354,.981,.088)
  box(satin,x,1.492,1.124,1.587,.114,.527)
  box(ink,x,1.553,1.156,1.364,.057,.387)
  box(warm,x,2.844,.926,1.332,.079,.093)
  // The warm recirculation line is visible through the staggered
  // leading edges. Its elbows land in a dry take-off above the sill.
  box(rib,-s*.224,3.611,.921,5.173,.859,2.121)
  box(d.hull,-s*.283,4.094,.642,5.336,.574,1.378)
  // Return the nameplate over the outer wind seal and stand its face
  // clear of the high cabinet when seen obliquely down the street.
  box(blue,-s*.348,3.665,2.138,4.946,.724,.872)
  inscription(d.g,p.name,[-s*.348,3.677,2.605],4.411,.492,warm,true,true)
  for(const k of sides){
    const q=k*1.493-s*.348
    box(d.lip,q,3.296,2.167,.216,.183,.762)
    box(satin,q,3.264,2.513,.168,.116,.141)
  }
  box(chalk,0,3.125,.955,4.334,.177,2.244)
  box(ink,0,3.021,1.04,3.842,.161,1.787)
  for(let k=0;k<5;k++)box(k===0?warm:zinc,0,2.954,.418+.334*k,3.391,.124,.129)
  box(blue,s*1.914,1.645,.699,.481,3.29,1.445)
  box(d.lip,s*1.928,1.596,1.451,.466,2.768,.17)
  box(warm,s*1.926,2.053,1.541,.109,1.701,.059)
  for(const q of [-2.208,.251,1.984])
    box(satin,s*q,4.104,1.267,.129,.378,.438)
  for(const k of sides){
    const y=4.098+k*.107
    t.pipe(k<0?bronze:zinc,[-2.369*s,y,1.421],[2.416*s,y,1.421],.079,fine?10:7)
    box(slate,-2.391*s,y,1.323,.212,.179,.369)
  }
}

// Larger blocks keep two heater columns and an enclosed air curtain.
// The air curtain and its return columns share one frame at every distance.
// The apartment address is recessed between the edge of the heated parapet
// and a precast sill. No drain, pipes or exposed luminaires cross the type.
function lockSize(p:Order) {
  const court=p.layout==='court', bar=p.layout==='bar', stepped=p.layout==='cascade'
  const width=court?4.655:bar?6.474:stepped?5.724:4.978
  const depth=court?2.549:bar?1.872:stepped?2.204:2.442
  const h=court?4.693:bar?3.917:stepped?4.337:4.153
  return {court,bar,stepped,width,depth,h}
}
const ash=metal.grit(0x855844)
const returnSeal=metal.elastic(0x252e34)

function snowLock(d:Yard,p:Order) {
  if(p.layout==='porch')return heaterPorch(d,p)
  if(p.layout==='split')return splitLock(d,p)
  const {box,mid,fine,t}=d
  const {court,bar,stepped,width,depth,h}=lockSize(p)
  const x=width*.5
  for(const s of sides) {
    const a=s*(x-.437), left=s===p.hand
    const bearing=h-1.216, cap=bearing-.201
    // Two hollow concrete legs carry the straight head. The exposed
    // thermal break is behind a pair of narrow ceramic impact guards.
    box(blue,a,bearing*.5+.021,depth*.5-.018,.872,bearing+.042,depth+.171)
    box(returnSeal,a,bearing*.5,depth+.081,.654,bearing-.069,.079)
    for(const q of sides) {
      const column=a+q*.349
      box(chalk,column,bearing*.5+.024,depth+.098,.132,bearing-.061,.191,.014)
      if(fine)for(const y of [.519,bearing-.304]) {
        box(satin,column,y,depth+.195,.084,.121,.023)
        screw(d,column,y,depth+.206,.016)
      }
    }
    // Warm ash lamellae are removable on the return side. The other
    // jamb exposes the two insulated pipes that supply the door heater.
    const n=bar?6:stepped?3:4
    if(left) {
      for(let k=0;k<n;k++)box(k===n-1?bronze:ash,
        a+(.496/n)*(k-(n-1)*.5),.515+(cap-.515)*.5,depth+.139,.496/n-.022,cap-.515,.094)
    } else {
      for(const q of sides) {
        const axis=a+q*.126
        t.pipe(q===s?bronze:satin,[axis,.369,depth+.124],[axis,cap+.063,depth+.124],.078,fine?12:8)
        for(const y of [.638,cap-.152]) {
          box(blue,axis,y,depth+.155,.208,.074,.113)
          if(fine)screw(d,axis,y,depth+.211,.019)
        }
      }
    }
    box(satin,a,bearing-.127,depth+.108,.691,.178,.209)
    box(blue,a,bearing-.14,depth+.212,.529,.078,.026)
    box(left?warm:amber,a-.081*s,bearing-.137,depth+.224,.274,.031,.019)
    // Access box and melted snow outlet. The toe stays within the lease.
    box(d.lip,a,.242,depth+.135,.683,.427,.151)
    box(ink,a,.221,depth+.211,.437,.161,.029)
    if(mid) {
      box(warm,s*(x-.846),2.188,depth*.385,.113,.101,depth*.83)
      for(let k=0;k<3;k++)
        box(zinc,a,.166+.055*k,depth+.226,.361,.014,.037)
      box(satin,a,.463,depth+.166,.547,.079,.126)
    }
    if(fine)for(let k=0;k<4;k++)
      box(rib,s*(x-.868),.47+.196*k,depth*.513,.077,.051,depth*.719)
    // A separate facade seam gives maintenance access without occupying
    // the front passage. In a long bar both returns are wind screens.
    const edge=4.35, w=edge-x-.109
    const u=s*(edge-w*.5)
    const tall=bar?1.236:s===p.hand?1.567:.63
    pad(d,u,tall*.5-.198,w,tall+.45,0,3.821,.192,d.spine,.042)
    if(s===p.hand){
      service(d,u,1.526,tall+.027,w-.197,2.282,d.hull)
      reader(d,u,tall+.096)
    } else {
      slab(d,[u,1.834,w-.122,2.591,.129],tall-.021,tall+.101,d.sheen,.026)
      box(d.lip,u,1.36,tall+.117,w-.073,.109,.146)
      box(warm,u,3.031,tall+.097,w-.365,.046,.067)
      if(mid)for(let i=0;i<3;i++)
        box(chalk,u,.837+i*.138,tall+.095,w-.244,.056,.094)
    }
    if(!bar)intake(d,u,3.323,tall+.019,w-.234,.516,5)
    if(stepped||court)pad(d,u,tall*.5-.126,w+.113,tall+.643,3.752,3.969,.134,weatherStone,.035)
  }
  // A projecting sill carries the return-air slot. Three precast units
  // on the long bar, two stone headers to match a stepped setback.
  box(weatherStone,0,h-.994,depth*.5-.051,width+.104,.446,depth+.272)
  box(ink,0,h-.432,depth*.5-.044,width-.018,.765,depth+.225)
  box(blue,0,h-.436,depth+.094,width-.639,.694,.076)
  for(const s of sides) {
    box(chalk,s*(x-.13),h-.439,depth+.091,.301,.708,.218)
    if(fine) {
      for(const y of [h-.601,h-.263])
        screw(d,s*(x-.141),y,depth+.199,.028)
    }
  }
  inscription(d.g,p.name,[0,h-.435,depth+.159],width-1.001,.544,warm,true,true)
  box(d.hull,0,h+.013,depth*.5-.029,width+.154,.238,depth+.384)
  box(satin,0,h+.117,depth+.154,width+.201,.067,.151)
  const bays=bar?3:stepped?2:1
  const pitch=(width-.211)/bays
  for(let i=0;i<bays;i++) {
    const center=(i-(bays-1)*.5)*pitch
    box(chalk,center,h-.958,depth+.092,pitch-.022,.363,.117)
    box(returnSeal,center,h-1.013,depth+.153,pitch-.286,.171,.035)
    box(warm,center,h-1.067,depth+.169,pitch-.462,.033,.024)
    if(mid) {
      for(let j=0;j<2;j++)box(ash,center,h-.952-j*.05,depth+.164,pitch-.339,.029,.078)
      box(satin,center,h-1.143,depth+.143,pitch-.098,.042,.119)
    }
  }
  if(mid) {
    const a=h-1.265
    box(rib,0,a,depth*.576,width-1.4,.13,depth*.754)
    for(let j=0;j<5;j++)
      box(j===4?bronze:ash,0,a-.083,depth*(.33+.127*j),width-1.789,.051,.063)
    if(court) {
      for(const s of sides){
        const q=s*3.391
        box(blue,q,4.211,.382,1.727,.591,.789)
        for(let i=0;i<3;i++)box(d.lip,q,4.087+i*.137,.796,1.552,.067,.073)
      }
    }
  }
}
const weatherStone=metal.ceramic(0xb2bab7)

// A vented dust-control wall on one side and a suspended shade over
// the opposite gallery. The three water-return lines terminate in
// ground-level inspection boxes and run into the recessed header.
function sunCourt(d:Yard,p:Order) {
  const {box,t,mid,fine}=d
  const split=p.layout==='split',short=p.layout==='porch',bar=p.layout==='bar'
  const s=p.hand
  const x=s*3.052
  const depth=split?2.529:short?1.671:bar?2.282:2.018
  const head=split?4.661:short?4.282:bar?4.051:4.439
  pad(d,x,.5*depth-.092,2.485,depth+.251,0,head,.272,tile,.038)
  pad(d,x,.5*depth-.053,2.569,depth+.372,.042,.449,.246,weld,.066)
  pad(d,x,.5*depth-.062,2.68,depth+.353,head-.186,head+.086,.298,d.alum,.067)
  slab(d,[x,head-.793,2.247,1.073,[.211,.097,.082,.184]],depth-.026,depth+.184,slate,.034,oxide)
  addressPlate(d,p.name,[x,head-.791,depth+.212],1.795,.863)
  intake(d,x,1.61,depth+.034,1.942,2.049,10,baffleSkin)
  // Blade height sets the shade angle. All floor and roof datums stay
  // level. The open intervals expose the strip lights from the street.
  const post=bar?3.522:short?3.211:4.036
  const x0=2.194, width=post+x0+.296
  const at=s*(x0-post)*.5
  const base=bar?3.986:short?3.502:split?3.765:3.922
  const length=short?1.835:2.565
  pier(d,-s*post,length-.137,base,oxide)
  pad(d,at,.46,width,1.176,base-.116,base+.268,.193,d.service,.047)
  for(const u of [1.583*s,-s*post]) {
    t.beam(oxide,[u,base-.088,-.146],[u,base-.088,length],.181,.175)
    t.beam(d.lip,[u,base-.561,.252],[u,base-.106,.707],.129,.133)
    if(mid)box(zinc,u,base-.066,length,.251,.278,.056)
  }
  const count=mid?(bar||split?7:5):3
  for(let j=0;j<count;j++) {
    const z=1.009+(length-1.04)*(j+.43)/count
    box(j===count-1?d.feature:boiler,at,base+.147,z,width-.031,.317,(length-1.04)*.58/count)
  }
  box(warm,at,base-.124,.931,width-.427,.059,.071)
  box(rib,0,base-.526,.127,3.242,.862,.456)
  box(d.alum,0,base-.512,.339,2.959,.609,.102)
  if(mid) {
    box(ink,0,base-.473,.384,2.796,.485,.083)
    inscription(d.g,'ENTRY',[0,base-.467,.448],1.337,.311,warm,true,true)
  }
  const a=-s*2.171
  pad(d,a,.813,1.001,.83,0,2.091,.128,d.service,.045)
  reader(d,a,1.228)
  if(!mid)return
  // External nickel lines are spaced for valve access.
  for(let j=0;j<(bar?2:3);j++) {
    const u=-s*(2.731+j*.182)
    t.pipe(j===0?oxide:baffleSkin,[u,.136,.286],[u,base+.026,.286],.071,fine?12:8)
    if(fine)for(const y of [.406,1.021,2.981])
      t.pipe(zinc,[u,y-.074,.286],[u,y+.074,.286],.091,10)
  }
  box(d.alum,-s*2.951,.202,.318,.786,.404,.656)
  for(const q of sides) {
    const a=x+q*1.066
    box(d.lip,a,1.677,depth+.084,.107,2.148,.191)
    if(fine)for(let i=0;i<4;i++)screw(d,a,.951+.462*i,depth+.178,.021)
  }
}
const baffleSkin=metal.satin(0x8d755d)

// The upper floor is supported by the continuous 5.095 m soffit in
// estates/index. A shallow modular edge below its coping follows the
// dimensions of each tenancy, not a city-wide repeating lintel.
function header(d:Yard,p:Order,u:number) {
  const {box,fine}=d
  const material=d.dry?oxide:d.ice?d.lip:green
  // A folded steel channel catches the flashing across the full frontage.
  // The return rests on the top ends of the kiosk backs and side piers.
  box(rib,0,5.058,1.049,2*u-.072,.091,2.123)
  box(satin,0,5.135,2.092,2*u-.091,.106,.078)
  const stations=[-u+.067,-4.511,4.511,u-.067]
  for(let i=0;i<3;i++){
    const a=stations[i], b=stations[i+1]
    if(i===1&&p.layout==='court'&&d.ice)continue
    const n=Math.max(2,Math.round((b-a)/(p.line==='glass'?2.562:d.dry?3.72:4.67)))
    const w=(b-a)/n
    for(let j=0;j<n;j++) {
      const x=a+w*(j+.5)
      const h=.228+(i===1?.038:(i+j+p.index)%3*.072)
      box(material,x,5.139+.5*h,2.113,w-.052,h,.084)
      if(!fine)continue
      box(d.lip,x,5.148,2.159,w-.114,.038,.039)
      const x0=x+w*.5-.118
      box(satin,x0,5.136+h*.5,2.162,.055,h-.041,.029)
      screw(d,x0,5.118+h*.74,2.177,.014)
    }
  }
}

// Match the plan section from the air without preloading individual
// lamps, lettering, furniture and door stops in the skyline survey.
function outside(d:Yard,p:Order,u:number) {
  const {box}=d
  box(d.spine,0,4.478,.126,2*u-.011,3.009,.324)
  for(const s of sides){
    const w=u-1.356, x=s*(1.343+w*.5)
    box(d.sheen,x,1.533,.043,w,3.066,.206)
    box(d.service,x,.403,.34,w-.013,.806,.566)
    box(d.dry?oxide:d.ice?blue:green,x,3.771,.834,w-.031,.659,1.706)
    box(d.lip,1.547*s,1.552,.686,.427,3.104,1.414)
  }
  box(d.service,0,1.519,-.229,2.823,3.038,.291)
  if(d.ice&&p.layout==='split'){
    box(d.spine,3.293*p.hand,2.455,1.205,2.086,4.91,2.757)
    box(chalk,-2.229*p.hand,1.79,.797,.731,3.58,2.002)
    box(blue,-.197*p.hand,3.712,.913,5.203,1.246,2.213)
  }else if(d.ice&&p.layout==='porch'){
    for(const s of sides)box(chalk,s*1.865,1.703,1.228,.788,3.406,2.733)
    box(blue,0,3.682,1.154,4.743,1.25,2.427)
    box(d.spine,p.hand*3.291,1.443,.941,2.132,2.886,2.182)
  }else if(d.ice) {
    const {depth,h,width}=lockSize(p)
    for(const s of sides){
      const x=s*(width*.5-.437)
      box(chalk,x,(h-1.171)*.5,depth*.5-.022,.872,h-1.171,depth+.399)
      box(s===p.hand?ash:blue,x,(h-.991)*.5,depth+.186,.496,h-1.843,.067)
    }
    box(weatherStone,0,h-.551,depth*.5-.041,width+.117,1.351,depth+.379)
    box(blue,0,h-.435,depth+.154,width-.639,.7,.103)
  }else if(!d.dry&&p.layout==='porch'){
    const hand=p.line==='portico'?-p.hand:p.hand
    box(green,hand*2.988,2.454,1.044,2.313,4.908,2.421)
    box(reed,-1.742*hand,3.557,1.173,5.391,.334,3.146)
    box(green,-3.862*hand,1.741,1.218,.469,3.482,2.654)
  }else{
    const deep=d.dry?1.193:.829
    box(d.dry?tile:green,3*p.hand,2.304,deep,2.252,4.608,deep*2+.164)
    box(d.dry?boiler:reed,-.736*p.hand,3.64,1.246,6.941,.353,2.637)
  }
}

// Front datum is lease.size[1]-2.85. Each bay is drawn in local space
// before installation, including all radial surveys and sheet elevations.
export function residence(b:Drawing,theme:PortTheme,detail:number,index:number,businesses:string[]) {
  const {lease,u,face,g}=b
  const d=streetYard(g,theme,detail,face)
  const item:Order={hand:lease.direction,index,layout:lease.plan,line:lease.line,name:lease.name,shops:businesses}
  const first=d.t.rounds.length
  if(!detail)outside(d,item,u)
  else{
    interior(d,item)
    if(d.ice)snowLock(d,item)
    else if(d.dry)sunCourt(d,item)
    else portico(d,item)
    header(d,item,u)
    for(const s of sides) {
      const word=item.shops[s===item.hand?0:1]
      if(!hasDining(index,s))shopline(d,s,u,word,item.index,item.line)
    }
  }
  for(let i=first;i<d.t.rounds.length;i++) {
    const q=d.t.rounds[i]
    q.at=[q.at[0],q.at[1],q.at[2]+face]
  }
}
