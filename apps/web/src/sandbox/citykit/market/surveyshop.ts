// Calibrating transits in the lee of a much larger permanent sight.
// Unlike an observatory the shutters and field scopes all face the street.
import { type V, type Coating, Z, tau } from '../../vessel/geometry'
import { type Bench, sides, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, noise, vent } from './fabrication.ts'
import { cutout, extract, harness, linen, mesh, mill, oxide, patch, runoff, tar } from './salvage.ts'
import { arch, endWall, plank } from './architecture.ts'
import { bins, casting, jobs, signCase, sill, workBar } from './trade.ts'
import { cheek, flaps, push } from './machinery.ts'
import { deck, rear } from './structure.ts'
import { cashbox } from './cashbox.ts'
import { serviceBin } from './orders.ts'
import { surveyCase } from './weigh.ts'
import { folio } from './editions.ts'
import { bearings, collimator, lacquer, lithic, staff, telescope, tripod } from './survey.ts'

function tower(b:Bench,c:V){
  const {g,m,n,fine}=b,[x,y,z]=c
  g.band(mill,c,-.19,.264,1.51,0,.057,n*3,upright)
  g.band(aged(m.trim,.71),c,.192,.313,1.547,1.389,.017,n*3,upright)
  // Tensile straps around the rotating weather housing. Each petal is
  // independent, stepped out from the black interior rather than decalled.
  g.turn(aged(m.frame,.701),c,[[.236,0],[.239,1.461],[.631,1.438],[1.006,1.249],[1.307,.883],[1.462,.449],[1.471,0]],n*3,upright)
  for(let i=0;i<12;i++){
    const a=.243+i*(tau-.486)/12,d=a+(tau-.486)/12-.009
    const finish=aged(i%5?m.panel:lacquer,.673+.121*noise(7.4*i))
    g.turn(finish,c,[[.292,1.419],[.306,1.479],[.657,1.471],[1.031,1.277],[1.341,.904],[1.502,.469],[1.462,.421]],fine?6:3,upright,a,d)
    if(fine){
      const t=(a+d)*.5
      const px=x+1.463*Math.sin(t),pz=z+1.463*Math.cos(t)
      g.pipe(iron,[px,y+.417,pz],[px+.053*Math.sin(t),y+.417,pz+.053*Math.cos(t)],.034,8)
    }
  }
  g.band(aged(iron,.786),c,1.431,1.519,.492,0,.031,n*2,upright)
  g.band(aged(m.trim,.641),c,1.482,1.591,.334,0,.027,n*2,upright)
  g.box(aged(m.frame,.708),[x,y+.717,z+1.247],[.819,.926,.671],.107)
  telescope(b,[x,y+.733,z+1.483],[.018,.232,1],.28,aged(m.inlay,.607))
  for(const s of sides){
    const u=x+s*.468
    g.box(ash,[u,y+.672,z+1.317],[.198,.779,.372],.047)
    g.pipe(nickel,[u-.161,y+.722,z+1.351],[u+.157,y+.722,z+1.351],.126,b.n)
    bolt(b,[u+.157*s,y+.722,z+1.351],.074,[s,0,0])
  }
}

