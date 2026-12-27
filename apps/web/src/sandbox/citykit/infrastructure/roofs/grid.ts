import { type V, add, along } from '../../../vessel/geometry.ts'
import { type Stock, signs, across, front, upright, line, gasket } from '../stock.ts'
import {
  aft, bezel, bolt, braid, bronzePatina, chevrons, clip, cubic, ferrule, hinge, iron,
  number, pinhead, scuff, side, spot, stamp, table, tag, tone, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, copperOxide, patch, rust, salt, tangent } from '../aging.ts'
import { bushing } from '../overhead/power.ts'
import { isolator, manometer } from '../overhead/pressure.ts'
import { disconnect } from './disconnect.ts'
import { curbs, roof, supports } from './curbs.ts'

/** Tin-plated bolting land on the outdoor transformer bushings. Keep
 * each pair of projecting pads separate for the incoming conductors. */
function contact(a:Stock,p:V,q:V){
  const {g,fine,cut}=a,b=along(p,q)
  g.band(bronzePatina,q,-.07,.025,.067,0,.006,fine?12:6,b)
  g.box(copperOxide,add(q,[0,.012,.047]),[.137,.049,.177],cut*.29)
  if(fine){
    g.box(scuff,add(q,[0,.038,.092]),[.118,.018,.103],.004)
    for(const j of signs)bolt(a,add(q,[.033*j,.047,.093]),table,.018)
  }
}

/** Three different transformer constructions. The dry core is an exposed
 * stack of laminations. The oil-filled tank has welded cooling fins and a
 * conservator. The cold site uses two dry insulated resin cylinders. */
