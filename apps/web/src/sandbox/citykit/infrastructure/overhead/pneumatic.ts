import { type V, add, along, mul, sub } from '../../../vessel/geometry.ts'
import {
  type Draw, type Stock, foundry, signs, across, front, upright, gasket, oil, steel, line,
} from '../stock.ts'
import {
  aft, bearing, bezel, bolt, braid, bronzePatina, clip, cubic, grease,
  hinge, iron, number, pinhead, scuff, slip, spot, stamp, tag, tone, underside, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, copperOxide, rust, salt, seam, tangent, weld } from '../aging.ts'
import { barrel, isolator, keeper, manometer, tendon } from './pressure.ts'

const main:V=[0,3.931,0],returnPipe:V=[0,4.466,-.197]

/** Common end planes. The pressure casing and small return line are separate
 * even when both pass through the heated chase. Keep 3.42 m clear below. */
export function lines(a:Stock) {
  const {g,m,fine,dust,frost,cut}=a
  barrel(a,3.931,0,4,.241,dust?m.tread:frost?m.trim:m.inlay)
  barrel(a,4.466,-.197,4,.082,dust?bronzePatina:zinc)
  for(const s of signs) {
    const x=3.202*s
    g.box(m.frame,[x,5.126,0],[.818,.148,1.14],cut)
    g.box(m.inlay,[x,5.035,0],[.509,.123,.95],cut)
    if(!fine)continue
    for(const j of signs)for(const b of signs){
      const plate:V=[x+.314*j,5.041,.429*b]
      stamp(a,iron,plate,underside,clip(.156,.21,.016),.033,.007)
      bolt(a,plate,underside,.037)
    }
    for(const b of signs){
      stamp(a,m.trim,[x,5.123,.582*b],b>0?front:aft,clip(.499,.089,.012),.027,.004)
      for(const j of signs)pinhead(a,[x+.173*j,5.123,.582*b],b>0?front:aft,.014)
    }
    const head=add(main,[3.404*s,0,0])
    g.band(gasket,head,-.029,.031,.258,.193,.007,18,across)
    g.band(iron,head,-.017,.016,.269,.234,.003,18,across)
    for(const y of [1.017,2.282,3.284]){
      const q=add(returnPipe,[y*s,0,0])
      g.band(m.frame,q,-.078,.061,.106,.065,.009,14,across)
      g.band(steel,q,-.029,.021,.122,.102,.004,10,across)
    }
  }
}

/** Forged fork hangers around the steel retort. The release shoe, bypass
 * and inspection port are aligned to the marked position of a capsule. */
