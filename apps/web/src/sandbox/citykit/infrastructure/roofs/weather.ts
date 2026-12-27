/** Independent roof instruments. Alpine uses separate rotating wind and
 * direction bearings. The heated instrument measures acoustic flight time
 * across two unobstructed paths. A differential rake on the dry station
 * taps into a local separator and a return tube to the pressure head. */
import { type V, type Axes, Y, add, sub, along } from '../../../vessel/geometry.ts'
import { type Stock, signs, across, front, upright, shoe, line, gasket } from '../stock.ts'
import {
  aft,bearing,bezel,bolt,braid,clip,cubic,ferrule,
  hinge,iron,pinhead,scuff,side,slip,spot,stamp,table,vents,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,carbon,copperOxide,rust,salt,tangent } from '../aging.ts'
import { manometer } from '../overhead/pressure.ts'

export function station(a:Stock){
  shoe(a,0,0,.913,.839,.168)
  if(a.frost)sonic(a)
  else if(a.dust)rake(a)
  else cups(a)
}

function cups(a:Stock){
  const {g,m,fine,cut}=a,c:V=[0,0,0],n=fine?24:9
  g.band(iron,c,.131,.253,.272,0,.018,n,upright)
  g.turn(m.frame,c,[[.166,.223],[.354,.153],[.421,.084],[1.583,.079],[1.739,.062],[1.743,0]],n,upright)
  for(let j=0;j<3;j++){
    const t=j*2*Math.PI/3+.114
    const at=(r:number,y:number):V=>[r*Math.sin(t),y,r*Math.cos(t)]
    const bottom=at(.317,.134),top=at(.067,1.057)
    g.beam(m.inlay,bottom,top,.053,.061,cut*.47)
    if(fine){
      g.box(zinc,bottom,[.099,.127,.122],.013)
      bolt(a,at(.317,.1975),table,.022)
      g.pipe(iron,at(.118,.887),at(.058,.707),.016,n)
    }
  }
  g.band(zinc,c,1.609,2.613,.047,0,.008,n,upright)
  g.band(iron,c,1.762,1.935,.093,0,.011,n,upright)
  g.pipe(iron,[-.713,1.853,-.011],[.784,1.853,-.011],.023,n)
  for(const s of signs){
    const p:V=[-.572,1.859,.028*s],b=s>0?front:aft
    stamp(a,m.inlay,p,b,clip(.433,.279,s>0?[.011,.117,.086,.027]:[.117,.011,.027,.086]),.025,.008)
    if(fine){
      for(const j of signs)pinhead(a,add(p,[.133*j,-.007,0]),b,.017)
      g.beam(zinc,add(p,[-.171,.094,0]),add(p,[.16,.013,0]),.017,.024,.004)
      if(s===1)bleed(a,add(p,[-.131,-.014,0]),b,.049,.107,m.inlay,rust)
    }
  }
  g.turn(m.trim,[.656,1.853,-.011],[[-.094,0],[-.094,.024],[-.053,.056],[.069,.056],[.18,.011],[.182,0]],n,across)
  // Thin pressed cups. The tie tangs end on the backs of the shells,
  // leaving the concave faces open to the tangential flow.
  g.band(iron,c,2.363,2.524,.105,0,.014,n,upright)
  for(let i=0;i<3;i++){
    const t=i*2*Math.PI/3+.173,v:V=[Math.cos(t),0,Math.sin(t)],q:V=[.545*v[0],2.449,.545*v[2]]
    const b:Axes=[[-Math.sin(t),0,Math.cos(t)],v,Y]
    const a0:V=[.053*v[0],2.449,.053*v[2]]
    const a1=spot(q,b,-.088,0,-.105)
    g.pipe(iron,a0,a1,.019,n)
    g.turn(i===0?m.panel:m.inlay,q,[
      [-.16,0],[-.151,.056],[-.122,.103],[-.092,.133],[-.056,.155],[-.012,.168],
      [.025,.169],[.029,.155],[-.027,.151],[-.067,.137],[-.109,.104],[-.136,.061],[-.144,0],
    ],n,b)
    if(fine){
      g.band(zinc,q,-.013,.031,.176,.159,.004,n,b)
      g.band(iron,q,-.18,-.119,.063,0,.006,n,b)
      pinhead(a,spot(q,b,0,0,-.179),along(q,spot(q,b,0,0,-1)),.027)
      ferrule(a,spot(q,b,-.138,0,-.09),sub(a1,a0),.021)
      g.pipe(scuff,spot(q,b,-.181,0,-.075),spot(q,b,-.023,0,-.144),.016,10)
    }
  }
  // Aspirated radiation shield beside the mast. Separate disc skirts
  // overlap round the temperature bulb without closing the air gaps.
  g.box(iron,[.254,1.131,-.021],[.533,.067,.099],cut*.41)
  const screen:V=[.464,1.201,-.021]
  g.band(bluing,screen,-.106,.39,.046,0,.008,n,upright)
  for(let k=0;k<6;k++){
    const h=k*.062
    g.turn(k===4?scuff:m.trim,screen,[[h-.021,.031],[h-.021,.147],[h-.003,.159],
      [h+.024,.114],[h+.032,.044]],n,upright)
  }
  g.box(m.inlay,[-.043,.703,.137],[.35,.421,.294],cut)
  const door:V=[-.043,.703,.306]
  stamp(a,iron,door,front,clip(.303,.371,.041),.053,.011)
  if(!fine)return
  g.band(m.trim,c,2.58,2.637,.079,0,.011,n,upright)
  g.band(iron,c,2.292,2.379,.066,0,.008,n,upright)
  for(const j of [1.716,1.934,2.536])g.band(slip,c,j-.021,j+.026,.084,.037,.006,n,upright)
  for(const j of signs)bolt(a,spot(door,front,.111,j*.121),front,.017)
  vents(a,spot(door,front,-.021,-.063,.009),front,.164,.096,4,zinc)
  hinge(a,spot(door,front,-.145,.057,.002),front,.148)
  bezel(a,spot(door,front,-.011,.087,.007),front,.153,.076,.011,.018,.009,zinc,m.glass)
  line(a,gasket,[[.464,1.214,-.019],[.417,.989,-.032],[.061,.917,-.081],[.053,.724,.066]],.021,.061)
  g.band(iron,screen,.349,.369,.138,0,.006,n,upright)
  for(const s of signs) {
    const x=.464+.081*s
    g.pipe(iron,[x,1.153,-.021],[x,1.555,-.021],.011,9)
    bolt(a,[x,1.57,-.021],table,.015)
  }
}

