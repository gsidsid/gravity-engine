import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Yard, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { cast, lamp, weld, pad, identity, slab } from './armour'

const pine=metal.enamel(0x405256)
const clay=metal.grit(0x91574b)
const hide=metal.cord(0x725445)
const brass=metal.turned(0xa47a4e)
const task=metal.optic(0xa1d2c2)

// The weighing bed at the baggage end is lower than a standing desk.
// These are fixed loads. An induction throat holds the bonded parcels,
// a tall boot and end clamp hold long cases at the polar terminus.
function parcel(d:Yard,x:number,w:number) {
  const {box,mid,fine,ice,dry}=d
  const belt=.78
  box(d.service,x,.462,139.778,w-.76,.551,1.303)
  pad(d,x,139.718,w-.317,1.727,.643,belt,.195,ink)
  for(const s of sides) {
    box(d.lip,x,.74,139.721+s*.86,w-.541,.193,.112)
    box(d.feature,x,.724,139.724+s*.919,w-.773,.051,.056)
  }
  const t=x-3.975
  if(dry){
    for(const s of sides)box(d.hull,t+s*1.261,1.935,139.707,.384,2.472,1.46)
    slab(d,[t,3.024,3.36,.848,.149],138.833,140.538,rib,.058,weld)
    box(d.fire,t,2.641,139.678,1.827,.142,1.074)
    if(mid)box(d.light,t,3.143,140.541,1.627,.103,.071)
  }else if(ice){
    box(metal.enamel(0x784932),t,1.882,139.628,3.238,2.248,.873)
    for(let i=0;i<4;i++){
      const a=t+(i-1.5)*.773
      box(i%3?pine:cast,a,1.867,140.091,.682,2.083,.349,.093)
      if(mid)box(d.alum,a,2.576,140.267,.478,.223,.068)
    }
  }else{
    box(d.spine,t,1.612,139.378,2.479,1.747,1.063)
    box(ink,t,1.68,139.912,2.126,1.27,.184)
    if(mid)for(const s of sides)box(identity,t+s*.637,1.764,140.006,.108,1.021,.048)
  }
  if(!mid)return
  for(const [i,u] of [-1.716,.136,2.503,3.477].entries()) {
    const long=i===1&&(ice||dry)
    const a=x+u, width=long?2.35:i===0?1.064:.764
    const h=long?.49:i===2?1.08:.716
    pad(d,a,139.716,width,.906,belt-.013,belt+h,.081,[hide,d.hull,clay,pine][i],fine?.049:0)
    for(const s of sides) {
      box(i===2?zinc:rib,a+s*width*.316,belt+h*.5,139.716,.067,h+.032,.946)
      if(fine)box(weld,a+s*.135,belt+h+.048,139.762,.043,.127,.072)
    }
    if(fine) {
      box(identity,a,belt+h*.607,140.164,.246,.169,.033)
      box(ink,a,belt+h+.104,139.765,.323,.051,.085)
    }
  }
}

// Local ordering screens, mounted to the counter rather than the glass.
function reader(d:Yard,x:number) {
  const {box,fine}=d
  box(weld,x,1.287,139.923,.219,.428,.263)
  slab(d,[x,1.593,.856,.563,.072],139.849,140.105,cast,.037,d.lip)
  box(d.glass,x,1.594,140.119,.711,.432,.041)
  box(task,x,1.712,140.138,.553,.047,.019)
  if(fine)for(let i=0;i<3;i++)
    box(i?d.alum:d.dim,x-.057,1.467+i*.065,140.136,.389-.051*i,.031,.023)
}

// Extraction is connected to the plenum above each of the two kettles.
// The hot district substitutes a pair of water dispensers. A narrower
// copper group and drip tray belong to the alpine coffee concession.
function provisions(d:Yard,x:number) {
  const {box,t,mid,fine,ice,dry}=d
  const c=x-2.17
  if(ice){
    slab(d,[c,3.871,4.541,.83,[.206,.206,.084,.084]],138.935,140.398,d.lip,.067,weld)
    for(const s of sides) {
      const a=c+s*.943
      t.pipe(rib,[a,1.917,139.58],[a,3.718,139.58],.236,fine?12:8)
      t.pipe(s>0?zinc:brass,[a,1.081,139.58],[a,2.154,139.58],.589,fine?16:10)
      if(mid){
        t.pipe(d.service,[a,1.963,139.58],[a,2.203,139.58],.62,12)
        box(ink,a,1.506,140.113,.809,.387,.134)
        box(d.light,a,1.565,140.178,.413,.051,.061)
      }
    }
  }else if(dry){
    for(const s of sides){
      const a=c+1.095*s
      slab(d,[a,2.104,1.531,2.027,.179],138.911,139.623,d.hull,.103,weld)
      box(d.sheen,a,2.411,139.647,1.237,.858,.134)
      box(weld,a,1.87,139.901,1.26,.237,.743)
      if(mid){
        box(d.fire,a,2.684,139.707,.969,.076,.048)
        t.pipe(zinc,[a,1.519,140.107],[a,1.779,140.107],.11,10)
        box(ink,a,1.152,140.053,1.072,.128,.572)
      }
    }
  }else{
    slab(d,[c,1.617,3.265,1.107,.199],138.953,139.783,pine,.04,brass)
    slab(d,[c,1.97,3.446,.448,.093],139.404,140.219,brass,.046,zinc)
    box(ink,c,1.181,139.973,3.027,.16,.834)
    if(mid)for(const s of sides){
      const u=c+s*.693
      t.pipe(hide,[u,2.119,139.411],[u,2.786,139.411],.291,10)
      t.pipe(ink,[u,2.732,139.411],[u,2.808,139.411],.311,10)
      t.pipe(zinc,[u,1.524,140.012],[u,1.811,140.012],.119,10)
      box(d.light,u,1.932,140.228,.433,.109,.054)
    }
  }
  if(!mid)return
  reader(d,x+2.873)
  box(weld,x+1.183,1.169,139.811,1.293,.176,.777)
  for(const s of sides){
    const a=x+1.183+s*.291
    const h=1.553+.144*s
    t.pipe(identity,[a,1.231,139.841],[a,h,139.841],.157,10)
    if(fine)t.pipe(s===1?d.lip:clay,[a,h-.076,139.841],[a,h+.014,139.841],.174,12)
  }
}

