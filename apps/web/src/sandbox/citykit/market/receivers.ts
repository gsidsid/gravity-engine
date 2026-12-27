// The load faces finish at mealHeight. All spill channels, fixings and guide
// lights sit below them, including on the two sides used to lift the tray.
import { type V, X, Y, Z, tau } from '../../vessel/geometry'
import { asset } from '../asset.ts'
import { type Bench, bench, coal, sides, upright, steel, tin, web } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, capHook, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { linen, mill, oxide, pewter, power, runoff, scale, tar } from './salvage.ts'
import { cheek, flaps, push, shoe } from './machinery.ts'
import { sill } from './trade.ts'
import { dial } from './service.ts'
import { letters } from './signs.ts'
import { cubic, strand } from './tailor.ts'
import { stencil } from './weave.ts'
import { baggage } from './baggage.ts'

const mealHeight=.992

function lunchDeck(b:Bench){
  const {g,m,n,fine,theme}=b
  const wood=theme==='alpine',frost=theme==='ice'
  sill(b,[0,mealHeight-.009,0],1.408,.627,aged(wood?m.inlay:m.trim,.817))
  // The mat is replaceable. The timber trivet has separate battens, the
  // warming plate has a ceramic face and the scrap station has drain slots.
  g.box(coal,[-.307,.981,-.007],[.728,.012,.523],.004)
  const count=wood?9:frost?1:7,pitch=.636/count
  for(let i=0;i<count;i++){
    const x=-.307+(i-(count-1)/2)*pitch
    const stock=wood?aged(m.inlay,.81+(i*5%7)*.05):frost?m.inlay:aged(m.frame,.79+i%3*.114)
    g.box(stock,[x,.986,-.007],[pitch-(wood?.004:frost?0:.007),.012,.403],.003)
  }
  for(const s of sides){
    const z=-.007+s*.23
    g.box(aged(iron,.905),[-.307,.987,z],[.687,.008,.041],.003)
    if(fine)for(let i=0;i<16;i++){
      g.box(tar,[-.601+i*.039,.9908,z],[.028,.0019,.012])
    }
    const x=-.307+s*.338
    g.box(wood?brass:pewter,[x,.987,-.007],[.024,.009,.404],.002)
    if(fine)for(const t of sides)bolt(b,[x,.9915-.002,.148*t],.011,Y)
  }
  const c:V=[.394,0,-.026]
  g.band(m.seam,c,.979,.987,.227,0,.002,n*2,upright)
  g.band(wood?pewter:frost?steel:scale,c,.984,mealHeight,.166,0,.002,n*2,upright)
  g.band(m.trim,c,.985,.991,.222,.204,.002,n*2,upright)
  g.band(wood?brass:m.inlay,c,.986,.99,.19,.181,0,n*2,upright)
  if(fine){
    for(let j=0;j<16;j++){
      const a=j*tau/16,u=Math.sin(a),v=Math.cos(a)
      g.box(j%4?pewter:m.signal,[.394+.197*u,.988,-.026+.197*v],[j%4?.012:.026,.004,.007],0,[[v,0,-u],Y,[u,0,v]])
    }
    for(const x of [-.658,.178,.581])for(const z of [-.287,.274])bolt(b,[x,.983,z],.013,Y)
    scuffs(b,[-.64,.983,.277],X,Y,.651,.014,37,pewter,17)
    scuffs(b,[.153,.962,.3135],X,Z,.35,.019,28,aged(scale,.688),9)
    runoff(b,[.28,.945,.3255],Z,.439,.053,oxide,197,26)
    stencil(b,aged(tar,.86),wood?'POT 04':frost?'HEAT 2':'DRAIN',.035,(x,y,h)=>[.406+x,.983+h,.251-y])
  }
  // A numbered meal claim strip is let into the steel edge protector.
  g.box(m.seam,[-.382,.925,.325],[.367,.052,.011],.003)
  for(let i=0;i<3;i++)g.box(i===2?m.signal:iron,[-.291+.031*i,.925,.331],[.021,.022,.003])
  if(fine)letters(b,wood?'PICK UP':frost?'HOLD':'RETURN',[-.441,.926,.3315],.03,wood?linen:m.signal)
}

