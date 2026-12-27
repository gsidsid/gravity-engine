import { metal } from '../../../port/metalwork.ts'
import { type V,type Axes,Y,add,mul,roll } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, across, upright, down, socket, gasket, line } from '../stock.ts'
import {
  aft,bearing,bezel,bolt,braid,bronzePatina,chevrons,clip,cubic,ferrule,iron,pinhead,
  scuff,side,spot,stamp,table,tag,vents,zinc,hinge,slip,grease,
} from '../precision.ts'
import { bitumen,bleed,bluing,carbon,copperOxide,patch,rust,salt } from '../aging.ts'
import { hem,membrane } from '../skins.ts'
import { spring } from '../yard/fittings.ts'
import { roof } from './curbs.ts'
import { lifeline } from './lifeline.ts'

/** Roof access from a fixed ladder. Threshold is at roof level plus
 * 210 mm. The open side faces the serviced machinery. */
function entry(a:Stock) {
  const {g,m,fine,frost,dust,cut}=a,n=fine?16:8
  for(const s of signs){
    const x=.568*s
    g.box(iron,[x,.102,-.091],[.157,.204,1.419],cut*.54)
    g.box(m.trim,[0,.091,.532*s-.078],[.979,.182,.146],cut*.62)
    g.box(gasket,[x,.21,-.088],[.174,.062,1.442],cut*.34)
    line(a,m.trim,[[.344*s,.151,-.582],[.344*s,1.238,-.567],[.527*s,1.232,-.074],[.539*s,.204,.117]],.04,.17)
    g.box(iron,[x,.282,.108],[.149,.178,.241],cut*.41)
    g.band(m.frame,[.537*s,.343,.095],-.043,.109,.062,.027,.009,n,upright)
    if(fine){
      const q:V=[.344*s,.981,-.58]
      g.band(m.tread,q,-.221,.043,.053,0,.008,n,upright)
      g.box(zinc,[.346*s,.305,-.613],[.103,.191,.123],.009)
      bolt(a,[.346*s,.298,-.5515],front,.031)
      for(const z of [-.641,-.143,.463])bolt(a,[x,.241,z],table,.019)
      for(let j=0;j<5;j++)g.band(j===4?scuff:bluing,q,-.198+.044*j,-.179+.044*j,.057,.043,.003,10,upright)
      for(const t of signs)bolt(a,[x,.371,.108+t*.078],table,.023)
      line(a,iron,[[.533*s,.15,.109],[.487*s,.266,.278],[.499*s,.158,.491]],.026,.049)
    }
  }
  g.box(m.frame,[0,.139,.632],[1.427,.139,.157],cut*.51)
  if(fine){
    for(let k=0;k<10;k++){
      const x=.127*(k-4.5)
      g.box(k===7?bluing:zinc,[x,.195,.632],[.072,.047,.099],.006)
      for(const s of signs)g.box(scuff,[x,.217,.631+.029*s],[.056,.012,.011],.002)
    }
    for(const s of signs){
      const p:V=[.47*s,.144,.719]
      stamp(a,iron,p,front,clip(.421,.119,.014),.036,.008)
      chevrons(a,add(p,[0,.002,.007]),front,.319,.062,5)
      for(const k of signs)bolt(a,add(p,[.184*k,0,0]),front,.015)
    }
  }
  g.pipe(m.trim,[-.367,.333,-.571],[.364,.333,-.571],.029,n)
  if(frost) {
    // Deep vestibule with a sliding wind shutter parked in the left jamb.
    for(const s of signs){
      const x=.616*s
      g.box(m.panel,[x,1.224,-.174],[.103,2.183,1.272],cut)
      g.box(iron,[x,1.234,.417],[.163,2.254,.147],cut*.59)
      const p:V=[.692*s,1.136,-.201],b=side(s)
      bezel(a,p,b,.949,1.654,.106,.087,.041,m.inlay,m.trim)
      // The pane remains above grab height. The thermal break and
      // four clamp rails are outside the clear shaft.
      g.box(m.inlay,[.623*s,1.418,-.789],[.178,1.663,.149],cut)
      for(const j of signs)g.box(zinc,[.596*s,1.742+.121*j,-.827],[.122,.067,.167],cut*.43)
      g.box(m.inlay,[.551*s,1.419,-.24],[.087,.713,.706],cut)
      if(fine){
        const q=spot(p,b,0,0,-.01886)
        stamp(a,iron,spot(q,b,0,.316,.027),b,clip(.713,.408,.073),.061,.013)
        stamp(a,m.glass,spot(q,b,0,.317,.041),b,clip(.561,.317,.063),.023,.008)
        vents(a,spot(q,b,0,-.519,.017),b,.576,.196,5,iron)
        bleed(a,spot(q,b,-.218,.073),b,.129,.376,m.trim,salt)
        for(const j of signs) {
          const u=.379*j
          for(const v of [-.688,-.191,.59])bolt(a,spot(q,b,u,v),b,.021)
          g.beam(m.inlay,spot(q,b,u,-.337,.026),spot(q,b,u,.43,.026),.072,.047,cut*.31)
          g.box(zinc,spot(q,b,.119*j,.314,.049),[.029,.356,.031],.005)
        }
        line(a,m.trim,[spot(q,b,-.186,-.119),spot(q,b,-.147,-.121,.097),spot(q,b,.177,-.121,.096),spot(q,b,.199,-.106)],.026,.058)
        g.box(m.frame,[.494*s,1.592,-.193],[.087,.106,.493],.012)
        line(a,m.trim,[[.54*s,.646,.33],[.467*s,.838,.293],[.467*s,1.336,.283],[.546*s,1.414,.29]],.027,.073)
      }
    }
    g.box(m.inlay,[0,1.285,-.759],[1.231,2.152,.123],cut)
    g.box(m.frame,[0,2.313,-.101],[1.469,.131,1.627],cut)
    g.loft(m.panel,[[2.337,.799,.712,.068],[2.443,.307,.651,.091,-.414],[2.508,.151,.613,.041,-.431]],[0,0,-.078],upright)
    for(let k=0;k<4;k++)g.box(m.inlay,[-.716+.04*k,1.275,.591+.053*k],[.176,2.168,.049],cut*.42)
    g.box(iron,[-.663,2.327,.616],[.361,.117,.448],cut)
    // Sealed roller box parked over the side return. The heater
    // feed descends the right jamb to the manual trip.
    g.box(m.inlay,[.032,2.29,.689],[1.386,.124,.176],cut)
    g.box(iron,[.608,1.276,.511],[.166,.512,.207],cut)
    g.box(m.frame,[0,1.382,-.679],[.718,.458,.073],cut)
    if(fine){
      const trip:V=[.608,1.291,.628]
      stamp(a,m.panel,trip,front,clip(.138,.384,.021),.047,.009)
      g.box(m.inlay,add(trip,[0,.067,.011]),[.091,.137,.037],.006)
      g.pipe(m.accent,add(trip,[0,.077,.011]),add(trip,[0,.077,.062]),.033,12)
      line(a,gasket,[[.633,1.455,.521],[.646,1.842,.543],[.588,2.219,.681],[.324,2.281,.692]],.022,.072)
      for(const x of [-.419,-.289,.297,.427]){
        g.band(zinc,[x,2.288,.72],.022,.081,.049,0,.006,12,front)
        pinhead(a,[x,2.288,.801],front,.026)
      }
      vents(a,[.051,1.354,-.626],front,.547,.209,5,m.trim)
      for(const j of signs){
        const x=.423*j
        g.beam(m.trim,[x,2.362,.594],[x,2.449,-.168],.041,.059,.009)
        g.box(m.inlay,[.619*j,1.975,.476],[.19,.201,.123],.012)
        bolt(a,[.619*j,1.975,.5375],front,.027)
      }
      g.box(m.tread,[.591,.489,.446],[.107,.517,.171],.008)
      bleed(a,[.622,1.572,.4905],front,.061,.413,iron,salt)
      for(let k=0;k<4;k++)bolt(a,[.621,.799+.323*k,.4905],front,.021)
      line(a,zinc,[[-.562,1.229,.737],[-.409,1.224,.751],[-.411,.933,.739],[-.563,.932,.737]],.021,.056)
      tag(a,[0,2.3,.781],front,.241,'warning')
    }
  }else if(dust){
    // Braced side towers take a wide canopy. Hot air escapes to the rear.
    for(const s of signs){
      const x=.638*s
      for(const z of [-.679,.404]){
        g.beam(m.trim,[x,.163,z],[.714*s,2.43,z+.079],.081,.097,cut*.39)
        if(fine)bolt(a,[.654*s,.304,z+.041],side(s),.019)
      }
      g.beam(iron,[x,.386,-.673],[.691*s,1.714,.434],.081,.071,cut*.44)
      g.box(m.tread,[x,.859,-.123],[.064,1.049,1.011],cut*.33)
      if(fine)patch(a,[.67*s,.996,-.156],side(s),.309,.188)
    }
    g.box(iron,[0,2.378,.458],[1.567,.102,.153],cut)
    g.box(iron,[0,2.365,-.579],[1.612,.091,.163],cut)
    const cover=(u:number,v:number):V=>[(u-.5)*1.918,2.486-.062*v+.027*Math.sin(43*u),-.931+1.921*v]
    membrane(a,cover,Y,fine?48:16,3,.037,m.tread)
    hem(a,k=>cover(k,1),fine?46:12,.028,rust)
    if(fine)for(const s of signs) {
      g.beam(iron,[.713*s,2.443,-.516],[.709*s,1.704,.032],.059,.078,.007)
      g.box(rust,[.685*s,1.351,.512],[.083,.173,.046],.007)
      bolt(a,[.685*s,1.348,.535],front,.021)
    }
    for(let j=0;j<10;j++)g.box(j===6?rust:m.inlay,[0,.441+.176*j,-.686],[1.368,.148,.094],cut*.38,roll(-.334))
    // Low pressure air knife clears the landing. The separate filter
    // cartridge can be lifted from the left, outside the handrail.
    const filter:V=[-.804,0,.107]
    g.band(m.inlay,filter,.65,1.601,.12,0,.011,n,upright)
    g.band(iron,filter,1.507,1.699,.143,.046,.013,n,upright)
    for(const y of [.799,1.431]){
      g.band(m.trim,filter,y-.048,y+.046,.141,.084,.009,n,upright)
      g.box(bluing,[-.723,y,.109],[.196,.094,.173],cut*.41)
    }
    line(a,copperOxide,[[-.804,1.55,.107],[-.804,2.217,.112],[-.697,2.278,.578],[.657,2.277,.577],[.679,2.363,.429]],.049,.112)
    g.box(bluing,[0,2.292,.557],[1.168,.09,.156],cut*.47)
    if(fine){
      vents(a,[.681,.808,.011],side(1),.449,.233,5,zinc)
      g.band(rust,filter,.973,1.134,.124,.101,.009,12,upright)
      g.band(m.trim,filter,.589,.719,.089,0,.011,12,upright)
      braid(a,cubic([-.812,.621,.12],[-.822,.448,.22],[-.631,.425,.289],[-.651,.471,.379]),.022,bitumen)
      for(const s of signs) {
        g.beam(m.frame,[.69*s,1.334,-.621],[.716*s,2.247,.468],.061,.071,.007)
        g.box(m.inlay,[.68*s,1.015,.472],[.132,.536,.139],.009)
        g.box(m.trim,[.675*s,1.194,.516],[.177,.071,.113],.01)
        line(a,m.trim,[[.621*s,1.214,.481],[.528*s,1.121,.623],[.541*s,.811,.621],[.646*s,.733,.432]],.027,.071)
        line(a,iron,[[.637*s,.574,-.546],[.71*s,.526,-.794],[.747*s,1.92,-.709]],.032,.085)
        g.box(m.inlay,[.723*s,1.911,-.652],[.121,.107,.176],.013)
        bolt(a,[.7835*s,1.911,-.681],side(s),.024)
        for(const j of signs)g.box(iron,[.653*s,1.298,.329*j-.124],[.101,.087,.112],.011)
        for(const z of [-.572,.48]){
          g.box(iron,[.681*s,2.384,z],[.164,.161,.179],.007)
          bolt(a,[.763*s,2.406,z],side(s),.027)
        }
      }
      for(let j=-3;j<=3;j++)g.box(grease,[.147*j,2.26,.632],[.112,.033,.034],.006)
      for(let j=-2;j<=2;j++){
        const x=.326*j
        const beam:V=[x,2.362,.52]
        g.beam(iron,[x,2.369,-.597],beam,.079,.043,.008)
        g.box(zinc,add(beam,[0,.049,.019]),[.087,.061,.072],.009)
      }
      tag(a,[.681,.951,.5455],front,.118,'warning')
    }
  }else{
    // Counterweighted check-plate hatch with visible over-centre stays.
    const q:V=[0,.281,-.728],axes=roll(-1.704)
    const at=(x:number,y:number,z:number)=>spot(q,axes,y,z,x)
    g.box(m.inlay,at(0,0,.685),[1.391,.114,1.468],cut,axes)
    g.band(iron,q,-.733,.733,.101,0,.013,n,across)
    for(const s of signs) {
      g.box(m.frame,at(.557*s,0,.684),[.111,.194,1.441],cut,axes)
      g.box(m.frame,[.637*s,.394,-.719],[.147,.417,.171],cut)
      g.band(m.trim,at(.643*s,-.034,.947),-.079,.079,.086,0,.011,n,across)
      g.box(m.trim,[.639*s,.286,.367],[.187,.194,.227],cut)
      spring(a,[.67*s,.316,.311],at(.651*s,-.049,.986),.048,9,zinc)
      if(fine) {
        bearing(a,[.728*s,.281,-.728],side(s),.082,m.inlay)
      }
    }
    if(fine)for(const s of signs){
      g.box(zinc,[.638*s,.496,-.661],[.17,.08,.152],.009)
      bolt(a,[.723*s,.493,-.662],side(s),.024)
      g.band(iron,at(.643*s,-.034,.947),-.092,.094,.058,0,.009,n,across)
    }
    // Folded underside and captive locking stays. The large ejection
    // springs unload against the outer pins rather than the pull handle.
    const face:Axes=[mul(axes[1],-1),axes[0],axes[2]]
    for(const s of signs){
      const pin=at(.654*s,-.048,.741),foot:V=[.649*s,.272,-.227]
      g.beam(iron,foot,pin,.063,.054,cut*.38)
      g.box(bluing,foot,[.112,.154,.142],cut*.43)
      g.band(bluing,pin,-.061,.061,.059,0,.006,n,across)
      g.box(m.trim,at(.548*s,-.109,.838),[.065,.051,1.043],cut*.36,axes)
      if(!fine)continue
      bolt(a,add(pin,[.061*s,0,0]),side(s),.026)
      const stop=at(.651*s,-.049,.986)
      ferrule(a,add(stop,[.011*s,-.133,.136]),[0,-.97,1.091],.049)
      for(const z of [.221,.586,1.106])bolt(a,at(.548*s,-.1345,z),face,.023)
    }
    if(fine)for(let j=0;j<6;j++){
      const z=.209+j*.207
      g.box(j===1?bluing:m.trim,at(0,-.062,z),[1.118,.067,.081],.009,axes)
      for(const s of signs)pinhead(a,at(.441*s,-.0955,z),face,.018)
    }
    if(fine){
      const latch=at(0,-.094,.745)
      stamp(a,m.frame,latch,face,clip(.481,.296,.051),.074,.011)
      tag(a,spot(latch,face,.073,.052,.004),face,.184,'warning')
      line(a,scuff,[at(-.143,-.089,.787),at(-.143,-.141,.678),at(.084,-.141,.678),at(.117,-.091,.68)],.019,.038)
      for(const s of signs)g.band(iron,q,.289*s-.076,.289*s+.076,.118,.064,.008,n,across)
      bleed(a,at(.291,-.057,.773),face,.059,.109,m.inlay,rust)
    }
    if(fine)line(a,iron,[at(-.19,-.026,1.32),at(-.19,-.191,1.323),at(.193,-.183,1.324),at(.191,-.032,1.327)],.028,.071)
  }
}

