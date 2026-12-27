/** Parked light trailers. The service gear shares the wheel and foot
 * template. Loads enter the chassis through separate mast and jack shoes. */
import {type V,add} from '../../../vessel/geometry.ts'
import {type Stock,signs,front,across,upright,gasket,line} from '../stock.ts'
import {
  aft,bearing,bezel,bolt,braid,bronzePatina,chevrons,clip,cubic,hinge,iron,
  number,pinhead,scuff,side,slip,spot,stamp,table,tag,vents,zinc,
} from '../precision.ts'
import {bitumen,bleed,bluing,patch,rust,salt} from '../aging.ts'

export function jackLeg(a:Stock,s:number) {
  const {g,m,fine,cut}=a,x=1.013*s,n=a.facets
  // Each levelling foot tips on the bottom ball, with the folded screw
  // handle and locking nut above the sliding extension.
  const pivot:V=[.425*s,.284,-.373],shoe:V=[x,0,-.754]
  g.beam(m.inlay,pivot,[.758*s,.256,-.589],.161,.165,cut*.57)
  g.band(iron,pivot,-.108,.107,.114,0,.009,n,upright)
  g.band(zinc,shoe,.057,.106,.127,0,.009,n,upright)
  g.band(m.trim,shoe,.293,.351,.083,.039,.006,8,upright)
  g.pipe(slip,[x-.103,.373,-.754],[x+.107,.373,-.754],.018,8)
  g.pipe(bitumen,[x+.085*s,.366,-.754],[x+.085*s,.488,-.754],.026,8)
  if(!fine)return
  bolt(a,add(pivot,[0,.107,0]),table,.057)
  g.band(bluing,shoe,.132,.169,.104,.063,.003,8,upright)
  for(const j of signs)g.box(m.accent,[.653*s+j*.023,.262,-.522+j*.032],[.071,.146,.063],.009)
}

function switchgear(a:Stock){
  const {g,fine,m,frost,dust,cut}=a
  // The filter drawer pulls out behind the axle. Heat exchangers sit
  // above the wheel crowns, beneath the steel fenders.
  for(const s of signs){
    const b=side(s)
    g.box(iron,[.561*s,.553,.237],[.316,.089,.589],cut*.61)
    g.box(m.frame,[.531*s,.668,-.291],[.236,.502,.511],cut)
    const q:V=[.672*s,.666,-.293]
    bezel(a,q,b,.434,.397,.047,.057,.026,iron,frost?m.panel:dust?m.tread:m.inlay)
    for(const j of signs)g.beam(iron,[.441*s,.432,.236+.233*j],[.693*s,.554,.238+.211*j],.067,.056,cut*.48)
    if(frost) {
      g.box(m.panel,[.506*s,.794,.23],[.278,.376,.507],cut)
      g.box(m.inlay,[.517*s,.969,.213],[.312,.091,.523],cut*.53)
      g.box(iron,[.529*s,.801,.484],[.133,.148,.046],cut*.42)
    }else if(dust){
      line(a,m.trim,[[.427*s,.819,-.447],[.612*s,1.116,-.31],[.655*s,1.117,.376],[.649*s,.542,.411]],.04,.107)
      g.box(iron,[.556*s,.723,.221],[.202,.204,.353],cut*.63)
    }else{
      g.box(m.panel,[.483*s,.742,.136],[.191,.291,.331],cut)
      g.box(iron,[.502*s,.918,.139],[.193,.107,.387],cut*.58)
    }
    if(!fine)continue
    vents(a,spot(q,b,.019,.043,.003),b,.269,.164,4,m.trim)
    tag(a,spot(q,b,.014,-.104,-.00796),b,.231,'isolation')
    bleed(a,spot(q,b,-.099,.076,-.01196),b,.071,.144,m.inlay,frost?salt:rust)
    for(const j of signs)bolt(a,spot(q,b,.164*j,.143,-.01196),b,.014)
    if(frost){
      g.box(m.accent,[.533*s,.807,.514],[.067,.066,.043],.008)
      stamp(a,m.trim,[.67*s,.794,.21],b,clip(.391,.219,.021),.058,.012)
      patch(a,[.67*s,.791,.218],b,.232,.134,m.inlay)
    }else if(dust){
      for(let k=-2;k<=2;k++)g.box(k===2?rust:scuff,[.653*s,.727+k*.037,.223],[.112,.017,.302],.004)
    }else{
      hinge(a,[.5785*s,.738,.174],b,.173)
      for(const z of [.022,.221])pinhead(a,[.502*s,.9715,z],table,.024)
    }
  }
  const rear:V=[0,.716,-.613]
  bezel(a,rear,aft,.748,.366,.057,.139,.029,m.frame,m.inlay)
  g.box(iron,[0,.383,.631],[.929,.102,.124],cut*.6)
  g.beam(iron,[0,.357,.511],[0,.296,.732],.093,.127,cut*.46)
  g.band(m.trim,[0,.294,.804],-.044,.044,.106,.051,.008,a.facets,upright)
  if(!fine)return
  vents(a,[.116,.703,-.624],aft,.341,.217,5,iron)
  patch(a,[-.211,.702,-.59966],aft,.179,.134,m.trim)
  for(const s of signs) {
    chevrons(a,[.287*s,.389,.699],front,.265,.06,5,m.accent)
    bolt(a,[.431*s,.385,.693],front,.022)
    g.box(m.frame,[.301*s,.519,-.585],[.148,.227,.124],.013)
    bolt(a,[.301*s,.485,-.647],aft,.034)
  }
  for(let i=0;i<3;i++){
    const p:V=[-.282+.061*i,.63,.588]
    g.band(iron,p,-.013,.014,.026,0,.004,10,front)
    g.band(i===1?m.signal:m.accent,p,.011,.022,.017,0,.003,10,front)
  }
}

