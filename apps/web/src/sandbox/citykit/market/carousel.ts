import { asset } from '../asset.ts'
import { metal } from '../../port/metalwork'
import { type Axes, type V, X, Y, Z, tau } from '../../vessel/geometry'
import { type Bench, bench, upright, forward, sides, coal, steel } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { cutout, downpipe, harness, haze, linen, mesh, mill, oxide, patch, pewter, power, runoff, scale, tar, west } from './salvage.ts'
import { arch, hanger, type Point } from './architecture.ts'
import { letters } from './signs.ts'
import { reader, slip } from './cabinet.ts'
import { strand, cubic } from './tailor.ts'

const gear=metal.satin(0x514b42),paint=metal.enamel(0x3d4a44)
const chalk=metal.ceramic(0x919999), blue=metal.enamel(0x324952), red=metal.enamel(0x713926)
const amber=metal.grit(0x85623b),canvas=metal.grit(0x655141)
const black=metal.elastic(0x202325),mica=metal.grit(0x514843)

// A portable six-cell tool cartridge, with insulated blade terminals
// under a sliding shoe and a replaceable folded handle.
export function powerCell(b:Bench,c:V){
  const {g,m,fine,n,tube,theme}=b,[x,y,z]=c
  const p=(a:number,h:number,d:number):V=>[x+a,y+h,z+d]
  const tint=theme==='alpine'?paint:theme==='ice'?blue:aged(amber,.798)
  g.box(black,p(0,.031,0),[.214,.062,.181],.013)
  g.loft(tint,[[.042,.084,.101,.013],[.068,.089,.106,.014],
    [.346,.089,.106,.014],[.388,.071,.093,.012]],c,upright)
  g.box(blueing,p(0,.379,0),[.209,.077,.171],.017)
  for(const s of sides){
    g.box(aged(tint,.718),p(.096*s,.211,.016),[.027,.321,.136],.009)
    g.box(iron,p(.09*s,.237,.08),[.021,.244,.03],.006)
    g.box(brass,p(.048*s,.405,-.048),[.047,.046,.037],.006)
    g.box(black,p(.081*s,.414,.029),[.039,.074,.049],.011)
    g.pipe(nickel,p(.081*s,.437,.027),p(.081*s,.437,.065),.017,n)
    bolt(b,p(.081*s,.437,.065),.018)
  }
  tube(steel,[p(-.082,.43,.034),p(-.082,.509,.034),p(.082,.509,.034),p(.082,.43,.034)],.011,.028)
  g.pipe(black,p(-.052,.509,.034),p(.052,.509,.034),.019,n)
  plate(b,p(-.003,.256,.091),.134,.142,.023,mill,.013)
  g.box(m.glass,p(-.003,.271,.103),[.114,.079,.014],.006)
  letters(b,'96',p(-.021,.272,.111),.036,m.signal)
  for(let i=0;i<4;i++)g.box(i===3?m.glow:m.signal,p(.025+i*.007,.269,.11),[.004,.015+i*.006,.003])
  label(b,p(.002,.128,.089),.139,.075,theme==='ice'?'CR4':'V48',aged(linen,.926),tar,true)
  if(theme==='alpine'){
    for(let j=0;j<5;j++)g.box(mill,p(0,.102+j*.048,-.088),[.194,.019,.026],.004)
  }else if(theme==='ice'){
    g.box(chalk,p(.001,.369,.081),[.162,.081,.037],.013)
    g.box(black,p(0,.368,.101),[.117,.021,.016],.005)
    for(const s of sides)g.box(chalk,p(s*.103,.199,0),[.039,.267,.144],.012)
  }else{
    for(const s of sides)for(let j=0;j<6;j++)g.box(scale,p(s*.11,.113+j*.042,.007),[.016,.021,.151],.004)
  }
  if(fine){
    boltSet(b,p(-.003,.256,.1025),.103,.109,.012)
    scuffs(b,p(-.081,.026,.0905),X,Z,.157,.011,17,pewter,12)
    runoff(b,p(.009,.335,.089),Z,.121,.092,tar,9,8)
  }
}

