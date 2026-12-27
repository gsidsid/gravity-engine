import { type V, add, roll, X, Y, Z } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, across, upright, down, socket, gasket, line } from '../stock.ts'
import {
  aft,bearing,bezel,bolt,braid,bronzePatina,clip,cubic,iron,pinhead,
  side,spot,stamp,table,tag,vents,zinc,scuff,tone,chevrons,hinge,grease,
} from '../precision.ts'
import { bitumen,bluing,copperOxide,patch,rust,tangent,bleed,carbon,salt } from '../aging.ts'
import { hem,membrane,felt,carbonWeave,rawhide } from '../skins.ts'
import { isolator,tendon,manometer } from '../overhead/pressure.ts'
import { motor } from '../yard/fittings.ts'
import { roof,curbs,supports } from './curbs.ts'

/** Keep cap tessellation identical on both sides of the collector joint. */
function outlet(a:Stock,s:number) {
  const {g,fine}=a,n=fine?20:10
  g.band(zinc,[0,.527,0],1.434,1.533,.168,.098,.011,n,side(s))
}

/** A V-shaped rain collector in the valley, a heated snow tray on ice,
 * and a vertical condensation net at the arid rim. Dirty water passes to
 * the same flanged spout on the right. */
function harvest(a:Stock) {
  const {g,m,fine,frost,dust,cut}=a,n=fine?20:10
  curbs(a,1.083,.461,.253)
  g.loft(m.frame,[[.293,.267,1.189,.063],[.537,.324,1.362,.041],[.657,.356,1.384,.039]],[0,0,0],upright)
  g.box(iron,[0,.646,0],[2.686,.097,.608],cut)
  g.band(bluing,[0,.527,0],1.216,1.493,.131,0,.011,n,across)
  outlet(a,1)
  if(fine){
    g.band(gasket,[0,.527,0],1.477,1.512,.109,0,.005,n,across)
    for(const j of [-2,-1,0,1,2])g.box(zinc,[0,.694,.104*j],[2.494,.037,.038],.007)
    for(let i=-9;i<=9;i++){
      const x=.133*i
      g.box(i===-4?rust:iron,[x,.714,0],[.024,.033,.413],.004)
    }
    stamp(a,zinc,[-1.39,.576,.077],side(-1),clip(.251,.139,.017),.052,.009)
    tag(a,[-1.394,.576,.077],side(-1),.171,'isolation')
  }
  if(frost){
    for(const s of signs){
      const axes=roll(-.242*s)
      const p:V=[0,.776,.622*s]
      g.box(iron,p,[2.761,.118,.974],cut,axes)
      g.box(m.inlay,spot(p,axes,.061,0),[2.649,.061,.923],cut*.5,axes)
      for(const j of signs)g.box(m.panel,spot(p,axes,.096,0,1.349*j),[.103,.232,1.038],cut*.51,axes)
      // The heater tubes are brazed into two headers. The downhill
      // header has a loose comb to pass runoff and retain large ice.
      const at=(x:number,y:number,z:number)=>spot(p,axes,y,z*s,x)
      for(let j=-7;j<=7;j++){
        const x=.169*j
        g.pipe(j===-3?scuff:m.trim,at(x,.117,.401),at(x,.117,-.397),.044,fine?12:7)
        if(!fine)continue
        g.pipe(j===-3?rust:m.inlay,at(x,.117,-.369),at(x,.117,-.308),.056,9)
        g.pipe(j===-3?rust:m.inlay,at(x,.117,.312),at(x,.117,.382),.059,9)
        if(j%2===0)g.beam(m.panel,at(x,.146,-.389),at(x,.231,-.311),.049,.058,.008)
      }
      for(const j of signs)g.pipe(j>0?m.inlay:zinc,at(-1.309,.12,.404*j),at(1.316,.12,.404*j),.067,n)
      g.box(m.panel,spot(p,axes,.094,.47*s),[2.721,.209,.092],cut,axes)
      for(const j of signs)g.beam(m.frame,[1.078*j,.281,.495*s],[1.081*j,.879,1.047*s],.098,.116,cut*.59)
      g.box(m.inlay,at(-.64,.133,.471),[.744,.254,.214],cut,axes)
      line(a,iron,[at(-.661,.156,.493),[-.658,.541,.939*s],[-.531,.431,.271*s]],.047,.081)
      if(fine){
        const b=s===1?front:aft
        const panel:V=[-.638,.975,1.241*s]
        stamp(a,m.panel,panel,b,clip(.704,.241,.039),.149,.012)
        bezel(a,spot(panel,b,.079,.009,.017),b,.307,.144,.027,.037,.018,m.trim,m.glass)
        tag(a,spot(panel,b,-.193,.027,.004),b,.151,'warning')
        for(const j of signs)bolt(a,spot(panel,b,.308*j,-.062),b,.021)
        bleed(a,spot(panel,b,.308,-.062),b,.041,.049,m.panel,salt)
        for(const x of [-1.093,1.113]){
          g.box(m.inlay,at(x,.117,.233),[.076,.121,.483],.013,axes)
          for(const k of signs)pinhead(a,at(x,.1775,.226+k*.156),[axes[1],X,[-axes[2][0],-axes[2][1],-axes[2][2]]],.018)
        }
        const q:V=[.696,.89,1.147*s]
        stamp(a,m.inlay,q,b,clip(.713,.259,.051),.167,.013)
        vents(a,spot(q,b,.064,.019,.019),b,.372,.117,4,iron)
        for(const j of signs)bolt(a,spot(q,b,.282*j,.011),b,.021)
      }
    }
  }else if(dust){
    for(const j of signs) {
      const x=1.214*j
      g.pipe(m.trim,[x,.593,.019],[x,2.312,-.336],.053,n)
      g.box(iron,[x,.693,0],[.169,.318,.179],cut)
      g.band(iron,[x,2.291,-.333],-.062,.073,.092,0,.009,n,across)
      tendon(a,[1.099*j,.297,.433],[x,2.212,-.31],.017,iron)
      if(fine)bearing(a,[1.273*j,2.287,-.33],side(j),.056,zinc)
    }
    const panel=(u:number,v:number):V=>[
      (u-.5)*2.446,.662+1.641*v-.132*Math.sin(Math.PI*u)*v,
      -.318*v+.183*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)+.024*Math.sin(17*u)*Math.sin(6*v),
    ]
    // Individually tensioned strips leave through-slots for the wind.
    const strips=fine?16:10
    for(let i=0;i<strips;i++){
      const span=(u:number,v:number)=>panel(u,(i+.061+.878*v)/strips)
      membrane(a,span,Z,fine?18:8,1,.017,i===5?felt:tone(carbonWeave,rawhide,.061*(i%4)),carbonWeave)
    }
    for(const t of [0,.312,.691,1])hem(a,k=>panel(t,k),fine?16:7,.029,m.trim)
    hem(a,k=>panel(k,1),18,.042,iron)
    g.box(m.inlay,[-.654,.656,.288],[.569,.51,.254],cut)
    line(a,bronzePatina,[[-.387,.631,.312],[.61,.628,.321],[1.224,.617,.294],[1.241,.513,.161]],.041,.107)
    if(fine){
      const p:V=[-.654,.649,.433]
      stamp(a,m.tread,p,front,clip(.516,.416,.044),.051,.012)
      vents(a,add(p,[-.047,-.039,.014]),front,.265,.174,4,zinc)
      tag(a,add(p,[-.072,.112,.004]),front,.214,'isolation')
      for(const j of signs)hinge(a,add(p,[.211,.112*j,0]),front,.112)
      for(let j=0;j<8;j++){
        const v=(1.529+2*j)/strips
        hem(a,k=>panel(k,v),18,.012,j===1?rust:bluing)
      }
      for(const u of [.111,.211,.421,.517,.607,.789,.886])hem(a,k=>panel(u,k),14,.008,copperOxide)
      for(const u of [.312,.691]){
        const q=panel(u,.001)
        g.box(m.trim,add(q,[0,.067,.041]),[.119,.194,.106],.011)
        bolt(a,add(q,[0,.105,.094]),front,.02)
      }
      for(let i=0;i<3;i++){
        const x=.129+.436*i
        g.box(iron,[x,.617,.343],[.067,.142,.086],.009)
        bolt(a,[x,.627,.386],front,.018)
      }
    }
  }else{
    for(const s of signs) {
      const b=s>0?front:aft
      const wing=(u:number,v:number):V=>[
        (u-.5)*2.879,.683+.655*v-.122*Math.sin(v*Math.PI)+.029*Math.cos(43*u),
        (.152+1.147*v)*s,
      ]
      membrane(a,wing,Y,fine?51:14,5,.047,copperOxide)
      for(const t of [0,.144,.506,.873,1])hem(a,k=>wing(t,k),8,.031,iron)
      for(const j of signs){
        // Folded end cheeks keep overspill off the mounting bolts.
        const sill=(u:number,v:number)=>add(wing(j>0?1:0,.01+.98*u),[.014*j,.129*v-.03,0])
        membrane(a,sill,[j,0,0],7,1,.043,m.panel)
        hem(a,k=>sill(k,1),7,.019,zinc)
      }
      if(fine){
        for(let i=1;i<=6;i++){
          const u=i/7
          hem(a,k=>wing(u,k),8,.016,i===3?bronzePatina:bluing)
          const q=wing(u,.941)
          g.box(m.frame,q,[.096,.073,.118],.009)
          bolt(a,add(q,[0,.0365,0]),table,.022)
        }
        line(a,bronzePatina,[[-.821,.54,.224*s],[-.842,.845,.808*s],[-.951,1.298,1.284*s]],.027,.063)
      }
      g.pipe(m.trim,[-1.452,1.313,1.297*s],[1.452,1.313,1.297*s],.058,n)
      for(const j of signs) {
        g.beam(m.frame,[.493*j,.419,.203*s],[1.074*j,1.105,1.133*s],.063,.07,cut*.39)
        g.beam(iron,[1.082*j,.248,.482*s],[1.081*j,1.301,1.297*s],.077,.117,cut*.48)
        if(fine){
          g.box(iron,[1.08*j,1.248,1.314*s],[.193,.158,.119],.014)
          bolt(a,[1.08*j,1.248,1.3735*s],b,.029)
          const q:V=[.629*j,1.308,1.363*s]
          stamp(a,m.frame,q,b,clip(.374,.113,.021),.074,.009)
          if(j>0)chevrons(a,spot(q,b,0,0,.007),b,.286,.062,5)
          else tag(a,spot(q,b,0,0,.004),b,.236,'isolation')
          braid(a,cubic([1.04*j,.426,.578*s],[.826*j,.978,.911*s],[.768*j,1.287,1.327*s],[.571*j,1.317,1.292*s]),.019,bluing)
        }
      }
    }
  }
}

