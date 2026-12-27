// Bonded goods and recovery office. The broker appraises a tagged bag,
// stamps the account and either releases the crate or locks it overnight.
import { X, Z } from '../../vessel/geometry'
import { type Bench, parcel, sides } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, noise, vent } from './fabrication.ts'
import { cutout, extract, harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, scale, tar } from './salvage.ts'
import { arch, plank } from './architecture.ts'
import { casting, jobs, signCase, sill, truss, workBar } from './trade.ts'
import { cheek, flaps, punch, push } from './machinery.ts'
import { deck, rear } from './structure.ts'
import { serviceBin } from './orders.ts'
import { cashbox } from './cashbox.ts'
import { cubby } from './dispatch.ts'
import { crate } from './cart.ts'
import { surveyCase } from './weigh.ts'
import { bars, canvas, escrow, luggage, tariffs, vault } from './bonds.ts'

function exchange(b:Bench){
  const {g,m,fine,tube}=b
  // Riveted exchange hall. The old roller shutter still hangs open
  // over the till and the corner top light is wired to a floor relay.
  for(const s of sides){
    const x=2.693*s
    casting(b,[x,.093,-.282],.247,1.061,3.663,aged(m.frame,.874))
    g.box(aged(m.inlay,.694),[x,1.731,-.633],[.154,2.057,2.967],.011)
    mesh(b,[x,1.917,1.075],[s,0,0],.947,1.696,.11)
    for(const z of [-1.962,-.519,.814,1.628]){
      g.box(aged(iron,.713),[x,1.484,z],[.194,2.896,.229],.017)
      g.box(aged(mill,.787),[x,.31,z],[.303,.439,.337],.031)
      if(fine){
        g.box(aged(m.panel,.648),[x+s*.087,1.756,z],[.054,1.916,.146],.009)
        for(const y of [.877,1.798,2.63])bolt(b,[x+s*.114,y,z],.039,[s,0,0])
      }
    }
  }
  g.box(aged(m.frame,.696),[0,2.821,-.049],[5.587,.233,4.264],.021)
  g.box(aged(m.inlay,.672),[-.469,3.141,-.211],[4.312,.551,3.311],.023)
  g.box(ash,[-.472,3.417,-.234],[4.46,.173,3.493],.017)
  for(let j=0;j<5;j++){
    const x=-2.171+j*.843
    g.box(aged(m.glass,.723),[x,3.139,1.413],[.78,.316,.118],.011)
    g.box(aged(nickel,.733),[x,3.134,1.448],[.031,.32,.093],.009)
  }
  if(fine){
    for(let j=0;j<8;j++){
      const x=-2.336+j*.533
      g.box(aged(iron,.776),[x,3.495,-.242],[.036,.054,3.364],.007)
    }
    g.box(aged(m.frame,.717),[-1.478,3.563,-.593],[1.022,.211,1.096],.039)
    for(let j=0;j<6;j++)g.box(ash,[-1.859+j*.149,3.674,-.598],[.076,.078,.811],.017)
  }
  signCase(b,[-.806,2.789,2.012],2.747,.347,'BONDS',aged(m.panel,.624),linen)
  g.box(aged(iron,.839),[1.831,2.713,1.78],[1.749,.52,.449],.043)
  flaps(b,[1.674,2.729,2.002],.263,'021')
  push(b,[2.297,2.721,2.006],.074,m.glow)
  // Slats ride in a pair of side tracks. Parts of the original steel
  // shutter have been replaced with dull aluminium repairs.
  for(const x of [-2.52,.441])g.box(aged(iron,.733),[x,1.804,1.689],[.121,1.894,.153],.019)
  for(let j=0;j<5;j++){
    const y=2.233+.092*j
    g.box(j===1?pewter:aged(m.frame,.764),[-1.067,y,1.684],[2.999,.109,.097],.011)
    g.box(aged(blueing,.72),[-1.066,y-.037,1.73],[2.977,.021,.047],.006)
  }
  bars(b,[-1.765,1.653,1.544],1.286,1.181)
  g.box(aged(m.inlay,.623),[1.548,1.452,1.318],[1.837,2.722,.423],.031)
  tariffs(b,[1.541,2.193,1.587])
  vault(b,[1.553,.102,1.397],1.489,1.559,.906,aged(m.frame,.772))
  casting(b,[-1.017,.093,1.293],3.103,.849,.843,aged(m.inlay,.721))
  sill(b,[-1.023,1.012,1.306],3.227,1.178,aged(m.trim,.784))
  cashbox(b,[-.769,1.012,1.591],'107')
  escrow(b,[-.151,1.012,1.544])
  luggage(b,[-1.636,1.012,1.122],canvas,'72')
  if(fine){
    g.box(aged(m.frame,.617),[-.671,.553,1.727],[.953,.522,.164],.017)
    punch(b,[-.846,.626,1.808],'TAG',.243)
    flaps(b,[-.458,.586,1.81],.121,'076')
    harness(b,[-2.521,2.631,1.687],[.451,2.611,1.674],.287,tar,3,.017)
    mesh(b,[.492,1.866,1.113],X,1.307,1.572,.143)
    g.box(ash,[.519,1.831,.571],[.147,1.853,.164],.011)
    vent(b,[-1.746,.559,1.729],.629,.349,m.frame,6)
  }
  tube(aged(brass,.687),[[2.117,2.886,-1.381],[2.118,3.921,-1.374],[1.751,3.917,-1.371],[1.742,3.399,-1.37]],.049,.09)
  g.box(ash,[2.071,3.309,-1.388],[.446,.651,.397],.043)
  g.pipe(aged(m.signal,.762),[2.066,3.627,-1.373],[2.067,3.812,-1.375],.092,13)
}

