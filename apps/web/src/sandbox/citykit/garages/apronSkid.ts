import { formedTube, metal } from '../../port/metalwork'
import { type Yard, ink, rib, zinc, bronze } from '../../urban/admiralty/works'
import { type V, type Coating, X } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { apronPoint as p } from './apronPlan'

const basalt=metal.grit(0x4d504c),primer=metal.grit(0x675040)
const paint=metal.stripe(0xe5ddcc),amber=metal.stripe(0xe2a245)
const rubber=metal.elastic(0x232627),safety=metal.enamel(0x9a4026)
const west:V=[-1,0,0],south:V=[0,0,-1]

function setup(d:Yard){
  const {t,fine,mid}=d
  const block=(m:Coating,x:number,y:number,z:number,w:number,h:number,k:number,r=0)=>
    d.box(m,...p(x,y,z),w,h,k,mid?r:0)
  const panel=(a:number,y:number,v:number,w:number,h:number,m:Coating,word:string)=>
    castText(t,'flight',word,w,h,m,south,(x,b,r)=>p(a-x,y+b,v-r),0,m,true)
  const n=fine?20:mid?12:8
  return {...d,block,panel,n}
}
type Skid=ReturnType<typeof setup>

// The separate isolator faces the striped crew approach. Its spring
// circuit breaks both lines before the wet-release plug can lift.
function isolator(d:Skid){
  const {t,block,panel,service,feature,hull,alum,dry,ice,mid,fine,n}=d
  block(rib,-12.153,.097,-3.526,2.899,.194,4.383,.083)
  block(service,-12.163,.738,-3.399,2.598,1.162,3.833,.122)
  block(hull,-12.151,1.338,-3.467,2.713,.228,3.942,.053)
  block(ink,-12.146,.859,-5.296,2.271,.949,.273,.067)
  block(alum,-12.154,.853,-5.419,2.151,.834,.136,.042)
  block(rib,-11.707,.908,-5.489,1.083,.562,.117,.031)
  block(feature,-11.709,1.001,-5.554,.961,.207,.051,.014)
  if(mid)panel(-11.705,1.004,-5.582,.841,.123,ink,'ISOLATE')
  t.pipe(ink,p(-12.765,.831,-5.393),p(-12.765,.831,-5.536),.296,n)
  t.pipe(amber,p(-12.765,.831,-5.527),p(-12.765,.831,-5.567),.248,n)
  t.pipe(safety,p(-12.765,.831,-5.536),p(-12.765,.831,-5.693),.146,n)
  block(safety,-12.742,.847,-5.702,.377,.131,.107,.023)
  for(const x of [-12.694,-11.624]){
    block(rubber,x,1.462,-3.309,.918,.114,3.221,.028)
    block(ice?alum:service,x,1.527,-3.305,.873,.111,3.142,.023)
    if(mid){
      for(let j=0;j<(fine?10:5);j++)
        block(ice?zinc:ink,x,1.592,-4.611+j*(fine?.287:.594),.704,.064,.082,.014)
      for(const z of [-4.797,-1.879]){
        block(rib,x,1.561,z,.293,.117,.133,.028)
        if(fine)t.pipe(zinc,p(x,1.58,z),p(x,1.651,z),.052,7)
      }
    }
  }
  block(service,-10.468,.288,-5.021,.588,.316,.742,.043)
  for(const s of [-1,1]){
    const z=-4.993+s*.2
    t.pipe(s>0?bronze:rubber,p(-11.122,.591,z),p(-9.463,.591,z),.123,n)
    t.pipe(zinc,p(-10.573,.591,z),p(-10.353,.591,z),.164,n)
  }
  if(mid){
    for(const x of [-10.496,-9.848])block(rib,x,.471,-4.984,.163,.413,.757,.043)
    for(const x of [-13.376,-10.947]){
      const z=dry?-4.269:-2.478
      block(ink,x,1.396,z,.187,.203,.713,.031)
      formedTube(t,zinc,[p(x,1.462,z-.218),p(x,1.739,z-.218),
        p(x,1.739,z+.218),p(x,1.462,z+.218)],.049,.086,fine?10:6)
    }
    block(d.light,-11.417,.793,-5.551,.113,.121,.055,.014)
    if(fine)for(const x of [-13.09,-11.186])for(const y of [.527,1.181])
      t.pipe(zinc,p(x,y,-5.472),p(x,y,-5.526),.034,7)
  }
}