// A hand-fed paper roll with a split spindle and sprung pinch bar.
// The free sheet curls below the teeth. Its tail clears the foot rest.
function paperRoll(b:Bench){
  const {g,m,fine,n}=b
  g.box(aged(oxide,.747),[-.124,.814,.039],[.55,.126,.392],.016)
  const c:V=[-.125,.701,.091]
  g.band(linen,c,-.174,.174,.129,.042,.004,n*2)
  g.band(aged(scale,.718),c,-.186,.186,.046,.029,.004,n)
  g.pipe(brass,[-.402,.701,.091],[.15,.701,.091],.028,n)
  for(const s of sides){
    const x=-.125+s*.213
    cheek(b,m.panel,x,.037,[[.577,.179],[.643,-.056],[.864,-.103],[.875,.221],[.618,.25]])
    g.pipe(iron,[x,.701,.091],[x+s*.054,.701,.091],.072,n)
    g.pipe(nickel,[x+s*.049,.701,.091],[x+s*.067,.701,.091],.044,n)
    bolt(b,[x+s*.067,.701,.091],.029,[s,0,0])
    g.box(aged(m.panel,.776),[x,.695,.238],[.053,.228,.047],.009)
    bolt(b,[x,.629,.2615],.018)
    bolt(b,[x,.786,.2615],.018)
    if(fine)for(let i=0;i<3;i++)g.band(aged(linen,.656+i*.062),c,.174*s-.001,.174*s+.001,.069+i*.021,.067+i*.021,0,n*2)
  }
  g.box(m.panel,[-.125,.793,.233],[.434,.098,.061],.009)
  g.pipe(iron,[-.352,.68,.246],[.102,.68,.246],.022,n)
  g.pipe(blueing,[-.31,.68,.246],[.06,.68,.246],.028,n)
  web(b,aged(linen,1.254),-.125,.319,.004,[[.722,.215],[.675,.221],[.642,.239],[.615,.268],[.563,.271],[.49,.245],[.453,.247]])
  g.box(pewter,[-.125,.641,.257],[.4,.025,.027],.004)
  label(b,[-.128,.8,.2635],.238,.052,'PULL',linen,tar,true)
  if(!fine)return
  for(let i=0;i<24;i++)g.box(tin,[-.298+i*.015,.625,.266],[.008,.011,.007])
  for(let j=0;j<16;j++)g.box(aged(scale,1.19),[-.27+.019*j,.475,.248],[.009,.003,.004])
  scuffs(b,[-.293,.755,.2635],X,Z,.341,.007,37,nickel,15)
}

