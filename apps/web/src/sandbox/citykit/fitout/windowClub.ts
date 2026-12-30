import type { Coating } from '../../vessel/geometry'
import { upright, towards } from './rigBench'
import { alloy, bottle, bronze, cloth, cork, edge, graphite, hands, ink, leather,
  pale, rust, slate, slat, steel, teak, tile, walnut, type Room } from './windowKit'

// A framed topographic relief. Three contour cuts are laid up on a
// linen carrier, with the shadows between ridges left open to the light.
export function terrain(r:Room,x:number,y:number,w:number,h:number){
  const {box,t,at,d,b,near,piece}=r
  const z=d-.127
  box(walnut,x,y,z,w,h,.1)
  box(pale,x,y,z-.058,w-.072,h-.069,.032)
  const n=near?12:6
  const m=[b.hot?cork:steel,b.hot?rust:b.cold?ink:bottle,b.hot?walnut:slat]
  for(let k=0;k<(near?3:2);k++){
    const a=(w-.11)/n
    const base=y-h*.5+.053
    const rim=(j:number)=>base+(h-.115)*(.642-.186*k+
      .134*Math.sin(1.87*k+j*.733+piece)+.096*Math.sin(2.29*j+k*3.7+piece))
    const v=z-.079-.009*k
    for(let j=0;j<n;j++){
      const left=x-w*.5+.055+a*j
      t.face([at(left,base,v),at(left,rim(j),v),at(left+a,rim(j+1),v),at(left+a,base,v)],m[k],[0,0,1])
    }
  }
  box(bronze,x,y-h*.5+.039,z-.069,w-.069,.036,.067)
}

// Separate hands and case, centre arbor and the twelve brass chapter marks.
export function clock(r:Room,x:number,y:number,s:number){
  const {pipe,d,bar,t,at,near,box}=r
  const a=d-.053
  if(near)pipe(edge,[x,y,a],[x,y,a-.128],s,18)
  pipe(pale,[x,y,a-(near?.104:0)],[x,y,a-.135],s*.894,near?18:9)
  if(near){
    t.turn(bronze,at(x,y,a-.113),[[0,s*.922],[0,s*1.022],[.041,s*1.022],
      [.052,s*.998],[.052,s*.929],[.011,s*.916]],18,towards)
    for(let j=0;j<12;j++){
      const u=Math.cos(j*Math.PI/6),v=Math.sin(j*Math.PI/6)
      const m=s*(j%3?.735:.627)
      bar(slat,[x+u*m,y+v*m,a-.136],[x+u*s*.827,y+v*s*.827,a-.136],.021,.012)
    }
  }
  bar(edge,[x,y,a-.142],[x-.413*s,y+.314*s,a-.142],.041,.026)
  bar(rust,[x+.071*s,y-.041*s,a-.159],[x+.574*s,y+.475*s,a-.159],.019,.025)
  if(near)pipe(bronze,[x,y,a-.131],[x,y,a-.183],.036,8)
  else box(bronze,x,y,a-.134,.127,.114,.094)
}