function ridge(b:Bench){
  const {g,m,fine}=b
  for(const s of sides){
    const x=2.514*s
    casting(b,[x,.083,-.253],.241,2.764,3.482,lithic)
    for(const z of [-1.813,-.983,.021,1.337]){
      g.box(aged(m.inlay,.623),[x+s*.136,1.47,z],[.111,2.771,.143],.014)
      if(fine)for(const v of [.279,.371,2.619])bolt(b,[x+s*.1915,v,z],.044,[s,0,0])
    }
    g.box(aged(iron,.682),[x,1.481,1.472],[.324,2.807,.326],.031)
    g.box(aged(m.trim,.774),[x,1.374,1.638],[.061,2.198,.043],.008)
    g.box(aged(m.panel,.714),[x,.391,1.431],[.381,.644,.498],.031)
    plank(b,aged(brass,.592),[s*2.467,2.073],[s*1.777,2.816],1.531,.136,.166,.011)
    if(fine){
      g.box(mill,[x+s*.121,1.412,-.177],[.089,1.856,.711],.017)
      patch(b,[x+s*.1655,1.418,-.194],[s,0,0],.541,1.109,aged(m.inlay,.726))
      harness(b,[x,2.741,1.614],[x*.504,2.78,.331],.297,tar,2,.017)
    }
  }
  g.box(aged(m.frame,.782),[0,2.877,-.223],[5.301,.209,3.851],.031)
  g.box(aged(iron,.646),[-.863,2.967,-.316],[3.486,.283,3.382],.033)
  tower(b,[-.842,3.082,-.361])
  g.box(mill,[1.704,3.153,-.683],[1.361,.427,1.939],.021)
  vent(b,[1.711,3.159,.2865],1.016,.288,aged(m.trim,.691),6)
  g.box(aged(m.inlay,.721),[.869,2.791,1.746],[3.254,.591,.243],.019)
  signCase(b,[.869,2.792,1.86],2.862,.421,'SURVEY',mill,aged(linen,1.211))
  for(const s of sides)g.pipe(iron,[-2.358,2.563,.296+s*.313],[-2.352,3.121,.292+s*.313],.031,9)
  casting(b,[-.636,.099,1.248],2.977,.803,.811,aged(lithic,.891))
  sill(b,[-.652,.96,1.225],3.172,.944,aged(m.inlay,.791))
  collimator(b,[-1.251,.96,1.261])
  cashbox(b,[.513,.96,1.309],'425')
  jobs(b,[.087,.96,.906],.826,['31','43','66'],.892)
  g.box(ash,[-.178,1.022,1.341],[.37,.131,.352],.009)
  label(b,[-.173,1.026,1.517],.307,.074,'SHIMS',linen,tar,true)
  tripod(b,[1.662,.102,1.238],[-.081,.117,.997],m.inlay)
  if(fine){
    cutout(b,[.144,.533,1.677],.593,.48,'AXIS',aged(lacquer,.731))
    g.box(ash,[-1.297,.511,1.651],[.806,.211,.092],.011)
    label(b,[-1.306,.528,1.697],.67,.119,'TRANSIT',linen,tar,true)
  }
}

function mirror(b:Bench,c:V,w:number,h:number,stock:Coating){
  const {g,m,fine}=b
  const [x,y,z]=c
  g.box(aged(m.frame,.777),c,[w,h,.137],.027)
  g.box(m.glass,[x,y,z+.067],[w-.073,h-.087,.027],.009)
  for(const s of sides){
    const u=x+s*w*.404
    g.box(stock,[u,y,z-.069],[.071,h+.118,.159],.009)
    bolt(b,[u,y+h*.44,z+.0685],.023)
  }
  if(fine){
    g.box(aged(nickel,.836),[x,y-.006,z+.078],[w-.203,.013,.009])
    g.box(aged(nickel,.829),[x,y,z+.08],[.011,h-.283,.008])
  }
}

function stand(b:Bench,x:number,y:number,z:number,stock:Coating){
  const {g,m}=b
  g.box(aged(iron,.724),[x,.168,z],[.884,.147,.873],.041)
  g.loft(stock,[[.196,.31,.309,.078],[.44,.17,.169,.053],[y-.167,.129,.128,.039],[y-.023,.229,.227,.049]],[x,0,z],upright)
  g.band(aged(m.trim,.732),[x,y,z],-.067,.041,.301,0,.017,b.n*2,upright)
}

