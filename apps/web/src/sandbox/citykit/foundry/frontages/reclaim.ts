import {add,Y,Z,type V} from '../../../vessel/geometry'
import {vertical,front,lateral,sides,steel,socketHead} from '../form.ts'
import {cast,basalt,slag} from '../mineral.ts'
import {scuff,weep} from '../wear.ts'
import {black,gum,bronze,iron,boltSet,sector,vernier,type Bench} from '../kiosk/fixtures.ts'
import {lead,nickel,oak,pitch,arc,tag,rubbedTop} from './hardware.ts'
import {brass,silver,worn,carbon,paper,felt,green,chain,gear,ingot,rotor,witness,mass,weightMeter} from './assay.ts'
import {purge} from './yards.ts'
import {hanging,indigo} from './textiles.ts'

// Auction tags are folded over the actual bin return and captured
// with steel rivets. One compartment is open after the last bid.
function bid(b:Bench,p:V,key:number){
  const {g,fine}=b
  g.box(gum,p,[.237,.094,.038],.008)
  g.box(paper,add(p,[0,.016,.017]),[.207,.106,.012],.004)
  tag(b,add(p,[0,.014,.023]),.183,.064,'LOT '+key,carbon)
  if(fine)for(const s of sides)
    socketHead(g,add(p,[s*.091,.055,.023]),Z,.004)
}

// Curved pass-over. The bowed rim is open toward the arcade, with a
// deep shadow box in lieu of transparent panels requiring a separate pass.
function arcCase(b:Bench){
  const {g,m,n,fine}=b,c:V=[0,.893,-.032]
  cast(g,basalt,[0,.161,.364],front,1.429,.322,.774,fine,{ties:[4,1],batter:[.117,.112],lot:139})
  g.box(m.frame,[0,.464,-.063],[1.113,.332,.577],.034)
  purge(b,-.239,.455,.241,.497,.229)
  g.box(iron,[.263,.459,.248],[.367,.173,.066],.009)
  tag(b,[.266,.461,.281],.344,.106,'LOTS')
  for(const s of sides){
    const p=add(c,[s*.614,0,0])
    g.band(lead,p,-.048,.049,.393,0,.027,n*3,lateral)
    g.band(m.panel,p,-.078,.082,.339,0,.021,n*2,lateral)
    g.band(black,p,-.096,.093,.181,0,.012,n*2,lateral)
    gear(b,add(p,[.094*s,0,0]),s<0?[[-1,0,0],Y,[0,0,-1]]:lateral,.143,.057,24,bronze)
    g.box(lead,[s*.593,.641,-.061],[.191,.221,.421],.026)
  }
  sector(g,m.frame,c,[[-.617,.389],[-.617,.437],[.612,.437],[.612,.389]],n*3,lateral,2.363,6.765)
  sector(g,iron,c,[[-.657,.415],[-.659,.446],[.64,.446],[.64,.415]],n*2,lateral,5.209,6.614)
  g.box(black,[0,.607,.162],[1.131,.134,.523],.016)
  g.box(oak,[0,.698,.096],[1.272,.056,.697],.012)
  g.box(felt,[.003,.729,.111],[1.16,.02,.611],.007)
  // Compare two salvaged coil armatures and a row of contact weights.
  for(const s of sides){
    const x=s*.277
    rotor(b,[x,.846,.053],.482,s>0?brass:nickel)
    for(const k of sides){
      g.box(iron,[x+k*.184,.766,.044],[.043,.063,.175],.008)
      g.box(gum,[x+k*.189,.79,.046],[.05,.051,.134],.006)
    }
    bid(b,[x,.678,.449],83+s)
    for(let i=0;i<3;i++){
      mass(b,[x+(i-1)*.117,.739,.283],.041,.128-i*.016,i===0?brass:worn)
    }
  }
  g.box(black,[0,.858,-.262],[1.043,.301,.111],.009)
  for(let j=0;j<7;j++){
    const x=(j-3)*.133
    g.box(green,[x,.894,-.207],[.101,.178,.019],.006)
    g.box(iron,[x,.919,-.192],[.071,.031,.037],.004)
    if(fine)socketHead(g,[x,.856,-.1975],Z,.007)
  }
  g.box(black,[0,1.241,.129],[1.248,.113,.124],.017)
  g.box(arc,[0,1.193,.149],[1.119,.026,.066],.008)
  b.tube(iron,[[-.633,1.038,.206],[-.633,1.096,.429],[.632,1.096,.429],[.632,1.04,.201]],.018,.043)
  if(fine){
    boltSet(g,[.263,.459,.281],.319,.137,.007)
    rubbedTop(b,[0,.726,-.194],1.076,.054,3)
    for(const s of sides)weep(g,[s*.474,.303,.364],[.004,-.109,0],Z,.024)
  }
}