function cradle(b:Bench){
  const {g,m,fine}=b
  g.box(blueing,[0,.749,.406],[.326,.099,.598],.021)
  g.box(mill,[0,.776,.494],[.298,.054,.471],.011)
  g.box(black,[0,.799,.561],[.231,.027,.319],.006)
  for(const s of sides){
    const x=s*.128
    g.box(nickel,[x,.808,.472],[.039,.064,.534],.009)
    g.box(haze,[x,.837,.656],[.046,.038,.151],.008)
    g.pipe(iron,[x,.752,.667],[x,.752,.736],.031,10)
    bolt(b,[x,.752,.736],.027)
    if(fine)g.box(m.signal,[x,.831,.725],[.023,.012,.018],.003)
  }
  powerCell(b,[0,.812,.577])
  label(b,[0,.771,.7295],.176,.039,'LIFT',tar,linen)
  b.w.lamp([0,1.365,.571],0xffca96,.773,-.272)
}

// Returned cells share the same envelope as an active cartridge. The
// selector cuts power mechanically when the bridge across the two rear
// pins is lifted. Front, side and rear terminals all use the local frame.
function docked(b:Bench,c:V,a:number,j:number){
  const {g,fine,m}=b, sn=Math.sin(a),cs=Math.cos(a)
  const axes:Axes=[[cs,0,-sn],Y,[sn,0,cs]]
  const p=(x:number,h:number,d:number):V=>[c[0]+cs*x+sn*d,c[1]+h,c[2]+cs*d-sn*x]
  const stock=aged(b.theme==='alpine'?paint:b.theme==='ice'?blue:mica,.801+.214*Math.cos(j*1.009))
  g.box(blueing,p(0,.022,0),[.211,.069,.209],.013,axes)
  g.box(stock,p(0,.204,.005),[.201,.347,.179],.021,axes)
  g.box(black,p(0,.381,.002),[.208,.077,.169],.014,axes)
  for(const s of sides){
    g.box(nickel,p(s*.079,.447,.034),[.023,.113,.026],.004,axes)
    g.box(steel,p(s*.088,.193,.091),[.019,.248,.021],.004,axes)
  }
  g.box(black,p(0,.508,.034),[.184,.034,.035],.009,axes)
  g.box(coal,p(0,.247,.094),[.122,.125,.021],.008,axes)
  for(let k=0;k<5;k++)g.box(k<j%4+1?m.signal:mill,p(-.042+.021*k,.24,.105),[.009,.046,.006],0,axes)
  if(fine){
    g.box(aged(linen,.879),p(-.025,.119,.094),[.083,.058,.009],.003,axes)
    for(let k=0;k<7;k++)g.box(ash,p(-.051+.009*k,.12,.099),[k%2?.003:.005,.038,.003],0,axes)
    for(const s of sides)g.box(brass,p(s*.037,.4,-.046),[.039,.069,.031],.005,axes)
  }
}