function hoist(a:Stock){
  const {g,m,fine,cut}=a
  const drum:V=[-.245,1.453,0],sheave:V=[-.242,3.191,-.058]
  // The return cable runs over the head sheave to the lower slide.
  g.band(iron,drum,-.066,.179,.121,0,.011,a.facets,across)
  g.band(m.inlay,drum,.115,.259,.194,0,.009,a.facets,across)
  g.band(zinc,drum,-.042,-.004,.181,.086,.008,a.facets,across)
  g.band(iron,sheave,-.041,.149,.118,0,.011,a.facets,across)
  g.pipe(gasket,[-.233,1.451,-.14],[-.233,3.196,-.164],.017,8)
  g.pipe(zinc,[-.232,3.211,.041],[-.191,2.33,.074],.016,8)
  g.box(m.inlay,[0,2.334,0],[.422,.123,.233],cut*.44)
  g.box(iron,[.224,1.236,-.151],[.316,.173,.203],cut)
  g.beam(m.panel,[.315,1.032,-.21],[.127,1.833,-.027],.064,.071,cut*.6)
  if(!fine)return
  for(let j=0;j<6;j++){
    const x=.014+.018*j
    g.band(j===3?bluing:gasket,drum,x,x+.014,.146,.101,.004,12,across)
  }
  bearing(a,[-.309,1.453,0],side(-1),.109,m.trim)
  bearing(a,[-.283,3.191,-.058],side(-1),.071,m.trim)
  for(const s of signs){
    bolt(a,[.133*s,2.336,.1165],front,.032)
    bolt(a,[.148*s,3.234,.1435],front,.027)
  }
  chevrons(a,[0,3.24,.148],front,.213,.067,4)
  braid(a,cubic([.443,1.443,-.043],[.549,1.232,-.19],[.317,1.153,-.382],[.152,.949,-.289]),.026,gasket)
}

function deicer(a:Stock){
  const {g,m,fine,cut}=a
  g.loft(m.inlay,[[1.012,.346,.362,.098],[1.372,.291,.292,.073],[1.463,.246,.237,.049]],[0,0,0],upright)
  g.loft(m.frame,[[2.129,.221,.222,.047],[2.244,.213,.214,.047]],[0,0,0],upright)
  for(const s of signs) {
    line(a,m.trim,[[.24*s,1.173,-.033],[.312*s,1.489,-.057],[.201*s,2.633,-.102],[.142*s,2.83,-.051]],.031,.097)
    g.beam(iron,[.299*s,1.499,-.036],[.363*s,.948,-.276],.097,.093,cut*.6)
    if(fine){
      g.box(m.inlay,[.222*s,2.188,-.063],[.14,.094,.091],.011)
      bolt(a,[.292*s,2.188,-.062],side(s),.032)
    }
  }
  stamp(a,iron,[0,1.251,.349],front,clip(.407,.201,.027),.103,.019)
  if(!fine)return
  number(a,'L12',[0,1.251,.349],front,.089,m.signal)
  stamp(a,m.inlay,[0,1.812,.243],front,clip(.144,.569,.026),.088,.011)
  for(let i=0;i<7;i++)g.box(i===5?m.accent:m.trim,[0,1.623+i*.068,.244],[.086,.027,.012],.003)
  chevrons(a,[0,2.182,.226],front,.274,.069,6)
  braid(a,cubic([.19,1.237,-.004],[.227,1.704,.216],[.223,2.357,.252],[.083,2.86,.126]),.019,gasket)
}