function sonic(a:Stock){
  const {g,m,fine,cut}=a,n=fine?24:10,c:V=[0,0,0]
  // Tapered de-icing pedestal with a protected rear feed. No moving
  // hardware is required above the base of the sensor head.
  g.loft(m.inlay,[[.109,.247,.332,.079],[.209,.288,.361,.097],[.691,.192,.202,.069],
    [1.292,.135,.142,.041]],[0,0,0],upright)
  g.band(iron,c,1.187,1.417,.163,0,.013,n,upright)
  g.turn(m.inlay,c,[[1.231,.102],[1.382,.323],[1.469,.385],[1.601,.382],[1.697,.269],[1.714,0]],n,upright)
  g.band(m.panel,c,1.456,1.562,.397,.329,.011,n,upright)
  g.band(iron,c,1.573,1.639,.429,.29,.012,n,upright)
  const panel:V=[0,.631,.251]
  stamp(a,m.panel,panel,front,clip(.39,.541,[.062,.044,.095,.047]),.139,.013)
  g.box(iron,[0,.494,-.264],[.37,.373,.201],cut)
  line(a,m.trim,[[0,.571,-.276],[0,.821,-.294],[0,1.166,-.293],[0,1.501,-.152]],.036,.104)
  const head=(i:number,r:number,h:number):V=>{
    const t=Math.PI*i*.5+.62
    return [r*Math.cos(t),h,r*Math.sin(t)]
  }
  const heights=[2.444,2.179,2.04,2.496]
  for(let i=0;i<4;i++){
    const root=head(i,.291,1.608),p=head(i,.492,heights[i]),opposite=(i+2)%4
    const q=head(opposite,.492,heights[opposite]),b=along(p,q)
    const ankle=head(i,.457,1.887),neck=spot(p,b,0,0,-.012)
    g.beam(m.inlay,root,ankle,.081,.097,cut*.53)
    g.beam(iron,add(ankle,[0,-.042,0]),neck,.057,.069,cut*.38)
    g.turn(m.panel,p,[[-.081,0],[-.076,.061],[-.037,.092],[.043,.094],
      [.139,.071],[.161,.051],[.161,0]],n,b)
    g.band(iron,p,.116,.169,.067,.038,.006,n,b)
    g.band(m.glass,p,.157,.182,.039,0,.006,n,b)
    if(!fine)continue
    for(const d of [.013,.042,.073])g.band(m.trim,p,d-.009,d+.007,.099-d*.124,.067,.004,n,b)
    g.band(iron,p,-.108,-.067,.046,0,.004,n,b)
    const u=head(i,.358,1.686),v=head(i,.476,1.938)
    braid(a,cubic(u,add(u,[0,.09,.041]),add(v,[0,-.09,.031]),v),.016,gasket)
    g.pipe(m.trim,v,spot(p,b,-.028,-.008,-.057),.014,10)
    g.band(zinc,ankle,-.053,.056,.074,0,.006,n,upright)
  }
  if(fine){
    const p=spot(panel,front,0,.063,.017)
    bezel(a,p,front,.247,.159,.028,.047,.014,bluing,iron)
    for(const s of signs) {
      const q=add(p,[.055*s,.008,-.006])
      pinhead(a,q,front,.021,s>0?m.signal:zinc)
      bolt(a,spot(panel,front,.137*s,-.164),front,.023)
    }
    bleed(a,spot(panel,front,.137,-.164),front,.047,.081,m.panel,salt)
    vents(a,[0,.539,-.382],aft,.261,.153,5,zinc)
    for(let k=0;k<7;k++)g.band(scuff,c,1.119+k*.027,1.135+k*.027,.177,.091,.004,n,upright)
    for(let k=0;k<6;k++)bolt(a,head(k*2/3,.387,1.639),table,.022)
  }
}


