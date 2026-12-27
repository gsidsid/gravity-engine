// Night wash stations. Steam plant runs a wringer, the polar stop recovers
// heat in a sealed drum and the grit line strips dust without a water drum.
import { type V, X, Z } from '../../vessel/geometry'
import { type Bench, sides, forward, upright, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, capHook, iron, label, latch, nickel, plate, scuffs, vent } from './fabrication.ts'
import { downpipe, extract, harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, scale, tar } from './salvage.ts'
import { arch } from './architecture.ts'
import { flaps, push, shoe } from './machinery.ts'
import { letters } from './signs.ts'
import { drape } from './domestic.ts'
import { sack } from './cart.ts'
import { dial } from './service.ts'
import { skin, strand } from './tailor.ts'

function canvas(b:Bench){
  // The cloth leaves the nip horizontally, goes over a polished idler,
  // and hangs in irregular accordion folds above the catch pan.
  const count=b.fine?23:11
  const stations:[number,number,number][]=[[1.107,-.139,0],[1.104,.091,0],[1.092,.239,.03],[1.049,.327,.11],[.964,.391,.2],[.846,.412,.31],[.711,.409,.48],[.597,.413,.7],[.481,.442,.9],[.434,.463,1]]
  const rows=stations.map(([y,z,t])=>Array.from({length:count+1},(_,i):V=>{
    const u=i/count
    return [
      -.107+(u-.5)*(.467+.013*t)+.034*t,
      y+t*(.019*Math.sin(3*u+.97)+.006*Math.sin(12*u)),
      z+.084*t+.029*t*Math.sin(19*u+t*.71)+.006*t*Math.sin(9*u+t),
    ]
  }))
  const inner=rows.map((row,j)=>row.map(([x,y,z]):V=>[x,y-(j<3?.006:.001),z-(j<3?.001:.006)]))
  const cloth=aged(haze,.737)
  skin(b,cloth,rows.map(r=>[...r].reverse()),false)
  skin(b,aged(cloth,.72),inner,false)
  for(const s of sides){
    const i=s<0?0:count,j=s<0?0:rows.length-1
    const edge=rows.map((row,k)=>[row[i],inner[k][i]])
    skin(b,mill,s<0?edge:edge.reverse(),false)
    skin(b,mill,s<0?[rows[j],inner[j]]:[inner[j],rows[j]],false)
    strand(b,aged(cloth,.651),rows.map(row=>row[i]),.005,6)
  }
  strand(b,aged(linen,.716),rows.at(-1)!, .0056,7)
  strand(b,aged(linen,.672),rows.at(-2)!, .0038,6)
}

function steam(b:Bench){
  const {g,n,m,fine,tube}=b
  shoe(b,0,-.032,1.259,.982,.128,mill)
  g.box(iron,[0,.38,-.192],[1.082,.59,.568],.031)
  g.box(aged(m.panel,.681),[0,.327,.071],[1.178,.364,.767],.028)
  g.box(ash,[0,.482,.142],[1.116,.089,.579],.019)
  g.box(tar,[0,.528,.191],[.996,.02,.432],.006)
  for(let j=-5;j<=5;j++)g.box(pewter,[j*.082,.538,.208],[.048,.019,.391],.005)
  g.box(aged(m.inlay,.71),[0,.759,-.294],[1.022,.523,.261],.011)
  for(const s of sides){
    const x=.452*s
    g.box(aged(m.frame,.725),[x,.901,-.082],[.146,.929,.197],.019)
    g.box(aged(iron,.721),[x,1.133,.111],[.139,.556,.467],.023)
    g.box(ash,[x,1.302,.33],[.082,.167,.059],.009)
    bolt(b,[x,1.301,.3595],.03)
    g.pipe(iron,[x,1.316,.091],[x,1.56,.091],.041,n)
    g.pipe(aged(m.trim,.791),[x-.078,1.528,.091],[x+.078,1.528,.091],.022,n)
    if(fine){
      patch(b,[s*.589,.32,.074],[s,0,0],.527,.226,mill)
      runoff(b,[x,.449,.4545],Z,.121,.189,oxide,47+s,17)
    }
  }
  for(const y of [1.013,1.2]){
    g.pipe(ash,[-.597,y,.07],[.591,y,.07],.048,n)
    g.pipe(y<1.1?coal:aged(nickel,.771),[-.406,y,.07],[.406,y,.07],.092,n*2)
  }
  g.pipe(nickel,[-.451,1.008,.251],[.452,1.008,.251],.079,n)
  g.pipe(pewter,[-.604,1.2,.07],[-.564,1.2,.07],.083,n)
  g.beam(iron,[.552,1.202,.069],[.553,1.023,.276],.047,.04)
  g.pipe(aged(m.inlay,.734),[.542,1.021,.283],[.708,1.021,.283],.037,n)
  canvas(b)
  g.box(mill,[0,1.269,-.293],[.872,.617,.197],.019)
  dial(b,[-.179,1.475,-.167],.157)
  flaps(b,[.18,1.462,-.1945],.112,'12')
  tube(iron,[[-.439,.61,-.292],[-.449,1.723,-.282],[.447,1.723,-.282],[.446,.691,-.271]],.027,.057)
  label(b,[.211,.334,.4545],.316,.093,'STEAM',linen,tar,true)
  if(fine){
    g.box(aged(m.panel,.68),[0,1.632,-.307],[.362,.164,.128],.013)
    scuffs(b,[-.461,.201,.4545],X,Z,.918,.015,29,nickel,18)
  }
}

