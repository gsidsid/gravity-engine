import { formedTube,metal } from '../../port/metalwork'
import { type Shelter,alloy,bronze,green,hands,ivory,milk,steel,tar } from './reliefFrame.ts'

const umber=metal.enamel(0x864529),sun=metal.grit(0xc6925e)
const fan=metal.enamel(0x355c51),mesh=metal.carbon(0x373737)
const raw=metal.satin(0x8b6951)

// A separate solar shield stands above a ventilated shadow roof. The
// exposed pipes feed air knives over each bay from the intake at right.
// Both roof edges are readable through the air gap from the road.
export function dust(a:Shelter){
  const {b,t,cross,p,stud,fine,level}=a
  b(mesh,0,3.391,-.093,6.879,.158,2.746,.021)
  b(sun,-.249,4.123,-.037,6.209,.103,2.807,.019)
  b(umber,-.249,4.059,1.336,6.281,.081,.104,.011)
  for(const s of hands){
    const x=s*2.328-.249
    b(raw,x,3.723,-.051,.137,.774,.149)
    b(mesh,x,4.014,-.046,.113,.143,2.574)
    if(level){
      for(const k of hands){
        const z=k*1.051-.073
        t.beam(raw,[x,3.489,-.051+.042*k],[x,3.993,z],.071,.067)
        b(ivory,x,4.102,z,.201,.172,.19,.008)
      }
    }
  }
  for(const x of [-1.823,.284])b(steel,x,3.571,1.249,.109,.497,.229)
  b(green,1.441,3.646,1.315,.729,.673,.264,.017)
  cross(1.441,3.646,1.454,.519)
  for(const z of [-1.192,.796]){
    b(umber,-3.064,.106,z,.419,.212,.446,.028)
    b(raw,-3.064,1.742,z,.18,3.288,.182)
    b(mesh,-3.064,3.234,z,.34,.286,.372)
    if(level){
      for(const k of hands)b(alloy,-3.064+.088*k,1.627,z,.033,2.846,.238)
      for(const y of [.311,1.036,2.739]){
        b(umber,-3.064,y,z,.311,.103,.299,.011)
        for(const k of hands)stud(-3.064+.096*k,y,z+.1495)
      }
    }
  }
  b(raw,-3.064,3.237,-.048,.251,.221,2.632)
  if(level){
    // An open slatted screen shelters the phone without masking the
    // approach or closing the service side of the call box.
    for(let j=0;j<8;j++){
      const y=.558+.249*j
      b(j%3?sun:umber,-3.121,y,-.211,.082,.113,2.064)
      if(fine)b(raw,-3.154,y-.053,-.204,.097,.022,1.941)
    }
  }

  b(mesh,2.873,.178,-.367,1.167,.356,1.939,.044)
  b(umber,2.915,1.809,-.351,1.029,3.109,1.736,.041)
  b(fan,2.891,3.892,-.338,1.142,1.119,1.861,.036)
  b(tar,2.891,3.905,.593,.857,.906,.042)
  // Leave the street face to the lower sign. A second glowing cross
  // here would sit behind it from the intercom side of the pavement.
  b(raw,2.854,3.896,.621,.727,.437,.046)
  if(level){
    b(mesh,2.857,3.896,.643,.638,.327,.034)
    for(let j=0;j<4;j++)b(steel,2.857,3.773+.082*j,.666,.603,.031,.061)
  }
  cross(3.469,3.905,-.316,.703,1)
  b(ivory,2.899,4.433,-.37,1.213,.102,1.997,.024)
  b(tar,2.925,2.045,.527,.843,1.928,.051)
  b(raw,2.937,.731,.527,.809,.547,.054,.011)
  if(level){
    for(let j=0;j<10;j++){
      const y=1.194+.189*j
      b(j===6?fan:raw,2.925,y,.584,.79,.092,.134,.014)
      if(fine)b(steel,2.925,y+.027,.651,.734,.012,.014)
    }
    b(tar,2.887,.739,.569,.564,.271,.046,.009)
    b(bronze,2.863,.739,.59,.391,.049,.053,.006)
    for(const s of hands){
      b(bronze,2.925+s*.418,2.066,.575,.062,1.986,.124,.007)
      for(const y of [1.133,1.88,2.964])stud(2.925+s*.418,y,.637,.019)
    }
    // The intake face is replaceable from outside the public bay.
    b(mesh,3.427,1.937,-.348,.068,1.871,1.263,.014)
    for(let j=0;j<7;j++)b(raw,3.478,1.172+.247*j,-.348,.097,.123,1.176)
  }
  for(const s of hands){
    const z=.191+s*.626
    t.pipe(s>0?bronze:steel,[-2.719,3.183,z],[2.697,3.183,z],.076,fine?14:7)
    for(const x of [-2.377,-.036,2.225]){
      b(mesh,x,3.246,z,.147,.189,.143,.012)
      t.pipe(umber,[x-.069,3.183,z],[x+.069,3.183,z],.108,fine?12:7)
    }
    if(level)formedTube(t,raw,[[2.689,3.183,z],[2.331,3.183,z],[2.331,2.712,z],[2.331,2.712,z-.366],[2.492,2.712,z-.366]],.036,.078,fine?10:6)
  }
  for(const x of [-1.247,1.153]){
    b(umber,x,3.131,.172,.274,.18,1.574)
    for(const z of [-.198,.528]){
      t.pipe(alloy,[x,3.172,z],[x,3.03,z],.172,fine?16:8,.189)
      t.pipe(milk,[x,3.033,z],[x,3.017,z],.137,fine?16:8)
      if(fine)for(const s of hands)b(bronze,x+s*.097,3.025,z,.022,.039,.217)
    }
  }
  if(!level)return
  for(let i=0;i<8;i++){
    const x=-2.511+.639*i
    b(raw,x,3.311,-.965,.491,.079,.511)
    b(tar,x,3.269,-.965,.423,.029,.437)
    if(fine)for(let j=0;j<5;j++)b(steel,x,3.249,-1.139+.086*j,.384,.033,.022)
  }
  if(fine)for(let i=0;i<9;i++){
    const x=-3.115+i*.659
    b(p.dark,x,4.033,1.353,.161,.039,.104,.006)
    stud(x,4.033,1.405)
  }
}
