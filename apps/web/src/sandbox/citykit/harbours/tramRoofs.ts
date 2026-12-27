import { metal } from '../../port/metalwork'
import { type Yard, ink, milk, rib, sides, zinc } from '../../urban/admiralty/works'
import { cast, lamp, pad, slab, weld } from '../fabric/armour'

const patina=metal.turned(0x8e6848)
const larch=metal.grit(0x826148)
const rain=metal.satin(0x617474)
const mesh=metal.grate(0x343a3c)
const basalt=metal.grit(0x64554a)
const coil=metal.optic(0xe08742)
const amber=metal.enamel(0xac6d38)
const frost=metal.glass(0x3c5762)

// The lower folds carry a recessed task light over each pair of seats.
// Keep the pockets behind the public route sign and in front of the
// diagonal struts, giving the reader a separate beam at the west end.
function soffit(d:Yard,h:number,legs:number[]) {
  const {t,box,p,mid,fine}=d
  for(const x of legs){
    t.beam(d.ice?p.frame:d.dry?d.service:weld,
      [x,h-.679,-.801],[x,h+.022,-.1],.142,.138)
    box(p.frame,x,h-.016,.046,.143,.114,1.908)
    if(!mid)continue
    box(d.lip,x,h-.103,.714,.099,.127,.509)
    if(fine) {
      box(ink,x,h-.165,.71,.068,.026,.36)
      for(const z of [.617,.8])
        t.pipe(zinc,[x,h-.173,z],[x,h-.191,z],.018,6)
    }
  }
  for(const [x,w] of [[-5.515,1.814],[-3.025,1.953],[-.447,2.014],[2.797,3.215],[5.628,1.281]]) {
    const z=d.ice?.296:.454
    box(ink,x,h-.043,z,w,.137,.326)
    box(d.ice?coil:milk,x,h-.111,z,w-.164,.029,.209)
    if(!mid)continue
    for(const s of sides) {
      box(p.flank,x,h-.114,z+s*.139,w-.031,.051,.049)
      box(rib,x+s*(w*.5-.086),h-.115,z,.065,.039,.228)
    }
    if(fine)for(const s of sides)
      box(zinc,x+s*(w*.5-.127),h-.122,z,.017,.041,.279)
  }
}

// A rainwater collector above the open bay. Split roof pans drain
// towards the rear channel and the downpipe enters the grate below
// the settling pot. The raised eastern hood shelters the vents.
function collector(d:Yard,h:number) {
  const {box,t,mid,fine,p}=d
  pad(d,0,.027,15.971,2.312,h,h+.159,.289,rib,.027)
  pad(d,-.036,-.006,15.838,2.238,h+.126,h+.278,.323,rain,.039)
  box(p.trim,0,h+.119,1.159,15.241,.122,.104)
  box(d.light,3.573,h+.094,1.214,6.663,.033,.022)
  box(ink,-.059,h+.314,-.955,15.184,.137,.416)
  box(zinc,-.055,h+.372,-1.137,15.026,.117,.109)
  for(let i=0;i<5;i++) {
    const x=-6.707+1.618*i
    pad(d,x,.101,1.585,1.733,h+.255,h+.332,.094,p.shell,.014)
    if(mid)box(weld,x+.752,h+.339,.084,.047,.068,1.562)
    if(fine)for(const z of [-.604,.805])box(ink,x+.748,h+.372,z,.072,.033,.053)
  }
  // Ribbed setback between the drainage cassette and its rain shadow.
  slab(d,[4.019,h+.411,6.773,.371,[.044,.059,.149,.157]],-.792,.803,d.service,.042)
  slab(d,[3.872,h+.582,7.354,.19,.083],-.939,.966,p.flank,.048)
  pad(d,3.799,.024,7.526,1.981,h+.643,h+.746,.271,d.alum,.031)
  box(mesh,3.791,h+.427,.792,5.674,.157,.102)
  if(mid) {
    for(const z of [-.925,.991])box(zinc,3.965,h+.664,z,6.603,.058,.062)
    for(let j=0;j<11;j++){
      const x=1.109+j*.541
      box(larch,x,h+.411,.833,.092,.197,.081)
      if(fine)box(zinc,x,h+.41,.871,.024,.095,.022)
    }
    for(let j=0;j<4;j++)box(rain,1.351+j*1.641,h+.746,.005,.076,.062,1.623)
  }
  const x=7.388,z=-.838
  pad(d,x,z,.551,.613,0,.292,.099,cast,.051)
  t.pipe(patina,[x,.216,z],[x,h+.347,z],.113,fine?16:10)
  pad(d,x,z,.411,.465,h-.431,h+.112,.078,d.lip,.026)
  for(const y of [.429,1.674,2.577]){
    box(p.frame,x,y,z,.313,.136,.301)
    box(weld,7.002,y-.014,z-.093,.841,.079,.158)
    if(mid)box(p.trim,x,y,z+.148,.219,.072,.054)
    if(fine)for(const s of sides)box(zinc,x+s*.073,y,z+.174,.032,.04,.022)
  }
  if(!mid)return
  for(let i=0;i<6;i++) {
    const u=-6.175+i*2.42
    box(p.frame,u,h+.32,-.973,.086,.154,.48)
    if(fine)box(zinc,u,h+.334,-1.213,.044,.052,.027)
  }
}