function hoist(b:Bench){
  const {g,m,fine,tube}=b
  g.box(blueing,[0,2.826,-.793],[5.461,.23,2.711],.043)
  g.box(aged(m.panel,.816),[1.097,2.883,1.066],[3.284,.373,1.978],.067)
  for(const s of sides){
    const x=s*2.642
    g.box(aged(m.inlay,.867),[x,1.479,-.343],[.253,2.847,3.669],.087)
    for(let j=0;j<4;j++){
      const z=-1.589+j*.827
      g.box(aged(m.panel,.789),[x+s*.114,1.383,z],[.183,2.168,.811],.044)
    }
  }
  // Baggage elevator. The uprights, bearings and head pulley clear an
  // opening through the roof. Neither the cable nor the car is implied.
  const x=-1.578
  for(const s of sides){
    const u=x+s*.871
    g.box(aged(m.frame,.787),[u,2.143,1.277],[.236,4.113,.717],.051)
    g.box(aged(m.panel,.821),[u,2.291,1.597],[.179,3.671,.221],.039)
    g.box(mill,[u,.451,1.472],[.293,.781,.936],.043)
    g.pipe(iron,[u-.139*s,.272,1.011],[u-.139*s,3.891,1.011],.038,b.n)
    g.pipe(aged(iron,.883),[u-.267*s,.471,1.121],[u-.267*s,3.831,1.123],.016,9)
    if(fine)for(let j=0;j<6;j++)g.box(ash,[u,1.032+.506*j,1.706],[.108,.059,.037],.006)
  }
  if(fine){
    for(let j=0;j<2;j++)for(const s of sides){
      const u=x+s*.864
      g.box(aged(m.trim,.798),[u,1.321+j*1.811,1.723],[.254,.227,.087],.023)
      boltSet(b,[u,1.321+j*1.811,1.7665],.177,.128,.023)
    }
    g.box(iron,[1.469,3.106,-.651],[1.969,.347,1.416],.029)
    for(let j=0;j<5;j++)g.box(aged(m.panel,.741),[.706+j*.369,3.304,-.688],[.304,.133,1.243],.021)
  }
  g.box(aged(m.inlay,.773),[x,4.096,1.198],[2.134,.441,1.237],.087)
  g.box(aged(m.panel,.826),[x,4.271,1.162],[1.717,.269,1.061],.063)
  vent(b,[x,4.073,1.816],1.372,.178,m.trim,4)
  for(const s of sides){
    const u=x+s*.466
    g.pipe(mill,[u,3.716,.953],[u,3.716,1.371],.27,b.n*2)
    g.pipe(aged(m.trim,.761),[u,3.719,1.281],[u,3.719,1.404],.227,b.n)
    g.pipe(iron,[u,3.717,1.32],[u,3.717,1.489],.071,10)
    bolt(b,[u,3.717,1.489],.048)
  }
  g.box(aged(m.frame,.694),[x,.333,1.21],[1.717,.239,1.233],.041)
  g.box(aged(m.inlay,.729),[x,.173,1.265],[1.103,.168,.892],.019)
  g.box(aged(iron,.752),[x,1.443,.761],[1.564,2.116,.217],.031)
  mesh(b,[x,2.938,.863],Z,1.673,1.571,.183)
  bars(b,[x,1.198,1.744],1.669,1.469)
  surveyCase(b,[x-.241,.452,1.281],'LOT 8',haze)
  parcel(b,[x+.384,.452,1.253],.429,.493,.481,aged(linen,.696))
  luggage(b,[x,1.244,1.215],aged(m.inlay,.748),'X4')
  g.box(ash,[x,1.198,1.197],[1.711,.099,.901],.013)
  g.box(blueing,[x,2.189,1.527],[1.731,.389,.394],.039)
  flaps(b,[x-.317,2.209,1.722],.157,'24')
  push(b,[x+.527,2.211,1.724],.067,m.accent)
  signCase(b,[1.116,2.873,2.021],2.481,.342,'RECLAIM',aged(m.inlay,.741),m.signal)
  g.box(aged(m.panel,.783),[1.186,.514,1.304],[2.596,.827,.981],.067)
  sill(b,[1.161,.989,1.261],2.69,1.203,aged(m.trim,.694))
  tariffs(b,[1.844,1.851,.894])
  for(const s of sides)g.pipe(ash,[1.838+s*.479,.879,.85],[1.838+s*.479,2.163,.85],.024,b.n)
  cashbox(b,[1.926,.989,1.53],'121')
  luggage(b,[.476,.989,1.371],aged(canvas,.814),'X1')
  cutout(b,[1.961,.546,1.796],.682,.583,'CAR',aged(m.inlay,.824))
  if(fine){
    g.box(ash,[x+.68,1.121,1.783],[.327,.354,.109],.019)
    g.box(aged(m.inlay,.681),[x+.714,1.127,1.842],[.313,.289,.051],.011)
    g.pipe(iron,[x+.744,1.185,1.861],[x+.744,1.185,1.912],.044,9)
    g.box(tar,[x+.744,1.186,1.912],[.009,.039,.007])
    label(b,[x+.698,1.053,1.8675],.202,.061,'LOCK',linen,tar,true)
    g.box(blueing,[x+.061,2.227,1.723],[.399,.117,.039],.009)
    label(b,[x+.063,2.226,1.7425],.326,.067,'GATE',linen,tar,true)
    boltSet(b,[x-.023,2.189,1.724],1.536,.266,.024)
    runoff(b,[x+.167,2.141,1.724],Z,.479,.104,oxide,32,13)
    vent(b,[.62,.58,1.794],.987,.381,m.frame,8)
    tube(aged(m.trim,.716),[[-.79,3.811,1.391],[-.292,3.801,1.352],[-.208,3.002,1.389]],.039,.126)
    harness(b,[1.399,2.057,.852],[-.367,2.731,.762],.407,tar,2,.013)
    patch(b,[2.8475,1.367,.085],X,.673,.591,haze)
  }
}
function bunker(b:Bench){
  const {g,m,fine,tube}=b
  for(const s of sides){
    const x=2.616*s
    g.box(aged(m.panel,.627),[x,1.421,-.822],[.294,2.687,2.768],.017)
    for(const z of [-1.726,-.823,.073]){
      g.box(aged(oxide,.792),[x+s*.149,1.471,z],[.114,2.497,.863],.011)
      if(fine)for(const y of [.437,2.487])bolt(b,[x+s*.206,y,z],.067,[s,0,0])
    }
    cheek(b,aged(m.frame,.738),x,.311,[[.097,.097],[.099,1.991],[.434,2.047],[2.773,1.687],[2.927,.387]])
    g.box(aged(m.panel,.689),[x,.427,1.546],[.462,.734,1.147],.043)
    if(fine){
      patch(b,[x+s*.1555,1.71,1.196],[s,0,0],.769,.471,aged(m.inlay,.612))
      runoff(b,[x, .691,2.1195],Z,.257,.51,oxide,76,13)
    }
  }
  g.box(aged(mill,.763),[0,2.892,-.371],[5.397,.394,3.671],.041)
  // A former armoured mail car. Thick plates slide over the windows,
  // with one leaning out on its rams. A dented guard covers the guide.
  arch(b,aged(m.panel,.628),[[-2.669,3.018],[-2.081,3.724],[1.967,3.696],[2.689,2.948]],-.382,.241,3.796)
  g.box(aged(iron,.617),[.011,3.334,-.332],[4.502,.756,3.773],.073)
  truss(b,.018,3.28,1.492,4.872,.576)
  for(const s of sides){
    const x=1.198*s
    cheek(b,aged(m.inlay,.714),x,2.316,[[2.77,1.267],[2.474,2.337],[2.641,2.373],[2.946,1.326]])
    g.pipe(nickel,[x*1.876,2.273,1.551],[x*1.851,2.598,2.228],.068,11)
    g.pipe(mill,[x*1.876,2.034,1.27],[x*1.862,2.397,1.808],.093,b.n)
    g.box(mill,[x*1.867,2.045,1.35],[.579,.193,.637],.023)
    bolt(b,[x*1.867,2.046,1.6685],.041)
  }
  if(fine){
    for(const s of sides)for(let j=0;j<5;j++){
      const x=s*(.274+j*.449)
      g.beam(aged(iron,.712),[x,2.884,1.352],[x,2.576,2.353],.067,.059,.011)
      g.box(aged(iron,.784),[x,2.568,2.347],[.106,.139,.127],.011)
      bolt(b,[x,2.568,2.4105],.027)
    }
  }
  signCase(b,[-.043,3.183,1.622],2.476,.401,'CLAIMS',aged(m.panel,.471),linen)
  g.box(aged(m.inlay,.732),[-.363,2.697,1.201],[1.779,.244,.343],.017)
  for(const s of sides)plank(b,aged(iron,.833),[s*2.429,1.834],[s*1.889,2.817],1.331,.136,.291,.013)
  g.box(aged(m.frame,.743),[1.649,1.258,1.032],[1.271,2.339,.881],.067)
  vault(b,[1.676,.102,1.133],1.38,1.138,1.332,aged(m.panel,.643))
  tariffs(b,[1.666,1.812,1.544])
  g.box(aged(m.panel,.586),[-.813,.506,1.226],[2.944,.843,.937],.043)
  sill(b,[-.814,1.001,1.224],3.091,1.191,aged(m.trim,.657))
  cashbox(b,[-1.781,1.001,1.441],'042')
  escrow(b,[-.113,1.001,1.442])
  jobs(b,[-.283,1.001,.874],1.503,['24','36','52','73'],.897)
  parcel(b,[-1.032,1.001,1.394],.536,.291,.436,aged(linen,.78))
  bars(b,[-.798,2.229,1.131],2.917,.617)
  g.box(aged(mill,.832),[-.796,.522,1.694],[2.319,.617,.134],.019)
  vent(b,[-1.379,.526,1.76],.912,.433,aged(m.inlay,.717),8)
  punch(b,[-.013,.629,1.759],'TAG',.221)
  if(fine){
    tube(aged(brass,.592),[[-2.316,2.667,1.684],[-2.332,3.86,1.296],[-.864,3.84,1.319],[-.741,3.411,1.328]],.044,.088)
    harness(b,[-2.427,2.713,1.431],[2.453,2.744,1.308],.594,tar,4,.019)
    g.box(ash,[1.063,3.793,.218],[1.31,.377,1.473],.039)
    for(const s of sides)extract(b,[1.061+s*.286,3.828,.96],.173)
    boltSet(b,[-.796,.522,1.761],2.209,.531,.029)
  }
}