function trivet(b:Bench){
  const {g,m,tube,fine}=b
  for(const s of sides){
    const x=s*.479
    shoe(b,x,.008,.266,.621,.124,mill)
    tube(aged(m.frame,.761),[[x,.101,.172],[x,.683,-.179],[x,.889,.141]],.055,.118)
    g.box(iron,[x,.848,.034],[.133,.087,.464],.009)
    g.pipe(pewter,[x-.087,.659,-.146],[x+.083,.659,-.146],.056,10)
    bolt(b,[x+s*.083,.659,-.146],.039,[s,0,0])
    // Inboard stay and adjustable length gas spring. The pivot links
    // the original bent tube to a heavier replacement heel casting.
    const u=x+s*.058
    g.box(m.panel,[u,.137,-.173],[.086,.115,.13],.012)
    g.pipe(iron,[u,.141,-.173],[u,.502,.085],.021,10)
    g.pipe(aged(brass,.833),[u,.192,-.137],[u,.403,.015],.034,10)
    g.beam(m.panel,[u,.479,.066],[u,.827,.188],.067,.043,.008)
    for(const [y,z] of [[.162,-.159],[.49,.077],[.829,.188]]){
      g.pipe(mill,[x-.109,y,z],[x+.11,y,z],.039,10)
      bolt(b,[x+s*.11,y,z],.031,[s,0,0])
    }
    g.band(m.trim,[x,.11,.172],-.009,.062,.066,0,.006,12,upright)
    if(fine){
      g.box(coal,[s*.345,.247,.104],[.107,.089,.086],.011)
      runoff(b,[x,.098,.3064],Z,.13,.039,scale,27+s,11)
    }
  }
  g.pipe(aged(m.trim,.664),[-.521,.247,.102],[.537,.247,.104],.038,11)
  g.pipe(ash,[-.521,.658,-.138],[.538,.658,-.138],.032,11)
  g.pipe(aged(m.inlay,.777),[-.314,.247,.103],[.315,.247,.103],.049,12)
  if(fine)for(let j=-5;j<=5;j++)g.band(tar,[0,.247,.103],.054*j-.004,.054*j+.004,.051,.045,0,10)
  paperRoll(b)
  // Salvaged fare counter, with its thumb lever on the right.
  plate(b,[.31,.735,.124],.281,.267,.203,aged(m.panel,.81),.024)
  flaps(b,[.303,.772,.222],.079,'048')
  push(b,[.369,.661,.225],.033,m.accent)
  g.box(brass,[.255,.662,.226],[.119,.032,.011],.003)
  if(fine){
    boltSet(b,[.31,.735,.2255],.23,.21,.014)
    letters(b,'MEAL',[.255,.662,.232],.022,tar)
    runoff(b,[.244,.715,.2255],Z,.12,.059,scale,93,10)
  }
}

function hotplate(b:Bench){
  const {g,m,fine,tube,n}=b
  // A twin-circuit glycol warmer. Removable side canisters sit in open
  // shoes. Warm and cold returns enter opposite sides of the dial block.
  shoe(b,0,0,1.196,.594,.151,blueing)
  g.loft(aged(m.panel,.821),[[.12,.237,.431,.058],[.192,.226,.411,.061],
    [.431,.168,.309,.035],[.692,.196,.347,.042],[.868,.224,.545,.052]],[0,0,-.032],upright)
  g.box(iron,[0,.79,-.008],[1.247,.176,.531],.036)
  for(const s of sides){
    const x=s*.491
    const can:V=[x,0,.008]
    g.band(m.frame,can,.136,.211,.146,0,.011,n,upright)
    g.turn(m.inlay,can,[[.189,0],[.189,.114],[.204,.122],[.551,.122],[.598,.096],[.611,.033],[.611,0]],n*2,upright)
    g.band(aged(m.panel,.9),can,.261,.474,.125,.118,.004,n*2,upright)
    for(const y of [.247,.485])g.band(pewter,can,y-.018,y+.018,.132,.119,.004,n*2,upright)
    g.band(iron,can,.595,.65,.065,0,.005,8,upright)
    g.band(s===1?m.accent:m.trim,can,.634,.676,.048,0,.004,8,upright)
    tube(steel,[[x,.648,.008],[x,.694,.008],[s*.321,.694,.009],[s*.32,.694,.183]],.027,.039)
    g.box(blueing,[x,.374,.13],[.067,.222,.023],.01)
    g.box(m.glass,[x,.373,.142],[.044,.174,.009],.004)
    g.box(s>0?m.glow:m.signal,[x,.35,.147],[.013,.116,.004])
    for(const t of sides){
      const u=x+t*.103
      tube(m.frame,[[u,.166,.096],[u,.225,.152],[u,.519,.152],[u,.61,.071],[u,.627,.012]],.012,.033)
    }
    strand(b,s>0?power:m.inlay,cubic([x,.228,.106],[x,.114,.3],[s*.318,.136,.314],[s*.282,.341,.153],fine?18:8),.019,7)
    if(fine){
      for(let j=0;j<7;j++)g.box(tin,[x+.013,.312+j*.021,.1472],[j%3?.009:.018,.003,.0034])
      for(const y of [.248,.49]){
        g.box(nickel,[x,y,.136],[.083,.033,.018],.003)
        bolt(b,[x,y,.145],.018)
      }
    }
  }
  plate(b,[.018,.617,.183],.822,.334,.154,aged(m.frame,.764),.038)
  vent(b,[-.132,.617,.26],.468,.203,m.inlay,5)
  dial(b,[.274,.631,.265],.103)
  // Temperature readout and quick-disconnect under a recessed
  // removable front cover. Flanges land on the body behind the cover.
  g.box(blueing,[0,.325,.173],[.489,.292,.107],.024)
  plate(b,[0,.325,.231],.447,.246,.031,m.inlay,.016)
  plate(b,[-.052,.337,.252],.239,.122,.027,m.glass,.009)
  letters(b,'68C',[-.05,.338,.267],.074,m.signal)
  push(b,[.145,.346,.248],.049,m.accent)
  for(const s of sides){
    const x=s*.259
    tube(aged(steel,.864),[[x,.329,.188],[x,.329,.277],[x,.401,.277],[x,.474,.225]],.019,.025)
    g.box(iron,[x,.31,.187],[.074,.111,.082],.014)
  }
  label(b,[-.032,.792,.2575],.193,.052,'WARM',linen,tar,true)
  push(b,[.437,.793,.254],.029,m.accent)
  if(!fine)return
  boltSet(b,[0,.325,.2465],.408,.199,.017)
  boltSet(b,[.018,.617,.26],.763,.26,.022)
  for(let j=-3;j<=3;j++){
    g.box(aged(iron,.902),[j*.079,.308,-.228],[.042,.199,.059],.009)
    g.box(j<2?m.glow:blueing,[-.045+j*.027,.246,.247],[.021,.009,.004])
  }
  for(let j=0;j<9;j++)g.box(j>6?m.glow:steel,[-.547+j*.034,.791,.259],[.023,.021,.005])
  scuffs(b,[-.484,.827,.2575],X,Z,.941,.014,47,nickel,23)
  runoff(b,[-.132,.477,.26],Z,.434,.028,oxide,52,19)
}