// A backlit travel display and two independent point-of-sale stations.
// Warm and cold linework distinguishes the frost map from the route
// matrix. Direction radios have a bank of mechanical frequency keys.
function travel(d:Yard,x:number) {
  const {box,ice,dry,mid,fine}=d
  const w=ice?5.481:dry?3.728:4.731
  slab(d,[x,3.246,w,1.826,.155],138.961,139.259,cast,.042,weld)
  box(d.glass,x,3.227,139.284,w-.278,1.533,.083)
  const n=ice?12:dry?4:6
  if(mid)for(let i=0;i<n;i++){
    const v=(w-.692)/n
    const a=x+v*(i-(n-1)*.5)
    const h=ice?.644+.366*Math.sin(i*.77):dry?.622:1.122
    if(ice)box(i<4?task:i>9?lamp:d.lip,a,2.653+h*.5,139.329,.629*v,h,.047)
    else {
      box(d.lip,a,3.289,139.34,v*.91,h,.068)
      box(i%3?d.light:lamp,a,3.161+h*.47,139.382,.803*v,.101,.034)
      if(fine)for(let j=0;j<3;j++)box(i===j?zinc:rib,a,3.086+.134*j,139.379,.59*v,.073,.055)
    }
  }
  for(const s of sides){
    box(d.lip,x+s*(w*.5-.124),3.891,139.072,.165,1.097,.247)
    if(!mid)continue
    const a=x+s*1.52
    reader(d,a)
    box(cast,a,1.232,140.189,1.044,.261,.37)
    box(d.feature,a,1.223,140.388,.678,.064,.035)
    if(fine)box(identity,a,1.212,140.446,.351,.037,.182)
  }
}

// Triage, heated treatment or atmospheric support. The twin oxygen
// bottles have independent pressure heads behind an instrument rail.
function clinic(d:Yard,x:number) {
  const {box,t,ice,dry,mid,fine}=d
  const c=x+3.678
  slab(d,[c,2.317,3.419,2.51,.296],138.791,139.324,d.alum,.103,weld)
  box(ink,c,2.327,139.401,3.076,2.094,.252)
  for(const s of sides){
    const a=c+s*.685
    if(dry){
      t.pipe(s>0?d.hull:zinc,[a,1.098,139.871],[a,2.899,139.871],.428,mid?14:9)
      if(mid)t.pipe(brass,[a,2.838,139.871],[a,3.183,139.871],.191,12)
    }else{
      box(ice?d.hull:pine,a,2.359,139.687,1.187,1.79,.542,.106)
      box(ice?lamp:task,a,2.818,139.942,.827,.173,.122)
      if(mid)for(let i=0;i<(ice?2:4);i++) {
        box(i===1?d.service:weld,a,1.734+i*(ice?.49:.24),139.951,.99,ice?.414:.189,.132)
      }
    }
  }
  const a=x-4.251
  box(pine,a,2.744,139.669,2.017,3.365,.777)
  box(task,a,2.968,140.069,.311,1.217,.117)
  for(const s of sides)box(task,a+s*.379,2.968,140.069,.447,.311,.117)
  if(mid)reader(d,x-.642)
  if(fine)for(const s of sides){
    box(cast,c+s*1.435,1.752,139.82,.141,1.349,1.096)
    box(rib,c,1.455+.275*s,140.369,2.941,.141,.125)
  }
}

export function booth(d:Yard,x:number,w:number,j:0|3|5|8,m:Coating) {
  if(j===0)return parcel(d,x,w)
  const {box,g,mid,fine}=d
  box(m,x,.612,139.713,w-.54,.836,1.18)
  box(j===8?identity:d.lip,x,1.034,139.721,w-.214,.156,1.56)
  if(mid){
    box(cast,x,.393,140.322,w-.768,.208,.142)
    box(d.feature,x,.848,140.314,w-.599,.084,.073)
    if(fine)for(const s of sides)box(weld,x+s*(w*.5-.569),.635,140.351,.123,.753,.208)
    g.lamp([x,3.978,139.839],j===8?task[0]:lamp[0],1.92,-.61)
  }
  if(j===3)provisions(d,x)
  else if(j===5)travel(d,x)
  else clinic(d,x)
}
