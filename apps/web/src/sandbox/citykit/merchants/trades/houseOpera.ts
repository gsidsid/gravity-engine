import { metal } from '../../../port/metalwork'
import { type Rig, ahead, bronze, glass, nickel, pair, seal, steel, warm } from './kit'
import { downlight } from './houseWash'

const copper=metal.satin(0xb16e46),patina=metal.satin(0x497369)
const ceramic=metal.grit(0x91472d),canvas=metal.cord(0xa56443)
const iron=metal.carbon(0x413838),glow=metal.optic(0xe49651)

// Riveted cast shoes and exposed I-sections take the awning's weight.
// The face plate stands off the glass, on the centre web alone.
function jamb(b:Rig,x:number,end:boolean){
  const {p,box,bolt,fine,at,t}=b,d=p.depth
  box(steel,x,1.663,d+.093,.043,2.928,.156)
  box(patina,x,1.526,d+.175,end?.112:.093,2.749,.041)
  box(iron,x,.145,d+.12,.206,.239,.329)
  box(copper,x,.313,d+.146,.144,.446,.179)
  box(steel,x,.566,d+.126,.158,.088,.221)
  box(iron,x,2.592,d+.145,.161,.197,.231)
  if(fine){
    t.beam(iron,at(x,.21,d+.269),at(x,.51,d+.192),.046,.053)
    for(const y of [.56,2.611])bolt(x,y,d+(y<1?.2365:.2605),.017)
    box(copper,x,1.613,d+.194,.032,1.961,.014)
  }
}

function bay(b:Rig,x:number,width:number,i:number){
  const {p,box,t,at,rod,fine,bolt}=b,d=p.depth,w=width-.197
  const s=i%2?-1:1
  // Removable fired clay skirt with a green copper coping. A single
  // sliding cover at the low end gives access to the rainwater chute.
  box(iron,x,.228,d+.036,w+.059,.41,.155)
  const v=x+s*(w*.5-.228)
  box(ceramic,x-s*.211,.231,d+.128,w-.458,.273,.103)
  box(patina,x,.418,d+.119,w+.077,.073,.198)
  box(copper,x,.422,d+.216,w+.029,.033,.027)
  box(steel,v,.222,d+.132,.369,.24,.107)
  if(fine){
    box(seal,v,.273,d+.184,.215,.043,.031)
    box(nickel,v,.246,d+.201,.236,.019,.058)
    for(const k of pair)bolt(v+k*.142,.161,d+.1855,.011)
  }

  const z=d+.301
  box(iron,x,2.875,d+.032,w+.143,.518,.106)
  const run=w*.5-.152
  // The end arms are crossed in elevation, with the inboard flat bar
  // behind the outboard one. A single pin takes both eyes at the knee.
  for(const k of pair){
    const a=x+k*run,u=a-k*.516
    box(steel,a,2.859,d+.131,.112,.513,.149)
    box(copper,u,2.854,d+.112,.071,.471,.162)
    t.beam(copper,at(a,2.674,d+.166),at(u,3.038,d+.166),.054,.042)
    t.beam(patina,at(a,3.038,d+.223),at(u,2.674,d+.223),.056,.044)
    const q=(a+u)*.5
    rod(bronze,[q,2.856,d+.141],[q,2.856,d+.273],.047,11)
    if(fine){
      bolt(q,2.856,d+.271,.019)
      for(const y of [2.674,3.038])rod(iron,[a,y,d+.191],[a,y,d+.258],.038,9)
    }
  }
  // A concertina of suncloth packed against a timber roller, with
  // the weighted leading hem brought to rest in the two fork stops.
  t.loft(canvas,[[.056,w*.5-.018,.036,0,0,.027],[.143,w*.5-.023,.046,0,0,-.016],
    [.216,w*.5-.031,.044,0,0,.033],[.312,w*.5-.048,.043,0,0,-.014]],
    at(x,3.049,d),ahead)
  rod(ceramic,[x-w*.5,3.024,z],[x+w*.5,3.024,z],.084,16)
  box(canvas,x,2.961,z+.043,w-.121,.141,.047)
  box(copper,x,2.896,z+.056,w-.084,.041,.058)
  box(seal,x,2.631,d+.092,w-.037,.124,.132)
  box(glow,x,2.611,d+.149,w-1.42,.029,.061)
  if(fine){
    box(patina,x,2.655,d+.147,w-1.371,.028,.098)
    for(const k of pair)box(iron,x+k*(w*.5-.052),3.019,z,.048,.186,.214)
  }
}

