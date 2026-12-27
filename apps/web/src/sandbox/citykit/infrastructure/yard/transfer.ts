/** Short-stroke machine service jacks. A high rack pawl on alpine units,
 * a folding worm-driven wedge for polar shops, a bottle jack with guided
 * twin returns in the dry yard. The worn toe contact plane stays common. */
import {type V,add} from '../../../vessel/geometry.ts'
import {type Stock,signs,front,upright,across,line,gasket} from '../stock.ts'
import {aft,bearing,bolt,braid,chevrons,clip,cubic,iron,number,pinhead,scuff,side,slip,stamp,table,tag,vents,zinc} from '../precision.ts'
import {bitumen,bleed,bluing,carbon,patch,rust,salt} from '../aging.ts'
import {manometer} from '../overhead/pressure.ts'
import {motor,spring} from './fittings.ts'

export function jack(a:Stock){
  const {g,m,fine,cut}=a
  // Undercut shoe, with the serrations and central land both at datum.
  const w=a.frost?.26:a.dust?.22:.191
  g.box(m.frame,[0,.122,.245],[w+.019,.082,.322],cut*.38)
  g.box(scuff,[0,.163,.28],[w,.019,.249],cut*.23)
  g.box(iron,[0,.174,.279],[.052,.011,.217],cut*.12)
  for(const s of signs)for(const j of [1,2])
    g.box(j===1?zinc:bluing,[s*(j*.138+.146)*w,.172,.277],[.017,.015,.214],cut*.13)
  // A low tapered nose and a replaceable wear strip below the toe land.
  g.loft(iron,[[.379,w*.48,.039,.008],[.419,w*.434,.035,.008],[.449,w*.371,.014,.005,0,.023]],[0,.121,0],front)
  if(fine){
    for(const s of signs){
      const p:V=[s*(w+.019)*.5,.122,.301]
      for(const z of [-.038,.042])pinhead(a,add(p,[0,0,z]),side(s),.014)
      bleed(a,add(p,[0,0,-.032]),side(s),.026,.031,m.frame,a.frost?salt:rust)
    }
    g.box(zinc,[0,.15,.439],[w*.664,.014,.036],.003)
  }
  if(a.frost)return wedge(a)
  if(a.dust)return bottle(a)
  const n=fine?18:8
  for(const s of signs){
    const x=.188*s
    g.loft(iron,[[0,.404,.061,.028],[.047,.403,.067,.024],[.103,.359,.051,.018]],[x,0,-.033],upright)
    g.box(m.frame,[x,.363,-.052],[.071,.542,.133],cut*.61)
    g.beam(m.trim,[x,.107,-.292],[x,.408,-.067],.077,.058,cut*.38)
    g.box(slip,[.139*s,.441,.079],[.041,.705,.074],cut*.33)
    if(fine) {
      bolt(a,[x,.103,.247],table,.019)
      g.box(iron,[.141*s,.628,.127],[.057,.247,.047],.007)
      for(const y of [.547,.701])pinhead(a,[.141*s,y,.1505],front,.017)
      g.box(m.inlay,[.186*s,.462,.003],[.093,.187,.23],.012)
      for(const y of [.41,.519])bolt(a,[.2325*s,y,.069],side(s),.021)
      bleed(a,[.2325*s,.519,.069],side(s),.047,.074,m.inlay)
    }
  }
  g.box(m.tread,[0,.081,-.192],[.384,.127,.449],cut*.74)
  g.box(m.inlay,[0,.221,.106],[.342,.183,.167],cut)
  g.box(m.trim,[0,.788,.014],[.347,.134,.302],cut)
  g.band(iron,[0,.881,0],-.051,.023,.126,0,.009,n,upright)
  g.box(iron,[0,.471,-.014],[.146,.634,.13],cut*.47)
  for(let i=0;i<11;i++)g.box(i===7?bluing:zinc,[0,.181+.051*i,.054],[.148,.034,.064],cut*.17)
  const q:V=[0,.343,-.164]
  g.band(m.panel,q,-.144,.141,.189,0,.016,n,across)
  g.band(iron,q,.126,.242,.123,0,.016,n,across)
  // A ratchet wheel bears on the rear of the rack. The crank runs in
  // front of it on the outer shaft, clear of the release pawl.
  g.band(bluing,q,.204,.283,.054,0,.006,n,across)
  g.beam(m.trim,[.281,.353,-.161],[.281,.612,-.343],.058,.046,cut*.48)
  g.pipe(gasket,[.259,.612,-.343],[.436,.612,-.343],.038,n)
  g.band(iron,[-.13,.343,-.164],-.116,.072,.13,0,.013,n,across)
  stamp(a,m.panel,[-.256,.341,-.155],side(-1),clip(.262,.227,.058),.061,.012)
  g.box(m.inlay,[0,.217,-.341],[.311,.159,.177],cut)
  g.box(iron,[0,.203,-.414],[.337,.114,.061],cut*.46)
  g.box(m.frame,[.21,.526,-.127],[.079,.132,.149],cut*.61)
  g.beam(m.trim,[.238,.537,-.093],[.231,.467,-.206],.043,.03,cut*.31)
  // The outer lugs connect the toe block to the sliding guides.
  for(const s of signs){
    g.box(iron,[.149*s,.248,.067],[.091,.186,.111],cut*.51)
    g.box(m.panel,[.151*s,.302,.113],[.085,.213,.059],cut*.43)
  }
  line(a,iron,[[-.161,.103,-.311],[-.161,.647,-.307],[.155,.647,-.307],[.155,.104,-.311]],.022,.073)
  // Pawl cross-pin and the folded release lever seated on the rack.
  g.band(zinc,[0,.483,.11],-.18,.199,.038,0,.005,n,across)
  g.beam(m.trim,[-.179,.491,.109],[-.216,.669,.218],.039,.031,cut*.34)
  g.pipe(iron,[-.321,.662,.208],[-.179,.662,.208],.023,n)
  braid(a,cubic([-.167,.56,-.113],[-.327,.607,-.399],[-.183,.352,-.427],[-.139,.259,-.387],fine?12:6),.012,gasket,fine?8:5)
  if(!fine)return
  bearing(a,[.302,.343,-.164],side(1),.038,zinc)
  bearing(a,[-.256,.343,-.164],side(-1),.079,m.inlay)
  for(let j=0;j<16;j++){
    const t=j*Math.PI/8
    g.turn(j===2?rust:scuff,q,[[.153,.117],[.159,.137],[.201,.141],[.213,.115]],2,across,t-.147,t+.147)
  }
  bearing(a,[.248,.542,-.115],side(1),.044,iron)
  for(const s of signs){
    g.band(iron,[.349+s*.061,.612,-.343],-.012,.012,.043,.027,.004,12,across)
    g.box(bluing,[s*.18,.082,.206],[.083,.069,.165],.009)
    pinhead(a,[s*.18,.1165,.241],table,.017)
    bolt(a,[s*.151,.361,.1425],front,.022)
    g.box(m.trim,[s*.171,.611,-.136],[.103,.123,.146],.013)
    bolt(a,[s*.2225,.61,-.144],side(s),.024)
  }
  tag(a,[0,.196,-.448],aft,.258,'lift')
  g.pipe(gasket,[-.104,.647,-.307],[.101,.647,-.307],.032,n)
  chevrons(a,[0,.258,.194],front,.158,.039,4,m.accent)
  bleed(a,[-.256,.312,-.149],side(-1),.076,.053,m.panel,carbon)
  patch(a,[0,.772,.165],front,.162,.071)
  tag(a,[0,.794,-.14],aft,.246,'lift')
  for(let j=-2;j<=2;j++)g.box(zinc,[j*.035,.904,0],[.014,.013,.164],.003)
  for(const s of signs)bolt(a,[.124*s,.237,.1895],front,.019)
  for(let k=0;k<8;k++){
    const t=k*Math.PI/4
    bolt(a,[.14,.343+.15*Math.sin(t),-.164+.15*Math.cos(t)],side(1),.017)
  }
}