// Steel lifting shoes share a spacing with the baggage transporter.
// Keep placards on the longitudinal faces visible from both directions.
function transfer(d:Skid){
  const {block,feature,ice,fine,mid,alum,service,t,dry}=d
  block(basalt,0,.103,-4.972,5.107,.206,9.381,.092)
  for(const s of [-1,1]){
    const x=s*2.197
    block(dry?primer:rib,x,.308,-4.995,.477,.331,9.14,.042)
    block(zinc,x,.483,-4.992,.512,.081,9.139,.027)
    for(const z of [-8.601,-5.123,-1.347]){
      block(ink,s*2.436,.307,z,.116,.217,.836,.034)
      if(mid){
        for(const k of [-1,1])block(feature,s*2.508,.321,z+k*.372,.163,.214,.081,.021)
        block(zinc,s*2.498,.213,z,.138,.056,.669,.016)
      }
    }
    // Concealed power-junction cover on the far end of each runner.
    block(rib,s*2.199,.901,-8.238,.528,.873,2.293,.072)
    const m=s<0?service:alum
    block(m,s*2.227,1.513,-8.076,.543,1.117,2.845,.085)
    block(ink,s*2.49,1.573,-8.063,.111,.878,2.669,.033)
    block(ice?alum:zinc,s*2.283,2.104,-8.057,.714,.112,2.871,.025)
    block(d.light,s*2.571,2.053,-8.071,.078,.079,2.414,.016)
    const text=(word:string,h:number,width:number,height:number,colour:Coating)=>
      castText(t,'flight',word,width,height,colour,s<0?west:X,
        (u,v,r)=>p(s*(2.549+r),h+v,-8.063-s*u),0,colour,true)
    text(s<0?'TUG DC':'U1 EXIT',1.688,2.281,.413,paint)
    if(mid)text(s<0?'SERVICE':'APRON',1.308,1.523,.163,amber)
    if(fine)for(const u of [-1,1])for(const v of [-1,1])
      t.pipe(zinc,p(s*2.514,1.556+v*.312,-8.063+u*1.203),
        p(s*2.576,1.556+v*.312,-8.063+u*1.203),.033,7)
  }
  block(ink,.017,.357,-4.898,4.212,.352,8.842,.094)
  block(alum,.031,.559,-4.91,4.104,.159,8.775,.041)
}

function dryBank(d:Skid){
  const {block,t,n,service,lip,hull,mid,fine}=d
  // Dry heat rejectors. The two finned boxes breathe outboard below
  // the line of the horizontal copper header and the lift shackles.
  for(const s of [-1,1]){
    const x=s*1.078
    block(primer,x,1.031,-4.782,1.857,.967,7.979,.073)
    block(rib,x,1.506,-4.736,1.764,.273,7.941,.048)
    const count=fine?23:mid?13:5
    for(let i=0;i<count;i++){
      const z=-8.417+i*7.36/(count-1)
      block(i%4?lip:hull,x,1.699,z,1.563,.364,mid?.139:.484,.033)
    }
    for(const a of [-1,1]){
      const u=x+a*.608
      t.pipe(bronze,p(u,1.888,-8.609),p(u,1.888,-.788),.108,n)
      if(mid)for(const z of [-8.333,-4.57,-1.241])
        t.pipe(service,p(u,1.888,z-.113),p(u,1.888,z+.113),.153,n)
    }
    if(mid)formedTube(t,bronze,[p(x-.609,1.89,-8.457),p(x-.609,1.89,-8.974),
      p(x+.611,1.89,-8.974),p(x+.611,1.89,-8.456)],.098,.221,n)
  }
}
function brine(d:Skid){
  const {block,hull,alum,service,t,mid,fine}=d
  // Sealed thaw circuit. Insulated flexible joints take up movement
  // between each of the three removable hot-water exchangers.
  for(let i=0;i<3;i++){
    const z=-7.966+i*2.947
    block(rib,0,1.057,z,3.827,.926,2.639,.257)
    block(hull,0,1.719,z,3.657,.938,2.437,.173)
    block(alum,0,2.169,z,3.589,.189,2.253,.074)
    for(const s of [-1,1]){
      block(service,s*1.249,2.239,z,.363,.184,2.287,.054)
      if(mid){
        const x=s*1.908
        block(zinc,x,1.164,z,.289,.216,2.277,.056)
        for(const a of [-1,1])block(ink,x,1.281,z+a*.787,.323,.177,.134,.039)
      }
    }
  }
  for(const x of [-.643,.643]){
    t.pipe(service,p(x,1.617,-8.057),p(x,1.617,-2.065),.194,fine?18:9)
    if(mid)for(const z of [-6.487,-3.535])t.pipe(rib,p(x,1.617,z-.118),p(x,1.617,z+.118),.249,fine?16:8)
  }
}
function rain(d:Skid){
  const {block,t,n,hull,service,mid,fine}=d
  // Two horizontal accumulator vessels with a common pressure pipe.
  // Clamp plates bridge the saddles without burying the rubber foot.
  for(const x of [-.936,.936]){
    block(service,x,.818,-4.89,1.126,.458,7.903,.083)
    t.pipe(hull,p(x,1.487,-8.728),p(x,1.487,-1.192),.709,n)
    for(const z of [-8.181,-4.951,-1.726]){
      t.pipe(rib,p(x,1.487,z-.176),p(x,1.487,z+.176),.734,n)
      if(mid)t.pipe(zinc,p(x,1.487,z-.071),p(x,1.487,z+.071),.768,n)
    }
    for(const z of [-8.796,-1.115]){
      t.pipe(zinc,p(x,1.487,z-.094),p(x,1.487,z+.094),.486,n)
      t.pipe(service,p(x,1.487,z-.18),p(x,1.487,z+.18),.229,n)
    }
    if(fine)for(const z of [-8.183,-4.953,-1.728]){
      block(ink,x,2.237,z,.363,.142,.471,.046)
      for(const a of [-1,1])t.pipe(zinc,p(x+a*.106,2.27,z),p(x+a*.106,2.347,z),.043,7)
    }
  }
  if(mid)formedTube(t,rib,[p(-.936,1.487,-1.204),p(-.936,1.487,-.58),
    p(.936,1.487,-.58),p(.936,1.487,-1.204)],.106,.194,n)
}

export function apronSkid(d:Yard){
  const bank=setup(d)
  isolator(bank)
  transfer(bank)
  if(d.ice)brine(bank)
  else if(d.dry)dryBank(bank)
  else rain(bank)
}