/** Clear drainage through the lower spigot. Debris reaches the pull-out bin
 * by a rotating drum, a heated comb or a tracked drag screen. */
function rake(a:Stock) {
  const {g,m,fine,frost,dust,cut}=a,n=fine?24:10
  curbs(a,.951,.457,.241)
  g.band(bluing,[0,.527,0],-1.493,-.814,.131,0,.011,n,across)
  outlet(a,-1)
  g.loft(m.inlay,[[.224,.361,.733,.084],[.315,.57,1.017,.061],[.613,.592,1.087,.048]],[0,0,0],upright)
  g.band(m.frame,[0,0,-.095],0,.255,.174,0,.014,n,upright)
  g.band(zinc,[0,0,-.095],.171,.223,.219,.157,.008,n,upright)
  g.box(iron,[-.217,.63,-.061],[1.906,.056,.993],cut*.47)
  const q:V=[.823,.701,.014]
  g.loft(m.tread,[[.537,.561,.316,.041],[.996,.542,.349,.061]],[.823,0,.014],upright)
  for(const s of signs)g.box(iron,[.819,.979,.517*s+.013],[.781,.087,.159],cut*.39)
  g.box(grease,add(q,[0,.246,0]),[.629,.133,.927],cut)
  for(const j of signs)g.box(m.frame,[.824+.313*j,.986,.013],[.08,.092,1.051],cut*.51)
  g.box(dust?rust:m.panel,[.823,.754,.576],[.631,.314,.089],cut)
  const height=dust?1.302:frost?1.212:1.153
  g.beam(bluing,[dust?.4:.131,height,-.042],[.772,1.016,-.042],.061,.618,cut*.43)
  for(const s of signs)g.beam(iron,[dust?.414:.15,height+.066,.282*s-.039],[.776,1.049,.282*s-.042],.136,.047,cut*.24)
  line(a,m.trim,[[.681,.758,.536],[.683,.769,.722],[1.002,.766,.714],[1.01,.757,.552]],.029,.064)
  if(fine) {
    for(const s of signs){
      const z=.581*s,b=s>0?front:aft
      g.box(m.tread,[-.247,.578,z],[1.374,.051,.071],.006)
      for(let j=0;j<5;j++)bolt(a,[-.872+.302*j,.572,.6165*s],b,.014)
      g.box(zinc,[-.349,.463,z],[.084,.268,.073],.006)
      g.box(iron,[-.948,.468,z],[.087,.238,.08],.008)
      g.box(iron,[.922,.782,.521*s+.014],[.052,.388,.091],.007)
    }
    for(const z of [-.296,.186])g.box(iron,[1.144,.826,z],[.111,.372,.07],.008)
    for(const j of [-1,0,1]){
      const p:V=[.789+j*.101,1.029+.013*j,.131*j]
      stamp(a,j===-1?rust:bluing,p,table,[[-.071,-.061],[.087,-.041],[.109,.046],[-.037,.119]],.054,.003)
    }
    tag(a,[.527,.484,.586],front,.224,'warning')
    for(const j of signs)bolt(a,[.82+j*.157,.982,.6095],front,.017)
    patch(a,[.829,.492,-.59],aft,.221,.137)
    for(const s of signs){
      g.box(zinc,[.842+.163*s,.754,.635],[.101,.111,.094],.008)
      bolt(a,[.842+.163*s,.782,.682],front,.013)
      hinge(a,[.829+.263*s,.733,.619],front,.159)
    }
    chevrons(a,[.821,.979,.618],front,.439,.051,6)
    bleed(a,[.682,.711,.6205],front,.054,.089,dust?rust:m.panel,dust?carbon:rust)
  }
  if(frost){
    const p:V=[-.258,1.021,-.057]
    g.loft(m.panel,[[-.414,.543,.837,.077],[-.221,.601,.832,.086],[.311,.531,.67,.071],[.539,.35,.489,.097]],p,upright)
    // A heated comb crosses the slotted roof. The eccentric and short
    // link on the left move the fingers toward the discharge chute.
    g.box(iron,[-.271,1.494,-.033],[1.21,.146,.769],cut)
    const axes=roll(-.207)
    for(let j=0;j<11;j++){
      const x=-.799+.103*j
      g.box(j===2?scuff:m.inlay,[x,1.573,-.006],[.074,.088,.729],cut*.29,axes)
    }
    for(const s of signs){
      g.box(m.inlay,[-.269,1.523,.353*s-.048],[1.287,.141,.114],cut*.47)
      g.box(m.panel,[-.267+.333*s,1.06,.521],[.527,.499,.131],cut)
      g.pipe(zinc,[-.869,1.439,.351*s],[.382,1.443,.349*s],.037,n)
    }
    g.box(bluing,[-.941,1.248,-.083],[.419,.412,.362],cut)
    g.band(m.inlay,[-.941,1.254,-.143],-.318,.363,.212,0,.021,n,front)
    g.beam(zinc,[-.997,1.214,.238],[-.848,1.577,.234],.066,.083,cut*.51)
    g.box(m.trim,[-.281,1.633,.211],[1.219,.064,.127],cut*.37)
    for(let i=0;i<10;i++){
      const x=-.7475+.103*i
      g.beam(i===6?bronzePatina:m.panel,[x,1.626,.202],[x,1.512,.363],.061,.024,cut*.27)
    }
    const face:V=[-.267,1.07,.619]
    bezel(a,face,front,1.109,.51,.081,.161,.047,m.inlay,m.trim)
    if(fine) {
      bearing(a,[-.941,1.254,.216],front,.124,zinc)
      for(const p of [[-.997,1.214,.2795],[-.848,1.577,.2755]] as V[])bolt(a,p,front,.034)
      vents(a,add(face,[.199,-.01,-.004]),front,.534,.293,6,iron)
      tag(a,add(face,[-.271,.047,-.01762]),front,.318,'isolation')
      bezel(a,add(face,[-.268,-.081,-.001]),front,.317,.107,.018,.038,.019,bluing,m.glass)
      for(const s of signs)hinge(a,add(face,[-.527,.127*s,0]),front,.133)
      line(a,m.trim,[[-.707,.757,.476],[-.613,.708,.653],[.306,.698,.652],[.413,.913,.454]],.032,.082)
      g.box(iron,[.43,1.176,.218],[.228,.296,.186],cut)
      line(a,bitumen,[[-.953,1.114,.031],[-1.187,1.036,.158],[-1.171,.591,.307],[-.991,.51,.293]],.029,.099)
      g.band(m.trim,[-.941,1.254,-.143],-.139,-.043,.226,.194,.011,n,front)
    }
  }else if(dust) {
    // The moving flights rake across the screen and drop over the end pulley.
    const t0:V=[-.901,.792,-.073],t1:V=[.462,1.378,-.072]
    for(const p of [t0,t1]) {
      g.band(bluing,p,-.519,.519,.148,0,.017,n,front)
      g.band(iron,p,-.609,.572,.084,0,.011,n,front)
      if(fine)bearing(a,add(p,[0,0,.569]),front,.077,m.trim)
    }
    for(const s of signs) {
      const z=.459*s
      g.beam(m.frame,[t0[0],t0[1],z],[t1[0],t1[1],z],.201,.109,cut)
      g.beam(iron,[.423,.585,z],[.464,1.378,z],.113,.126,cut*.57)
      g.beam(zinc,[-.237,.581,z],[.389,1.316,z],.071,.073,cut*.48)
      const guide=.408*s-.041
      g.beam(grease,[-.849,.674,guide],[.517,1.253,guide],.063,.085,cut*.32)
      g.beam(rust,[-.958,.908,guide],[.411,1.49,guide],.053,.077,cut*.41)
      g.beam(m.tread,[-.841,.561,z],[-.933,.849,z],.101,.094,cut*.51)
    }
    for(let j=0;j<12;j++) {
      const x=-.933+.117*j,y=.918+.05*j
      g.box(j===7?rust:m.tread,[x,y,-.035],[.09,.132,.973],cut*.42)
      if(fine){
        for(const s of signs)pinhead(a,[x,y+.066,.373*s],table,.017)
        g.box(iron,[x-.023,y+.058,-.037],[.06,.058,.791],.009)
        if(j%3===1)for(let k=-2;k<=2;k++)g.beam(k===1?rust:scuff,[x-.023,y+.059,.138*k-.027],[x-.067,y+.162,.138*k-.027],.05,.057,.006)
        g.box(bluing,[x+.102,y-.239,-.052],[.064,.047,.871],.006)
        g.pipe(zinc,[x,y-.011,.425],[x,y-.012,.529],.036,8)
        pinhead(a,[x,y-.012,.529],front,.019)
      }
    }
    g.box(m.inlay,[.052,.722,.274],[.433,.309,.172],cut)
    if(fine){
      const p:V=[.097,.777,.497]
      g.box(m.tread,[.097,.777,.387],[.35,.262,.197],.012)
      stamp(a,m.inlay,p,front,clip(.298,.193,.033),.034,.006)
      tag(a,add(p,[0,.021,.004]),front,.192,'warning')
      line(a,copperOxide,[[.108,.798,.33],[.159,1.051,.312],[.399,1.076,.321],[.459,1.332,.367]],.023,.051)
      for(const [x,y] of [[-.896,.796],[.461,1.38]]) {
        g.band(m.trim,[x,y,.467],.021,.081,.121,.068,.009,12,front)
        g.band(iron,[x,y,.467],.037,.079,.078,0,.009,10,front)
        bolt(a,[x,y,.546],front,.044)
      }
    }
    motor(a,[.462,1.378,-.491],aft,.167,.398,m.inlay)
    if(fine)braid(a,cubic([.419,1.298,-.71],[.201,1.148,-.818],[.186,.516,-.721],[.236,.48,-.538]),.027,bitumen)
  }else{
    const p:V=[-.258,1.009,-.058]
    g.band(iron,p,-.419,.411,.452,0,.021,n,across)
    for(let j=0;j<(fine?23:11);j++) {
      const r=fine?.034:.068,x=-.379+j*r
      g.band(j===5?copperOxide:m.trim,p,x,x+.54*r,.492,.413,.005,n,across)
    }
    for(const s of signs) {
      const x=-.258+.403*s
      g.band(m.frame,p,.349,.478,.537,.328,.017,n,side(s))
      g.band(zinc,p,.381,.566,.181,0,.017,n,side(s))
      for(const j of signs)g.beam(iron,[x,.521,.416*j],[x,1.016,.079*j],.106,.137,cut*.6)
      if(fine) {
        bearing(a,add(p,[.56*s,0,0]),side(s),.126,iron)
        g.band(m.inlay,p,.427,.452,.551,.398,.006,n,side(s))
      }
    }
    motor(a,[-.817,1.008,-.056],side(-1),.226,.476,m.panel)
    g.box(iron,[-.945,.72,-.042],[.297,.332,.261],cut)
    // Offset backwash rail and staggered nozzles intercept the dirty
    // side of the cylinder just before the doctor blade.
    line(a,m.panel,[[-.891,.627,-.411],[-.896,1.615,-.402],[.324,1.615,-.392],[.347,.989,-.417]],.044,.104)
    g.pipe(zinc,[-.673,1.61,-.401],[.171,1.61,-.398],.059,n)
    for(const s of signs){
      g.beam(iron,[-.259+.411*s,.693,.384],[-.259+.411*s,1.306,.407],.081,.091,cut*.38)
    }
    g.box(m.panel,[-.259,1.258,.404],[.967,.145,.124],cut*.47)
    g.box(zinc,[-.26,1.307,.359],[.837,.084,.059],cut*.33)
    if(fine){
      for(let j=0;j<6;j++) {
        const x=-.587+.129*j
        g.pipe(bronzePatina,[x,1.614,-.402],[x,1.504,-.256],.026,9,.041)
        pinhead(a,[x,1.258,.466],front,.022)
      }
      g.box(m.inlay,[-.984,.848,.288],[.336,.407,.242],cut)
      const face:V=[-.984,.838,.426]
      stamp(a,m.panel,face,front,clip(.309,.357,.038),.043,.009)
      vents(a,add(face,[0,-.068,.012]),front,.227,.128,4,zinc)
      tag(a,add(face,[0,.071,.004]),front,.183,'warning')
      line(a,bitumen,[[-1.137,1.111,-.049],[-1.166,1.23,.146],[-1.055,.919,.32]],.024,.073)
    }
    if(fine)for(let j=0;j<9;j++) {
      const t=j*2*Math.PI/9
      g.pipe(bluing,spot(p,across,.481*Math.cos(t),.481*Math.sin(t),-.411),spot(p,across,.481*Math.cos(t),.481*Math.sin(t),.403),.016,7)
    }
  }
}