export function retort(a:Stock){
  const {g,m,fine,cut}=a,n=fine?24:12
  for(const s of signs){
    const x=3.202*s,u=2.943*s
    for(const b of signs){
      const p:V=[x,5.047,.395*b],q:V=[u,3.699,.399*b]
      g.beam(m.inlay,p,q,.151,.092,cut*.43)
      const face=b>0?front:aft,joint:V=[u,3.755,.504*b]
      stamp(a,m.frame,joint,face,clip(.238,.24,.032),.184,.017)
      if(fine){
        bearing(a,joint,face,.098,m.trim)
        stamp(a,zinc,[x,4.889,.461*b],face,clip(.228,.289,.042),.191,.011)
        for(const j of signs)bolt(a,[x,4.886+j*.081,.461*b],face,.018)
        g.beam(iron,add(q,[.057*s,0,.053*b]),add(p,[.057*s,0,.053*b]),.039,.046,.005)
      }
    }
    g.box(iron,[u,3.672,0],[.328,.139,.917],cut)
    keeper(a,[u,3.931,0],.241,.224,scuff)
    keeper(a,[x-.112*s,4.466,-.197],.082,.128,m.trim)
    g.box(m.frame,[x-.103*s,4.484,-.055],[.179,.069,.911],cut*.46)
    g.box(iron,[s*3.039,4.913,-.379],[.323,.131,.171],cut)
    tendon(a,[u,4.909,-.384],[1.003*s,3.966,-.318],.026)
    g.box(m.inlay,[1.023*s,3.996,-.293],[.327,.193,.294],cut)
    // A second stay takes the heavy inspection casting at the front.
    // Both sockets are cross-pinned so adjustment cannot twist the riser.
    const head:V=[3.061*s,4.899,.421],toe:V=[.964*s,4.092,.411]
    stamp(a,iron,head,front,clip(.302,.254,[.085,.027,.021,.054]),.149,.012)
    g.beam(m.frame,[.939*s,3.967,.212],toe,.148,.151,cut*.59)
    stamp(a,m.inlay,toe,front,clip(.203,.192,.047),.193,.014)
    tendon(a,head,toe,.027,scuff)
    if(fine) {
      for(const v of [head,toe])bolt(a,add(v,[0,0,.006]),front,.046)
      // Sleeve spanner clearance between the guide clamp and regulator.
      const d=along(head,toe)
      g.band(iron,head,.701,.957,.052,.023,.009,8,d)
      g.band(zinc,head,.798,.863,.058,.04,.006,6,d)
      const q:V=[2.314*s,3.921,.254]
      stamp(a,m.frame,q,front,clip(.293,.199,.029),.082,.012)
      tag(a,add(q,[0,.011,.005]),front,.229,'pressure')
      bleed(a,add(q,[.081,-.032,0]),front,.037,.049,m.frame,rust)
    }
    line(a,bronzePatina,[[1.28*s,3.896,-.18],[1.28*s,3.896,-.508],[2.512*s,3.896,-.508],[2.512*s,3.896,-.168]],.041,.114)
    for(const reach of [1.532,2.322]) {
      const p:V=[s*reach,3.931,0]
      g.band(iron,p,-.073,.073,.256,.226,.006,n,across)
      g.box(m.inlay,[s*reach,4.231,-.181],[.097,.581,.119],cut*.59)
      g.box(m.frame,[s*reach,3.904,-.309],[.077,.103,.434],cut*.36)
      if(!fine)continue
      g.band(zinc,p,-.031,.029,.273,.224,.006,n,across)
      g.band(zinc,[s*reach,3.896,-.508],-.071,.064,.06,.034,.004,14,across)
      for(const j of signs)g.box(iron,[s*reach,3.927+j*.096,.231],[.091,.081,.071],.008)
    }
  }
  g.turn(m.frame,main,[[-1.231,.193],[-1.101,.341],[-.898,.418],[.875,.418],[1.094,.338],[1.217,.2]],n,across)
  g.turn(m.glass,main,[[-.514,.372],[-.437,.43],[.459,.43],[.511,.363]],n,across)
  for(const s of signs){
    for(const u of [.492,.846]){
      const p=add(main,[u*s,0,0])
      g.band(u>.6?m.inlay:zinc,p,-.069,.073,.467,.379,.013,n,across)
      if(fine){
        g.band(grease,p,-.026,.021,.471,.42,.004,n,across)
        for(let j=0;j<10;j++){
          const t=Math.PI*j*.2+.16
          g.pipe(iron,spot(p,across,.457*Math.cos(t),.457*Math.sin(t),-.087),spot(p,across,.457*Math.cos(t),.457*Math.sin(t),.089),.017,8)
        }
      }
    }
    const x=s*.674
    g.box(m.frame,[x,4.331,-.157],[.187,.38,.244],cut)
    g.band(m.trim,returnPipe,x-.146,x+.139,.137,.072,.016,n,across)
    g.band(iron,returnPipe,x-.071,x+.061,.154,.102,.008,n,across)
    g.box(m.inlay,[x,3.928,.411],[.307,.459,.17],cut)
    g.pipe(scuff,[-.536,3.605,.279*s],[.519,3.605,.279*s],.021,fine?8:5)
  }
  g.box(iron,[0,3.584,.166],[.908,.201,.377],cut)
  const window:V=[0,3.599,.387]
  bezel(a,window,front,.821,.159,.017,.052,.023,zinc,oil)
  for(let i=0;i<5;i++){
    const x=.127*(i-2)
    g.box(i===1?m.signal:m.trim,[x,3.601,.379],[.066,.027,.016],.004)
  }
  isolator(a,[-.669,3.926,.469],front,.206,m.accent)
  manometer(a,[.673,3.946,.574],front,.161)
  // A slotted travelling indicator behind a shallow rain hood. Read the
  // slider against the scale through the opening between the two bands.
  g.box(m.inlay,[0,4.115,.416],[.749,.079,.162],cut*.47)
  g.box(iron,[0,3.824,.416],[.738,.039,.097],cut*.26)
  g.box(iron,[-.178,4.354,.167],[.244,.228,.213],cut*.61)
  g.band(zinc,[-.179,4.403,.157],-.142,.19,.082,0,cut*.38,fine?14:8,front)
  line(a,copperOxide,[[-.179,4.422,.269],[-.179,4.537,.348],
    [.181,4.538,.348],[.228,4.104,.438]],.023,.061)
  if(!fine)return
  bearing(a,[-.179,4.404,.347],front,.061,m.trim,12)
  g.pipe(slip,[-.379,3.995,.459],[.377,3.995,.459],.016,10)
  for(const s of signs) {
    g.box(m.frame,[.352*s,3.972,.436],[.082,.201,.086],.011)
    bolt(a,[.352*s,3.948,.479],front,.021)
  }
  stamp(a,m.trim,[-.109,3.996,.487],front,[[-.076,.054],[-.019,-.071],[.019,-.071],[.076,.054]],.066,.006)
  pinhead(a,[-.109,4.013,.487],front,.017,iron)
  for(const s of signs) {
    const y=3.931+.236*s
    g.pipe(m.frame,[-.516,y,.357],[.528,y,.357],.026,8)
    g.pipe(iron,[-.511,y,-.356],[.517,y,-.356],.041,8)
    const p:V=[.266*s,4.33,.038]
    g.box(iron,p,[.089,.116,.219],.017)
    g.beam(iron,[-.526,4.343,.085*s],[.527,4.343,.085*s],.029,.034,.004)
    const valve:V=[1.779*s,3.911,.241]
    g.pipe(iron,add(valve,[0,0,-.076]),add(valve,[0,0,.137]),.092,16)
    g.band(zinc,valve,.037,.079,.106,.081,.008,12,front)
    bolt(a,add(valve,[0,0,.137]),front,.043)
  }
  g.box(iron,[.671,3.746,.484],[.311,.127,.061],.009)
  tag(a,[.668,3.746,.518],front,.236,'pressure')
  for(let k=0;k<=9;k++){
    const x=.068*(k-4.5)
    g.pipe(scuff,[x,3.899,.427],[x,3.913+(k%3===0?.045:.019),.427],.005,6)
  }
  const exhaust:V=[0,4.521,-.022]
  g.band(iron,exhaust,-.206,.096,.091,0,.009,n,upright)
  g.band(m.trim,exhaust,.079,.111,.113,.076,.007,14,upright)
  g.band(grease,exhaust,.083,.105,.083,0,0,14,upright)
  line(a,bitumen,[[.778,4.089,.417],[1.099,4.188,.329],[1.674,4.183,.264],[1.784,3.94,.299]],.021,.086)
  braid(a,cubic([-.684,4.044,.428],[-.882,4.482,.492],[-.978,4.561,-.153],[-.638,4.481,-.183]),.022,gasket)
  for(const j of [1,3,9,13,19]){
    const {c,axes,w}=tangent(main,across,.418,n,j,-.681)
    bleed(a,c,axes,.64*w,.073,m.frame,rust)
  }
}