function rake(a:Stock){
  const {g,m,fine,cut}=a,c:V=[0,0,0],n=fine?22:9
  g.box(iron,[0,.738,-.078],[.164,1.211,.183],cut)
  g.box(m.frame,[.091,1.354,-.073],[1.284,.146,.237],cut)
  for(const s of signs) {
    const p:V=[s*.309,.184,.016]
    g.box(m.inlay,p,[.149,.124,.278],cut*.52)
    g.beam(m.trim,p,[0,.879,-.053],.067,.09,cut*.43)
    g.beam(iron,[0,.805,-.068],[s*.451,1.358,-.092],.076,.093,cut*.51)
    if(fine){
      bolt(a,add(p,[0,.062,.076]),table,.023)
      g.box(bluing,[s*.429,1.351,-.075],[.177,.159,.256],.014)
      bolt(a,[s*.429,1.351,.053],front,.024)
    }
  }
  // Two directional pitot ports and two static ports. The sheathed
  // bundle drops into a protected transducer housing beneath the rake.
  line(a,copperOxide,[[-.467,1.817,-.063],[-.467,2.172,-.063],[.557,2.172,-.063],[.557,1.283,-.063]],.057,.124)
  g.box(m.inlay,[.55,1.698,-.079],[.143,.593,.147],cut*.68)
  for(let i=0;i<4;i++){
    const y=1.512+i*.143,p:V=[.551,y,-.052],q:V=[.875,y,.209],b=along(p,q)
    g.pipe(zinc,p,q,.033,n)
    g.band(m.inlay,q,-.049,.049,.061,.029,.008,n,b)
    g.band(iron,q,.036,.071,.047,.021,.004,n,b)
    if(fine){
      g.band(copperOxide,q,-.087,-.052,.047,.028,.004,n,b)
      g.band(carbon,q,.026,.049,.028,0,.004,n,b)
      g.band(bluing,p,.058,.134,.051,.027,.006,n,b)
      if(i%2===1)g.band(zinc,q,.057,.075,.033,0,.004,n,b)
    }
  }
  const transducer:V=[.439,1.183,.036]
  g.box(m.tread,transducer,[.446,.298,.278],cut)
  manometer(a,add(transducer,[-.071,.011,.181]),front,.094)
  g.box(m.frame,[.053,.667,.094],[.264,.291,.291],cut)
  const trap:V=[-.457,0,-.057]
  g.turn(m.tread,trap,[[.816,0],[.832,.071],[1.185,.219],[1.758,.219],[1.843,.171],[1.862,0]],n,upright)
  g.band(m.trim,trap,1.086,1.17,.221,.106,.009,n,upright)
  g.band(iron,trap,1.7,1.79,.248,.176,.011,n,upright)
  g.band(bluing,trap,1.821,1.933,.107,.036,.007,n,upright)
  g.band(m.inlay,trap,.792,.921,.093,0,.007,n,upright)
  g.box(iron,[-.239,1.683,.111],[.469,.223,.237],cut)
  vents(a,[-.257,1.703,.237],front,.307,.124,4,m.trim)
  g.band(m.frame,c,1.304,2.543,.056,0,.009,n,upright)
  g.band(iron,c,2.371,2.538,.096,0,.009,n,upright)
  g.pipe(m.tread,[-.55,2.477,.013],[.487,2.477,.013],.031,n)
  for(const s of signs) {
    const b=s>0?front:aft
    stamp(a,m.inlay,[-.384,2.477,.042*s],b,clip(.402,.237,[.037,.051,.02,.017]),.035,.009)
    if(fine) {
      for(const j of signs)pinhead(a,[-.384+j*.114,2.477,.042*s],b,.016)
      g.band(zinc,c,2.283+.051*s,2.311+.051*s,.069,.047,.005,n,upright)
    }
  }
  if(fine){
    // Pressure taps return on the service face. A second, armoured
    // cable enters the sampling box through the lower dust boot.
    line(a,bitumen,[[-.457,.868,-.113],[-.379,.731,-.239],[.032,.594,-.212],[.029,.602,.044]],.023,.074)
    for(const s of signs){
      const u:V=[.51+.054*s,1.159,-.047],v:V=[.107,.737,.208]
      braid(a,cubic(u,[.602+.049*s,.818,.14],[.302,.741+s*.064,.194],v),.014,copperOxide)
      ferrule(a,add(u,[0,-.091,.044]),[0,-1,.27],.021)
    }
    const p:V=[.043,.679,.256]
    stamp(a,iron,p,front,clip(.211,.183,.023),.052,.007)
    pinhead(a,add(p,[.051,.022,0]),front,.017,m.signal)
    for(const y of [1.277,1.543]) {
      g.band(bluing,trap,y-.023,y+.027,.221,.196,.007,n,upright)
      g.box(zinc,[-.455,y,.167],[.126,.073,.059],.009)
      bolt(a,[-.455,y,.1965],front,.02)
    }
    g.band(iron,trap,.772,.849,.055,0,.004,6,upright)
    const q=tangent(trap,upright,.219,n,0,1.497)
    bleed(a,q.c,q.axes,.064,.142,m.tread,rust)
    g.band(m.trim,[.392,2.477,.013],-.065,.079,.059,0,.008,n,across)
    bearing(a,[0,2.537,0],table,.066,zinc)
    for(const s of signs)g.band(iron,[.024,2.172,-.063],.318,.382,.07,.048,.009,n,side(s))
  }
}