function transformer(a:Stock) {
  const {g,m,frost,dust,fine,cut}=a,n=fine?20:8
  curbs(a,.773,.442,.231)
  g.box(iron,[0,.316,.009],[1.913,.144,1.113],cut)
  if(frost) {
    for(const s of signs) {
      const x=.479*s,c:V=[x,0,0]
      g.turn(m.inlay,c,[[.325,0],[.429,.351],[.54,.421],[1.504,.42],[1.631,.317],[1.653,0]],n,upright)
      g.turn(m.panel,c,[[.507,.396],[.566,.449],[1.373,.446],[1.469,.429],[1.506,.377]],n,upright)
      for(const v of [.519,1.411])g.band(iron,c,v-.048,v+.061,.471,.403,.014,n,upright)
      g.box(m.frame,[x,1.672,.031],[.66,.191,.513],cut)
      const base:V=[x,1.695,.057],end:V=[x+.142*s,2.224,.051]
      bushing(a,base,end,.137,5,m.inlay)
      contact(a,base,end)
      for(const t of signs){
        g.box(m.inlay,[x+.266*t,.961,.334],[.069,.902,.126],cut*.39)
        g.box(iron,[x+.266*t,1.431,.367],[.111,.153,.122],cut*.51)
        if(fine){
          bolt(a,[x+.266*t,1.431,.428],front,.027)
          line(a,t<0?m.trim:bitumen,[[x+.149*t,1.727,.094],[x+.193*t,1.713,.34],[x+.252*t,1.564,.361],[x+.266*t,1.391,.369]],.021,.053)
        }
      }
      if(!fine)continue
      g.band(zinc,c,1.387,1.428,.478,.441,.008,n,upright)
      for(const j of [0,3,7,10,13,17]) {
        const {c:p,axes,w}=tangent(c,upright,.448,n,j,1.321)
        bleed(a,p,axes,.56*w,.391,m.panel,salt)
      }
      const door:V=[x,1.003,.486]
      stamp(a,m.frame,door,front,clip(.311,.506,.071),.087,.016)
      stamp(a,m.inlay,spot(door,front,0,.01,.019),front,clip(.267,.391,.061),.024,.009)
      tag(a,spot(door,front,0,.057,.023),front,.211,'warning')
      for(const j of signs)pinhead(a,spot(door,front,.087*j,-.113,.019),front,.018)
      g.band(m.inlay,c,.599,.662,.46,.391,.009,n,upright)
      g.band(m.trim,c,1.514,1.562,.428,.309,.009,n,upright)
      g.box(bluing,[x,1.719,.285],[.341,.121,.064],.008)
      tag(a,[x,1.719,.322],front,.237,'isolation')
      for(const t of signs)bolt(a,[x+.141*t,1.719,.317],front,.015)
    }
    line(a,m.inlay,[[-.476,1.651,-.119],[-.476,1.941,-.233],[.485,1.941,-.233],[.485,1.627,-.091]],.059,.092)
    g.box(iron,[0,.674,-.423],[1.386,.346,.26],cut)
    g.box(m.inlay,[0,.691,.348],[.311,.584,.273],cut)
    if(fine) {
      vents(a,[0,.66,.509],front,.206,.223,6,zinc)
      line(a,m.trim,[[-.093,.917,.389],[.002,1.429,.321],[0,1.669,-.051],[.001,1.937,-.212]],.033,.09)
    }
    if(fine)vents(a,[.116,.697,-.576],aft,.798,.189,5,zinc)
  }else if(dust){
    g.box(m.tread,[0,.433,0],[1.737,.196,.574],cut)
    g.box(m.tread,[0,1.607,0],[1.799,.247,.533],cut)
    for(let j=-1;j<=1;j++){
      const p:V=[.56*j,0,0]
      g.band(iron,p,.401,1.627,.157,0,.023,n,upright)
      const coil=tone(j===0?copperOxide:bronzePatina,carbon,.161)
      g.band(coil,p,.536,1.454,.253,.14,.029,n,upright)
      const turns=fine?15:6
      if(fine){
        const turnsPath=Array.from({length:201},(_,i):V=>{
          const t=i/200,phi=2*Math.PI*turns*t
          return add(p,[.257*Math.cos(phi),.579+.861*t,.257*Math.sin(phi)])
        })
        braid(a,turnsPath,.021,coil,7)
      }else for(let k=0;k<turns;k++)g.band(copperOxide,p,.581+.133*k,.617+.133*k,.263,.231,.003,n,upright)
      for(const y of [.582,1.421])g.band(iron,p,y-.049,y+.049,.27,.177,.013,n,upright)
      const base=add(p,[0,1.664,0]),end=add(p,[0,2.197,.106])
      bushing(a,base,end,.107,5,m.trim)
      contact(a,base,end)
      g.box(m.inlay,add(p,[0,1.734,.069]),[.278,.066,.311],cut*.53)
      if(fine){
        line(a,bronzePatina,[add(p,[.162,1.383,.161]),add(p,[.221,1.417,.294]),add(p,[.214,1.681,.373]),add(p,[.181,1.724,.126])],.026,.067)
        for(const s of signs){
          g.box(iron,add(p,[s*.116,.611,.269]),[.078,.109,.064],.008)
          bolt(a,add(p,[s*.116,.611,.301]),front,.02)
          bolt(a,add(p,[.095*s,1.767,.141]),table,.017)
        }
      }
      if(fine)for(const s of signs)g.beam(zinc,add(p,[s*.11,.511,.261]),add(p,[s*.11,1.611,.228]),.029,.031,.005)
    }
    for(const s of signs)for(const j of signs)g.beam(iron,[.775*s,.294,j*.404],[.79*s,1.724,j*.207],.078,.064,cut*.41)
    if(fine) {
      patch(a,[-.427,1.598,.2665],front,.322,.169,m.inlay)
      g.box(iron,[-.898,.831,-.014],[.171,.659,.337],cut)
      g.box(m.frame,[-.887,.462,-.019],[.132,.191,.259],.014)
      const p:V=[-.99,.841,-.011],b=side(-1)
      stamp(a,m.panel,p,b,clip(.264,.586,.047),.055,.011)
      vents(a,spot(p,b,0,-.089,.016),b,.152,.227,5,zinc)
      tag(a,spot(p,b,0,.139,.005),b,.187,'warning')
      line(a,bitumen,[[-.889,.713,.01],[-.873,.643,.389],[-.537,.511,.468],[.144,.486,.439],[.173,.433,.276]],.026,.073)
      g.box(iron,[-.21,.43,.349],[.076,.247,.271],.009)
      bolt(a,[-.21,.469,.4845],front,.019)
      for(const j of signs)for(const s of signs)bolt(a,[s*.813,1.7305,j*.176],table,.031)
      number(a,'B13',[.483,1.597,.2665],front,.122)
    }
  }else{
    g.loft(m.inlay,[[.317,.458,.761,.065],[.483,.476,.804,.045],[1.431,.477,.804,.049],[1.529,.419,.72,.059]],[0,0,0],upright)
    g.box(iron,[0,1.482,0],[1.746,.131,1.06],cut)
    for(const s of signs) {
      for(let j=0;j<(fine?16:8);j++){
        const x=1.108*(j/(fine?15:7)-.5)
        g.box(tone(m.panel,carbon,j===3?.394:.091),[x,.917,.522*s],[fine?.039:.072,.877,.211],cut*.33)
      }
      for(const y of [.51,1.294])g.box(iron,[0,y,s*.611],[1.247,.074,.086],cut*.47)
      g.box(m.frame,[s*.696,.948,s*.513],[.132,.937,.218],cut)
      const x=s*.479
      g.box(m.trim,[x,1.689,-.232],[.143,.411,.138],cut)
      for(const j of signs)g.pipe(zinc,[x+.049*j,1.512,.279],[x+.048*j,1.361,.511],.031,8)
    }
    const tank:V=[0,1.848,-.243]
    g.turn(m.panel,tank,[[-.673,0],[-.649,.141],[-.573,.197],[.571,.198],[.63,.151],[.669,0]],n,across)
    for(const s of signs)g.band(iron,tank,s*.441-.044,s*.441+.046,.213,.167,.011,n,across)
    for(const j of [-1,0,1]){
      const base:V=[j*.523,1.491,.284],end:V=[j*.565,2.111,.287]
      bushing(a,base,end,.123,4,m.trim)
      contact(a,base,end)
    }
    // The silica breather hangs off the conservator above the oil level
    // gauge. The gauge runs along the left side of the radiator bank.
    const vent:V=[-.869,0,-.054]
    line(a,zinc,[[-.504,1.849,-.245],[-.869,1.851,-.236],[-.869,1.572,-.051]],.037,.093)
    g.band(iron,vent,1.429,1.599,.094,0,.011,n,upright)
    g.band(m.glass,vent,1.054,1.497,.079,0,.014,n,upright)
    g.band(bronzePatina,vent,.999,1.11,.101,0,.008,n,upright)
    g.box(m.tread,[-.842,.906,.102],[.143,.746,.338],cut)
    for(const s of signs)line(a,m.trim,[[s*.619,.531,.567],[s*.713,.532,.669],[s*.717,1.281,.667],[s*.623,1.288,.552]],.027,.074)
    const meter:V=[.838,.978,.031]
    g.box(m.frame,meter,[.271,.648,.487],cut)
    manometer(a,[.836,1.113,.367],front,.149)
    line(a,bronzePatina,[[.534,1.848,-.241],[.846,1.848,-.241],[.846,1.043,-.241],[.846,1.043,-.121]],.051,.103)
    if(fine){
      const panel:V=[-.928,.891,.139],b=side(-1)
      stamp(a,m.panel,panel,b,clip(.263,.552,.029),.043,.007)
      bezel(a,spot(panel,b,0,.013,.013),b,.117,.401,.024,.03,.01,iron,m.glass)
      for(let j=0;j<8;j++)g.box(scuff,[-.938,.766+.041*j,.128],[.013,.009,j%2?.021:.043])
      for(const y of [1.157,1.293,1.411])g.band(zinc,vent,y-.018,y+.021,.084,.067,.004,12,upright)
      g.band(iron,[.236,2.021,-.243],-.041,.089,.082,0,.009,12,upright)
      for(const s of signs)for(let j=-3;j<=3;j++)bolt(a,[.227*j,1.5475,.465*s],table,.023)
      patch(a,[.171,1.477,.53],front,.266,.092,m.inlay)
      const shield:V=[.984,.968,.039]
      stamp(a,m.inlay,shield,side(1),clip(.417,.58,.047),.063,.014)
      tag(a,spot(shield,side(1),0,.065,.004),side(1),.291,'warning')
      for(const j of signs)hinge(a,spot(shield,side(1),-.187,.157*j),side(1),.127)
      bleed(a,spot(shield,side(1),-.106,-.051),side(1),.082,.177,m.inlay)
      const valve:V=[.686,.658,.596]
      isolator(a,valve,front,.108,m.accent)
    }
  }
}