/** A sealed transfer lock in compression boots. Steel diagonal hangers
 * carry the pressure shell above an electric melt rail. The long removable
 * panels protect the trace but leave the aft pipe and joints accessible. */
export function thermalLock(a:Stock){
  const {g,m,fine,cut}=a,n=fine?20:10
  g.loft(m.inlay,[[-3.476,.246,.221,.083],[-3.09,.308,.309,.096],[2.969,.308,.309,.096],[3.442,.233,.219,.069]],main,across)
  g.box(iron,[0,3.651,-.109],[6.341,.189,.462],cut)
  g.pipe(m.trim,[-3.139,3.603,.21],[3.132,3.603,.21],.048,n)
  for(const s of signs){
    const x=3.202*s
    const at=(u:number,v:number,d:number):V=>[x-u*s,v,d]
    for(const b of signs){
      const z=.373*b,face=b>0?front:aft
      const upper=at(.061,4.934,z),joint=at(1.034,4.073,z)
      g.beam(m.inlay,upper,joint,.19,.127,cut)
      g.beam(m.panel,at(-.136,4.981,z),at(.447,3.761,z),.217,.149,cut)
      g.beam(m.frame,at(-.031,4.839,z),at(.097,3.794,z),.096,.159,cut*.44)
      g.box(iron,at(.503,3.679,z),[1.096,.181,.184],cut)
      g.pipe(m.trim,at(.068,4.781,z+.054*b),at(.502,3.929,z+.054*b),.068,n)
      for(const u of [.063,.983]){
        const seat=at(u,3.874,.501*b)
        stamp(a,m.inlay,seat,face,clip(.279,.471,.079),.298,.027)
        if(fine)bearing(a,seat,face,.1,m.trim)
      }
      if(!fine)continue
      const top=at(.067,4.926,.489*b)
      stamp(a,iron,top,face,clip(.371,.242,.052),.132,.017)
      pinhead(a,top,face,.069)
      const pivot=at(.486,4.33,.484*b)
      stamp(a,m.frame,pivot,face,clip(.267,.251,.083),.143,.019)
      bearing(a,pivot,face,.11,zinc)
      g.beam(iron,at(.398,4.582,.377*b),at(1.382,4.081,.241*b),.037,.054,.007)
    }
    for(const u of [.093,.943]){
      const q=at(u,3.621,-.051)
      g.box(m.frame,q,[.247,.18,.988],cut)
      g.band(m.trim,at(u,3.931,0),-.081,.078,.377,.202,.031,n,across)
      if(fine)for(const j of signs)bolt(a,add(q,[0,-.09,.381*j]),underside,.031)
    }
    // Water-tight bellows. Each convolution has an angled outside lip.
    for(let j=0;j<(fine?7:4);j++){
      const u=.246+j*(fine?.089:.154)
      const c=at(u,3.931,0),d=fine?.034:.061
      g.turn(j===3?m.trim:oil,c,[[-d,.284],[-d*.672,.341],[0,.36],[d*.777,.351],[d,.291]],n,across)
    }
    g.box(m.frame,at(.147,4.46,-.126),[.169,.138,.99],cut)
    g.band(m.panel,at(.776,4.466,-.197),-.631,.641,.128,.068,.013,n,across)
    g.pipe(m.inlay,at(.913,4.466,-.189),at(.913,3.934,-.129),.114,n)
    for(const u of [1.613,2.632]){
      const p=at(u,3.961,0)
      g.box(m.frame,p,[1.009,.682,.637],cut)
      const plate=at(u,3.937,.381)
      stamp(a,u<2?m.panel:m.inlay,plate,front,clip(.983,.654,[.081,.064,.143,.051]),.148,.029)
      const q=spot(plate,front,0,.072,.028)
      stamp(a,iron,q,front,clip(.736,.297,.069),.074,.013)
      stamp(a,m.glass,spot(q,front,-.042,.021,.012),front,clip(.548,.123,.018),.022,.006)
      if(!fine)continue
      for(const j of signs){
        for(const v of signs)pinhead(a,spot(plate,front,.397*j,.201*v),front,.017)
        hinge(a,spot(plate,front,j*.282,-.213),front,.118)
      }
      const rear=at(u,3.986,-.34)
      stamp(a,zinc,rear,aft,clip(.879,.533,.063),.049,.013)
      vents(a,spot(rear,aft,0,.071,.013),aft,.669,.202,5,m.inlay)
      if(s<0)bleed(a,spot(plate,front,-.381,.199),front,.094,.346,u<2?m.panel:m.inlay,salt)
      for(let j=0;j<6;j++)g.box(j===2?m.signal:scuff,spot(q,front,-.231+.063*j,.013,.013),[.026,.032,.014])
      g.box(zinc,at(u,3.566,-.037),[.783,.054,.446],.011)
      line(a,bitumen,[at(u-.229,4.081,-.274),at(u-.229,4.306,-.446),at(u-.147,4.466,-.431),at(u+.213,4.466,-.197)],.026,.083)
    }
    g.box(m.frame,at(1.942,4.327,-.143),[.219,.319,.26],cut)
    // Sloping, independently removable weather lids over the heater
    // controls. Twin insulated risers turn into the central drainback rail.
    const lid=at(1.667,4.336,.067)
    g.loft(m.panel,[[-.082,.322,.49,.026],[.023,.334,.464,.044],
      [.119,.147,.412,.057,-.074]],lid,upright)
    g.pipe(iron,at(1.761,4.431,-.027),at(1.761,4.756,-.027),.098,fine?12:7)
    line(a,m.inlay,[at(1.761,4.674,-.027),at(1.761,4.746,.167),
      at(2.611,4.742,.169),at(2.716,4.583,-.018)],.061,.091)
    g.band(m.trim,at(1.761,4.621,-.027),-.064,.032,.119,.083,cut*.46,10,upright)
    g.box(iron,at(2.204,4.614,.068),[.136,.356,.259],cut*.44)
    if(fine) {
      g.box(m.panel,at(2.204,4.693,.186),[.218,.229,.17],.024)
      bolt(a,at(2.204,4.704,.271),front,.036)
      line(a,slip,[at(1.791,4.624,.023),at(1.791,4.7,.337),
        at(2.834,4.691,.365),at(2.91,4.442,.403)],.024,.107)
      stamp(a,m.inlay,at(1.593,4.337,.415),front,clip(.569,.104,.024),.097,.008)
      for(const j of signs)pinhead(a,at(1.593+.235*j,4.348,.415),front,.018)
      tag(a,at(1.593,4.346,.42),front,.232,'isolation')
      bleed(a,at(1.828,4.333,.415),front,.046,.038,m.inlay,salt)
    }
  }
  const chamber:V=[0,4.486,-.118]
  g.band(iron,chamber,-1.255,1.211,.199,0,.026,n,across)
  g.band(m.trim,chamber,-.716,.734,.216,.131,.016,n,across)
  g.box(m.frame,[0,3.983,.051],[.73,.849,.892],cut)
  const p:V=[0,4.062,.539]
  stamp(a,iron,p,front,clip(.713,.881,.133),.08,.023)
  stamp(a,m.inlay,spot(p,front,0,.018,.036),front,clip(.603,.73,.094),.048,.014)
  g.box(iron,[0,4.39,.292],[.542,.267,.673],cut)
  g.box(m.panel,[0,4.546,.289],[.679,.079,.791],cut*.67)
  const lens=spot(p,front,0,.06,.072)
  bezel(a,lens,front,.437,.363,.051,.044,.052,zinc,m.glass)
  if(!fine)return
  for(const s of signs){
    const q=add(chamber,[s*.962,0,0])
    for(let j=0;j<5;j++)g.band(m.panel,q,-.142+j*.068,-.119+j*.068,.236,.173,.007,n,across)
    g.pipe(zinc,add(q,[0,0,.161]),[.246*s,4.442,.432],.041,9)
    for(const j of signs)bolt(a,spot(p,front,.227*s,.282*j,.036),front,.021)
  }
  tag(a,spot(p,front,-.014,-.236,.041),front,.302,'pressure')
  for(const x of [-.087,-.031,.026,.082])g.pipe(scuff,[x,4.081,.588],[x,4.124+(x>0?.067:.089),.588],.009,6)
  braid(a,cubic([.304,4.292,.467],[.591,4.728,.557],[.916,4.574,.271],[.936,4.489,-.067]),.023,gasket)
}