function crown(b:Rig){
  const {p,box,rod,bolt,mid:x,span:w,fine}=b,d=p.depth
  box(iron,x,3.144,d+.09,w+.079,.103,.281)
  box(copper,x,3.181,d+.223,w+.121,.047,.068)
  for(const a of [p.left,...p.bays.map(v=>v.r)]){
    box(steel,a,3.043,d+.187,.133,.211,.319)
    box(patina,a,3.017,d+.339,.161,.143,.125)
    rod(copper,[a,3.009,d+.376],[a,3.009,d+.433],.056,13)
    if(fine)bolt(a,3.009,d+.433,.019)
  }
}

function entry(b:Rig,u:number){
  const {p,at,t,box,rod,bolt,fine}=b
  const {depth:d,door:x,entry:e,hand:h}=p
  for(const k of pair){
    const a=x+k*(e*.5-.104)
    box(iron,a,1.343,d-.031,.107,2.637,.316)
    box(copper,a,1.324,d+.116,.076,2.594,.078)
    box(steel,a,.257,d+.099,.136,.423,.233)
    if(fine){
      for(const y of [.563,2.177])box(patina,a,y,d+.133,.121,.119,.092)
      const v=at(a,2.344,d+.141)
      t.beam(steel,v,at(a,2.663,d+.346),.071,.073)
    }
  }
  // A hanging beam and lamps under the ticket machinery's walkway.
  box(ceramic,x,2.872,d+.041,e+.071,.594,.129)
  box(iron,x,2.703,d+.163,e-.038,.143,.456)
  box(patina,x,2.715,d+.387,e+.037,.117,.113)
  box(copper,x,2.843,d+.317,e+.069,.178,.051)
  for(const k of pair){
    const a=x+k*.402
    box(steel,a,2.62,d+.249,.361,.077,.216)
    box(warm,a,2.58,d+.271,.234,.039,.112)
    box(iron,a,2.941,d+.284,.043,.419,.102)
  }
  rod(copper,[x-e*.491,3.106,d+.322],[x+e*.491,3.106,d+.322],.028)
  // The upper advance roller feeds a glazed vertical channel into a
  // waist-height ticket mouth. A copper tray catches the punched stub.
  const first=t.pos.length
  box(iron,u,1.623,d+.051,.614,3.196,.163)
  box(ceramic,u,.477,d+.127,.476,.808,.135)
  box(patina,u,2.456,d+.133,.547,1.329,.143)
  const q=u+.033*h
  box(seal,q,1.931,d+.205,.278,1.412,.135)
  box(glass,q,1.9225,d+.272,.179,1.217,.047)
  for(const k of pair){
    const a=q+k*.157
    box(copper,a,1.908,d+.237,.048,1.433,.142)
    if(fine){
      box(nickel,a,1.874,d+.306,.014,1.248,.017)
      bolt(a,2.259,d+.308)
    }
  }
  rod(iron,[q,2.553,d+.189],[q,2.553,d+.316],.214,18)
  const v=at(q,2.553,d+.312)
  t.band(copper,v,-.029,.064,.184,.128,0,fine?21:11,ahead)
  rod(bronze,[q,2.553,d+.295],[q,2.553,d+.405],.074,12,.051)
  box(patina,u,1.153,d+.177,.618,.406,.25)
  box(copper,u,1.161,d+.299,.535,.279,.101)
  box(seal,u,1.181,d+.344,.413,.113,.043)
  box(glow,u,1.206,d+.365,.306,.022,.019)
  box(iron,u,1.029,d+.337,.502,.059,.203)
  box(bronze,u,1.051,d+.431,.524,.068,.046)
  if(fine){
    for(const k of pair)bolt(u+k*.228,1.185,d+.3495)
    rod(nickel,[u-.151,1.146,d+.379],[u+.151,1.146,d+.379],.019,10)
  }
  box(iron,u,1.401,d+.259,.623,.098,.38)
  box(warm,u,1.347,d+.398,.429,.031,.063)
  downlight(b,first,u,1.339,d+.423,.427)
}

export const opera={jamb,bay,crown,entry}