function diesel(a:Stock){
  const {g,m,fine,cut}=a
  const stack:V=[-.38,0,.195]
  g.box(iron,[-.297,1.033,.187],[.313,.222,.289],cut)
  g.band(bluing,stack,1.018,1.61,.068,0,.007,a.facets,upright)
  g.band(m.trim,stack,1.137,1.454,.111,.041,.009,a.facets,upright)
  g.beam(iron,[-.327,1.615,.176],[-.441,1.654,.217],.028,.144,.008)
  g.band(iron,[0,0,0],3.506,3.659,.117,.054,.009,a.facets,upright)
  g.band(m.frame,[0,0,0],1.017,1.247,.194,0,.014,a.facets,upright)
  g.pipe(iron,[.244,.943,-.06],[.127,2.728,.046],.051,a.facets)
  line(a,bronzePatina,[[.293,.836,.024],[.308,1.368,.036],[.144,1.391,.04],[.09,1.547,.064]],.032,.066)
  for(const s of signs){
    g.beam(iron,[.411*s,.807,-.183],[.09*s,1.796,-.012],.063,.053,cut*.55)
    if(fine){
      g.band(zinc,stack,1.277+.114*s,1.31+.114*s,.119,.087,.005,12,upright)
      bolt(a,[s*.05,3.573,.101],front,.017)
    }
  }
  if(!fine)return
  g.band(iron,stack,1.508,1.589,.083,.061,.004,12,upright)
  for(const y of [1.751,2.583,2.802])g.band(scuff,[0,0,0],y-.043,y+.027,.151,.109,.006,12,upright)
  braid(a,cubic([.136,.89,-.137],[.477,1.777,-.252],[.391,2.567,.03],[.075,2.695,.025]),.019,bitumen)
}

export function towerDrive(a:Stock,h:number){
  switchgear(a)
  if(a.frost)deicer(a)
  else if(a.dust)diesel(a)
  else hoist(a)
  const {g,m,cut,fine,frost,dust}=a
  // Weatherproof distribution box. Separate strain reliefs at both
  // ends of the slack loop leave room for the head to swivel.
  g.box(m.inlay,[0,h-.134,-.154],[.387,.214,.197],cut)
  braid(a,cubic([0,.932,-.399],[.089,1.714,-.753],[.027,h-.47,-.217],[0,h-.173,-.196],fine?18:9),.026,gasket,fine?8:6)
  for(const s of signs){
    const w=dust?.799:frost?.626:.571
    g.beam(m.trim,[0,h-.449,.004],[w*s,h,.024],.061,.069,cut*.42)
    g.box(iron,[s*(dust?.858:.742),h,.007],[.137,.178,.218],cut*.53)
    if(fine){
      bolt(a,[s*(dust?.858:.742),h,.116],front,.037)
      bolt(a,[s*.127,h-.123,-.2525],aft,.024)
    }
  }
  g.band(iron,[0,h,0],-.512,-.388,.138,0,.012,a.facets,upright)
  if(!fine)return
  g.band(m.trim,[0,0,-.397],.913,1.037,.069,0,.008,a.facets,upright)
  stamp(a,m.trim,[0,h-.147,-.262],aft,clip(.202,.127,.019),.026,.009)
  tag(a,[0,h-.145,-.266],aft,.158,'isolation')
}

/** Bearings project beyond the lamp cases. The large heated lamp sits in
 * a full yoke. Paired work lights share the inboard pivot. */
export function pivots(a:Stock,h:number){
  const {g,m,fine,frost,dust,cut}=a
  const x=dust?.966:frost?.706:.791
  const y=h+(frost?.084:.051),z=frost?.267:dust?.178:.215
  for(const s of signs){
    const q:V=[x*s,y,z],b=side(s)
    g.beam(iron,[s*(x-.077),h,.009],q,.081,.091,cut*.46)
    g.band(m.trim,q,-(dust?.153:.105),.039,dust?.063:.092,0,.008,a.facets,b)
    if(fine)bearing(a,spot(q,b,0,0,.037),b,dust?.038:.068,m.inlay,12)
    if(frost){
      line(a,m.trim,[[.718*s,h,.076],[.707*s,h+.473,.182],[.561*s,h+.501,.392],[.561*s,h+.339,.45]],.03,.067)
      if(fine)g.beam(iron,[.521*s,h+.38,.46],[.572*s,h+.394,.73],.032,.042,cut*.38)
    }
  }
  if(!dust&&!frost){
    g.box(iron,[0,y,.128],[.059,.121,.237],cut*.39)
    g.band(zinc,[0,y,z],-.083,.082,.071,0,.004,a.facets,across)
  }
}
