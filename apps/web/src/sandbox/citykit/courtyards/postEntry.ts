import { formedTube,metal } from '../../port/metalwork'
import { type Hall, lock, steel, seal, oak } from './postCase'
import { grade, parked, sealLines, wingEdges, doorWidth, jamb } from './postGlass'

const signs=[-1,1]
const bronze=metal.turned(0x967949)
const basalt=metal.grit(0x635643)

// Drawn in their pockets with 2.036 m clear. The leading panel and the
// secondary return each have a sealed rail, safety band and sliding shoe.
// No mullion or handle traverses the moving leaf's neighbouring track.
export function leaf(h:Hall,x:number,y:number,z:number,k:number,sign:number){
  const {box,casework,ink,trim,field,mid,fine}=h
  const W=doorWidth,cover=k?casework:trim
  for(const side of signs){
    const leading=!k&&side===-sign
    const u=x+side*(W*.5-(leading?.032:.028))
    box(cover,u,y+1.237,z,leading?.048:.056,2.461,.064)
    if(leading)box(seal,x+side*(W*.5-.008),y+1.244,z,.016,2.437,.076)
    if(fine)box(steel,u,y+2.469,z,.034,.114,.083)
  }
  box(cover,x,y+.166,z,W-.094,.321,.058)
  box(cover,x,y+2.396,z,W-.087,.141,.057)
  box(seal,x,y+.011,z,W-.034,.022,.046)
  box(field,x,y+1.048,z,W-.061,.116,.036)
  if(!mid)return
  box(ink,x,y+1.074,z,W-.071,.031,.041)
  if(!fine)return
  box(steel,x,y+.131,z+.032,W-.128,.129,.023)
  for(const side of signs)box(lock,x+side*.166,y+.128,z+.043,.013,.036,.012)
}

function vestibule(h:Hall){
  const {fine,mid,box,span,t,p,trim,field,casework,ink,light,strip}=h
  for(const b of parked)leaf(h,b.x,b.y,b.z,b.k,b.sign)
  // Fixed cheeks across the outer rail carry the return seals. The
  // moving panel closes on their rear face. The rails remain separated
  // by 112 mm to clear both lap stiles and the replaceable sweep below.
  for(const z of sealLines){
    const y=grade(z)
    const distance=z>44?1:-1
    for(const s of signs){
      const x=11+s*1.742,u=11+s*(jamb+.39)
      box(p.shell,x,(2.829+y)*.5,z,.173,2.829-y,.398,.035)
      box(field,u,y+1.251,z+distance*.158,.78,2.509,.076)
      box(trim,11+s*(jamb+.037),y+1.269,z+distance*.119,.071,2.519,.041)
      if(!mid)continue
      box(p.frame,u,y+.752,z+distance*.194,.614,.187,.041)
      box(p.rib,u,y+1.269,z+distance*.189,.47,.542,.053)
      box(lock,u,y+1.279,z+distance*.216,.364,.432,.031)
      box(ink,u,y+1.368,z+distance*.231,.246,.051,.026)
      if(!fine)continue
      box(casework,u,y+1.209,z+distance*.232,.231,.119,.019)
      box(steel,u,y+1.193,z+distance*.241,.187,.047,.009)
      for(let k=0;k<3;k++)box(trim,u,y+2.113+k*.067,z+distance*.191,.426,.025,.027)
    }
    box(trim,11,y+2.652,z,3.722,.378,.417,.029)
    for(const d of [-.056,.056])
      box(lock,11,y+2.478,z+d,3.371,.052,.092)
    if(mid){
      box(field,11,y+2.681,z+distance*.21,2.517,.253,.041)
      for(const s of signs)box(light,11+s*.876,y+2.652,z+distance*.231,.287,.048,.036)
      box(seal,11,y+2.501,z+distance*.214,.167,.109,.093)
      if(fine)box(ink,11,y+2.511,z+distance*.267,.064,.025,.018)
    }
  }
  for(const s of signs){
    const x=11+1.663*s
    for(const [l,r] of wingEdges){
      span(casework,x-.081,x+.081,.021,.686,l-.063,r+.067)
      box(steel,x,.661,(l+r)*.5,.192,.081,r-l+.116)
      box(casework,x,2.664,(l+r)*.5,.161,.413,r-l+.131)
      if(!mid)continue
      box(trim,x,1.086,(l+r)*.5,.118,.127,r-l+.153)
      if(fine)for(let i=0;i<4;i++)
        box(p.rib,x-s*.077,.316+i*.073,(l+r)*.5,.034,.027,r-l-.093)
    }
  }
  box(field,11,2.987,44.301,3.881,.296,3.177,.049)
  box(p.shell,11,3.269,45.437,3.869,.526,.673,.091)
  box(p.rib,11,3.453,43.211,3.181,.818,.731,.067)
  if(!mid)return
  box(lock,11,3.318,45.765,2.901,.301,.081)
  for(let i=0;i<4;i++)
    box(trim,11,3.209+i*.064,45.811,2.763,.029,.066)
  // Warm-air collector and pressurised outer curtain. The lamps illuminate
  // the gap between the two leaves without an unmounted point source.
  strip(11,2.794,44.153,1.832,2.85)
  for(const x of [9.94,12.06]){
    box(lock,x,2.815,44.227,.19,.075,1.829)
    if(fine)for(let j=0;j<9;j++)box(steel,x,2.779,43.471+j*.181,.159,.031,.047)
  }
  for(const s of signs){
    const x=11+s*1.416
    box(casework,x,3.57,44.138,.338,1.212,.372)
    box(p.frame,x,3.87,44.247,.397,.186,1.863)
    t.beam(steel,[x,3.316,45.305],[x,4.19,44.431],.096,.093)
  }
  if(!fine)return
  for(const x of [9.431,12.569])box(ink,x,3.219,45.773,.126,.131,.047)
  box(ink,11,2.647,45.77,1.073,.035,.029)
}