function alpine(b:Bench){
  const {g,m,n,tube,fine}=b
  // Vertical chain elevator recovered from an old tool depot. The
  // return flight stands behind the live tier, above a narrow offload.
  g.box(iron,[-.082,.067,-.139],[1.338,.134,1.008],.037)
  g.box(blueing,[-.281,.171,-.117],[.886,.117,.957],.019)
  g.box(mill,[-.277,1.129,-.511],[.862,1.901,.235],.041)
  for(const s of sides){
    const x=-.279+s*.364
    g.box(iron,[x,1.122,-.036],[.097,1.952,.768],.023)
    g.box(paint,[x,1.141,.317],[.112,1.991,.112],.024)
    g.box(mill,[x,.27,.258],[.147,.223,.321],.029)
    for(const y of [.458,1.902]){
      g.pipe(gear,[x-.061,y,-.013],[x+.064,y,-.013],.239,n*2)
      g.band(nickel,[x,y,-.013],-.069,.073,.177,0,.019,n*2)
      g.band(tar,[x,y,-.013],-.074,.08,.128,.084,.011,n)
      if(fine)for(let j=0;j<9;j++){
        const a=j*tau/9
        bolt(b,[x+(s<0?-.069:.073),y+.153*Math.cos(a),-.013+.153*Math.sin(a)],.025,[s,0,0])
      }
    }
    for(const q of [-.251,.233])g.box(iron,[x,1.176,q],[.119,1.462,.061],.01)
    if(fine)for(let j=0;j<17;j++){
      const y=.492+j*.087
      g.box(ash,[x,y,.253],[.143,.069,.057],.013)
      g.pipe(steel,[x-.079,y,.254],[x+.081,y,.254],.018,n)
    }
  }
  for(let j=0;j<2;j++){
    const y=.568+j*.683
    g.box(haze,[-.274,y,-.023],[.726,.073,.614],.014)
    for(let i=0;i<2;i++)docked(b,[-.429+i*.294,y+.041,.059],0,j*3+i)
  }
  g.box(aged(paint,.893),[-.271,2.006,-.071],[.804,.258,.733],.037)
  g.box(iron,[-.265,2.104,.024],[.899,.116,.825],.031)
  g.box(black,[-.274,1.962,.329],[.664,.184,.126],.024)
  letters(b,'RETURN',[-.29,1.968,.394],.092,linen)
  mesh(b,[-.291,1.513,.316],Z,.599,.642,.083)
  mesh(b,[-.292,.433,.335],Z,.61,.226,.068)
  vent(b,[-.332,.278,.283],.415,.12,iron,3)
  g.box(blueing,[-.29,.324,.238],[.631,.258,.121],.019)
  g.box(mill,[.421,.826,-.094],[.564,1.466,.652],.044)
  g.box(paint,[.423,.769,.21],[.501,1.241,.119],.029)
  reader(b,[.421,1.25,.246],.441,'SWAP','04')
  slip(b,[.406,.806,.275],.361)
  vent(b,[.412,.418,.261],.392,.224,iron,5)
  g.box(m.frame,[.411,1.548,-.021],[.637,.119,.789],.026)
  downpipe(b,.703,-.316,.061,1.579,.049)
  harness(b,[.423,1.537,-.213],[-.09,2.091,-.337],.259,power,3,.021)
  tube(iron,[[.402,.392,-.351],[.402,.392,-.532],[-.211,.392,-.532],[-.211,.214,-.532]],.051,.113)
  patch(b,[-.688,1.198,-.157],west,.468,.366,aged(oxide,.889))
  if(fine){
    boltSet(b,[.418,.529,.2695],.419,.562,.018)
    label(b,[.422,.613,.2695],.279,.069,'POWER',linen,tar,true)
    runoff(b,[.433,.689,.2695],Z,.387,.406,aged(paint,.597),15,19)
    for(const y of [.586,1.183,1.774])bolt(b,[-.643,y,.373],.034)
    g.box(iron,[-.009,1.891,.409],[.373,.074,.105],.013)
    g.box(m.glow,[-.009,1.861,.422],[.29,.031,.068],.009)
  }
}