// The club model stands on a pair of spun posts above a walnut cabinet.
// Rolled wing roots, swept panels, a dorsal fin and metallic tail pipes
// remain legible across the plaza even when the fine seams are omitted.
function shuttle(r:Room){
  const {t,at,pipe,box,near,h}=r
  const a=Math.min(1.101,h-.165)
  box(walnut,0,.483,.83,2*a-.162,.841,.769)
  box(bronze,0,.867,.829,2*a-.039,.118,.77)
  box(edge,0,.962,.825,2*a,.113,.855)
  box(teak,0,1.015,.827,2*a-.032,.044,.835)
  for(const s of hands){
    const q=a*.354*s
    pipe(bronze,[q,1.002,.833],[q,1.655,.833],.029,8)
    if(near){
      pipe(bronze,[q,1.02,.833],[q,1.093,.833],.105,9,.049)
      box(teak,s*a*.449,.616,.433,a*.866,.353,.046)
      box(bronze,s*.067,.714,.401,.076,.025,.043)
    }
  }
  const atModel=at(0,1.738,.832)
  t.loft(tile,[[-a*.844,.11,.143,.043],[-a*.489,.146,.158,.053],
    [.362*a,.142,.156,.048],[.721*a,.104,.133,.055,-.017],[a,.032,.067,.023,-.016]],atModel)
  t.loft(ink,[[a*.081,.067,.126,.034,.116],[a*.267,.087,.138,.053,.127],
    [a*.546,.049,.115,.028,.103],[a*.677,.016,.086,.011,.082]],atModel)
  t.loft(rust,[[-a*.886,.167,.023,0,.207],[-a*.725,.161,.024,0,.223],
    [-a*.344,.024,.039,0,.134]],atModel)
  for(const s of hands){
    const offset=s*.689
    t.loft(steel,[[-a*.698,.029,.312,0,-.062,offset*.55],[-a*.43,.036,.349,0,-.052,offset*.55],
      [a*.294,.018,.074,0,-.043,s*.117]],atModel)
    pipe(slat,[-a*.929,1.705,.832+s*.081],[-a*.781,1.705,.832+s*.081],.068,8,.079)
    if(near)box(rust,-.59*a,1.684,.832+s*.712,.218,.044,.041)
  }
  terrain(r,0,2.079,2*a-.093,1.193)
}

// Mineral models of civic buildings are built up from engraved slabs,
// each on a real plinth. The bridge pier, solar chimney and canopy
// create a different skyline to the exhibition glider next door.
function study(r:Room){
  const {h,box,near,piece}=r
  const a=Math.min(h-.162,1.274)
  const z=.823
  box(edge,0,.398,z,a*1.39,.604,.526)
  box(walnut,0,.782,z,a*1.834,.438,.754)
  box(bronze,0,.968,z,a*1.883,.071,.805)
  box(pale,0,1.031,z,a*2,.089,.893)
  const x=-.373*a
  box(tile,x,1.494,z+.138,.41*a,.849,.361)
  box(cork,x-.136*a,1.769,z+.089,.144*a,1.408,.144)
  box(steel,x-.136*a,2.458,z+.089,.221*a,.049,.197)
  box(slat,x+.061*a,1.827,z+.128,.193*a,.461,.278)
  box(teak,x+.139*a,2.044,z+.184,.301*a,.108,.264)
  box(slate,.286*a,1.273,z-.095,a*1.029,.422,.328)
  box(tile,.593*a,1.519,z+.043,.296*a,.905,.416)
  box(teak,.51*a,1.892,z-.055,.599*a,.139,.385)
  box(bronze,.21*a,1.679,z-.166,a*.994,.061,.184)
  for(const s of hands)box(bronze,a*(.208+s*.144),1.581,z-.148,.022,.219,.046)
  if(near){
    box(bottle,x+.053*a,1.305,z-.055,.31*a,.215,.094)
    box(alloy,.593*a,1.934,z+.043,.385*a,.06,.484)
    for(const y of [1.263,1.374])
      box(pale,.278*a,y,z-.265,.93*a,.026,.034)
    box(bronze,0,.741,z-.38,a*.441,.118,.042)
    box(steel,0,.747,z-.407,a*.226,.037,.021)
  }
  // Mount the elevation samples vertically, at the same scale.
  const q=r.d-.122
  box(piece===4?ink:bottle,.119*a,1.872,q,a*1.236,1.373,.154)
  box(bronze,.37*a,2.272,q-.079,.416*a,.038,.022)
  box(teak,.427*a,2.141,q-.082,.271*a,.156,.037)
}