// The strip at the side is a mechanical position indicator driven off
// the return bar. The bag slides out through the front of the cassette.
function sweep(b:Bench){
  const {g,m,fine,tube,n}=b
  for(const s of sides){
    const x=.533*s, u=.608*s
    shoe(b,x,.001,.281,.576,.118,mill)
    cheek(b,aged(m.panel,.791),x,.132,[[.09,-.225],[.09,.216],[.39,.136],[.892,-.028],[.873,-.169]])
    for(const z of [-.17,.15]){
      g.pipe(pewter,[x-.091,.114,z],[x+.091,.114,z],.036,10)
      bolt(b,[x+s*.091,.114,z],.034,[s,0,0])
    }
    tube(aged(iron,.674),[[u,.133,-.145],[u,.204,-.189],[u,.757,-.121],[u,.825,.047],[u,.821,.096]],.019,.066)
    g.beam(blueing,[u,.164,.129],[u,.714,-.05],.109,.047,.009)
    g.beam(aged(m.trim,.724),[u+s*.019,.238,.104],[u+s*.019,.628,-.018],.079,.028,.006)
    for(const [y,z] of [[.207,.115],[.595,-.026],[.824,.094]]){
      g.pipe(mill,[x,y,z],[u+s*.041,y,z],.046,n)
      bolt(b,[u+s*.041,y,z],.039,[s,0,0])
    }
    if(fine){
      for(let j=0;j<6;j++)g.beam(j%2?oxide:aged(m.accent,.789),
        [s*.639,.277+j*.049,.066-j*.016],[s*.639,.304+j*.049,.104-j*.016],.02,.005)
      runoff(b,[.599*s,.628,-.109],[s,0,0],.068,.36,scale,63+s,12)
    }
  }
  g.box(iron,[0,.785,-.025],[1.241,.189,.429],.023)
  g.box(aged(m.inlay,.843),[-.14,.506,-.019],[.541,.539,.372],.034)
  g.box(coal,[-.14,.5,.166],[.496,.422,.043],.012)
  plate(b,[-.14,.508,.194],.473,.398,.047,aged(m.panel,.808),.024)
  g.box(mill,[-.14,.546,.218],[.362,.173,.029],.009)
  g.box(coal,[-.14,.546,.234],[.321,.126,.009],.004)
  capHook(b,[-.143,.56,.237],.187,.073)
  label(b,[-.143,.404,.2175],.226,.062,'SCRAP',linen,tar,true)
  g.pipe(iron,[-.579,.151,.151],[.584,.151,.151],.027,9)
  g.box(ash,[-.173,.157,.224],[.307,.044,.189],.008)
  for(const x of [-.313,.029]){
    g.box(blueing,[x,.316,.178],[.084,.087,.091],.009)
    g.pipe(brass,[x-.051,.34,.217],[x+.052,.34,.217],.021,n)
    g.pipe(mill,[x,.151,.148],[x,.333,.133],.019,9)
    g.band(m.trim,[x,.151,.151],-.024,.024,.043,.025,.004,10)
  }
  // Sludge strainer on a separate circuit, rebuilding the original
  // open box into a serviceable drum with a cage and a top manifold.
  const can:V=[.316,0,-.014]
  g.turn(scale,can,[[.228,0],[.242,.071],[.288,.105],[.557,.105],[.589,.098],[.608,.063],[.612,0]],n,upright)
  for(const y of [.292,.553])g.band(iron,can,y-.023,y+.023,.128,0,.004,n,upright)
  g.band(aged(m.accent,.714),can,.59,.654,.074,0,.006,8,upright)
  g.pipe(blueing,[.316,.636,-.014],[.316,.712,-.014],.048,n)
  for(let j=0;j<10;j++){
    const a=j*tau/10,x=.316+.12*Math.sin(a),z=-.014+.12*Math.cos(a)
    g.pipe(j%2?mill:brass,[x,.292,z],[x,.555,z],.009,6)
  }
  tube(m.trim,[[.316,.262,-.014],[.316,.162,-.014],[.099,.162,-.014],[.099,.32,-.016]],.023,.056)
  strand(b,power,cubic([.316,.623,.017],[.312,.635,.213],[.295,.453,.167],[.167,.502,.114],fine?17:9),.016,7)
  g.box(blueing,[.161,.497,.115],[.077,.407,.06],.01)
  g.pipe(nickel,[.162,.308,.155],[.162,.691,.155],.014,n)
  g.box(m.accent,[.162,.416,.162],[.068,.047,.039],.007)
  g.box(coal,[.07,.783,.191],[.933,.126,.057],.009)
  letters(b,'DRY ONLY',[-.146,.787,.221],.053,m.glow)
  if(!fine)return
  boltSet(b,[-.14,.508,.2175],.417,.338,.019)
  for(let j=-4;j<=4;j++)g.box(coal,[-.173+j*.031,.178,.247],[.016,.012,.092],.003)
  for(let j=0;j<12;j++){
    g.box(j>7?m.accent:pewter,[.109+j*.032,.786,.22],[.021,.043,.006])
    g.box(linen,[.137,.344+.027*j,.145],[j%3?.013:.02,.005,.004])
  }
  scuffs(b,[-.323,.672,.2175],X,Z,.368,.012,94,steel,12)
  runoff(b,[-.147,.484,.2175],Z,.361,.149,oxide,62,21)
  runoff(b,[.089,.839,.2195],Z,.768,.067,scale,18,32)
}
const mealStand=asset('daily-life','daily-life-tiffin-rail',[1.417,.673,mealHeight],{
  use:'Stand at a canteen exit. Mount one shift meal to the left wear plate and a flask to the circular pad. Leave front reach to use the napkin or scrap drawer.',
  clearance:[.182,.215,.983,.786],
  sockets:[
    {name:'tray-pad',at:[-.307,mealHeight,-.007],normal:Y},
    {name:'flask-pad',at:[.394,mealHeight,-.026],normal:Y},
  ],
},(w,theme,fine)=>{
  const b=bench(w,theme,fine)
  lunchDeck(b)
  if(theme==='alpine')trivet(b)
  else if(theme==='ice')hotplate(b)
  else sweep(b)
})

export const receivers=[mealStand,...baggage]
