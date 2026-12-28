import { metal } from '../../port/metalwork'
import { binNumber } from './dropAccess'
import { type Drop,iron,boot,lead,steel,peg,cord,nickel,live,amber,off,pair } from './dropGear'

const slate=metal.enamel(0x173337),terracotta=metal.grit(0x86442e),silt=metal.grit(0xa8986c)

// Each wing is independently replaceable. Letter and parcel doors use
// separate jambs, gaskets, hinge pins and electrically interlocked dogs.
function hatch(d:Drop,x:number,y:number,w:number,h:number,type:number,id:number){
  const {box,mid,fine,knob,pin,trim,casework,field,dry,frost,hinge}=d
  const hand=x<0?-1:1
  const z=type===2?.392:type===1?.418:.37
  const face=dry?(type===2?silt:terracotta):frost?(type===1?trim:casework):type===0?slate:field
  box(iron,x,y,.274,w,h,.117,.015)
  box(boot,x,y,.331,w-.021,h-.021,.047)
  box(face,x,y,(z+.346)*.5,w-.061,h-.069,z-.346,fine?.008:0)
  const post=x+hand*(w*.5-.061)
  const edge=x-hand*(w*.5-.126)
  box(casework,edge,y,z,.12,h-.123,.027)
  box(boot,edge,y+.033,z+.009,.089,.133,.024)
  box(steel,edge,y+.069,z+.023,.073,.038,.042)
  box(type===1?amber:type===2?off:live,edge,y-.079,z+.014,.046,.015,.018)
  if(!mid)return
  binNumber(d,id,x,y,z,w,h,type)
  for(const s of pair){
    hinge(post,y+s*(h*.5-.113),z-.007,.088,.016)
    pin(edge,y+s*(h*.5-.082),z+.0135,.008)
  }
  if(!fine)return
  const tab=x+hand*.041
  box(dry?lead:boot,tab,y-.021,z,.138,.079,.022)
  knob(trim,tab,y-.019,z+.008,.021,.014)
  if(type===2)box(boot,tab,y-.019,z+.021,.005,.026,.005)
  else box(type?amber:live,tab,y-.02,z+.019,.027,.007,.011)
}

function mail(d:Drop){
  const {box,fine,mid,field,trim,t,pin,n,frost,dry}=d
  const x=-.951
  box(iron,x,1.278,.242,.747,.419,.157)
  box(field,x,1.376,.349,.71,.166,.123)
  box(field,x,1.156,.347,.696,.11,.169)
  box(boot,x,1.257,.319,.656,.152,.05)
  for(const s of pair){
    box(trim,x+s*.319,1.261,.382,.057,.194,.162)
    if(fine)pin(x+s*.319,1.228,.463,.009)
  }
  // A sprung rain flap rides ahead of a bank of return bristles.
  box(boot,x,1.252,.355,.56,.107,.064)
  t.pipe(steel,[x-.31,1.311,.409],[x+.317,1.311,.409],.03,n)
  box(dry?nickel:frost?trim:steel,x,1.279,.408,.552,.079,.029)
  box(iron,x,1.377,.422,.769,.062,.233,.011)
  box(trim,x,1.348,.515,.73,.029,.042)
  box(d.ink,x,1.345,.46,.448,.017,.055)
  box(trim,x,1.191,.405,.551,.041,.124)
  if(mid){
    for(let j=0;j<11;j++)box(j===7?boot:cord,x+(j-5)*.044,1.236,.382,.026,.066,.03)
    const w=dry?.211:.153
    for(const s of pair)box(s===1?live:steel,x+s*w,1.151,.431,.039,.013,.013)
  }
  box(caseBrush,x,1.03,.247,.642,.143,.108)
  if(fine){
    for(let j=0;j<9;j++)
      box(j%2?steel:lead,x+(j-4)*.063,1.033,.292,.038,.084,.041)
  }
}
const caseBrush=metal.satin(0x625b4b)

