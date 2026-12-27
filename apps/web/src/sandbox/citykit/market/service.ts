import { asset } from '../asset.ts'
import { metal } from '../../port/metalwork'
import { type V, type Coating, X, Z, tau } from '../../vessel/geometry'
import { type Bench, bench, upright, forward, sides, tin, coal, milk, stamp, web } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { cutout, downpipe, extract, harness, haze, linen, mesh, mill, oxide, patch, pewter, power, runoff, tar, west } from './salvage.ts'
import { letters } from './signs.ts'
import { strand } from './tailor.ts'
import { reader } from './cabinet.ts'

const zinc=metal.satin(0x6b716f),laminate=metal.glass(0x294143)
const copper=metal.satin(0x875738),moss=metal.enamel(0x424e45)
const china=metal.ceramic(0x939c99),coil=metal.enamel(0x3b515c)
const chalk=metal.grit(0x86735d),umber=metal.grit(0x5e4535),red=metal.enamel(0x7b4030)
const water=metal.glass(0x5f8588)

export function dial({g,m,n,fine}:Bench,[x,y,z]:V,r:number){
  const c:V=[x,y,z]
  g.band(m.frame,c,-r*.36,r*.27,r,0,r*.123,n,forward)
  g.band(tin,c,r*.18,r*.401,r*.956,r*.799,.005,n,forward)
  g.band(milk,c,r*.221,r*.326,r*.827,0,0,n,forward)
  g.beam(stamp,[x+r*.168,y-r*.181,z+r*.343],[x-r*.405,y+r*.495,z+r*.343],r*.063,r*.064)
  g.band(coal,c,r*.335,r*.396,r*.139,0,0,8,forward)
  if(fine)for(let i=-4;i<=4;i++){
    const a=i*.47
    const p=(d:number):V=>[x+r*d*Math.sin(a),y+r*d*Math.cos(a),z+r*.344]
    g.beam(i===4?stamp:m.frame,p(i%2?.638:.572),p(.765),r*.053,r*.055)
  }
}

// The exchange bottle has an open throat. A moving stream of water
// connects the outlet and the rising fluid inside. Tethered cap to one side.
export function vessel(b:Bench,c:V){
  exchangeBottle(b,c,false)
}

// The same container can leave the stand full, with the cap engaged.
export function exchangeBottle(b:Bench,c:V,sealed:boolean){
  const {g,n,fine,theme,tube}=b
  const [x,y,z]=c,k=n*2
  const body=theme==='alpine'?laminate:theme==='ice'?zinc:aged(chalk,.811)
  g.turn(body,c,[[0,0],[0,.079],[.009,.089],[.023,.093],[.226,.093],[.244,.086],
    [.28,.048],[.314,.042],[.319,.042],[.319,.036],[.294,.036],[.267,.05],[.237,.084],[.032,.086],[.022,0]],k,upright)
  g.band(aged(tar,.69),c,.008,.029,.096,.084,.004,k,upright)
  g.band(nickel,c,.293,.312,.047,.041,.003,k,upright)
  g.band(aged(linen,.803),c,.069,.184,.095,.091,.001,k,upright)
  g.box(linen,[x,y+.13,z+.091],[.112,.089,.016],.006)
  label(b,[x,y+.134,z+.099],.098,.066,'2L',aged(linen,.849),tar,true)
  if(sealed){
    g.turn(water,c,[[.021,0],[.021,.085],[.219,.085],[.241,.081],[.263,.056],[.263,0]],k,upright)
    g.band(coal,c,.304,.327,.048,0,.004,k,upright)
    g.band(moss,c,.319,.35,.051,0,.003,k,upright)
    g.band(aged(iron,.772),c,.344,.355,.039,0,.002,k,upright)
    if(fine)for(let j=0;j<18;j++){
      const a=tau*j/18,u=x+.051*Math.sin(a),v=z+.051*Math.cos(a)
      g.pipe(aged(moss,1.179),[u,y+.324,v],[u,y+.345,v],.0027,5)
    }
    tube(ash,[[x+.031,y+.286,z],[x+.072,y+.286,z],[x+.072,y+.336,z],[x+.046,y+.336,z]],.004,.01)
  }else{
    g.band(water,c,.021,.223,.087,0,.002,k,upright)
    g.pipe(iron,[x+.136,y+.063,z],[x+.161,y+.064,z+.014],.047,n)
    tube(ash,[[x+.027,y+.286,z],[x+.123,y+.286,z],[x+.141,y+.089,z],[x+.153,y+.069,z+.009]],.006,.016)
  }
  if(fine){
    if(!sealed)for(let j=0;j<3;j++)g.band(tin,c,.3127+.0024*j,.3137+.0024*j,.043,.038,.0002,k,upright)
    g.box(aged(chalk,.787),[x-.072,y+.141,z+.051],[.028,.15,.044],.007)
    for(let j=0;j<6;j++)g.box(mill,[x-.072,y+.087+j*.021,z+.072],[j%3?.013:.022,.003,.003])
  }
}