export function bondStore(b:Bench){
  const {g,m,fine}=b
  deck(b,5.87,4.836)
  rear(b,2.696,-2.181,1,aged(m.inlay,.714))
  if(b.theme==='alpine')exchange(b)
  else if(b.theme==='ice')hoist(b)
  else bunker(b)
  g.box(blueing,[-.146,2.738,-.414],[3.693,.139,1.337],.011)
  workBar(b,[.677,2.358,-.071],1.441,.392)
  g.box(aged(m.frame,.706),[-1.442,1.157,-1.852],[2.038,2.127,.381],.043)
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const u=-2.014+i*.599,v=.83+j*.514
    cubby(b,[u,v,-1.419],.584,.49,''+(17+2*i+j),aged(i===j?m.panel:m.inlay,.723+.161*noise(i+j*4)))
  }
  crate(b,[-1.741,1.621,-1.521],.871,.643,.409,aged(scale,1.164),'DOCK')
  g.box(ash,[-1.441,1.613,-1.793],[2.109,.086,1.014],.017)
  parcel(b,[-.809,1.656,-1.515],.641,.427,.524,aged(oxide,1.284))
  serviceBin(b,[.309,.102,-1.529],'VOID')
  if(fine){
    g.box(ash,[-.641,2.341,-2.093],[2.163,.193,.159],.009)
    harness(b,[-1.683,2.311,-2.049],[.227,2.303,-2.056],.137,tar,2,.019)
    label(b,[-1.237,2.345,-2.0135],.781,.119,'HOLD',linen,tar,true)
  }
}