function ice(b:Bench){
  const {g,n,m,fine,tube}=b
  // Heated horizontal turntable in a sealed cylindrical vessel. The
  // upper leaf is retracted behind a snow dam. Door track stays dry.
  for(const s of sides){
    const x=s*.393
    g.box(iron,[x,.089,-.081],[.327,.178,1.112],.043)
    g.box(blue,[x,.296,-.015],[.268,.358,.804],.052)
    g.beam(aged(chalk,.85),[x,.311,-.039],[s*.58,.722,-.039],.19,.422,.047)
  }
  g.box(mill,[0,.271,-.12],[.741,.299,.769],.045)
  const root:V=[0,1.031,-.115]
  g.band(chalk,root,-.432,.351,.721,.557,.029,n*2,forward)
  g.band(blue,root,-.456,-.317,.741,0,.033,n*2,forward)
  g.band(m.frame,root,.317,.416,.747,.584,.034,n*2,forward)
  g.band(steel,root,.403,.45,.691,.542,.019,n*2,forward)
  g.band(coal,root,.421,.459,.579,.523,.011,n*2,forward)
  g.pipe(tar,[0,1.031,-.487],[0,1.031,-.361],.574,n*2)
  g.box(iron,[0,.671,-.034],[.927,.201,.719],.039)
  for(let j=0;j<3;j++)docked(b,[(j-1)*.276,.764,-.139],0,j+2)
  g.box(iron,[0,1.438,-.037],[.876,.143,.551],.021)
  g.box(blue,[0,1.442,.173],[.746,.181,.197],.028)
  label(b,[.003,1.445,.2715],.418,.103,'HEATED',tar,linen,true)
  for(const s of sides){
    const x=s*.487
    g.box(blueing,[x,1.123,.326],[.204,.491,.186],.042)
    g.box(blue,[x,1.162,.388],[.183,.359,.103],.027)
    g.box(black,[x,1.177,.433],[.129,.214,.058],.013)
    for(let j=0;j<4;j++)g.box(j===3?m.glow:haze,[x,1.123+j*.036,.465],[.092,.014,.014])
    tube(m.trim,[[x,.712,.327],[x,.712,.494],[x,.914,.494],[x,.914,.327]],.022,.073)
    tube(blue,[[s*.344,1.557,-.274],[s*.344,1.923,-.274],[s*.194,1.923,-.274]],.039,.089)
  }
  // The reader swings at standing height and can be operated from the
  // side of a trolley. An isolation valve is the only low control.
  g.pipe(iron,[.506,1.128,.399],[.506,1.128,.561],.074,n)
  g.pipe(nickel,[.437,1.128,.542],[.632,1.128,.542],.046,n)
  reader(b,[.526,1.183,.541],.374,'USE','ID')
  g.box(blue,[.394,.516,.355],[.303,.21,.091],.021)
  g.pipe(iron,[.394,.502,.381],[.394,.502,.433],.077,n)
  g.pipe(red,[.394,.502,.419],[.394,.502,.49],.052,n)
  g.box(pewter,[.394,.502,.485],[.161,.041,.033],.008)
  harness(b,[.546,1.037,.553],[.504,.695,.339],.127,power,2,.013)
  g.box(mill,[.395,.53,.205],[.371,.417,.284],.039)
  g.box(blueing,[-.289,.428,.264],[.491,.247,.372],.047)
  vent(b,[-.274,.429,.445],.368,.169,m.frame,5)
  g.box(iron,[0,1.81,-.154],[.663,.369,.873],.057)
  g.box(aged(chalk,.94),[.001,1.937,-.165],[.793,.174,.859],.047)
  g.box(blue,[0,1.802,.283],[.639,.203,.104],.013)
  letters(b,'CELL 8',[0,1.802,.338],.084,m.glow)
  for(let i=0;i<6;i++)g.box(m.frame,[-.263+i*.102,2.019,-.101],[.042,.101,.612],.011)
  for(let i=0;i<14;i++){
    const a=(i+.5)*tau/14,u=.63*Math.sin(a),v=.63*Math.cos(a)
    g.pipe(mill,[u,1.031+v,.329],[u,1.031+v,.35],.047,n)
    bolt(b,[u,1.031+v,.35],.041)
  }
  for(const d of [-.243,.022]){
    g.band(mill,root,d-.023,d+.036,.738,.708,.008,n*2,forward)
    for(const s of sides){
      const x=s*.719
      g.box(steel,[x,1.034,d-.117],[.083,.224,.146],.013)
      bolt(b,[x+s*.0415,1.035,d-.116],.037,[s,0,0])
    }
  }
  tube(pewter,[[-.573,.184,-.224],[-.698,.184,-.224],[-.698,.827,-.224],[-.516,.827,-.224]],.036,.082)
  if(fine){
    runoff(b,[0,1.859,.335],Z,.569,.14,tar,21,13)
    scuffs(b,[-.459,.492,.45],X,Z,.339,.013,24,pewter,11)
  }
}