// A removable basin and its actual outfall, metered nozzle, overflow
// strainer, solenoid body and splash sheet. All three feed systems use it.
function fill(b:Bench){
  const {g,m,n,fine,tube}=b
  g.box(blueing,[0,.833,.251],[.603,.113,.693],.026)
  g.box(tar,[0,.872,.264],[.562,.061,.626],.016)
  for(const s of sides){
    g.box(iron,[s*.289,.876,.268],[.039,.091,.679],.01)
    g.beam(blueing,[s*.213,.47,-.048],[s*.213,.811,.444],.057,.063,.011)
  }
  for(let j=-6;j<=6;j++)g.box(j%3?zinc:nickel,[j*.04,.897,.292],[.021,.028,.553],.005)
  g.box(iron,[0,.877,.597],[.593,.073,.045],.011)
  g.box(mill,[0,1.149,-.047],[.587,.854,.158],.018)
  g.box(aged(zinc,.773),[0,1.211,.033],[.512,.761,.024],.009)
  for(const s of sides){
    const x=s*.229
    g.box(m.frame,[x,1.284,.054],[.033,.563,.047],.007)
    g.box(m.glow,[x,1.309,.077],[.018,.317,.013],.005)
    g.box(iron,[x,1.097,.079],[.044,.047,.016],.005)
    bolt(b,[x,1.097,.087],.018)
  }
  g.box(mill,[0,1.491,.158],[.514,.174,.543],.029)
  plate(b,[0,1.486,.422],.459,.17,.043,aged(m.panel,.741),.019)
  g.box(m.glass,[-.028,1.489,.442],[.273,.109,.019],.008)
  letters(b,'1 6L',[-.03,1.496,.453],.053,m.signal)
  g.box(m.signal,[-.053,1.473,.452],[.009,.009,.004])
  g.pipe(iron,[.162,1.495,.434],[.162,1.495,.466],.037,n)
  g.pipe(m.accent,[.162,1.495,.463],[.162,1.495,.479],.026,n)
  const axis:V=[0,0,.297]
  g.turn(iron,axis,[[1.293,.027],[1.318,.037],[1.349,.038],[1.386,.079],[1.429,.084],[1.429,0]],n*2,upright)
  g.band(black,axis,1.321,1.338,.046,.029,.003,n,upright)
  g.band(tin,axis,1.281,1.316,.035,.021,.004,n,upright)
  g.band(ash,axis,1.286,1.298,.024,.006,.002,12,upright)
  g.pipe(water,[0,1.123,.297],[0,1.31,.297],.007,9,.009)
  vessel(b,[0,.91,.297])
  tube(iron,[[0,.104,.073],[0,.532,.073],[0,.532,.237],[0,.81,.237]],.051,.073)
  g.box(mill,[0,.497,-.088],[.574,.167,.295],.027)
  g.pipe(iron,[-.426,.552,-.289],[-.426,.552,-.532],.078,n)
  g.pipe(tar,[-.426,.552,-.491],[-.426,.552,-.567],.093,n)
  if(fine){
    scuffs(b,[-.199,.891,.6195],X,Z,.418,.009,77,steelDull,13)
    label(b,[.001,.863,.6195],.185,.031,'DRAIN',linen,tar)
    runoff(b,[0,1.442,.045],Z,.391,.452,aged(mill,.825),32,21)
    boltSet(b,[0,1.488,.4435],.386,.112,.016)
  }
  b.w.lamp([0,1.323,.306],0x9dd1d3,.642,-.496)
}
const black=metal.elastic(0x222628),steelDull=metal.satin(0x808278)