// Floor pedestal differs from suspended lockers. The cold installation
// hangs both insulated cassettes clear of compacted snow. The dust
// installation stands on two outboard brick-coloured plinths.
function wing(d:Drop,s:number){
  const {frost,dry,box,t,mid,fine,casework,trim,field,knob,tube,pin}=d
  const x=s*.934
  const top=frost?(s<0?1.998:2.132):dry?(s<0?1.586:1.794):s<0?2.261:1.767
  const low=frost?.361:dry?.246:.196
  const h=top-low,y=(low+top)*.5
  box(casework,x,y,-.094,.796,h,.657,.027)
  box(iron,x,y,-.426,.713,h-.132,.037)
  box(frost?field:dry?lead:slate,x,y,-.447,.652,h-.225,.044)
  box(boot,x,low+.373,-.474,.489,.307,.037)
  box(trim,x,low+.373,-.494,.442,.256,.031)
  if(mid){
    for(const a of pair){
      pin(x+a*.186,low+.299,-.5095)
      pin(x+a*.186,low+.451,-.5095)
    }
    for(let j=0;j<4;j++)box(iron,x,y+.142+j*.059,-.473,.431,.027,.028)
  }
  box(lead,x,low+.023,-.047,.822,.088,.741)
  box(trim,x,top+.022,-.025,.836,.082,.811,.014)
  box(iron,x,top+.063,.323,.811,.057,.171)
  if(frost){
    for(const a of pair){
      const k=.624*a
      box(iron,s*.532,y+k*.53,-.041,.143,.218,.347)
      box(trim,s*.533,y+k*.53,.093,.123,.166,.196)
    }
    box(lead,x,low-.028,-.236,.643,.107,.227)
    box(field,x,low-.045,.097,.663,.082,.281)
    if(mid)for(let i=0;i<7;i++)box(steel,x+(i-3)*.072,low-.093,.105,.028,.113,.165)
    // A heated return line runs up the back of each cabinet.
    const u=x+s*.316
    tube(lead,[[u,low+.147,-.412],[u,low+.147,-.53],[u,top-.135,-.53],[u,top-.135,-.417]],.027,.037)
    for(const j of [low+.331,top-.323])box(trim,u,j,-.49,.088,.057,.153)
  }else{
    box(boot,x,low*.5,-.069,.619,low,.614)
    box(dry?terracotta:field,x,low*.5+.026,.097,.734,low-.023,.414,.013)
    box(iron,s*.524,low+.127,-.086,.14,.112,.409)
    box(lead,s*.516,top-.157,-.121,.147,.157,.418)
    if(dry){
      const u=x+s*.414
      for(let j=0;j<4;j++)box(j===2?metalBand:lead,u,.483+j*.295,-.13,.055,.241,.429)
      if(fine)for(const a of pair)pin(x+s*.293,.14+a*.051,.304)
    }else{
      const u=x+s*.373
      t.pipe(nickel,[u,.204,.263],[u,top+.056,.263],.041,mid?12:7)
      for(const k of [low+.231,top-.152])box(iron,u,k,.225,.103,.076,.161)
      if(mid)for(const a of pair)knob(peg,x+.262*a,.107,.293,.023,.023)
    }
  }
}
const metalBand=metal.grit(0x74482f)

export function wings(d:Drop){
  const {frost,dry,box,trim,casework,hinge,mid,t,field}=d
  wing(d,-1)
  wing(d,1)
  mail(d)
  hatch(d,-.94,frost?.671:dry?.618:.591,.726,frost?.478:dry?.58:.651,1,frost?2:1)
  if(dry){
    // The left cap overhangs the smaller letter bank. The east side
    // receives a strapped medium parcel, then two shallow satchels.
    hatch(d,.929,.629,.743,.647,1,4)
    hatch(d,.942,1.157,.725,.333,0,3)
    hatch(d,.936,1.535,.731,.351,2,2)
    box(field,-.949,1.502,.221,.718,.081,.281)
  }else if(frost){
    hatch(d,-.935,1.721,.742,.402,0,1)
    for(const s of pair){
      const x=.933+s*.18
      hatch(d,x,.68,.344,.494,s>0?0:1,s>0?7:6)
      hatch(d,x,1.191,.343,.466,s>0?2:0,s>0?5:4)
    }
    hatch(d,.935,1.761,.726,.588,1,3)
    for(const s of pair)box(trim,s*.941,1.968-(s>0?1.572:0),.217,.659,.041,.236)
  }else{
    // Tall letter tower beside two full-height individually hinged bins.
    hatch(d,.933,.64,.732,.742,0,3)
    hatch(d,.939,1.358,.737,.644,1,2)
    box(trim,-.951,1.785,.23,.718,.574,.073)
    box(casework,-.954,1.816,.272,.628,.427,.057)
    box(iron,-.951,1.823,.297,.549,.307,.028)
    if(mid){
      for(let j=0;j<6;j++)box(steel,-.955,1.72+.041*j,.308,.481,.017,.023)
      for(const s of pair)hinge(-1.243,1.821+s*.128,.313,.083,.014)
    }
    t.pipe(boot,[-1.213,2.152,.248],[-.679,2.152,.248],.038,mid?11:6)
    box(field,-.95,2.155,.211,.708,.123,.141)
  }
}