function wedge(b:Bench){
  const {g,m,fine,tube}=b
  // The inclined duct over the left half scavenges heat from the
  // calibration bench. The right half remains open to a fixed datum.
  const ridge:[number,number][]=[[-2.643,2.846],[-1.818,3.877],[1.735,3.062],[2.63,2.722]]
  endWall(b,aged(m.inlay,.689),[[-2.559,2.683],[-2.55,2.963],[-1.813,3.827],[1.74,2.997],[2.516,2.693]],-.231,3.963)
  arch(b,aged(m.panel,.901),ridge,-.247,.157,4.174)
  for(const z of [-1.914,-.752,.427,1.726]){
    arch(b,aged(m.trim,.798),ridge.map(([x,y])=>[x,y+.039]),z,.183,.134)
    if(fine)for(const x of [-1.832,-.232,1.327]){
      const v=3.818-(x+1.818)*.229
      g.box(blueing,[x,v,z],[.171,.284,.179],.017)
      bolt(b,[x,v,z+.0895],.037)
    }
  }
  for(const s of sides){
    const x=s*2.493
    g.box(aged(m.panel,.801),[x,1.519,-.583],[.267,2.886,2.917],.058)
    cheek(b,aged(m.inlay,.667),x,.324,[[.091,.697],[.091,1.23],[2.799,1.716],[2.842,.617]])
    g.box(aged(m.frame,.687),[x,.383,.889],[.407,.577,1.109],.047)
    if(fine){
      for(let j=0;j<3;j++)g.box(aged(m.panel,.911),[x+.114*s,1.312,-1.394+.709*j],[.117,2.131,.693],.033)
      g.box(ash,[x,2.166,1.568],[.237,.523,.189],.031)
      vent(b,[x,2.223,1.6625],.164,.291,m.inlay,5)
    }
  }
  signCase(b,[-.411,3.026,1.822],2.093,.346,'SIGHT',aged(m.inlay,.684),m.signal)
  extract(b,[-1.849,3.164,1.759],.341)
  if(fine){
    tube(m.frame,[[-2.349,2.752,.622],[-2.312,3.617,.619],[-1.718,4.138,.617],[-.231,3.807,.615],[-.188,3.256,.619]],.057,.149)
    runoff(b,[-1.681,3.129,1.7505],Z,1.109,.328,tar,17,19)
  }
  // Metrology stand with fine seam micrometer in a heated collar.
  stand(b,-1.674,1.222,.881,aged(m.panel,.882))
  g.box(aged(iron,.731),[-1.674,1.379,.89],[.343,.287,.374],.031)
  telescope(b,[-1.681,1.607,.881],[-.007,.11,1],.247,aged(m.panel,.741))
  for(const s of sides){
    const x=-1.687+s*.271
    g.box(mill,[x,1.478,.887],[.094,.397,.269],.017)
    g.pipe(nickel,[x-.084,1.602,.887],[x+.089,1.602,.887],.117,b.n)
    bolt(b,[x+(s<0?-.084:.089),1.602,.887],.037,[s,0,0])
  }
  g.box(aged(m.frame,.763),[.592,.499,1.187],[2.597,.801,1.002],.062)
  sill(b,[.592,.957,1.156],2.754,1.131,aged(m.panel,.731))
  cashbox(b,[-.328,.957,1.264],'175')
  folio(b,[.391,.957,1.431],.743,.517)
  surveyCase(b,[1.471,.957,1.28],'LEV 05',m.frame)
  g.box(aged(m.inlay,.858),[-.051,.537,1.674],[.888,.501,.124],.036)
  flaps(b,[-.112,.581,1.736],.156,'0054')
  push(b,[.272,.53,1.733],.063,m.accent)
  for(let j=0;j<2;j++)vent(b,[.839+.546*j,.524,1.688],.416,.479,m.inlay,9)
  mirror(b,[1.841,1.896,.869],.503,.797,m.trim)
  g.pipe(iron,[1.833,.922,.79],[1.833,2.201,.787],.054,11)
  if(fine)harness(b,[-1.742,1.219,.846],[-.461,.634,.784],.367,tar,3,.019)
}
function solar(b:Bench){
  const {g,m,fine,tube}=b
  g.box(aged(m.frame,.689),[0,2.775,-.34],[5.127,.19,3.471],.011)
  for(const s of sides){
    const x=s*2.52
    casting(b,[x,.083,-.524],.241,1.646,2.961,aged(lithic,.728))
    g.box(mill,[x,1.774,-.544],[.311,.217,3.139],.019)
    mesh(b,[x,2.224,-.41],[s,0,0],2.996,.886,.119)
    for(const z of [-1.861,-.061,1.579]){
      g.box(aged(oxide,.892),[x,1.643,z],[.259,3.174,.239],.017)
      casting(b,[x,.091,z],.381,.721,.426,aged(m.panel,.714))
      g.box(aged(iron,.762),[x,2.803,z],[.326,.273,.286],.013)
    }
    g.pipe(aged(brass,.64),[x,1.159,1.658],[x,2.869,1.618],.047,b.n)
    if(fine)for(const z of [-1.553,-.927,-.382,.234])g.box(aged(m.inlay,.661),[x+s*.119,.923,z],[.103,1.488,.141],.011)
  }
  g.box(aged(lithic,.829),[0,3.111,-.619],[5.214,.451,2.889],.033)
  g.box(mill,[0,2.924,1.522],[5.342,.239,.687],.014)
  // A comb of folded light baffles projects above a blown repair panel.
  for(let j=0;j<6;j++){
    const z=-1.873+j*.543
    cheek(b,aged(m.panel,.584+.139*noise(j)),.011,4.856,[[3.319,z],[3.327,z+.139],[3.861,z+.432],[3.83,z+.298]])
    for(const s of sides)g.box(aged(iron,.811),[s*2.419,3.561,z+.174],[.137,.548,.177],.016)
  }
  for(const s of sides)g.box(aged(m.trim,.689),[s*2.419,3.707,-.339],[.151,.137,3.417],.019)
  g.box(mill,[.161,2.679,1.824],[3.479,.539,.167],.021)
  signCase(b,[.167,2.711,1.949],3.113,.349,'DATUM',aged(m.inlay,.734),linen)
  harness(b,[-2.416,2.863,1.66],[2.495,2.957,1.61],.539,tar,3,.021)
  if(fine){
    g.pipe(aged(iron,.726),[-2.384,3.688,1.211],[2.421,3.689,1.214],.046,10)
    for(let j=-3;j<=3;j++){
      const x=j*.597
      g.beam(aged(m.trim,.714),[x,3.717,1.231],[x,3.436,.952],.043,.069,.011)
      g.pipe(ash,[x-.061,3.689,1.213],[x+.062,3.689,1.213],.066,9)
    }
    g.box(aged(iron,.821),[-.977,3.151,1.16],[1.17,.427,.761],.019)
    vent(b,[-.977,3.147,1.5405],.963,.296,m.trim,6)
    tube(aged(m.inlay,.671),[[-1.339,3.348,.773],[-1.332,3.618,.692],[-.161,3.579,.631],[-.153,3.296,.683]],.051,.097)
  }
  tripod(b,[-1.649,.102,1.308],[.268,.076,1],aged(m.trim,.748))
  tripod(b,[1.669,.102,1.159],[-.311,.303,1],m.inlay)
  g.box(aged(m.panel,.761),[.016,.496,1.223],[1.741,.806,.821],.031)
  bins(b,[.011,.211,1.382],1.569,.731,3,aged(m.inlay,.712))
  sill(b,[0,.957,1.22],1.931,.934,aged(m.trim,.782))
  bearings(b,[-.361,.957,1.412],1.046)
  cashbox(b,[.532,.957,1.313],'32')
  jobs(b,[.076,.957,.876],1.077,['O2','O4','O6'],.742)
}