export function filter(b:Bench,[x,y,z]:V,h:number,r:number,body:Coating,code:string){
  const {g,m,n,fine}=b
  const c:V=[x,y,z]
  g.turn(body,c,[[0,0],[0,.692*r],[.074*h,.944*r],[.133*h,r],[.866*h,r],[.941*h,.829*r],
    [.971*h,.559*r],[h,.428*r],[h,0]],n*2,upright)
  for(const v of [.174,.769]){
    g.band(mill,c,v*h,(v+.068)*h,1.086*r,r*.966,.006,n,upright)
    g.box(nickel,[x,y+h*(v+.032),z+r*1.086],[r*.73,h*.049,.019],.004)
    if(fine)for(const s of sides)bolt(b,[x+s*r*.227,y+h*(v+.032),z+r*1.086+.0095],.013)
  }
  g.box(ash,[x,y+h*.456,z+.951*r],[r*.932,h*.35,r*.238],.011)
  g.box(black,[x,y+h*.472,z+r*1.081],[r*.621,h*.209,.017],.004)
  g.box(m.signal,[x-r*.071,y+h*.447,z+r*1.081+.009],[r*.107,h*.118,.008])
  label(b,[x,y+h*.672,z+r*1.03],r*.98,h*.103,code,linen,tar,true)
  g.box(mill,[x,y+h*.666,z+r*.969],[r*1.077,h*.139,r*.14],.008)
  if(fine)for(let i=0;i<5;i++){
    g.box(linen,[x+r*.192,y+h*(.409+.03*i),z+r*1.081+.01],[r*.112,.005,.005])
  }
}

function alpine(b:Bench){
  const {g,n,fine,tube}=b
  // A wet process. The high trough receives runoff on both slopes.
  // It settles behind a perforated screen before two charcoal columns.
  g.box(mill,[-.021,.061,-.023],[1.429,.122,.967],.031)
  g.box(iron,[-.039,.316,-.239],[1.312,.443,.529],.026)
  g.box(mill,[0,1.173,-.22],[.568,1.493,.251],.024)
  for(const s of sides){
    const x=s*.55
    g.box(blueing,[x,1.131,-.349],[.263,2.053,.276],.016)
    g.box(iron,[x,.379,.083],[.314,.532,.504],.034)
    filter(b,[x,.613,.082],s>0?1.079:1.331,.178,s>0?moss:aged(pewter,.737),s>0?'B2':'A1')
    g.band(black,[x,.571,.082],.022,.117,.169,0,.012,n,upright)
    const start=s>0?1.679:1.901
    tube(copper,[[x,start,.082],[x,2.136,.082],[x,2.136,-.227],[x,1.987,-.227]],.034,.083)
    tube(iron,[[x,.465,.155],[x,.465,.433],[s*.231,.465,.433],[s*.231,.465,.101]],.03,.103)
    g.box(haze,[x,.337,.325],[.232,.11,.046],.012)
    label(b,[x,.338,.348],.193,.079,s>0?'RINSE':'FEED',tar,linen,true)
    g.pipe(black,[x,.465,.291],[x,.465,.383],.049,n)
    g.pipe(iron,[x,.466,.366],[x,.466,.391],.041,8)
    g.box(haze,[x,1.552,-.097],[.131,.109,.332],.024)
    downpipe(b,x+s*.17,-.227,.146,2.189,.044)
    for(const z of [-.397,.344])g.box(iron,[x,2.153,z],[.118,.171,.106],.016)
  }
  const profile:[number,number][]=[[2.382,-.612],[2.273,-.349],[2.167,.139],[2.287,.519],[2.417,.627]]
  web(b,aged(zinc,.816),0,1.529,.054,profile)
  for(const x of [-.746,.086,.746])web(b,pewter,x,.043,.068,profile.map(([y,z])=>[y+.013,z+.017]))
  g.box(ash,[0,2.093,-.108],[1.391,.223,.811],.032)
  g.box(aged(moss,.813),[0,2.234,.417],[1.443,.237,.156],.021)
  mesh(b,[0,2.235,.499],Z,1.384,.201,.088)
  g.box(blueing,[-.087,2.034,.311],[1.047,.185,.146],.019)
  letters(b,'FILTER 03',[-.091,2.032,.387],.093,linen)
  dial(b,[.481,1.849,.161],.131)
  g.box(mill,[.469,1.826,.079],[.283,.214,.133],.034)
  g.box(aged(skin,.828),[.001,1.791,-.074],[.421,.433,.376],.031)
  reader(b,[.011,1.768,.082],.312,'FILL','2L')
  vent(b,[.003,.332,.023],.467,.238,blueing,6)
  g.box(haze,[0,.326,-.091],[.573,.34,.246],.019)
  if(fine){
    runoff(b,[-.011,2.102,.384],Z,.857,.105,tar,37,18)
    patch(b,[-.681,1.732,-.293],west,.249,.324,skin)
  }
}
const skin=metal.enamel(0x45534c)

