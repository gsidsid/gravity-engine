import { metal } from '../../port/metalwork'
import { cityPost } from '../merchants/postal'
import { type Hall,lock,steel,seal,label } from './postCase'

const glass=metal.glass(0x14282d),brass=metal.turned(0xb69152)
const sand=metal.grit(0xd5c395),night=metal.enamel(0x213639)
const green=metal.optic(0x78c29d),gold=metal.optic(0xebaa46)
const bars=[-1,1]

// Routing key for the cut-off times. Destination is spelt out only at
// the dispatch board. The short route codes also fit the cassette lids.
function cities(h:Hall){
  return h.ice ? ['RANGE','COPPER'] : h.dry ? ['FROST','RANGE'] : ['COPPER','FROST']
}

function mechanical(h:Hall){
  const {t,box,front,text,casework,field,trim,fine,ink}=h
  // The copper office hangs separate destination slates from a keyway.
  // The brass gates and three wheels let the operator change each time
  // independently, without removing the destination or its route tab.
  box(lock,15.691,2.908,37.304,5.336,.146,.281,.021)
  box(steel,15.689,2.923,37.452,5.117,.064,.043)
  for(const [j,s] of bars.entries()){
    const x=15.68+s*1.293
    for(const a of bars){
      const u=x+a*.932
      box(casework,u,2.412,37.318,.16,1.093,.214,.034)
      box(brass,u,2.798,37.442,.211,.248,.097,.034)
      if(fine)t.pipe(trim,[u,2.806,37.483],[u,2.806,37.507],.052,9)
    }
    box(field,x,2.157,37.433,2.462,1.081,.137,.041)
    box(sand,x,2.452,37.494,2.367,.406,.076,.031)
    box(lock,x-.007,1.992,37.512,2.308,.429,.079,.016)
    const row=j?'1930':'0640'
    text(cities(h)[j],x-.113,2.456,37.536,1.817,.219,night)
    front(brass,x+.965,2.458,37.555,.094,.316)
    for(let k=0;k<4;k++){
      const u=x-.779+k*.312+(k>=2?.079:0)
      box(casework,u,2.002,37.559,.271,.327,.069,.018)
      if(fine){
        text(row[k],u,2.003,37.597,.192,.23,label)
        for(const a of bars)t.pipe(steel,[u+a*.118,2.002,37.584],[u+a*.118,2.002,37.603],.019,8)
      }
    }
    if(fine){
      for(const a of bars)front(label,x-.272,2.003+.047*a,37.573,.033,.038)
      for(let k=0;k<3;k++){
        const u=x+.629+k*.179
        t.pipe(brass,[u,2.012,37.541],[u,2.012,37.573],.066,14)
        t.pipe(k===j?ink:seal,[u,2.012,37.566],[u,2.012,37.588],.049,14)
      }
    }
  }
}

function cold(h:Hall){
  const {box,front,text,casework,field,trim,ink,fine}=h
  // A white ceramic return, insulated around the edge. Two individual
  // vacuum fluorescent cassettes slide sideways out of this frame.
  box(trim,15.677,2.284,37.35,5.152,1.499,.332,.088)
  box(field,15.667,2.281,37.501,4.994,1.367,.143,.044)
  box(casework,13.636,2.279,37.569,.816,1.294,.136,.034)
  box(glass,13.642,2.274,37.621,.717,1.211,.094,.023)
  cityPost(h.g,h.theme,h.level,13.644,2.454,37.668,.631,.461,'seal')
  for(const [j,s] of bars.entries()){
    const y=2.281-s*.319
    box(seal,16.089,y,37.588,4.007,.581,.122,.024)
    box(glass,15.987,y,37.636,3.726,.496,.058,.019)
    text(cities(h)[j],15.041,y,37.671,1.618,.239,j?label:ink)
    front(j?gold:green,17.972,y,37.668,.068,.297)
    if(!fine)continue
    const code=j?'2110':'0520'
    for(let q=0;q<4;q++){
      const x=16.483+.307*q+(q>1?.113:0)
      box(field,x,y,37.669,.269,.411,.018)
      text(code[q],x,y+.009,37.682,.216,.263,ink)
    }
    for(const a of bars)front(ink,17.002,y+a*.068,37.685,.034,.041)
    for(let k=0;k<7;k++)front(j===0&&k<5?ink:casework,14.389+k*.215,y-.205,37.682,.175,.014)
  }
  if(fine)for(let i=0;i<9;i++){
    box(i===1||i===4?ink:steel,13.386+i*.062,1.953,37.672,i===1?.036:.021,.173,.014)
  }
}

function network(h:Hall){
  const {box,t,text,front,field,trim,fine,ink}=h
  box(lock,15.677,2.262,37.314,5.204,1.419,.252,.058)
  box(field,15.67,2.257,37.457,5.035,1.236,.103,.035)
  for(const a of bars){
    box(trim,15.678,2.262+.674*a,37.451,5.069,.062,.142,.019)
    box(steel,15.684+a*2.548,2.269,37.437,.069,1.291,.105)
  }
  // An enamel sorting diagram. Two destinations share the same port
  // rail before the consignments split. Each active stop is a brass pin.
  const trunk=(a:number,b:number,x:number,y:number)=>{
    t.beam(label,[a,b,37.511],[x,y,37.511],.047,.033)
  }
  const pin=(x:number,y:number,active:boolean)=>{
    t.pipe(trim,[x,y,37.497],[x,y,37.549],active?.091:.072,fine?16:8)
    t.pipe(active?ink:field,[x,y,37.542],[x,y,37.566],active?.061:.04,fine?16:8)
  }
  trunk(13.509,2.273,14.341,2.273)
  pin(13.504,2.273,true)
  pin(14.372,2.273,true)
  for(const [j,s] of bars.entries()){
    const y=2.273-s*.294
    trunk(14.422,2.273-s*.036,14.756,y+s*.009)
    trunk(14.797,y,15.577,y)
    pin(14.772,y,false)
    pin(14.997,y,j===0)
    pin(15.585,y,false)
    text(cities(h)[j],16.383,y,37.515,1.132,.157,label)
    box(night,17.505,y,37.509,.935,.349,.067,.023)
    text(j?'1845':'0710',17.496,y,37.547,.796,.183,ink)
    if(fine)for(let k=0;k<5;k++)front(k===j?ink:trim,15.919+.141*k,y-.158,37.519,.1,.019)
  }
  if(fine)for(const a of bars)for(const s of bars)
    t.pipe(steel,[15.677+a*2.431,2.262+s*.548,37.496],[15.677+a*2.431,2.262+s*.548,37.534],.024,8)
}

export function dispatchBoard(h:Hall){
  if(h.dry)mechanical(h)
  else if(h.ice)cold(h)
  else network(h)
}