function wedge(a:Stock){
  const {g,m,fine,cut,facets:n}=a
  // Rack for a low-profile approach. The travelling crosshead takes
  // the toe between two scissor pairs. Each pair has its own sliding nut.
  g.box(iron,[0,.063,-.199],[.642,.122,.804],cut)
  g.box(m.inlay,[0,.347,-.105],[.623,.125,.518],cut)
  stamp(a,m.panel,[0,.426,-.121],table,clip(.592,.43,[.071,.033,.087,.061]),.046,.013)
  g.box(m.inlay,[0,.24,.126],[.214,.281,.13],cut*.42)
  g.box(iron,[0,.308,.177],[.257,.101,.059],cut*.39)
  g.box(bluing,[0,.199,-.496],[.581,.299,.239],cut)
  motor(a,[0,.204,-.51],aft,.117,.157,m.trim)
  g.box(m.frame,[0,.328,-.488],[.464,.163,.211],cut)
  for(const s of signs) {
    const x=.266*s,b=side(s)
    g.box(m.inlay,[x,.042,-.148],[.148,.084,.777],cut*.6)
    g.box(m.trim,[x,.091,-.134],[.155,.068,.728],cut*.43)
    g.box(gasket,[.19*s,.432,-.127],[.147,.044,.303],cut*.48)
    g.beam(m.trim,[.32*s,.101,-.336],[.32*s,.334,.112],.071,.049,cut*.32)
    g.beam(m.frame,[.367*s,.333,-.335],[.367*s,.103,.111],.073,.052,cut*.33)
    for(const [z,y] of [[-.335,.101],[-.335,.333],[.112,.105],[.112,.335],[-.112,.216]]){
      const p:V=[0,y,z]
      g.band(bluing,p,.213,.404,.052,0,.006,n,b)
      if(fine)bearing(a,add(p,[.403*s,0,0]),b,.034,m.trim)
    }
    g.pipe(slip,[.265*s,.153,-.466],[.265*s,.153,.196],.019,n)
    // A thrust block takes the screw at the fixed pivot. The moving
    // trunnion at the other end is captured on the same line.
    for(const z of [-.334,.111]){
      g.box(iron,[.264*s,.138,z],[.109,.121,.081],cut*.34)
      g.band(zinc,[.265*s,.153,z],-.051,.056,.035,.014,.004,n,front)
    }
    g.band(bluing,[.265*s,.153,.193],-.031,.022,.036,0,.005,8,front)
    g.box(iron,[s*.275,.32,-.458],[.187,.214,.211],cut*.64)
    g.box(m.frame,[.235*s,.271,-.421],[.169,.233,.217],cut)
    if(fine){
      for(let i=0;i<5;i++){
        const d=-.102+i*.031
        g.band(iron,[.265*s,.153,0],d,d+.014,.025,.013,.002,9,front)
      }
      g.band(m.trim,[.265*s,.153,0],-.26,-.145,.036,.013,.006,n,front)
      for(const z of [-.071,.014,-.181,-.256])g.box(iron,[.19*s,.456,z],[.131,.011,.021],.002)
      g.box(m.panel,[.249*s,.415,-.464],[.159,.066,.182],.011)
      bolt(a,[.249*s,.448,-.462],table,.021)
      pinhead(a,[.265*s,.153,.215],front,.018,slip)
      for(const z of [-.175,-.23])g.band(iron,[.265*s,.153,0],z-.009,z+.009,.043,.018,.003,n,front)
      for(const z of [-.226,-.032])pinhead(a,[.19*s,.454,z],table,.017,zinc)
      bolt(a,[.266*s,.125,.193],table,.023)
      bleed(a,[.3115*s,.392,-.244],b,.036,.087,m.inlay,salt)
      vents(a,[.379*s,.307,-.457],b,.147,.119,4,m.trim)
      bleed(a,[.3685*s,.266,-.431],b,.041,.042,iron,salt)
    }
  }
  line(a,iron,[[-.217,.353,-.498],[-.192,.602,-.555],[.186,.602,-.555],[.218,.349,-.497]],.027,.077)
  g.band(m.trim,[0,.602,-.555],-.143,.147,.038,0,.006,n,across)
  if(fine){
    const p:V=[0,.43,-.157]
    tag(a,p,table,.187,'lift')
    stamp(a,m.inlay,[0,.432,-.047],table,clip(.173,.089,.013),.023,.006)
    number(a,'L13',[0,.432,-.047],table,.041,m.signal)
    for(const x of [-.122,.116]){
      g.box(bluing,[x,.418,-.503],[.171,.094,.145],.013)
      g.box(x<0?m.accent:m.trim,[x,.469,-.503],[.128,.035,.097],.009)
    }
    g.pipe(gasket,[-.166,.465,-.521],[-.171,.586,-.552],.021,10)
    chevrons(a,[0,.323,.211],front,.193,.043,5,m.accent)
    stamp(a,m.inlay,[0,.067,.219],front,clip(.362,.069,.019),.048,.006)
    for(const x of [-.138,.137])bolt(a,[x,.067,.219],front,.017)
    for(const x of [-.061,.061])pinhead(a,[x,.277,.2065],front,.021)
    g.pipe(bitumen,[-.177,.586,-.552],[-.183,.422,-.464],.019,n)
  }
}