function storage(a:Stock) {
  const {g,m,cut,frost,dust,fine}=a,n=fine?16:8
  curbs(a,.877,.451,.213)
  g.box(m.frame,[0,.293,0],[2.112,.091,1.06],cut)
  if(frost) {
    g.loft(m.inlay,[[.318,.474,1.024,.071],[.594,.503,1.032,.081],[1.343,.398,.897,.084]],[0,0,0],upright)
    for(let j=0;j<3;j++){
      const x=.627*(j-1)
      g.loft(m.panel,[[.341,.497,.299,.067],[.484,.522,.301,.055],[1.24,.444,.302,.044],[1.407,.312,.296,.063]],[x,0,0],upright)
      g.box(m.frame,[x,1.304,.118],[.131,.203,.431],cut)
      g.box(m.inlay,[x,.891,.474],[.433,.349,.111],cut)
      // Separate slide cassettes with a captive pull lever, thermal
      // comb, two keyed locks and individual status windows.
      g.box(m.frame,[x,1.222,.416],[.466,.193,.111],cut)
      line(a,m.trim,[[x-.169,1.247,.41],[x-.162,1.213,.589],[x+.161,1.213,.589],[x+.165,1.247,.413]],.026,.054)
      if(!fine)continue
      const q:V=[x,.907,.546]
      stamp(a,iron,q,front,clip(.397,.233,.022),.047,.013)
      number(a,'A'+(j+1),add(q,[-.067,0,0]),front,.085)
      bezel(a,add(q,[.092,.005,.014]),front,.119,.131,.023,.029,.011,zinc,m.glass)
      for(let i=0;i<3;i++){
        const stock=i<3-j?m.trim:m.seam
        stamp(a,stock,add(q,[.092,-.023+i*.028,.01]),front,clip(.063,.015,.002),.004,.001)
      }
      vents(a,[x,.642,.539],front,.391,.139,4,m.trim)
      for(const s of signs){
        g.box(m.inlay,[x+.223*s,.833,.507],[.065,.384,.099],.012)
        g.band(iron,[x+.224*s,1.181,.451],-.04,.056,.04,0,.006,10,front)
        bolt(a,[x+.224*s,1.181,.507],front,.023)
        g.box(iron,[x+.142*s,1.413,-.006],[.087,.042,.489],.008)
      }
      line(a,gasket,[[x,1.382,.131],[x,1.511,-.107],[x,1.443,-.412],[x,1.212,-.447]],.037,.089)
    }
    g.box(m.frame,[0,1.234,-.432],[2.101,.18,.163],cut)
    g.box(iron,[0,.464,.528],[2.067,.091,.126],cut)
    for(const s of signs){
      const p:V=[1.042*s,.79,0],b=side(s)
      stamp(a,m.panel,p,b,clip(.753,.631,[.077,.049,.126,.048]),.173,.017)
      if(!fine)continue
      tag(a,spot(p,b,.041,.096,.004),b,.29,'warning')
      vents(a,spot(p,b,.027,-.121,.019),b,.477,.157,4,m.inlay)
      for(const j of signs)hinge(a,spot(p,b,-.341,.151*j),b,.129)
      bleed(a,spot(p,b,-.269,.142),b,.051,.318,m.panel,salt)
    }
    if(fine)for(const x of [-.634,0,.622]){
      g.box(zinc,[x,.46,.587],[.131,.122,.037],.009)
      bolt(a,[x,.46,.6055],front,.027)
    }
  }else if(dust) {
    for(const s of signs)for(const j of signs){
      g.box(iron,[s*.946,.818,j*.459],[.121,1.074,.123],cut*.57)
      g.box(zinc,[s*.946,1.284,j*.459],[.158,.216,.154],cut)
    }
    for(let k=0;k<2;k++) {
      const z=(k-.5)*.391
      for(let i=0;i<6;i++){
        const x=.292*(i-2.5)
        g.box(i===1&&k===1?m.inlay:m.tread,[x,.699,z],[.269,.727,.343],cut)
        g.box(iron,[x,1.072,z],[.281,.086,.352],cut*.47)
        for(const u of signs)g.band(u<0?zinc:bronzePatina,[x,1.124,z+u*.093],-.041,.074,.047,0,.006,n,upright)
        if(fine){
          for(const u of signs)g.pipe(u>0?scuff:iron,[x,1.198,z+u*.093],[x,1.229,z+u*.093],.028,6)
          g.band(bitumen,[x,1.128,z],-.017,.026,.039,0,.004,8,upright)
        }
        if(fine&&k===1) {
          const p:V=[x,.858,.382]
          stamp(a,iron,p,front,clip(.182,.128,.013),.027,.006)
          for(const j of signs)pinhead(a,spot(p,front,.059*j,0),front,.014)
          if(i===1||i===4)bleed(a,[x,.766,.367],front,.081,.251,m.tread,carbon)
        }
      }
      for(const s of signs)g.box(s>0?copperOxide:bronzePatina,[0,1.181,z+s*.093],[1.618,.049,.056],cut*.27)
    }
    for(const j of signs) {
      g.box(m.inlay,[0,.626,.437*j],[1.891,.161,.126],cut)
      g.beam(iron,[-.891,1.282+j*.031,j*.454],[.929,1.282+j*.031,-j*.452],.058,.067+j*.005,cut*.43)
      g.box(m.frame,[.948*j,.749,-.035],[.147,.562,.667],cut)
      const p:V=[1.068*j,.758,-.031],b=side(j)
      stamp(a,m.panel,p,b,clip(.591,.497,.071),.109,.017)
      for(const s of signs){
        const x=.731*j
        line(a,s<0?bitumen:copperOxide,[[x,1.182,.196*j+.093*s],[.917*j,1.183,.193*j+.093*s],[1.072*j,1.097,.196*j+.092*s],[1.056*j,.949,.169*j+.061*s]],.026,.073)
      }
      if(!fine)continue
      tag(a,spot(p,b,.081,.133,.004),b,.217,'warning')
      vents(a,spot(p,b,.029,-.078,.011),b,.367,.173,5,bluing)
      for(const s of signs){
        g.box(zinc,[j*.929,.615,.462*s],[.141,.239,.145],.013)
        bolt(a,[j*.929,.631,.5345*s],s>0?front:aft,.026)
        bolt(a,[j*.946,1.392,s*.459],table,.035)
      }
      g.beam(zinc,[-.86,.351,.466*j],[-.457,.659,.438*j],.041,.057,.006)
      g.beam(zinc,[.86,.351,.466*j],[.457,.659,.438*j],.041,.057,.006)
    }
    if(fine){
      const cover:V=[-.164,.661,.568]
      stamp(a,rust,cover,front,clip(.579,.234,.031),.101,.014)
      chevrons(a,add(cover,[.099,.023,.007]),front,.262,.068,4)
      tag(a,add(cover,[-.143,.013,.004]),front,.169,'isolation')
      braid(a,cubic([-.405,.621,.511],[-.557,.529,.623],[-.727,.261,.514],[-.762,.427,.249]),.029,gasket)
    }
  }else{
    for(const s of signs) {
      const z=s*.251
      for(const y of [.583,1.056]){
        const p:V=[0,y,z]
        g.turn(m.inlay,p,[[-.983,0],[-.963,.139],[-.891,.217],[.887,.217],[.958,.143],[.999,0]],n,across)
        for(const j of signs) {
          g.band(iron,p,.699*j-.062,.699*j+.062,.238,.196,.009,n,across)
          g.band(zinc,p,.864*j-.037,.864*j+.037,.221,.171,.007,n,across)
        }
      }
      g.box(m.frame,[s*.707,.809,0],[.119,.996,.172],cut)
      g.box(iron,[s*.71,1.287,0],[.143,.077,.906],cut)
      g.box(iron,[s*.709,.813,0],[.154,.099,.941],cut)
      g.box(m.tread,[.702*s,.386,0],[.169,.124,.831],cut*.57)
      // Twin series links stay visible in silhouette at every range.
      line(a,s<0?copperOxide:bitumen,[[s*.946,.587,.251],[s*1.116,.587,.251],[s*1.116,1.049,.251],[s*.944,1.049,.251]],.039,.088)
      line(a,s<0?bitumen:bronzePatina,[[s*.939,.591,-.251],[s*1.076,.591,-.251],[s*1.076,1.054,-.251],[s*.952,1.054,-.251]],.037,.08)
      if(!fine)continue
      for(const h of [.583,1.056]){
        for(const t of signs)ferrule(a,[1.001*s,h,.251*t],[s,0,0],.046)
        g.box(iron,[.697*s,h,.447],[.156,.246,.11],.014)
        g.box(zinc,[.697*s,h,.504],[.11,.131,.047],.007)
        bolt(a,[.697*s,h,.5275],front,.025)
      }
      g.box(m.frame,[.711*s,1.289,-.071],[.173,.106,.812],.007)
      for(const t of signs)bolt(a,[.711*s,1.342,-.071+.308*t],table,.026)
    }
    g.box(m.frame,[0,.831,.437],[.794,.513,.142],cut)
    if(fine) {
      const q:V=[0,.831,.534]
      stamp(a,m.panel,q,front,clip(.748,.462,.069),.076,.011)
      vents(a,[-.152,.811,.546],front,.272,.201,5,zinc)
      bezel(a,[.146,.897,.55],front,.257,.127,.017,.027,.01,iron,m.glass)
      tag(a,[.151,.771,.538],front,.208,'warning')
      for(const s of signs){
        hinge(a,add(q,[-.339,.116*s,0]),front,.111)
        bolt(a,add(q,[.319,.126*s,0]),front,.019)
        line(a,gasket,[[.192*s,1.018,.455],[.329*s,1.376,.211],[.512*s,1.382,-.222],[.581*s,1.133,-.341]],.031,.083)
        g.box(iron,[.433*s,1.25,.004],[.092,.193,.333],.01)
        for(const j of signs)g.band(bluing,[.446*s,1.056,j*.251],-.036,.027,.226,.199,.005,n,across)
      }
      bleed(a,[.319,.957,.534],front,.057,.221,m.panel,carbon)
    }
  }
}

export const gridRoof=[
  roof('induction-bank',[2.09,1.54,2.3],'Seat on a load beam pair. Leave insulating clearance over the distribution terminals.',[.722,.776,.932,1.816],transformer,supports(.773,.442)),
  roof('reserve-stack',[2.33,1.33,1.55],'Back up the adjacent utility riser. Leave room to withdraw one storage module.',[1.24,.681,.971,.679],storage,supports(.877,.451)),
  roof('bus-disconnect',[1.94,1.45,2.061],'Place beside the roof feeder with room for full blade travel and access on the right.',[1.034,.772,.896,.803],disconnect,supports(.642,.511)),
]