function tumble(b:Bench){
  const {g,m,n,fine,tube}=b
  shoe(b,0,-.053,1.18,1.011,.147,blueing)
  g.box(aged(m.inlay,.762),[0,.763,-.103],[1.061,1.323,.823],.081)
  const c:V=[0,.795,.287]
  g.band(aged(m.panel,.861),c,-.383,.109,.491,0,.038,n*2,forward)
  g.band(blueing,c,.089,.163,.428,.339,.023,n*2,forward)
  g.band(aged(m.trim,.721),c,.144,.192,.394,.317,.012,n*2,forward)
  g.turn(m.glass,c,[[.091,.361],[.171,.331],[.214,.286],[.234,.169],[.234,0]],n*2,forward)
  for(const s of sides){
    const x=s*.443
    g.box(m.frame,[x,.8,.392],[.137,.274,.177],.029)
    g.pipe(pewter,[x,.623,.468],[x,.973,.468],.028,n)
    g.box(m.panel,[.524*s,.904,-.162],[.151,1.407,.633],.043)
    if(fine)patch(b,[.5995*s,.922,-.136],[s,0,0],.492,.671,aged(m.inlay,.857))
  }
  g.box(aged(m.panel,.849),[0,1.418,-.019],[1.17,.351,.881],.066)
  plate(b,[0,1.428,.412],.994,.231,.097,blueing,.026)
  g.box(m.glass,[-.161,1.433,.45],[.541,.156,.042],.009)
  letters(b,'17 MIN',[-.163,1.436,.4725],.082,m.signal)
  for(const s of sides)push(b,[.294+.089*s,1.429,.4605],.054,s<0?pewter:m.accent)
  g.box(ash,[0,1.619,-.081],[.97,.121,.539],.017)
  tube(iron,[[-.427,1.593,-.263],[-.427,1.952,-.219],[.427,1.952,-.219],[.427,1.593,-.263]],.019,.05)
  drape(b,[-.116,1.952,-.219],.414,.228,aged(scale,.826),2.4)
  drape(b,[.251,1.951,-.219],.219,.218,linen,2.3)
  if(fine){
    boltSet(b,[0,1.429,.4605],.923,.169,.029)
    capHook(b,[.439,.793,.472],.091,.119)
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6
      bolt(b,[.361*Math.sin(a),.795+.361*Math.cos(a),.479],.024)
    }
    runoff(b,[0,.355,.3085],Z,.451,.159,tar,2,16)
  }
}

function grit(b:Bench){
  const {g,m,n,fine,tube}=b
  shoe(b,0,-.019,1.463,1.036,.156,oxide)
  g.box(aged(m.panel,.644),[-.227,.463,-.119],[.897,.724,.682],.027)
  g.box(ash,[-.228,.801,-.026],[.943,.101,.799],.014)
  g.box(m.frame,[-.229,.874,.021],[.908,.101,.832],.012)
  vent(b,[-.371,.474,.222],.451,.389,iron,7)
  latch(b,[.099,.486,.222])
  const c:V=[.429,0,-.159]
  g.band(mill,c,.122,.299,.247,0,.012,n,upright)
  g.band(aged(m.inlay,.697),c,.264,1.571,.232,0,.027,n,upright)
  g.band(aged(iron,.718),c,1.538,1.722,.255,0,.012,n,upright)
  for(const y of [.529,1.291])g.band(aged(m.trim,.727),c,y,y+.063,.249,.217,.008,n,upright)
  g.box(iron,[.439,.83,.115],[.361,.471,.269],.019)
  extract(b,[.439,.817,.264],.181)
  g.box(aged(m.frame,.841),[.439,1.171,.123],[.383,.241,.323],.017)
  g.box(m.glass,[.438,1.191,.284],[.29,.14,.027],.007)
  letters(b,'DRY',[.437,1.193,.299],.079,m.glow)
  arch(b,iron,[[-.574,.802],[-.619,1.632],[-.201,1.721],[.273,1.582]],-.234,.101,.159)
  g.box(mill,[-.231,1.413,-.252],[.701,.609,.214],.019)
  tube(aged(m.trim,.743),[[.435,1.656,-.168],[.429,1.987,-.118],[-.25,1.987,-.126],[-.248,1.684,.023]],.089,.139)
  g.band(aged(m.trim,.851),[-.248,0,.023],1.552,1.768,.146,0,.023,n,upright)
  sack(b,[-.252,.924,.062],.223,.678)
  mesh(b,[-.624,1.284,-.006],[-1,0,0],.644,.817,.136,aged(m.frame,.737))
  downpipe(b,-.593,-.386,.452,1.591,.049)
  harness(b,[.444,1.059,-.29],[-.461,.742,-.363],.468,oxide,3,.019)
  label(b,[.071,.662,.222],.21,.079,'SILT',linen,tar,true)
  if(fine){
    patch(b,[-.6755,.491,-.107],[-1,0,0],.41,.437,aged(m.panel,.487))
    scuffs(b,[-.567,.882,.437],X,Z,.681,.017,67,nickel,15)
  }
}

export function laundry(b:Bench){
  if(b.theme==='alpine')steam(b)
  else if(b.theme==='ice')tumble(b)
  else grit(b)
}