// Return the reading light onto its own side table. Only the ceramic
// lower diffuser is optical, leaving a broad dark silhouette overhead.
export function readingLamp(r:Room,x:number,z:number){
  const {pipe,t,at,point,tint,near,box}=r
  if(near){
    pipe(walnut,[x,.097,z],[x,.721,z],.149,8,.117)
    pipe(bronze,[x,.699,z],[x,.782,z],.246,9)
    pipe(bronze,[x,.758,z],[x,1.745,z],.029,7)
  }else{
    box(walnut,x,.423,z,.324,.681,.306)
    box(bronze,x,1.218,z,.061,1.012,.06)
  }
  if(near)pipe(teak,[x,.771,z],[x,.889,z],.112,10,.057)
  t.turn(tint,at(x,1.551,z),[[-.091,0],[-.081,.169],[.012,.188],[.066,0]],near?10:5,upright)
  t.turn(bottle,at(x,1.596,z),[[-.092,.219],[.073,.171],[.126,.098],[.126,0]],near?10:5,upright)
  if(near)pipe(bronze,[x,1.697,z],[x,1.761,z],.063,8)
  point(x,1.501,z,.79,1.31)
}

export function clubChair(r:Room,x:number,z:number,m:Coating){
  const {box,near,t,at}=r
  box(walnut,x,.318,z,.676,.478,.651)
  if(near)box(edge,x,.508,z,.783,.093,.707)
  box(m,x,.598,z-.008,.757,.164,.731,.042)
  if(!near){
    box(m,x,.927,z+.333,.747,.706,.249)
    return
  }
  t.loft(m,[[-.384,.287,.096,.05],[-.301,.361,.152,.048],[.302,.364,.151,.048],[.385,.302,.101,.049]],
    at(x,.929,z+.333),[[1,0,0],[0,.976,-.21777],[0,.21777,.976]])
  for(const s of hands){
    box(teak,x+s*.363,.592,z+.039,.107,.409,.671)
    box(m,x+s*.364,.811,z+.028,.126,.107,.647,.027)
    box(bronze,x+s*.362,.724,z-.296,.072,.021,.037)
  }
}

function table(r:Room){
  const {box,h,p,d,near}=r
  const s=-p.side
  clubChair(r,s*.187,1.072,r.b.cold?leather:r.b.hot?cloth:graphite)
  const q=-s*Math.max(.553,h-.539)
  readingLamp(r,q,.735)
  clock(r,-s*.106,2.032,.397)
  if(!near)return
  const x=s*.194
  box(walnut,x,.314,.203,.459,.443,.309)
  box(cork,x,.526,.199,.713,.067,.459)
  box(bottle,x+.076,.578,.194,.253,.049,.264)
  box(pale,x+.072,.606,.189,.247,.017,.251)
  box(bronze,q,1.941,d-.137,.086,1.56,.128)
}

// Bound monographs, a working incline and a pencil tray. The handrail
// returns under the top so the open volume is supported on both sides.
export function archive(r:Room,x:number,w:number,z:number){
  const {box,bar,near}=r
  box(slat,x,.583,z,w-.141,1.013,.478)
  box(walnut,x,.877,z-.038,w,.454,.552)
  box(teak,x,1.115,z-.026,w+.012,.077,.646)
  box(bronze,x,.849,z-.311,w-.052,.036,.041)
  const q=x+w*.129
  for(const s of hands){
    bar(walnut,[q+s*.157,1.118,z-.263],[q+s*.157,1.429,z+.204],.062,.048)
    bar(pale,[q+s*.116,1.169,z-.277],[q+s*.116,1.464,z+.176],.053,.223)
  }
  if(near){
    box(bronze,q,1.161,z-.281,.493,.061,.061)
    const a=x-w*.296
    for(const [i,m] of [ink,cork,bottle].entries()){
      const px=a+Math.sin(i*2.277)*.019
      box(m,px,1.173+i*.057,z-.046-.009*i,.272,.062,.367)
      box(tile,px,1.178+i*.057,z-.232-.009*i,.24,.033,.015)
    }
  }
}

export function reception(r:Room){
  const {h,p,b,piece}=r
  const special=b.lease.name==='Shuttle Club'
  if(special&&p.side===-1)shuttle(r)
  else if(special||piece%3===0)table(r)
  else if(piece%3===1){
    if(/^(Crosswinds|Rocket School|Fairing|Mach House|Comet Office)$/.test(b.lease.name))shuttle(r)
    else study(r)
  }
  else{
    archive(r,0,h*1.56,.883)
    if(piece===5)clock(r,.091,2.122,.411)
    else terrain(r,0,2.052,h*1.614,1.128)
  }
}