// The Ice enclosure uses two double return ends. A glazed slit above
// each ceramic kick plate faces the approaching train, set behind
// the impact post. Heating rails follow the soffit and both reveals.
function pressureEnd(d:Yard,s:number,h:number) {
  const {box,t,mid,fine,p}=d
  const x=s*7.583
  pad(d,x,-.037,.789,2.107,0,.274,.153,p.frame,.037)
  pad(d,x,-.064,.643,1.985,.156,1.137,.12,d.spine,.044)
  box(frost,x,-.113+h*.632,-.072,.234,1.821,1.641)
  for(const e of sides) {
    const z=-.065+e*.864
    pad(d,x,z,.552,.408,.194,h+.053,.091,p.shell,.024)
    box(d.service,x,1.579,z+e*.201,.304,2.361,.07)
    box(d.light,x,1.684,z+e*.242,.096,1.871,.038)
    if(!mid)continue
    box(ink,x+s*.251,1.794,z,.104,1.679,.185)
    box(p.trim,x+s*.312,1.82,z,.047,.66,.083)
    if(fine)for(const y of [1.193,2.417])
      t.pipe(zinc,[x+s*.291,y,z],[x+s*.33,y,z],.046,8)
  }
  box(weld,x,1.128,-.042,.534,.138,1.785)
  box(ink,x,2.423,-.069,.357,.124,1.804)
  pad(d,x,-.074,.731,2.011,2.455,h+.102,.193,p.shell,.052)
  t.beam(p.flank,[x,2.43,.586],[x-s*.741,h+.036,.586],.273,.278)
  if(!mid)return
  for(const e of sides){
    const q=x+e*.31
    box(p.flank,q,.699,-.056,.091,.633,1.407)
    box(mesh,q+e*.046,.696,-.067,.055,.42,1.198)
    if(fine)for(let j=-2;j<=2;j++)box(zinc,q+e*.071,.697,-.069+j*.247,.033,.387,.044)
  }
  box(d.feature,x,2.681,.916,.406,.159,.077)
}