function badlands(b:Bench){
  const {g,m,n,fine,tube}=b
  const c:V=[0,0,0]
  const k=n*2
  // Dry, air-cooled turntable. Raised baffles and big intake passages
  // replace a sealed case. A slanted ceramic shield protects the contacts.
  g.turn(mill,c,[[0,0],[0,.491],[.047,.567],[.116,.568],[.223,.419],[.617,.419],[.676,.557],[.721,.571],[.734,0]],k,upright)
  for(const y of [.229,.347,.465])g.band(aged(red,.926),c,y,y+.056,.483,.404,.011,k,upright)
  g.band(steel,c,.71,.776,.53,0,.021,k,upright)
  g.band(blueing,c,.768,.811,.512,0,.011,k,upright)
  for(let j=1;j<9;j++){
    const a=tau*j/9
    docked(b,[Math.sin(a)*.364,.819,Math.cos(a)*.364],a,j)
  }
  g.band(gear,c,.729,1.54,.189,0,.013,k,upright)
  g.band(iron,c,1.423,1.485,.42,0,.016,k,upright)
  for(const s of sides){
    const x=s*.553
    tube(mill,[[s*.299,.216,-.223],[x,.216,-.223],[x,1.617,-.223],[s*.289,1.617,-.223]],.051,.097)
    g.pipe(mill,[x,.316,-.228],[x,1.613,.158],.039,n)
    g.box(mica,[x,1.593,-.059],[.141,.148,.711],.024)
    for(let i=0;i<4;i++){
      const z=-.434+i*.21
      g.beam(aged(canvas,.867+i*.043),[x,.639,z],[x,1.521,z+.266],.109,.041,.008)
    }
    g.box(mill,[x,.637,.033],[.097,.078,.958],.015)
  }
  g.box(oxide,[0,1.561,-.037],[1.16,.117,.693],.037)
  const shield:Point[]=[[-.727,1.643],[-.268,1.827],[.758,1.978]]
  arch(b,aged(m.panel,.646),shield,-.037,.081,1.301)
  for(const z of [-.649,-.319,.027,.397,.589]){
    arch(b,pewter,shield.map(([x,y])=>[x,y+.028]),z,.09,.061)
  }
  for(const z of [-.379,.285])hanger(b,[.491,1.604,z],[.574,1.93,z],amber)
  cutout(b,[-.463,1.594,.311],.383,.403,'VX8',mica)
  reader(b,[.352,1.563,.315],.381,'CELL','08')
  harness(b,[-.504,1.569,.386],[-.246,1.428,.284],.324,power,2)
  g.box(iron,[.003,.428,.396],[.474,.37,.234],.039)
  g.box(aged(m.inlay,.719),[.01,.428,.504],[.437,.317,.077],.026)
  vent(b,[.005,.449,.547],.327,.158,haze,5)
  label(b,[.002,.322,.5425],.18,.044,'48V',linen,tar)
  g.box(mill,[.026,.491,-.424],[.487,.67,.271],.038)
  g.box(oxide,[.026,.479,-.555],[.416,.596,.062],.019)
  tube(black,[[.037,.725,-.499],[.037,1.493,-.499],[.037,1.493,-.312]],.039,.094)
  for(const s of sides){
    const x=s*.587
    g.box(mill,[x,.819,.29],[.077,.418,.412],.02)
    for(let j=0;j<5;j++)g.box(aged(haze,.806),[x+s*.038,.695+j*.068,.285],[.044,.029,.342],.005)
    patch(b,[x+s*.038,1.004,.291],[s,0,0],.256,.074,iron)
  }
  if(fine){
    runoff(b,[0,.556,.5425],Z,.333,.212,tar,62,12)
    boltSet(b,[.007,.429,.5425],.352,.238,.019)
    strand(b,power,cubic([-.477,.635,-.222],[-.691,.213,-.511],[-.527,.178,-.379],[-.217,.096,-.324],16),.021,8)
  }
}

export const carousel=asset('kiosk','kiosk-cell-carousel',[1.604,1.53,2.186],{
  use:'Centre the tool-cell exchange on the buried bus. Keep clear of the offload shoe and reserve the left service reach.',
  clearance:[.643,.578,1.229,.486],
  sockets:[
    {name:'bus',at:[0,0,0],normal:[0,-1,0]},
    {name:'handoff',at:[0,.792,.727],normal:[0,0,1]},
  ],
},(w,theme,fine)=>{
  const b=bench(w,theme,fine)
  if(theme==='alpine')alpine(b)
  else if(theme==='ice')ice(b)
  else badlands(b)
  cradle(b)
})