function ice(b:Bench){
  const {g,n,m,tube,fine}=b
  // A hot loop surrounds the melt vessel. The compact heater on the
  // right has an independent removable frost shoe and twin coil returns.
  g.box(steelDull,[.013,.058,-.029],[1.44,.116,1.038],.036)
  g.box(blue,[0,.281,-.152],[1.329,.374,.778],.047)
  g.box(iron,[.019,1.047,-.246],[.691,1.479,.342],.044)
  const c:V=[-.493,0,-.026]
  g.band(mill,c,.085,.289,.339,0,.042,n*2,upright)
  g.turn(china,c,[[.211,.173],[.286,.283],[.441,.312],[1.716,.311],[1.846,.271],
    [1.937,.181],[1.966,.101],[1.971,0]],n*2,upright)
  for(let j=0;j<4;j++){
    const y=.527+j*.284
    g.band(j===3?m.inlay:pewter,c,y,y+.064,.327,.302,.011,n*2,upright)
  }
  g.band(aged(coil,.809),c,1.727,1.809,.324,.261,.013,n*2,upright)
  g.band(iron,c,1.907,2.024,.21,0,.021,n,upright)
  g.band(black,c,1.993,2.057,.153,0,.011,n,upright)
  for(const s of sides){
    const d=s*.132
    tube(blue,[[-.493+d,1.947,-.026],[-.493+d,2.219,-.026],[-.493+d,2.219,-.457],[-.493+d,.442,-.457]],.045,.129)
    g.box(mill,[-.493+d,.421,-.371],[.147,.301,.22],.031)
  }
  g.box(blueing,[-.499,1.101,.274],[.297,.813,.126],.036)
  g.box(m.glass,[-.522,1.021,.337],[.127,.422,.039],.013)
  g.box(m.signal,[-.546,.972,.357],[.031,.274,.013],.004)
  dial(b,[-.496,1.359,.344],.103)
  label(b,[-.495,.771,.337],.196,.074,'HOT',linen,tar,true)
  if(fine)for(let i=0;i<8;i++)g.box(linen,[-.493,.879+.044*i,.356],[i%2?.018:.032,.008,.006])
  g.box(coil,[.503,.893,-.084],[.489,1.521,.865],.053)
  g.box(aged(china,.876),[.531,1.289,-.069],[.518,1.009,.87],.061)
  reader(b,[.532,1.366,.323],.39,'WATER','04C')
  g.box(blueing,[.495,.498,.27],[.458,.439,.298],.037)
  vent(b,[.489,.512,.407],.387,.251,zinc,6)
  for(const s of sides){
    const x=.49+s*.091
    tube(nickel,[[x,1.741,-.172],[x,1.951,-.172],[x,1.951,.091],[x,1.746,.091]],.039,.097)
  }
  g.box(aged(china,.839),[.221,1.729,.007],[.969,.252,.823],.057)
  g.box(mill,[.014,1.699,.387],[.489,.202,.158],.021)
  letters(b,'MELT',[.014,1.698,.468],.089,m.glow)
  g.box(iron,[.107,1.887,-.074],[.514,.156,.594],.037)
  for(let i=0;i<5;i++)g.box(pewter,[-.038+i*.078,1.949,-.04],[.043,.114,.413],.012)
  patch(b,[.793,1.202,-.136],X,.469,.537,haze)
  runoff(b,[.544,1.072,.366],Z,.362,.218,aged(china,.61),21,18)
}
const blue=metal.enamel(0x354954)

