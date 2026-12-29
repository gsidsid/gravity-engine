import { formedTube, metal } from '../../port/metalwork'
import { type V, type Coating, Y, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { type Stall, cabinet, register, pair, up, forward, lead, nickel, tin, glass,
  cream, cold, char, gold, porcelain, brick, navy, walnut, reed } from './arcadeKit'
import { bed, catchStock } from './arcadeCatchStock'

const enamel=metal.ceramic(0x789a97),frost=metal.grit(0xa1babd),iceChip=metal.ceramic(0xc6d4d2)
const cobalt=metal.enamel(0x31495c),slate=metal.grit(0x384947),dull=metal.satin(0x5c6965)
const kraft=metal.grit(0xb59c78),wax=metal.grit(0xd1cbba)

// The ice follows the slope of the stainless well. Its three inserts
// lift out individually. A continuous lip opens into the catch drain.
function well(b:Stall){
  const {t,at,detail,rod,box}=b
  const x=-.682
  const top=(m:Coating,u:number,w:number,z0:number,z1:number,high:number,h:number)=>{
    const y=(z:number)=>bed(z)+high-h*.5
    t.loft(m,[[z0,w*.5,h*.5,0,0,y(z0)],[z1,w*.5,h*.5,0,0,y(z1)]],at(u,0,0),forward)
  }
  if(!detail){
    box(lead,x,.893,-.009,3.739,.167,1.873)
    t.loft(dull,[[-.812,1.793,.21,0,0,1.095],[.716,1.793,.038,0,0,.978]],at(x,0,0),forward)
    top(tin,x,3.628,-.747,.748,-.023,.066)
    for(const [u,w] of [[-1.903,.99],[-.724,1.235],[.526,1.103]])
      top(frost,u,w,-.576,.693,0,.045)
    box(nickel,x,.985,.834,3.631,.095,.139)
    box(nickel,x,1.288,-.692,3.593,.267,.099)
    for(const s of pair){
      top(navy,x+1.794*s,.096,-.756,.79,.05,.142)
      rod(dull,[x+s*1.468,.831,-.797],[x+s*1.468,2.119,-.797],.034,14)
      b.beam(tin,[x+s*1.468,2.054,-.806],[x+s*1.468,2.057,.175],.051,.046)
    }
    box(cobalt,x,2.086,.159,3.292,.132,.234)
    return
  }
  for(const u of [-1.374,-.034])top(nickel,u,.091,-.63,.712,.022,.091)
  box(lead,x,.994,.758,3.531,.048,.081)
  for(let i=0;i<21;i++)box(tin,x+(i-10)*.167,1.016,.76,.041,.023,.08)
  box(cold,x,2.015,.176,3.091,.024,.138)
  box(tin,x,2.073,.274,3.262,.037,.044)
  for(const s of pair){
    rod(nickel,[x+s*1.466,1.755,-.799],[x+s*1.466,2.051,-.433],.017,8)
    b.g.lamp(at(x+s*.737,1.976,.18),cold[0],.864,-1)
  }
  // Small ice ridges at the backs of the pans and the edges of the fish.
  for(const [u,v,l,w] of [[-2.254,-.318,.132,.084],[-2.03,-.417,.145,.083],
    [-1.65,-.442,.183,.057],[-2.177,.523,.146,.094],[-1.559,.366,.117,.102],
    [-1.17,-.239,.122,.17],[-.935,-.39,.158,.107],[-.68,-.389,.141,.075],
    [-.264,-.405,.112,.114],[-.221,.366,.069,.166],[-.829,.024,.134,.063],
    [-1.155,.54,.141,.063],[.151,.346,.059,.122],[.529,.516,.19,.091],
    [.879,.41,.103,.149],[.266,-.297,.137,.123],[.809,-.349,.181,.136]]){
    for(let k=0;k<3;k++){
      const seed=u*71+v*93+k*53
      const a=u+Math.sin(seed)*l*.44,d=v+Math.cos(seed)*w*.4
      const size=.036+.023*Math.cos(seed*2.48)
      const ring:V[]=[]
      for(let i=0;i<6;i++){
        const angle=Math.PI*i/3+.3*Math.sin(seed)
        const z=d+w*.59*Math.sin(angle)
        ring.push(at(a+l*.541*Math.cos(angle),bed(z)-.006,z))
      }
      const peak=at(a,bed(d)+size,d)
      for(let i=0;i<6;i++)t.face([ring[i],ring[(i+1)%6],peak],i%3?iceChip:frost,Y)
    }
  }
  for(const [i,u] of [-1.992,-.614,.548].entries()){
    const v=.866
    box(tin,u,.99,v,.051,.202,.081)
    b.plate(char,u,.937,v+.052,.267,.131,.044,.008)
    b.plate(slate,u,.937,v+.075,.246,.115,.014,.004)
    castText(t,b.m.theme,['14.50','8.90','6.20'][i],.18,.042,porcelain,Z,
      (a,h,d)=>at(u+a,.946+h,v+.085+d),.005,nickel)
    box(i===2?gold:brick,u,.899,v+.083,.144,.006,.006)
  }
}

// Side sink with a deep open basin, slatted drainboard, spray head
// and an under-counter heat exchanger. The deck surface stays dry.
function sink(b:Stall){
  const {t,box,at,rod,detail,field}=b
  const x=-3.632
  cabinet(b,x,.029,1.902,.851,1.791,field,tin)
  if(!detail){
    box(lead,x,.861,.061,1.72,.047,1.45)
    for(const s of pair){
      box(nickel,x,.945,.044+s*.577,1.651,.193,.116)
      box(tin,x+.756*s,.944,.049,.172,.189,1.091)
    }
    box(nickel,x+.484,.954,.045,.463,.174,1.077)
    rod(nickel,[x-.23,.834,-.663],[x-.23,1.586,-.663],.028,14)
    box(cobalt,x,.47,.8925,1.451,.509,.08)
    return
  }
  t.band(tin,at(x-.243,.871,.213),.005,.019,.088,.012,0,14,up)
  for(let i=0;i<7;i++)box(dull,x+.306+.053*i,1.043,.057,.021,.011,.982)
  formedTube(t,nickel,[at(x-.23,1.556,-.663),at(x-.23,1.759,-.66),
    at(x-.23,1.73,-.12),at(x-.23,1.521,-.097)],.026,.148,9)
  rod(lead,[x-.23,1.414,-.089],[x-.23,1.609,-.106],.047,12,.037)
  rod(tin,[x-.23,1.388,-.083],[x-.23,1.444,-.096],.057,12,.049)
  rod(tin,[x-.309,.943,-.664],[x-.144,.943,-.664],.039,10)
  b.beam(field,[x-.304,.935,-.664],[x-.418,1.056,-.619],.036)
  box(lead,x+.133,.462,.937,.791,.353,.032)
  for(let j=0;j<5;j++)box(nickel,x+.137,.329+j*.066,.953,.732,.034,.032)
  b.plate(lead,x-.494,.537,.932,.275,.158,.027,.018)
  b.plate(glass,x-.486,.539,.947,.231,.114,.014,.008)
  castText(t,b.m.theme,'2 C',.141,.059,cold,Z,(u,y,d)=>at(x-.49+u,.54+y,.957+d),.005)
  for(const s of pair)box(nickel,x+s*.685,.472,.938,.021,.41,.025)
}

function balance(b:Stall){
  const {t,at,box,rod,field,detail}=b
  const x=1.988
  if(!detail){
    box(lead,x,1.019,.134,.821,.129,.812)
    box(field,x,1.146,.052,.507,.213,.474)
    rod(nickel,[x,1.157,-.099],[x,1.607,-.099],.043,12)
    rod(field,[x,1.594,-.191],[x,1.594,-.012],.216,32)
    t.turn(dull,at(x,1.229,.33),[[0,0],[0,.092],[.132,.282],[.157,.282],
      [.157,.268],[.128,.263],[.018,.084],[.018,0]],14,up)
    return
  }
  t.band(nickel,at(x,1.594,-.02),-.008,.034,.217,.187,.003,19,forward)
  rod(porcelain,[x,1.594,-.018],[x,1.594,.008],.19,20)
  for(let j=0;j<=14;j++){
    const angle=4.431*j/14-.635,u=Math.cos(angle),v=Math.sin(angle),a=j%2?.159:.145
    b.beam(char,[x+u*a,1.594+v*a,.009],[x+u*.176,1.594+v*.176,.01],.007,.007)
  }
  b.beam(brick,[x+.024,1.563,.013],[x-.098,1.726,.009],.009,.013)
  rod(nickel,[x,1.594,.004],[x,1.594,.026],.021,11)
  castText(t,b.m.theme,'KG',.084,.031,char,Z,(u,y,d)=>at(x+u,1.507+y,.011+d),.005)
  t.band(nickel,at(x,1.229,.33),.132,.161,.288,.273,.003,22,up)
  for(let i=0;i<9;i++){
    const a=.205+i*.339,c=Math.cos(a),s=Math.sin(a)
    rod(nickel,[x+c*.097,1.237,.33+s*.097],[x+c*.28,1.372,.33+s*.28],.007,6)
  }
  box(lead,x,1.148,.292,.319,.107,.051)
  box(cream,x-.075,1.166,.32,.098,.014,.008)
}

// Wrapping rail and signed pickup shelf. Leave the entire forward
// right section beside the register free for the customer.
function wrapping(b:Stall){
  const {t,at,box,rod,detail}=b
  const x=3.328
  if(!detail){
    for(const k of pair)box(lead,x+.523*k,1.151,-.375,.057,.409,.31)
    rod(tin,[x-.612,1.242,-.374],[x+.597,1.242,-.374],.026,12)
    rod(kraft,[x-.457,1.242,-.374],[x+.453,1.242,-.374],.127,21)
    box(walnut,x,1.057,-.224,1.119,.154,.246)
    return
  }
  t.band(wax,at(x,1.242,-.374),-.319,.088,.135,.116,0,16)
  b.beam(wax,[x-.11,1.27,-.255],[x-.106,1.104,-.073],.012,.368)
  box(tin,x,1.114,-.093,1.164,.049,.045)
  box(lead,x+.619,1.069,-.216,.183,.153,.253)
  b.plate(nickel,x+.626,1.087,-.089,.129,.039,.036,.005)
  box(reed,x+.658,1.128,-.209,.107,.059,.15,.012)
}

export function landed(b:Stall){
  sink(b)
  cabinet(b,-.682,.019,3.807,.844,2.128,navy,tin)
  cabinet(b,2.933,.036,3.242,.993,1.928,b.field,enamel)
  well(b)
  catchStock(b)
  balance(b)
  wrapping(b)
  register(b,4.189,.991,.659)
}