function bottle(a:Stock){
  const {g,m,fine,cut,facets:n}=a,c:V=[0,0,-.055]
  stamp(a,iron,[0,.113,-.117],table,clip(.645,.679,[.091,.034,.131,.117]),.102,.016)
  for(const s of signs) {
    const x=.278*s,b=side(s)
    g.loft(m.tread,[[0,.404,.079,.027],[.062,.389,.081,.03],[.119,.287,.058,.013]],[x,0,.015],upright)
    spring(a,[.207*s,.114,-.122],[.207*s,.689,-.073],.039,11,bluing)
    g.box(m.inlay,[.209*s,.672,-.045],[.118,.092,.184],cut*.48)
    g.box(zinc,[.154*s,.401,.121],[.059,.594,.061],cut*.41)
    g.box(iron,[.17*s,.281,.128],[.114,.154,.084],cut*.52)
    if(fine){
      bolt(a,[x,.119,.183],table,.022)
      bolt(a,[.227*s,.301,.13],b,.027)
      g.band(zinc,[.207*s,.644,-.081],-.034,.027,.056,.023,.007,n,upright)
      g.box(m.panel,[.227*s,.139,-.146],[.159,.093,.173],.013)
      g.band(iron,[.207*s,.187,-.116],-.025,.029,.051,.029,.004,n,upright)
      bolt(a,[.278*s,.119,.284],table,.023)
      bolt(a,[.268*s,.673,-.044],b,.024)
      bleed(a,[.268*s,.675,-.043],b,.047,.035,m.inlay,rust)
      pinhead(a,[.157*s,.544,.1515],front,.022)
    }
  }
  g.box(m.frame,[0,.191,.116],[.407,.116,.131],cut*.57)
  g.band(m.inlay,c,.094,.471,.151,0,.017,n,upright)
  g.band(iron,c,.367,.479,.168,.119,.013,n,upright)
  g.band(slip,c,.423,.686,.093,0,.009,n,upright)
  stamp(a,m.trim,[0,.711,-.007],table,clip(.484,.329,[.034,.046,.089,.083]),.096,.011)
  g.band(iron,c,.677,.787,.122,0,.014,n,upright)
  g.band(scuff,c,.763,.83,.147,0,.011,n,upright)
  g.box(bluing,[0,.184,-.323],[.217,.167,.157],cut)
  // The pump acts through its own plunger. A rigid delivery line and
  // foot-mounted relief valve return oil beneath the ram collar.
  g.band(m.frame,[0,0,-.247],.087,.308,.063,0,.009,n,upright)
  g.band(slip,[0,0,-.247],.258,.364,.034,0,.006,n,upright)
  g.beam(iron,[0,.352,-.247],[0,.295,-.352],.06,.085,cut*.33)
  line(a,bluing,[[.076,.169,-.305],[.226,.178,-.311],[.252,.204,-.206],[.138,.241,-.071]],.025,.059)
  g.band(m.trim,[.224,0,-.311],.146,.254,.044,0,.005,8,upright)
  g.band(iron,[.224,0,-.311],.226,.284,.061,0,.007,n,upright)
  for(const s of signs)g.box(m.trim,[.149*s,.618,.111],[.096,.116,.112],cut*.41)
  g.band(iron,[0,.239,-.322],-.136,.136,.054,0,.007,n,across)
  g.pipe(m.trim,[0,.223,-.32],[0,.843,-.636],.022,n)
  g.pipe(bitumen,[0,.691,-.558],[0,.897,-.664],.034,n)
  if(fine) {
    g.band(m.accent,[.224,0,-.311],.262,.289,.049,0,.006,8,upright)
    g.pipe(iron,[.169,.299,-.309],[.277,.299,-.309],.015,8)
    g.pipe(bitumen,[0,.253,-.337],[0,.358,-.39],.036,n)
    g.pipe(m.accent,[0,.713,-.569],[0,.759,-.593],.039,n)
    for(let k=-2;k<=2;k++){
      const h=k*.041,r=Math.sqrt(.124**2-h*h)
      g.box(k===-1?bluing:iron,[h,.833,-.055],[.027,.017,2*r],.004)
    }
    for(const s of signs){
      g.box(iron,[s*.151,.607,.165],[.069,.071,.038],.006)
      pinhead(a,[s*.151,.612,.184],front,.019)
    }
    g.box(m.panel,[0,.657,.13],[.184,.12,.059],.009)
    tag(a,[0,.659,.164],front,.142,'pressure')
    g.band(zinc,[0,0,-.247],.283,.318,.066,.023,.004,n,upright)
    braid(a,cubic([-.116,.195,-.071],[-.262,.207,-.166],[-.27,.276,-.23],[-.17,.311,-.319]),.013,bluing)
    manometer(a,[-.224,.311,-.319],side(-1),.063)
    g.pipe(iron,[-.194,.314,-.319],[-.067,.241,-.314],.029,n)
    bearing(a,[.133,.239,-.322],side(1),.046,zinc)
    for(let k=0;k<5;k++)g.band(bluing,c,.496+k*.021,.509+k*.021,.103,.074,.004,n,upright)
    g.band(zinc,c,.317,.343,.158,.116,.004,n,upright)
    for(const j of signs)bolt(a,[.098*j,.194,.1815],front,.021)
    g.box(m.inlay,[0,.298,.087],[.157,.121,.056],.012)
    patch(a,[0,.298,.115],front,.123,.092)
    chevrons(a,[0,.223,.186],front,.128,.033,3,m.accent)
  }
}