// Coastal rooms still serve the public through the front wall. The
// sheltered counter turns its lip back over an open drain. Three full
// bays have separate supports and parcel guards under the landing eave.
function colonnade(h:Hall){
  const {t,box,casework,trim,field,p,fine,mid}=h
  box(steel,12.981,3.539,45.487,12.979,.214,.382)
  box(field,12.974,3.428,45.676,13.037,.212,.22)
  box(bronze,12.921,3.316,45.713,13.007,.059,.153)
  for(const x of [9.027,12.975,16.258,19.318]){
    box(p.frame,x,1.748,45.481,.189,3.478,.217)
    box(casework,x,.249,45.477,.335,.448,.362,.047)
    box(trim,x,3.324,45.512,.389,.298,.308)
    if(!mid)continue
    box(bronze,x,.513,45.482,.257,.191,.296,.016)
    box(casework,x,3.356,44.935,.211,.151,1.261)
    t.beam(bronze,[x,2.692,45.492],[x,3.35,44.834],.123,.133)
    if(!fine)continue
    for(const y of [.727,2.456])box(bronze,x,y,45.485,.231,.097,.272)
    for(const s of signs)t.pipe(steel,[x+s*.081,3.261,45.642],[x+s*.081,3.261,45.712],.033,8)
  }
  for(const x of [14.711,17.61]){
    box(bronze,x,1.084,44.518,2.189,.102,.646,.019)
    box(oak,x,1.133,44.573,2.101,.054,.529,.021)
    for(const s of signs){
      const u=x+s*.752
      box(steel,u,.892,44.296,.143,.384,.112)
      t.beam(trim,[u,.782,44.301],[u,1.061,44.715],.085,.079)
    }
    if(mid){
      box(seal,x,1.084,44.841,2.047,.046,.031)
      box(p.frame,x,1.16,44.484,1.083,.025,.314,.009)
      box(steel,x,1.178,44.494,.962,.013,.284)
    }
    if(!fine)continue
    for(let j=0;j<5;j++)box(clampInk,x-.311+j*.147,1.185,44.482,.029,.012,.201)
    box(lock,x+.827,1.219,44.46,.193,.148,.234,.013)
    box(field,x+.826,1.292,44.461,.142,.024,.194,.006)
    box(steel,x+.832,1.315,44.462,.068,.039,.074)
  }
  if(!mid)return
  for(const x of [14.583,17.851]){
    formedTube(t,bronze,[[x-.849,.012,44.704],[x-.849,.838,44.704],
      [x+.849,.838,44.704],[x+.849,.012,44.704]],.037,.067,fine?14:8)
    box(oak,x,.835,44.704,1.487,.092,.116,.023)
    for(const s of signs){
      box(p.rib,x+s*.849,.074,44.704,.147,.135,.151)
      box(bronze,x+s*.729,.932,44.704,.105,.231,.114)
    }
  }
  box(p.rib,10.984,3.112,45.486,2.583,.609,.266,.063)
  box(field,11,3.112,45.609,2.347,.409,.091)
  if(fine)for(const a of signs)box(h.ink,11+a*.531,3.132,45.655,.881,.046,.029)
}
const clampInk=metal.carbon(0x353633)