/** Surge storage is isolated from the clean supply. A top fill, overflow,
 * and metered low outlet remain accessible when the vessel is full. */
function detention(a:Stock) {
  const {g,m,fine,frost,dust,cut}=a,n=fine?32:14
  curbs(a,.932,.698,.293)
  g.box(iron,[0,.418,0],[2.233,.169,1.661],cut)
  g.band(m.frame,[0,.516,0],0,1.052,.096,0,.014,n,front)
  g.band(m.trim,[0,.516,0],.918,1.036,.147,.089,.009,n,front)
  isolator(a,[0,.536,.942],table,.143,dust?rust:m.inlay)
  // The meter sits to one side of the operating wheel, with a tap
  // behind the hose coupling.
  const tap:V=[.412,.549,.893]
  g.box(m.frame,tap,[.264,.273,.169],cut)
  g.pipe(zinc,[.086,.521,.95],[.411,.541,.929],.026,fine?10:6)
  manometer(a,add(tap,[0,.024,.131]),front,.118)
  if(fine){
    patch(a,[.764,.431,.8305],front,.261,.102)
    line(a,zinc,[[.078,.516,.961],[.349,.512,1.011],[.416,.503,.81]],.021,.063)
  }
  if(dust){
    // Fabric bladder. Unequal tension between lashing stations produces the
    // shallow scallops. A continuous diaphragm stays behind the top seam.
    const envelope=(u:number,v:number):V=>{
      const t=u*Math.PI*2,r=.723+.271*Math.sin(Math.PI*v)+.039*Math.cos(14*t)*Math.sin(3.14159*v)
      return [1.133*r*Math.cos(t),.486+v*.809,.853*r*Math.sin(t)]
    }
    const slices=fine?84:32,steps=fine?9:5
    const rows=Array.from({length:steps+1},(_,k)=>Array.from({length:slices},(_,j)=>envelope(j/slices,k/steps)))
    for(let j=0;j<slices;j++){
      const i=(j+1)%slices,t=(j+.5)*Math.PI*2/slices
      const out:V=[Math.cos(t),0,Math.sin(t)]
      for(let k=0;k<steps;k++) {
        const low=rows[k],high=rows[k+1]
        g.face([low[j],high[j],high[i]],felt,out)
        g.face([low[j],low[i],high[i]],felt,out)
      }
    }
    g.face(rows[0],bitumen,down)
    g.face(rows[steps],felt,Y)
    // Terminate the rolled seam inside a bolted splice. Closing an
    // open sweep onto itself would overlap its first and last segments.
    hem(a,k=>envelope(.02+.96*k,1),fine?48:24,.041,bluing)
    g.box(iron,[.818,1.293,0],[.108,.117,.244],cut*.51)
    if(fine)for(const s of signs)bolt(a,[.872,1.293,.062*s],side(1),.023)
    for(let j=0;j<4;j++)hem(a,k=>envelope(j*.25,k),8,.031,m.trim)
    g.loft(m.tread,[[1.152,.551,.751,.279],[1.309,.603,.829,.316],[1.39,.442,.546,.169]],[0,0,0],upright)
    for(const s of signs){
      const x=.617*s
      line(a,iron,[[x,.433,-.794],[x,1.032,-.762],[x,1.459,-.572],[x,1.449,.577],[x,1.093,.739],[x,.41,.808]],.043,.126)
      g.box(m.frame,[x,.468,.795],[.166,.223,.134],cut)
      if(fine)bolt(a,[x,.467,.862],front,.032)
    }
    g.band(iron,[0,0,0],1.343,1.484,.238,0,.022,n,upright)
    g.band(m.trim,[0,0,0],1.437,1.568,.164,.088,.008,n,upright)
    // Webbing follows the inflated lobes. The overflow returns to the tray.
    line(a,bitumen,[[.089,1.432,-.029],[.333,1.577,-.288],[.337,1.384,-.846],[.367,.443,-.966],[.409,.431,-.707]],.051,.129)
    for(const s of signs){
      g.box(bluing,[.478*s,1.389,.047],[.386,.079,.137],cut)
      for(const j of signs){
        const phase=s*.119+(j<0?.5:0)
        const belt=(u:number,v:number)=>envelope(phase+.011*(u-.5),.027+.917*v)
        const normal:V=[Math.cos(phase*Math.PI*2),0,Math.sin(phase*Math.PI*2)]
        membrane(a,belt,normal,2,fine?13:6,.022,rawhide)
        hem(a,k=>belt(.5,k),fine?12:6,.021,bronzePatina)
      }
      const p:V=[.617*s,.723,.769]
      g.box(m.tread,p,[.178,.311,.156],cut*.51)
      g.box(iron,add(p,[0,.013,.069]),[.131,.209,.059],cut*.31)
      if(fine){
        g.beam(m.trim,[.617*s,.67,.867],[.619*s,.879,.919],.071,.043,.009)
        bolt(a,[.617*s,.675,.8675],front,.029)
        for(const k of signs)bolt(a,[.478*s+.131*k,1.4285,.047],table,.022)
        g.box(m.inlay,[s*.61,1.427,.213],[.146,.098,.081],.013)
        pinhead(a,[s*.61,1.476,.213],table,.026)
      }
    }
    if(fine){
      tag(a,[.352,1.432,.047],table,.176,'warning')
      g.band(iron,[0,0,0],1.516,1.553,.093,0,.007,8,upright)
      g.box(scuff,[0,1.567,0],[.244,.034,.059],.007)
      for(const y of [.684,.758,1.167])g.band(zinc,[.355,y,-.916],-.023,.034,.068,.041,.007,12,upright)
    }
  }else if(frost) {
    g.loft(m.panel,[[.466,.623,.932,.076],[.672,.759,1.05,.134],[1.659,.743,1.043,.136],[1.827,.63,.956,.109]],[0,0,0],upright)
    for(const s of signs){
      const b=s>0?front:aft
      const p:V=[0,1.187,.791*s]
      bezel(a,p,b,1.724,.82,.097,.134,.037,iron,m.inlay)
      for(let j=-2;j<=2;j++){
        const q=spot(p,b,j*.314,0,.011)
        stamp(a,j===-1?zinc:m.trim,q,b,clip(.276,.647,[.034,.085,.034,.085]),.063,.011)
        if(fine){
          for(const k of signs)pinhead(a,spot(q,b,0,.228*k),b,.024)
          if(j===0){
            bezel(a,spot(q,b,0,.017,.031),b,.161,.301,.031,.06,.017,iron,m.glass)
            for(let k=0;k<7;k++)stamp(a,k<4?scuff:m.inlay,spot(q,b,0,-.077+.031*k,.026),b,clip(.086,.017,.003),.013,.002)
          }else{
            for(const t of signs)g.beam(j===1?iron:m.inlay,spot(q,b,.062*t,-.167,.006),spot(q,b,.062*t,.159,.006),.034,.024,.006)
            if(j===-2)bleed(a,spot(q,b,.009,.212),b,.041,.236,m.trim,salt)
          }
        }
      }
      const q:V=[1.084*s,1.129,0]
      stamp(a,m.trim,q,side(s),clip(.791,.693,.071),.096,.011)
      if(fine) {
        patch(a,spot(q,side(s),.031,.14),side(s),.364,.202)
        vents(a,spot(q,side(s),0,-.112,.019),side(s),.493,.179,4,m.inlay)
      }
    }
    g.box(m.inlay,[0,1.867,0],[1.917,.169,1.431],cut)
    g.loft(zinc,[[1.929,.659,.861,.109],[2.042,.159,.837,.077]],[0,0,0],upright)
    g.band(m.frame,[.487,2.016,.046],-.142,.173,.136,0,.016,n,upright)
    const fill:V=[.487,2.17,.046]
    g.band(m.trim,fill,-.068,.044,.164,.119,.009,n,upright)
    g.band(m.panel,fill,.025,.094,.185,0,.013,n,upright)
    const stack:V=[-.451,0,-.083]
    g.band(m.inlay,stack,1.936,2.279,.166,0,.019,n,upright)
    g.band(iron,stack,2.177,2.37,.194,.137,.013,n,upright)
    g.turn(m.panel,stack,[[2.341,.169],[2.394,.228],[2.439,.203],[2.477,.063],[2.477,0]],n,upright)
    line(a,m.trim,[[-.417,2.109,.011],[-.23,2.158,.297],[-.219,1.996,.54],[-.138,1.837,.508]],.053,.102)
    for(const s of signs){
      line(a,m.inlay,[[.756*s,1.721,.453],[.901*s,1.81,.662],[.938*s,.641,.78],[.889*s,.417,.673]],.051,.099)
      if(fine)for(const y of [.87,1.461]){
        g.box(iron,[.913*s,y,.699],[.146,.112,.196],.011)
        bolt(a,[.913*s,y,.797],front,.024)
      }
    }
    if(fine){
      for(const y of [2.223,2.279,2.335])g.band(zinc,stack,y-.017,y+.015,.202,.17,.004,16,upright)
      line(a,iron,[[.383,2.217,.042],[.38,2.343,.042],[.602,2.342,.042],[.604,2.231,.042]],.024,.044)
      g.box(m.trim,[-.113,1.862,.677],[.453,.148,.144],.013)
      tag(a,[-.113,1.863,.753],front,.251,'isolation')
    }
  }else{
    const p:V=[0,1.528,0]
    g.turn(m.inlay,p,[[-1.064,0],[-1.045,.614],[-.721,.882],[-.581,.963],[.897,.963],[1.003,.879],[1.216,.232],[1.221,0]],n,upright)
    for(let k=0;k<6;k++){
      const y=1.003+.27*k
      g.band(k===4?zinc:bluing,[0,y,0],-.036,.047,.997,.918,.013,n,upright)
      if(fine)for(let j=0;j<n;j+=4){
        const q=tangent([0,y,0],upright,.997,n,j,0)
        pinhead(a,q.c,q.axes,.024)
      }
    }
    for(const s of signs)for(const j of signs) {
      const x=.626*s,z=.581*j
      g.box(iron,[x,.832,z],[.204,.742,.194],cut)
      g.beam(m.frame,[x,.913,z],[.916*s,.423,.434*j],.12,.091,cut*.48)
    }
    g.band(iron,[0,2.748,0],-.043,.146,.18,0,.016,n,upright)
    g.band(m.trim,[0,2.867,0],-.036,.053,.209,.126,.009,n,upright)
    line(a,bronzePatina,[[.952,1.111,0],[1.137,1.094,0],[1.127,2.591,0],[.721,2.594,0]],.044,.096)
    // Flanged manway and a sight tube outside the retention hoops.
    const hatch:V=[0,1.513,.961]
    g.band(iron,hatch,-.128,.039,.293,.162,.011,n,front)
    g.band(m.panel,hatch,-.061,.052,.213,0,.012,n,front)
    g.band(zinc,hatch,.029,.063,.254,.191,.006,n,front)
    const tube:V=[-.737,0,.789]
    g.box(iron,[-.731,1.627,.704],[.157,1.264,.133],cut)
    g.band(m.glass,tube,1.108,2.263,.039,0,.006,fine?16:8,upright)
    for(const y of [1.097,2.254]){
      g.pipe(copperOxide,[-.626,y,.492],[-.737,y,.798],.048,n)
      g.band(m.trim,tube,y-.055,y+.058,.061,0,.007,12,upright)
    }
    if(fine) {
      for(let i=0;i<12;i++){
        const t=i*Math.PI/6
        bolt(a,spot(hatch,front,.228*Math.cos(t),.228*Math.sin(t),.063),front,.022)
      }
      for(let i=0;i<14;i++){
        const y=1.203+.071*i
        g.box(scuff,[-.678,y,.773],[i%3===0?.057:.024,.012,.023],.002)
      }
      g.box(iron,[0,1.513,1.033],[.229,.046,.053],.007)
      for(const s of signs)g.pipe(iron,[.083*s,1.513,.981],[.083*s,1.513,1.042],.021,9)
      for(let j=0;j<8;j++){
        const t=j*Math.PI/4
        g.beam(zinc,[.16*Math.cos(t),2.741,.16*Math.sin(t)],[.884*Math.cos(t),2.526,.884*Math.sin(t)],.034,.032,.006)
        const q=tangent(p,upright,.963,n,4*j,.779)
        bleed(a,q.c,q.axes,.091,.147,m.inlay,rust)
      }
      const f=tangent(p,upright,.963,n,1,.414)
      patch(a,f.c,f.axes,.151,.149)
      for(let j=0;j<8;j++)g.band(m.trim,[1.135,1.162+.175*j,0],-.014,.021,.069,.024,.004,9,upright)
      for(const y of [1.267,2.342])g.pipe(iron,[.871,y,.004],[1.172,y,0],.026,n)
    }
  }
}

export const drainage=[
  roof('catchment-tray',[3.066,2.8,2.4],'Keep a clear sky above the tray. Send runoff through the right-hand flange into a debris screen.',[0,.86,.707,1.947],harvest,
    [...supports(1.083,.461),socket('runoff',[1.533,.527,0],X)]),
  roof('debris-screen',[3.066,1.85,1.71],'Couple the left inlet to a catchment tray. Collect debris from the front and return water through the floor.',[0,.614,1.26,.907],rake,
    [...supports(.951,.457),socket('collector',[-1.533,.527,0],[-1,0,0]),socket('outfall',[0,0,-.095],down)]),
  roof('detention-cistern',[2.42,2.19,2.93],'Spread the load across the curb beams. Fit the flood-control outlet toward the service aisle.',[.624,.491,.89,.798],detention,
    [...supports(.932,.698),socket('outlet',[0,.516,1.052],Z)]),
]