function badlands(b:Bench){
  const {g,n,m,fine,tube}=b
  g.box(mill,[0,.081,-.036],[1.391,.162,1.082],.041)
  g.box(umber,[.069,.348,-.14],[1.34,.416,.811],.036)
  g.box(blueing,[.021,1.107,-.196],[.611,1.473,.346],.037)
  g.box(aged(umber,.873),[-.51,1.3,-.317],[.421,2.193,.348],.041)
  // Staggered condenser plates are cooled by the night draft. The
  // reverse side exposes a helical line and a cylindrical dust filter.
  const x=-.518
  g.pipe(mill,[x,.486,.033],[x,2.204,.033],.123,n*2)
  const count=fine?111:71
  const coil=Array.from({length:count+1},(_,i):V=>{
    const a=i/count*tau*7
    return [x+.166*Math.cos(a),.672+i/count*1.342,.033+.166*Math.sin(a)]
  })
  strand(b,copper,coil,.024,8)
  for(const h of [.69,2.018])g.band(iron,[x,h,.033],-.071,.069,.196,.11,.013,n,upright)
  mesh(b,[-.516,1.315,.243],Z,.403,1.574,.117)
  for(const s of sides){
    const q=x+s*.171
    g.box(aged(iron,.738),[q,1.296,.18],[.061,1.574,.183],.016)
    g.box(mill,[q,2.031,.046],[.06,.169,.389],.012)
  }
  g.box(haze,[x,2.21,-.154],[.516,.232,.812],.024)
  for(let i=0;i<9;i++){
    const y=.686+i*.184
    g.box(aged(umber,.732),[x-.205,y,-.283],[.089,.063,.497],.012)
    g.beam(aged(chalk,.796+.027*Math.cos(i)),[x-.265,y,-.522],[x-.265,y+.136,-.113],.03,.129,.008)
  }
  g.box(oxide,[.287,1.732,-.061],[.956,.18,.562],.026)
  g.box(umber,[.524,1.127,-.136],[.31,1.186,.357],.037)
  filter(b,[.537,.632,.078],1.06,.209,aged(chalk,.738),'D13')
  tube(mill,[[.542,1.653,.078],[.542,1.942,.078],[-.439,1.942,.078]],.046,.107)
  tube(iron,[[.516,.703,.067],[.516,.411,.067],[.296,.411,.067]],.039,.094)
  extract(b,[x,2.232,.221],.181)
  harness(b,[.078,1.718,.044],[-.415,2.159,-.071],.276,power,3,.014)
  cutout(b,[.446,.468,.257],.463,.406,'24V',aged(red,.741))
  g.box(mill,[.008,1.753,.217],[.444,.379,.208],.021)
  dial(b,[.008,1.768,.331],.141)
  label(b,[.003,1.614,.321],.205,.042,'DEW',tar,linen)
  g.box(aged(m.inlay,.759),[-.284,.432,.16],[.649,.317,.253],.024)
  vent(b,[-.311,.421,.287],.459,.203,iron,5)
  if(fine){
    label(b,[.534,1.771,.22],.198,.074,'N9',tar,linen,true)
    runoff(b,[.46,1.799,.22],Z,.383,.128,aged(umber,.611),4,15)
  }
}

export const refill=asset('kiosk','kiosk-dew-still',[1.754,1.392,2.491],{
  use:'Connect the greywater drain and the rear filter feed. Keep the basin clear for access to the nozzle and overflow strainer.',
  clearance:[.432,.449,1.17,.579],
  sockets:[
    {name:'drain',at:[0,0,.073],normal:[0,-1,0]},
    {name:'filter-feed',at:[-.426,.552,-.532],normal:[0,0,-1]},
    {name:'bottle-rest',at:[0,.911,.297],normal:[0,1,0]},
  ],
},(w,theme,fine)=>{
  const b=bench(w,theme,fine)
  fill(b)
  if(theme==='alpine')alpine(b)
  else if(theme==='ice')ice(b)
  else badlands(b)
})