/** Recovered short-link hoist chain, loaded against the bearing surface
 * of the next link. Alternate links rotate about the line of tension. */
function chain(a:Stock,p:V,q:V){
  const {g,fine}=a
  const b=along(p,q),length=Math.hypot(...sub(p,q)),count=Math.round(length/.124)
  const pitch=length/count,r=pitch*.549,w=.121*pitch
  for(let i=0;i<=count;i++){
    const pos=add(p,mul(b[0],pitch*i))
    g.turn(i%4===0?scuff:iron,pos,[
      [-w,r-.018*w],[-.59*w,r+.881*w],[.611*w,r+.844*w],[w,r],[.507*w,r-.914*w],[-.509*w,r-.912*w],[-w,r-.018*w],
    ],fine?12:6,i%2===0?[b[1],b[2],b[0]]:[b[2],b[0],b[1]])
  }
}

/** A salvaged air receiver rides over the return pipe and a pair of dust
 * traps. Vacuum can be restored independently at either end of the barrel.
 * Relief ports, intake shutters and the jam gate face the service walkway. */
export function reversePulse(a:Stock) {
  const {g,m,fine,cut}=a,n=fine?22:10
  for(const s of signs) {
    const x=3.202*s,u=2.868*s
    g.box(m.inlay,[x,4.911,.012],[.222,.279,.924],cut)
    g.box(iron,[u,3.59,.011],[.48,.161,1.127],cut)
    g.box(m.frame,[u,3.756,.003],[.353,.271,.559],cut)
    for(const j of signs) {
      const v=.446*j
      chain(a,[x,4.846,v],[u,3.649,.501*j])
      const q:V=[u,3.661,.532*j]
      g.box(iron,q,[.192,.217,.174],cut)
      if(fine) {
        const b=j>0?front:aft
        bearing(a,spot(q,b,0,0,.087),b,.084,zinc)
        g.pipe(iron,[x,4.861,v],[x+.057*s,4.934,v],.071,10)
      }
    }
    keeper(a,[u,3.931,0],.241,.253,m.trim)
    // A restraint beneath the eccentric receiver runs to the chain
    // saddle, leaving a gap under each removable dust cup.
    const knee:V=[u,3.663,.526],base:V=[1.236*s,3.602,.531]
    g.beam(m.tread,knee,base,.117,.084,cut*.47)
    g.beam(iron,base,[1.343*s,3.916,.069],.103,.097,cut*.42)
    g.box(bluing,base,[.242,.176,.153],cut*.48)
    g.beam(iron,[1.346*s,4.214,.049],[1.918*s,4.188,.216],.068,.079,cut*.43)
    if(fine) {
      bolt(a,[1.236*s,3.602,.6075],front,.038)
      g.box(iron,[2.169*s,3.637,.527],[.213,.166,.114],.012)
      for(const j of signs)bolt(a,[2.169*s+.056*j,3.641,.584],front,.022)
      g.pipe(m.trim,[2.161*s,3.644,.53],[2.162*s,3.873,.14],.033,10)
    }
    g.beam(m.frame,[x,4.928,-.307],[u,4.113,-.228],.091,.079,cut*.34)
    g.beam(iron,[x-.039*s,4.87,-.296],[1.318*s,4.128,-.239],.059,.043,cut*.31)
    g.box(m.frame,[1.293*s,4.206,-.141],[.234,.579,.301],cut)
    g.band(zinc,add(returnPipe,[u,0,0]),-.142,.12,.119,.066,.009,n,across)
    g.band(iron,add(main,[1.339*s,0,0]),-.112,.106,.317,.228,.019,n,across)
    const trap:V=[1.922*s,0,.279]
    g.turn(m.inlay,trap,[
      [3.534,0],[3.534,.069],[3.646,.084],[3.887,.141],[4.286,.141],
      [4.347,.079],[4.368,0],
    ],n,upright)
    g.band(iron,trap,3.916,4.106,.156,.102,.011,n,upright)
    g.band(m.trim,trap,4.174,4.28,.17,.101,.013,n,upright)
    g.band(iron,trap,3.503,3.581,.096,0,.009,n,upright)
    g.box(iron,[1.915*s,3.978,.115],[.349,.322,.377],cut)
    line(a,bronzePatina,[[1.922*s,4.302,.279],[1.922*s,4.466,.279],[1.922*s,4.466,-.176]],.037,.073)
    line(a,copperOxide,[[1.921*s,3.598,.255],[1.921*s,3.598,.061],[1.627*s,3.599,-.018],[1.627*s,3.85,-.018]],.026,.061)
    g.box(m.frame,[2.279*s,4.109,-.165],[.103,.744,.206],cut)
    if(!fine)continue
    for(const j of signs){
      g.band(weld,trap,4.002+j*.066-.012,4.002+j*.066+.012,.164,.132,.004,n,upright)
      const q=add(trap,[0,4.229,.17])
      pinhead(a,spot(q,front,.033*j,0),front,.017)
    }
    const gate:V=[2.392*s,3.914,.253]
    stamp(a,iron,gate,front,clip(.314,.326,.041),.123,.016)
    stamp(a,m.trim,spot(gate,front,0,0,.026),front,clip(.236,.237,.037),.031,.006)
    for(const v of signs)pinhead(a,spot(gate,front,.084*v,.083,.026),front,.019)
    line(a,gasket,[[2.343*s,3.926,.259],[2.343*s,4.197,.341],[2.319*s,4.285,.205],[2.279*s,4.281,-.131]],.022,.064)
    g.band(zinc,[2.279*s,4.233,-.125],-.081,.082,.078,0,.006,10,front)
  }
  const tank:V=[-.316,4.626,.168]
  g.turn(m.trim,tank,[
    [-1.148,0],[-1.139,.153],[-1.041,.221],[-.963,.244],[.98,.244],[1.038,.211],[1.167,.099],[1.167,0],
  ],n,across)
  for(const x of [-1.101,.379]){
    g.box(m.frame,[x,4.236,.023],[.192,.356,.434],cut)
    g.band(iron,[x,4.626,.168],-.086,.09,.279,.219,.016,n,across)
    if(fine) {
      g.band(bitumen,[x,4.626,.168],-.037,.046,.283,.236,.007,n,across)
      const q:V=[x,4.444,.414]
      stamp(a,m.frame,q,front,clip(.154,.188,.022),.16,.011)
      bolt(a,q,front,.023)
    }
  }
  g.turn(m.inlay,main,[[-1.249,.203],[-1.191,.311],[-1.036,.369],[.519,.369],[.674,.306],[.703,.191]],n,across)
  g.box(m.frame,[-.321,3.92,.17],[1.441,.753,.581],cut)
  g.box(oil,[-.309,3.599,.186],[1.683,.173,.667],cut)
  const door:V=[-.351,3.941,.495]
  stamp(a,iron,door,front,clip(1.415,.684,.087),.136,.023)
  const paint=tone(m.panel,carbon,.394)
  const plate=spot(door,front,0,0,.057)
  stamp(a,paint,plate,front,clip(1.314,.629,.064),.074,.024)
  stamp(a,m.frame,spot(plate,front,-.11,.032,.048),front,clip(.769,.402,[.027,.047,.047,.021]),.071,.017)
  vents(a,spot(plate,front,-.11,.047,.069),front,.681,.333,6,iron)
  manometer(a,spot(plate,front,.434,.029,.129),front,.141)
  for(const s of signs) {
    const x=1.04+.194*s
    g.band(zinc,[x,3.931,0],-.056,.058,.276,.194,.016,n,across)
    g.band(m.frame,[x,3.931,0],-.021,.017,.285,.212,.004,n,across)
  }
  g.band(m.glass,[1.037,3.931,0],-.162,.172,.269,.202,.018,n,across)
  line(a,bronzePatina,[[.673,4.632,.168],[1.059,4.632,.168],[1.059,4.125,.168]],.062,.124)
  // The filter can be back-flushed through a second, smaller pilot leg.
  // The loop stands clear of the removable gate and pressure gauge.
  line(a,bluing,[[-1.441,4.626,.166],[-1.592,4.646,.272],
    [-1.62,4.301,.451],[-1.396,4.191,.534],[-1.024,4.081,.452]],.053,.099)
  g.box(iron,[-1.599,4.485,.348],[.194,.227,.206],cut*.69)
  g.band(m.trim,[-1.599,4.474,.414],-.038,.093,.084,0,cut*.41,10,front)
  if(!fine)return
  bearing(a,[-1.599,4.474,.507],front,.068,iron,12)
  braid(a,cubic([-1.583,4.379,.346],[-1.511,3.922,.533],[-1.34,3.79,.526],[-.998,4.018,.46]),.021,bitumen)
  for(const j of signs){
    const x=-.351+.604*j
    g.box(m.tread,[x,4.304,.418],[.141,.119,.174],.017)
    g.beam(iron,[x,4.305,.452],[x,4.529,.268],.053,.074,.007)
    bolt(a,[x,4.311,.505],front,.029)
  }
  for(const s of signs){
    hinge(a,spot(plate,front,-.622,.163*s),front,.186)
    g.box(zinc,spot(plate,front,.604,.186*s,.019),[.119,.102,.073],.011)
    bolt(a,spot(plate,front,.604,.186*s,.0555),front,.022)
    const x=-.332+.474*s
    g.box(m.frame,[x,3.55,.454],[.167,.171,.147],.008)
    g.pipe(scuff,[x-.042,3.534,.532],[x+.047,3.534,.532],.019,10)
    g.pipe(iron,[1.041,3.93,.276],[.879,3.913+s*.167,.208],.011,8)
  }
  bleed(a,spot(plate,front,.417,-.107),front,.101,.161,paint,carbon)
  tag(a,spot(plate,front,.049,-.233,.004),front,.226,'warning')
  const station:V=[-.342,4.626,.42]
  stamp(a,iron,station,front,clip(.528,.251,.039),.079,.009)
  number(a,'R11',station,front,.141)
  for(const x of [-.571,-.106])for(const y of [4.557,4.702])pinhead(a,[x,y,.42],front,.016)
  for(let j=0;j<7;j++){
    const x=-.966+j*.179
    g.pipe(iron,[x,4.884,.072],[x,4.848,.179],.029,8)
  }
  g.pipe(m.frame,[-1.128,4.893,.09],[.492,4.893,.09],.036,10)
  seam(a,[-.783,4.413,.277],[-.401,4.414,.277],.009)
  line(a,bitumen,[[-.014,4.784,.179],[-.014,5.071,.178],[.463,5.071,.159],[.47,4.548,.076]],.037,.076)
}

export const pneumatic:Draw=(w,t,f)=>{
  const a=foundry(w,t,f)
  lines(a)
  if(a.frost)thermalLock(a)
  else if(a.dust)reversePulse(a)
  else retort(a)
}