// A blast hood at the sand road has a washable settling box on the
// windward side and replaceable blades on the lee side. The centre is
// a bright, deep reveal, with no low projecting tails in the approach.
function sandScreen(h:Hall){
  const {t,box,trim,casework,field,mid,fine,p,ink}=h
  box(casework,11,3.421,45.406,4.241,.367,.963,.038)
  box(lock,11,3.087,45.523,3.864,.471,.556)
  box(field,11,3.088,45.796,3.499,.374,.062)
  for(const s of signs){
    const x=11+s*1.801
    box(basalt,x,1.581,45.054,.334,3.117,1.216,.049)
    box(p.frame,x,.491,45.111,.446,.916,1.347,.083)
    box(field,x,2.982,45.181,.439,.327,1.455,.032)
    if(!mid)continue
    box(lock,x,1.898,45.679,.309,1.714,.123)
    for(let i=0;i<(fine?13:6);i++)
      box(trim,x,1.141+i*(fine?.122:.282),45.754,.27,fine?.061:.149,.108)
    box(trim,x,.776,45.78,.453,.121,.125)
    box(ink,x,.789,45.841,.23,.037,.057)
    for(const y of [1.129,2.659])
      t.beam(casework,[x,y,45.294],[x,y+.414,45.708],.087,.302)
    if(!fine)continue
    for(const i of [0,1,2,3]){
      const z=44.672+i*.237
      box(p.rib,x+s*.164,1.893,z,.091,1.777,.109)
    }
    box(steel,x,.329,45.756,.376,.28,.116)
    for(const a of signs)box(lock,x+a*.117,.333,45.812,.074,.192,.032)
  }
  if(!mid)return
  for(let j=0;j<4;j++){
    const y=3.367+j*.082
    box(trim,11,y,45.883,4.057,.037,.167)
    for(const s of signs)box(basalt,11+s*1.236,y,45.877,.119,.079,.152)
  }
  for(const x of [14.286,16.155,18.014]){
    box(casework,x+.064,1.857,44.489,.14,1.637,.648)
    t.beam(steel,[x+.063,2.556,44.651],[x+.063,2.917,44.29],.068,.079)
  }
  for(const x of [13.481,15.22,17.082,18.885]){
    box(basalt,x,1.162,44.451,1.482,.115,.571)
    box(steel,x,1.201,44.716,1.421,.083,.143,.011)
  }
  if(!fine)return
  for(let j=0;j<5;j++)box(j===2?ink:steel,10.44+j*.28,3.071,45.83,.23,.041,.029)
  for(const x of [9.771,12.229]){
    box(steel,x,3.084,45.828,.313,.222,.092)
    box(ink,x,3.081,45.879,.237,.137,.041)
  }
}

export function postEntry(h:Hall){
  if(h.ice)vestibule(h)
  else if(h.dry)sandScreen(h)
  else colonnade(h)
}