function coldRoof(d:Yard,h:number) {
  const {box,mid,fine,p}=d
  for(const s of sides)pressureEnd(d,s,h)
  pad(d,0,-.013,16.196,2.364,h,h+.354,.278,d.alum,.053)
  pad(d,-.043,-.016,15.924,2.287,h+.319,h+.427,.261,p.frame,.018)
  // The heavy west hood contains an insulated heat exchanger. The
  // eastern collar is kept low to leave the line identifier in view.
  slab(d,[-3.275,h+.603,9.298,.495,[.094,.076,.229,.139]],-1.044,1.104,d.hull,.057)
  slab(d,[-3.386,h+.651,8.027,.298,.102],1.065,1.161,p.frame,.018)
  for(let j=0;j<3;j++) {
    const x=-5.967+j*2.564
    box(mesh,x,h+.639,1.143,2.274,.218,.078)
    if(mid)for(const y of [.612,.701])box(d.lip,x,h+y,1.18,2.17,.027,.046)
    if(fine)for(const s of sides)box(zinc,x+s*1.081,h+.658,1.207,.033,.157,.02)
  }
  pad(d,-3.324,.012,8.66,1.991,h+.821,h+.913,.226,p.shell,.031)
  for(let j=0;j<3;j++) {
    const x=2.646+j*2.028
    pad(d,x,-.063,1.991,2.067,h+.391,h+.613,.146,p.shell,.047)
    if(mid)box(weld,x,h+.629,-.086,.227,.073,1.774)
  }
  box(p.flank,0,h+.113,1.143,15.377,.189,.146)
  box(d.feature,4.232,h+.128,1.212,6.261,.071,.042)
  // Radiant elements under the lip, including their ceramic guards.
  for(let i=0;i<3;i++){
    const x=1.921+1.994*i
    box(ink,x,h-.117,.918,1.733,.263,.226)
    box(lamp,x,h-.18,1.038,1.473,.054,.057)
    if(mid)box(d.lip,x,h-.058,1.022,1.651,.048,.137)
    if(fine)for(const s of sides)
      box(p.frame,x+s*.697,h-.164,1.047,.053,.144,.072)
  }
}
// Slatted secondary shade on five open trestles. The capped stack has
// an intake below seat height, kept clear of the network map and rail.
// All three sets of slats face away from the rising dust on the road.
function shade(d:Yard,h:number,legs:number[]) {
  const {box,t,mid,fine,p}=d
  pad(d,0,.014,15.843,2.343,h,h+.174,.204,basalt,.039)
  box(ink,-.131,h+.107,1.142,14.907,.238,.114)
  box(d.feature,-.289,h+.158,1.205,13.968,.06,.043)
  const k=Math.SQRT1_2
  for(const x of legs) {
    box(cast,x,h+.56,-.041,.133,.153,2.078)
    for(const s of sides) {
      const z=s*.917
      t.beam(d.service,[x,h+.121,z],[x,h+.536,z-s*.415],.169,.173)
      if(mid) {
        box(weld,x,h+.175,z,.218,.147,.236)
        box(zinc,x,h+.574,z,.203,.179,.131)
      }
    }
  }
  for(let j=0;j<5;j++){
    const z=-.872+j*.428
    t.box(j===0?d.service:amber,[-.322,h+.678,z],[14.523,.104,.591],0,
      [[1,0,0],[0,k,k],[0,-k,k]])
    if(mid)box(d.lip,-.341,h+.888,z-.189,14.421,.049,.083)
  }
  // Two side bands protect the vulnerable leading corners of the shade.
  for(const s of sides) {
    const x=-.322+s*7.255
    slab(d,[x,h+.668,.243,.431,.084],-1.138,1.146,p.frame,.038)
    if(mid)box(d.dim,x,h+.67,1.137,.112,.19,.038)
  }
  const x=7.524
  pad(d,x,-.471,.878,1.279,0,.28,.134,cast,.038)
  pad(d,x,-.495,.693,1.177,.216,4.043,.177,p.flank,.054)
  pad(d,x,-.504,.826,1.326,3.932,4.226,.153,d.service,.046)
  box(ink,x,1.078,.073,.511,1.327,.11)
  box(mesh,x,1.093,.136,.422,1.113,.047)
  box(cast,x,2.606,.066,.537,1.358,.201)
  box(d.feature,x,3.062,.163,.433,.201,.089)
  box(d.light,x,2.507,.157,.116,.627,.075)
  if(mid){
    for(let i=0;i<7;i++){
      const y=.656+.15*i
      t.box(d.lip,[x,y,.151],[.391,.049,.134],0,[[1,0,0],[0,k,k],[0,-k,k]])
    }
    for(const s of sides) {
      const q=x+s*.339
      box(mesh,q,3.724,-.462,.059,.376,.77)
      for(let i=0;i<4;i++)
        box(p.trim,q+s*.029,3.717,-.742+.184*i,.043,.339,.051)
      box(d.service,q,2.256,-.504,.112,1.836,.576)
      if(fine)for(const y of [1.579,2.973])
        t.pipe(weld,[q+s*.039,y,-.489],[q+s*.112,y,-.489],.093,8)
    }
    if(fine)for(let j=0;j<8;j++)
      box(cast,x,4.229,-.933+j*.127,.463,.031,.066)
  }
}

export function platformRoof(d:Yard,bearing:number,legs:number[]) {
  soffit(d,bearing,legs)
  if(d.ice)coldRoof(d,bearing)
  else if(d.dry)shade(d,bearing,legs)
  else collector(d,bearing)
}