// Cold storage. The heavy lid is shown part way through its lift stroke.
// Its circuit warms the two seals while a shallow shelf holds tested metal.
function warmer(b:Bench){
  const {g,n,m,fine}=b
  g.box(pitch,[0,.039,.021],[1.246,.078,.636],.017)
  g.loft(m.frame,[[.064,.651,.329,.057],[.127,.754,.412,.073],
    [.448,.693,.363,.074],[.53,.681,.348,.067]],[0,0,.004],vertical)
  g.box(m.inlay,[0,.329,.351],[1.231,.312,.147],.027)
  weightMeter(b,[-.151,.344,.451],.423,615)
  vernier(b,[.294,.341,.438],.097,.729)
  for(const x of [-.536,.528]){
    g.box(lead,[x,.335,.437],[.131,.219,.071],.009)
    g.box(black,[x,.353,.479],[.081,.149,.029],.008)
    g.band(bronze,[x,.359,.491],-.036,.03,.034,0,.003,n,front)
    g.box(gum,[x,.322,.521],[.037,.091,.023],.004)
    if(fine)socketHead(g,[x,.364,.521],Z,.012)
  }
  g.box(lead,[.004,.548,.008],[1.369,.109,.707],.022)
  g.box(nickel,[0,.616,.009],[1.318,.063,.678],.014)
  g.box(black,[0,.653,.015],[1.222,.054,.571],.011)
  g.box(felt,[0,.684,.017],[1.18,.034,.517],.007)
  for(const s of sides){
    const x=s*.453
    g.box(iron,[x,.684,-.319],[.206,.243,.147],.023)
    g.band(lead,[x,.738,-.333],-.139,.139,.084,0,.011,n,lateral)
    g.band(bronze,[x,.738,-.333],-.087,.088,.089,0,.006,n,lateral)
    const u=s*.621
    g.beam(lead,[u,.612,.179],[u,1.163,-.231],.061,.069,.011)
    g.pipe(nickel,[u,1.032,-.143],[u,1.342,-.356],.019,n)
  }
  g.loft(m.panel,[[.727,.638,.086,.031,0,.327],[.895,.672,.099,.061,0,.341],
    [1.332,.679,.093,.044,0,.377],[1.464,.641,.073,.033,0,.389]],[0,0,0],vertical)
  g.box(carbon,[0,1.162,-.273],[1.178,.444,.073],.036)
  g.box(iron,[0,1.162,-.232],[1.084,.397,.043],.021)
  for(let j=0;j<7;j++){
    const x=(j-3)*.136
    g.box(black,[x,1.172,-.211],[.107,.272,.021],.007)
    g.box(arc,[x,1.172,-.201],[.046,.231,.019],.007)
  }
  b.tube(iron,[[-.219,1.394,-.383],[-.219,1.526,-.384],[.218,1.526,-.384],[.218,1.409,-.383]],.022,.037)
  witness(b,[-.334,.701,-.034],green)
  for(let i=0;i<3;i++){
    ingot(b,[.043,.701,.119-i*.116],i===0?worn:silver)
    ingot(b,[.358,.701,.128-i*.131],i===1?brass:silver,.231)
  }
  for(let k=0;k<2;k++){
    const x=.045+.313*k
    b.tube(iron,[[x,.648,-.171],[x,.788,-.172],[x,.788,.19],[x,.666,.219]],.008,.039)
    g.box(lead,[x,.706,.222],[.059,.056,.059],.004)
  }
  bid(b,[.017,.637,.367],41)
  if(fine){
    for(const s of sides){
      if(s===1)boltSet(g,[0,1.162,-.2105],1.036,.337,.008)
      scuff(g,[.374*s,.6475,.305],[.528*s,.6475,.313],Y,.013,21)
    }
  }
}