/** Obstruction beacon for the highest edge of a service roof. Optical
 * modules unbolt from the base. The desert lamp turns inside a fixed cage. */
function beacon(a:Stock) {
  const {g,m,frost,dust,fine,cut}=a,n=fine?28:12
  const p:V=[0,0,0]
  const lens=frost?metal.optic(0xff7547):metal.optic(0xc83727)
  g.band(gasket,p,0,.048,.307,0,.009,n,upright)
  g.band(iron,p,.036,.119,.32,0,.011,n,upright)
  g.band(m.inlay,p,.087,.408,.193,0,.017,n,upright)
  if(fine)for(let j=0;j<8;j++){
    const t=j*Math.PI/4
    bolt(a,[.257*Math.cos(t),.119,.257*Math.sin(t)],table,.026)
  }
  if(frost){
    // Fixed sector beams sit under the overhang, above a heat-traced drain.
    g.loft(m.panel,[[.293,.117,.133,.027],[.443,.174,.163,.044],[1.146,.094,.124,.049]],p,upright)
    g.loft(iron,[[1.119,.094,.133,.036],[1.309,.156,.387,.049],[1.572,.162,.422,.051]],p,upright)
    for(const s of signs) {
      const b=s===1?front:aft
      const q:V=[0,1.441,.192*s]
      stamp(a,m.trim,q,b,clip(.781,.207,.063),.067,.023)
      stamp(a,m.glass,spot(q,b,0,0,.013),b,clip(.699,.164,.046),.037,.007)
      for(let j=-2;j<=2;j++){
        const c=spot(q,b,.124*j,0,.024)
        const ring=fine?16:8
        g.turn(lens,c,[[-.013,.053],[.027,.051],[.039,.037],[.043,0]],ring,b)
        g.band(iron,c,.004,.038,.06,.046,.006,ring,b)
        if(fine){
          g.turn(scuff,c,[[.033,.058],[.044,.056],[.05,.045],[.029,.041]],ring,b)
          g.turn(m.glow,c,[[.035,.027],[.045,.024],[.047,0]],10,b)
        }
      }
      g.box(iron,[.378*s,1.437,0],[.141,.169,.351],cut*.48)
      g.band(lens,[.451*s,1.437,0],-.041,.021,.073,0,.007,fine?16:8,side(s))
      g.band(m.trim,[.451*s,1.437,0],-.031,.026,.093,.064,.006,fine?16:8,side(s))
      g.beam(m.inlay,[.122*s,.334,-.066],[.314*s,1.337,-.043],.074,.107,cut*.4)
      g.beam(zinc,[.076*s,.779,.047],[.262*s,1.311,.077],.047,.061,cut*.27)
      if(fine){
        const brace:V=[.263*s,1.253,.121]
        g.box(m.frame,brace,[.106,.132,.088],.009)
        bolt(a,add(brace,[0,0,.044]),front,.022)
        g.box(iron,[.346*s,1.583,.007],[.051,.114,.462],.008)
        for(const j of signs)pinhead(a,[.342*j,1.438,.192*s],b,.013)
      }
    }
    g.loft(m.inlay,[[1.549,.213,.41,.03],[1.584,.291,.482,.049],[1.626,.299,.478,.042]],p,upright)
    g.loft(m.panel,[[1.609,.281,.47,.037],[1.695,.214,.406,.064],[1.736,.093,.374,.052]],p,upright)
    line(a,m.trim,[[.097,.269,-.104],[.131,.571,-.193],[.119,1.206,-.219],[.257,1.31,-.119]],.029,.068)
    if(fine) {
      const q:V=[0,.584,.197]
      stamp(a,m.inlay,q,front,clip(.217,.351,.057),.094,.009)
      vents(a,add(q,[0,-.016,.016]),front,.143,.18,5,zinc)
      bolt(a,add(q,[0,.123,0]),front,.021)
      for(const x of [-.217,-.113,.121,.214])g.box(scuff,[x,1.717,0],[.023,.068,.314],.007)
      for(const y of [.479,.953,1.132])g.box(m.inlay,[.112,y,-.169],[.104,.051,.141],.007)
      g.band(iron,p,.351,.405,.208,.139,.007,14,upright)
      line(a,bluing,[[-.129,.238,.057],[-.248,.324,.085],[-.291,.97,.054],[-.319,1.317,.003]],.023,.081)
      for(const s of signs)g.box(m.trim,[.267*s,.961,-.047],[.091,.067,.134],.008)
      bleed(a,[.074,.519,.197],front,.031,.093,m.inlay,salt)
    }
  }else if(dust) {
    // A guarded revolving lamp. The exposed drive sits below the top seal.
    g.band(iron,p,.303,.766,.148,0,.017,n,upright)
    for(let j=0;j<4;j++)g.band(j===1?m.trim:bluing,p,.391+j*.073,.434+j*.073,.217,.106,.009,n,upright)
    g.band(m.tread,p,.681,.861,.374,0,.013,n,upright)
    g.band(zinc,p,.842,.907,.263,.138,.009,n,upright)
    g.band(m.frame,p,.799,1.329,.137,0,.011,n,upright)
    for(const s of signs){
      const b=s===1?front:aft
      g.turn(m.trim,[0,1.116,0],[[.073,.104],[.251,.178],[.313,.211],[.344,.193],[.331,.134],[.103,.079]],n,b)
      const centre:V=[0,1.116,0]
      g.turn(m.glow,centre,[[.178,.109],[.256,.149],[.313,.142],[.325,.093],[.329,0]],n,b)
      g.band(iron,centre,.282,.364,.216,.17,.007,n,b)
      g.band(bluing,centre,.277,.353,.178,.133,.012,n,b)
      if(fine){
        g.turn(bronzePatina,centre,[[.333,.175],[.356,.166],[.362,.139],[.339,.129]],18,b)
        g.turn(m.accent,centre,[[.317,.117],[.325,.112],[.331,.101],[.323,.098]],24,b)
        g.turn(m.glow,centre,[[.319,.104],[.334,.076],[.339,0]],24,b)
        for(let i=0;i<8;i++){
          const t=Math.PI*i/4
          pinhead(a,spot(centre,b,.193*Math.cos(t),.193*Math.sin(t),.364),b,.013)
        }
      }
    }
    // The outer edge of each light sweeps a 424 mm radius at the mid
    // plane. Offset the six cage stanchions to clear that whole cylinder.
    for(let i=0;i<6;i++){
      const t=i*Math.PI/3
      const at=(r:number,h:number):V=>[r*Math.cos(t),h,r*Math.sin(t)]
      line(a,i===2?rust:iron,[at(.329,.789),at(.458,.947),at(.46,1.387),at(.369,1.551)],.021,.051)
      if(fine){
        g.pipe(zinc,at(.434,.922),at(.458,.964),.029,9)
        g.pipe(m.trim,at(.459,1.309),at(.459,1.38),.027,10)
        bolt(a,at(.316,.861),table,.019)
      }
    }
    g.band(iron,p,.826,.871,.314,.24,.007,n,upright)
    g.band(m.frame,p,1.503,1.609,.416,0,.017,n,upright)
    g.turn(m.tread,p,[[1.569,.283],[1.609,.461],[1.644,.444],[1.729,.197],[1.747,0]],n,upright)
    if(fine) {
      g.band(bluing,p,1.319,1.367,.459,.425,.008,n,upright)
      g.band(iron,p,1.561,1.592,.448,.377,.005,n,upright)
      g.band(copperOxide,p,1.386,1.494,.158,0,.011,n,upright)
      g.pipe(bluing,[0,1.271,0],[0,1.524,0],.092,n)
      for(let j=0;j<9;j++) {
        const t=j*Math.PI*2/9
        g.beam(j===3?rust:zinc,[.181*Math.cos(t),1.734,.181*Math.sin(t)],[.423*Math.cos(t),1.653,.423*Math.sin(t)],.017,.024,.004)
      }
      line(a,gasket,[[.124,.301,.098],[.291,.478,.126],[.281,.741,.119]],.018,.068)
    }
    const drive:V=[-.292,.498,.022]
    g.box(m.inlay,drive,[.251,.382,.296],cut)
    g.pipe(iron,[-.277,.612,.021],[-.269,.735,.026],.089,n)
    if(fine){
      const plate=add(drive,[0,0,.161])
      stamp(a,m.tread,plate,front,clip(.219,.292,.021),.037,.007)
      vents(a,add(plate,[0,.049,.012]),front,.144,.113,4,bluing)
      bearing(a,add(drive,[-.122,0,0]),side(-1),.099,scuff,12)
      line(a,bitumen,[[-.249,.467,.122],[-.187,.427,.249],[-.096,.194,.201],[-.041,.206,.129]],.019,.046)
      bolt(a,add(plate,[.071,-.096,0]),front,.018)
    }
  }else{
    g.turn(m.frame,p,[[.193,.138],[.314,.204],[.417,.191],[.953,.131],[1.046,.249],[1.136,.256],[1.159,0]],n,upright)
    g.band(zinc,p,.917,1.006,.187,.116,.008,n,upright)
    g.band(iron,p,1.093,1.186,.27,0,.011,n,upright)
    const ruby=metal.glass(0x671e1a)
    g.band(lens,p,1.163,1.566,.201,0,.009,n,upright)
    for(let j=0;j<7;j++){
      const y=1.186+.052*j
      g.turn(lens,p,[[y,.188],[y+.017,.22],[y+.024,.224],[y+.046,.194]],n,upright)
      if(fine)g.turn(ruby,p,[[y+.028,.214],[y+.032,.221],[y+.044,.208],[y+.048,.197]],n,upright)
    }
    g.band(m.trim,p,1.533,1.647,.244,0,.011,n,upright)
    g.band(iron,p,1.604,1.672,.166,0,.014,n,upright)
    for(let j=0;j<7;j++){
      const t=2*Math.PI*(j+.5)/7
      const point=(r:number,h:number):V=>[r*Math.cos(t),h,r*Math.sin(t)]
      line(a,iron,[point(.236,1.117),point(.279,1.296),point(.279,1.458),point(.211,1.613)],.017,.054)
      if(fine)pinhead(a,point(.189,1.647),table,.016)
    }
    g.turn(m.panel,p,[[.618,.149],[.689,.177],[.794,.152],[.827,.128]],n,upright)
    const driver:V=[-.206,.612,.041]
    g.box(m.inlay,driver,[.214,.491,.296],cut)
    g.band(m.panel,p,1.017,1.109,.264,.209,.009,n,upright)
    if(fine){
      const cover:V=[-.332,.632,.049]
      stamp(a,m.panel,cover,side(-1),clip(.237,.393,.028),.044,.011)
      vents(a,spot(cover,side(-1),0,.056,.012),side(-1),.171,.124,4,iron)
      tag(a,spot(cover,side(-1),0,-.061,.004),side(-1),.149,'isolation')
      hinge(a,spot(cover,side(-1),.107,.027),side(-1),.164)
      g.band(grease,p,.746,.785,.166,.123,.005,n,upright)
      for(const y of [.438,.743])g.box(iron,[-.205,y,.191],[.141,.043,.081],.008)
      for(let j=0;j<11;j++){
        const t=2*Math.PI*j/11
        g.pipe(j===4?slip:bluing,[.241*Math.cos(t),1.014,.241*Math.sin(t)],[.268*Math.cos(t),1.11,.268*Math.sin(t)],.018,6)
      }
      bleed(a,[-.212,.72,.189],front,.052,.173,m.inlay,carbon)
      line(a,bronzePatina,[[.033,.179,.163],[.066,.352,.237],[.062,.914,.238],[.046,1.109,.176]],.019,.048)
      g.box(iron,[0,.604,.179],[.169,.209,.106],.014)
      patch(a,[0,.606,.232],front,.134,.108,bluing)
    }
  }
}

export const access=[
  roof('ladder-head',[1.96,2.05,2.52],'Set above a fixed ladder. Allow clear stepping space at the forward threshold and keep the approach free.',[.433,.713,1.351,.814],entry,
    [socket('threshold',[0,.2085,.632],Y),...signs.map(s=>socket(s<0?'kerb-left':'kerb-right',[.568*s,0,0],down))]),
  roof('lifeline-shuttle',[3.91,.96,1.39],'Align the anchors parallel to a roof edge. Keep the shuttle path clear and face the clip eye toward the drop.',[.423,.632,1.04,.729],lifeline,
    signs.map(s=>socket(s<0?'west-anchor':'east-anchor',[1.672*s,0,0],down))),
  roof('obstruction-beacon',[.99,.93,1.76],'Set above the highest corner of an industrial block. Keep the visible sectors clear.',[.446,.543,.549,1.692],beacon,
    [socket('power',[0,0,0],down)]),
]
