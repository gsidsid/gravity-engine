import { metal } from '../../../port/metalwork'
import { type Rig, gun, nickel, pair, seal, steel, warm } from './kit'
import { downlight } from './houseWash'
import { ivory, linenLamp, saffron, smoke } from './listeningLight'

const oxblood=metal.enamel(0x933918),ply=metal.grit(0x915d3f)
const cast=metal.satin(0x66534a),olive=metal.enamel(0x46534c)

// Open casework channel with a broad rubber stop, clamped to the web
// of the steel mullion. The padding is at the height of a rolling case.
function jamb(b:Rig,x:number,end:boolean){
  const {box,p,fine}=b,d=p.depth,w=end?.128:.099
  box(cast,x,1.526,d+.061,w,2.927,.148)
  box(smoke,x,1.47,d+.138,w*.52,2.437,.039)
  box(steel,x,.239,d+.095,.179,.442,.201)
  box(seal,x,.531,d+.147,.134,.372,.132)
  box(saffron,x,.706,d+.176,.151,.066,.134)
  box(cast,x,2.849,d+.111,.16,.547,.221)
  if(fine){
    box(oxblood,x,.224,d+.191,.119,.243,.03)
    b.bolt(x,.135,d+.206)
    b.bolt(x,2.713,d+.2215,.019)
  }
}

// Low skirting is folded over the wheel stop. Two angled floods sit
// in different yokes on a truss exposed under the suspended name board.
function bay(b:Rig,x:number,width:number,i:number){
  const {box,rod,p,bolt,fine}=b,d=p.depth,w=width-.222
  box(olive,x,.24,d+.034,w+.047,.373,.134)
  box(nickel,x,.376,d+.123,w+.029,.087,.137)
  box(seal,x,.381,d+.191,w-.113,.057,.049)
  const s=(i+p.scheme)%2?-1:1,v=x+s*(w*.5-.258)
  box(cast,v,.197,d+.102,.392,.154,.106)
  box(smoke,v,.212,d+.155,.244,.063,.023)
  if(fine){
    box(steel,v,.181,d+.171,.259,.023,.062)
    box(ply,x,.433,d+.067,w+.117,.043,.259)
    for(const k of pair)bolt(v+k*.159,.154,d+.155,.011)
  }

  box(smoke,x,2.861,d+.042,w+.054,.564,.113)
  for(const k of pair)rod(steel,[x-w*.5-.06,2.883+k*.167,d+.191],
    [x+w*.5+.06,2.883+k*.167,d+.191],.039,10)
  const n=2*Math.max(2,Math.round(w/.968)),r=w/n
  for(let j=0;j<n;j++){
    const a=x-w*.5+j*r,f=j%2?-1:1
    rod(cast,[a,2.883+f*.157,d+.169],[a+r,2.883-f*.157,d+.169],.022,7)
  }
  for(const k of pair){
    const u=x+k*w*.29,lean=.052*k*s
    box(oxblood,u,2.935,d+.185,.137,.301,.192)
    box(cast,u,2.785,d+.26,.286,.072,.116)
    for(const l of pair)box(nickel,u+.119*l,2.719,d+.281,.034,.182,.108)
    rod(gun,[u,2.778,d+.299],[u+lean,2.617,d+.368],.088,13,.12)
    rod(linenLamp,[u+lean*.93,2.628,d+.361],[u+lean,2.607,d+.372],.093,13)
    if(fine){
      bolt(u,2.968,d+.281,.018)
      box(saffron,u,3.031,d+.274,.071,.023,.024)
    }
  }
}

function crown(b:Rig){
  const {box,p,mid:x,span:w}=b,d=p.depth
  box(oxblood,x,3.128,d+.091,w+.074,.113,.287)
  box(steel,x,3.173,d+.224,w+.119,.058,.079)
}

function entry(b:Rig,u:number){
  const {p,t,box,rod,plate,fine}=b
  const {door:x,depth:d,entry:e,hand:h}=p
  // Retracted freight shutter with a captive spring motor. The gate
  // is wide enough for the case stack without crossing the chain pocket.
  box(olive,x,2.806,d+.019,e+.032,.683,.191)
  rod(gun,[x-e*.47,2.815,d+.187],[x+e*.47,2.815,d+.187],.176,15)
  box(steel,x,2.608,d+.212,e-.138,.103,.223)
  box(saffron,x,2.564,d+.309,e-.21,.067,.112)
  for(const s of pair){
    const a=x+s*(e*.5-.081)
    box(gun,a,1.325,d-.093,.092,2.597,.466)
    box(steel,a,1.361,d+.142,.066,2.649,.073)
    box(seal,a,.558,d+.152,.118,.601,.153)
    box(oxblood,a,.862,d+.176,.135,.093,.145)
    plate(cast,a,2.821,d+.186,.151,.489,.406,.03)
    if(fine){
      b.bolt(a,2.673,d+.389,.016)
      b.bolt(a,2.973,d+.389,.016)
    }
  }

  // The service return has a full-height case guard, a guarded call
  // switch and the two pin connectors used for outdoor line testing.
  const first=t.pos.length
  box(olive,u,1.583,d+.062,.66,3.118,.161)
  box(cast,u-h*.241,1.683,d+.144,.091,2.809,.118)
  box(ply,u,.468,d+.147,.472,.622,.067)
  for(const s of pair)box(steel,u,.453+s*.207,d+.17,.534,.051,.119)
  const v=u+h*.047
  plate(steel,v,1.375,d+.146,.452,.749,.167,.035)
  plate(smoke,v,1.524,d+.227,.362,.281,.059,.017)
  rod(saffron,[v,1.526,d+.251],[v,1.526,d+.303],.091,14)
  rod(gun,[v,1.526,d+.295],[v,1.526,d+.33],.063,12)
  box(warm,v,1.289,d+.231,.111,.023,.027)
  for(const s of pair){
    const a=v+.09*s
    rod(s===1?oxblood:ivory,[a,1.151,d+.216],[a,1.151,d+.288],.063,12)
    rod(seal,[a,1.151,d+.278],[a,1.151,d+.303],.043,10)
    if(fine)for(const k of pair)rod(nickel,[a+.016*k,1.151,d+.297],[a+.016*k,1.151,d+.311],.008,6)
  }
  box(oxblood,v,1.831,d+.24,.528,.118,.387)
  box(linenLamp,v,1.768,d+.363,.342,.033,.076)
  downlight(b,first,v,1.749,d+.398,.339)
}

export const adarFront={jamb,bay,crown,entry}