// A stepped lay-out bench for reclaimed bearing sets. The lowest steel
// drawer is open, with its inserts still waiting to be counted and ticketed.
function trays(b:Bench){
  const {g,n,m,fine}=b
  cast(g,slag,[0,.182,.262],front,1.413,.364,.72,fine,{ties:[5,1],lot:8})
  g.box(m.inlay,[0,.566,-.287],[1.449,.431,.309],.036)
  for(const x of [-.689,0,.689])g.box(lead,[x,.53,.051],[.075,.383,.494],.013)
  g.box(black,[0,.421,.054],[1.337,.136,.683],.017)
  for(const x of [-.598,-.124,.124,.598])g.box(lead,[x,.463,.196],[.076,.037,.429],.004)
  for(const s of sides){
    const x=.341*s,z=s===1?.278:.077
    g.box(black,[x,.539,z],[.609,.178,.426],.014)
    g.box(oak,[x,.62,z],[.601,.049,.389],.006)
    if(s===1)for(let j=0;j<4;j++)ingot(b,[x+(j%2-.5)*.261,.6445,z+(j<2?.091:-.083)],j%2?brass:silver,.217)
    g.box(m.frame,[x,.556,z+.209],[.644,.259,.072],.015)
    b.tube(iron,[[x-.132,.566,z+.237],[x-.132,.574,z+.284],[x+.137,.574,z+.284],[x+.137,.567,z+.237]],.011,.022)
  }
  for(let k=0;k<2;k++){
    const y=.814+k*.287,z=.024-k*.258
    g.box(black,[0,y-.051,z],[1.487,.08,.411],.012)
    g.box(m.tread,[0,y,z],[1.41,.047,.389],.006)
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.342
      g.box(felt,[x,y+.027,z],[.317,.029,.309],.009)
      gear(b,[x,y+.067,z],vertical,.131,.048,17+(j%3),j===2?brass:steel)
      if(k===1&&j!==3)g.band(bronze,[x,y,z],.081,.142,.048,0,.007,n,vertical)
    }
    for(const s of sides)bid(b,[s*.286,y-.033,z+.211],5+k*2+s)
  }
  for(const s of sides){
    g.beam(iron,[s*.694,.596,-.286],[s*.694,1.163,-.278],.113,.124,.009)
    b.tube(lead,[[s*.685,.568,.203],[s*.699,1.083,.198],[s*.688,1.373,-.293],[s*.68,.627,-.413]],.024,.071)
  }
  g.pipe(iron,[-.694,1.351,-.289],[.689,1.351,-.287],.029,n)
  hanging(b,[-.477,1.362,-.28],.284,.261,.018,indigo,71,.869,.084)
  for(const s of sides){
    const x=.719*s
    g.box(iron,[x,.697,-.196],[.082,.616,.229],.021)
    g.box(lead,[s*.756,.686,-.184],[.056,.407,.17],.007)
    g.band(bronze,[s*.761,.807,-.191],-.032,.032,.063,0,.004,n,lateral)
    if(fine){
      socketHead(g,[s*.793,.807,-.191],[s,0,0],.022)
      socketHead(g,[s*.784,.532,-.19],[s,0,0],.019)
    }
  }
  if(fine){
    for(const x of [-.583,.613])socketHead(g,[x,.556,x<0?.322:.523],Z,.008)
    chain(b,[.698,1.007,.203],[.554,.626,.49],13)
  }
}

export function reclaim(b:Bench){
  if(b.theme==='alpine')arcCase(b)
  else if(b.theme==='ice')warmer(b)
  else trays(b)
}