export function surveyShop(b:Bench){
  const {g,m,fine}=b
  deck(b,5.638,4.54)
  rear(b,2.56,-2.007,-1,aged(m.inlay,.669))
  if(b.theme==='alpine')ridge(b)
  else if(b.theme==='ice')wedge(b)
  else solar(b)
  g.box(aged(blueing,.759),[.138,2.775,-.279],[3.899,.147,3.156],.031)
  workBar(b,[-.177,2.354,.213],1.751,.414)
  staff(b,[1.783,.102,-1.8],2.383,aged(m.frame,.676))
  staff(b,[2.149,.102,-1.794],2.05,aged(m.inlay,.818))
  g.box(aged(iron,.747),[.561,.688,-1.651],[1.669,1.198,.414],.027)
  for(const y of [.241,1.03]){
    g.box(aged(m.inlay,.721),[.556,y,-1.339],[1.729,.096,.631],.017)
    for(const s of sides)surveyCase(b,[.556+s*.427,y+.047,-1.329],'RAD '+((y>1?36:33)+s),s===1&&y>1?lacquer:m.inlay)
  }
  serviceBin(b,[-.696,.102,-1.27],'GLASS')
  if(fine){
    g.box(ash,[.554,2.019,-1.882],[1.287,.596,.143],.011)
    label(b,[.543,2.121,-1.8105],.827,.103,'CHECK 7',linen,tar,true)
    boltSet(b,[.554,2.018,-1.8105],1.171,.522,.031)
    for(let j=0;j<8;j++){
      g.box(aged(linen,.729+.19*noise(19+j)),[.19+j*.104,1.876,-1.812],[.076,.227,.019])
      g.box(tar,[.186+j*.104,1.937,-1.804],[.051,.026,.009])
    }
  }
}
