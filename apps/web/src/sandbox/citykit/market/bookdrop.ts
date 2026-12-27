// A drop for circulating ledgers and record rolls. The entrance is a
// physical throat above the bed. A borrowed binder blocks the light gate.
import { type V, X, Z } from '../../vessel/geometry'
import { type Bench, forward, sides, upright, web } from './craft.ts'
import { aged, ash, bolt, boltSet, blueing, brass, capHook, iron, label, latch, nickel, scuffs, vent } from './fabrication.ts'
import { harness, linen, mesh, mill, oxide, patch, pewter, runoff, tar, webbing } from './salvage.ts'
import { cheek, shoe } from './machinery.ts'
import { letters } from './signs.ts'
import { sewn } from './tailor.ts'
import { vellum, leather } from './editions.ts'

function binder(b:Bench,[x,y,z]:V,w:number,d:number,h:number,name:string){
  const {g,fine,m}=b
  const cover=aged(name==='LOAD'?m.inlay:leather,.782)
  g.box(aged(vellum,.879),[x,y+h*.5,z],[w-.013,h-.006,d-.011],.003)
  g.box(cover,[x,y+h*.5,z+d*.5],[w,h,.023],.008)
  for(const s of sides){
    g.box(cover,[x,y+h*.5+s*(h*.5-.005),z],[w+.002,.011,d+.01],.003)
    if(fine)g.box(brass,[x+s*w*.356,y+h*.5,z+d*.5+.011],[.006,h-.008,.004])
  }
  if(fine)label(b,[x,y+h*.5,z+d*.5+.0115],w*.494,h*.608,name,aged(linen,.78),tar,true)
}

function intake(b:Bench,x:number,y:number,z:number){
  const {g,m,fine}=b
  g.box(aged(iron,.751),[x,y-.031,z],[.697,.071,.563],.012)
  g.box(nickel,[x,y+.003,z+.08],[.541,.018,.415],.006)
  g.box(tar,[x,y+.106,z-.187],[.553,.201,.131])
  binder(b,[x+.042,y+.0115,z+.13],.294,.371,.082,'LOAD')
  for(const s of sides){
    const u=x+s*.282
    cheek(b,aged(m.frame,.669),u,.081,[[y-.013,z-.24],[y-.017,z+.283],[y+.168,z+.132],[y+.222,z-.095],[y+.21,z-.23]])
    g.box(ash,[u,y+.106,z+.079],[.089,.214,.143],.014)
    g.box(blueing,[u,y+.103,z+.143],[.064,.099,.047],.009)
    g.box(s>0?m.signal:m.glass,[u,y+.107,z+.168],[.019,.066,.01])
  }
  g.box(aged(m.panel,.688),[x,y+.209,z-.025],[.715,.127,.393],.027)
  g.box(iron,[x,y+.208,z+.165],[.603,.101,.038],.01)
  letters(b,'RETURN',[x,y+.212,z+.1854],.073,linen)
  if(!fine)return
  g.pipe(blueing,[x-.266,y+.142,z+.004],[x+.266,y+.142,z+.004],.036,12)
  g.pipe(iron,[x-.287,y+.102,z-.058],[x+.287,y+.102,z-.058],.009,10)
  boltSet(b,[x,y+.212,z+.184],.547,.064,.016)
  scuffs(b,[x-.307,y-.029,z+.2815],X,Z,.599,.021,22,nickel,14)
  for(const s of sides)scuffs(b,[x+s*.212,y+.012,z+.254],X,[0,1,0],.047,.011,7+s,ash,4)
}

function sling(b:Bench){
  const {g,m,fine}=b
  shoe(b,0,-.033,1.002,.807,.143,mill)
  for(const s of sides){
    const x=.419*s
    for(const t of sides){
      g.box(m.frame,[x,.593,.267*t-.023],[.065,1.022,.077],.01)
      g.box(pewter,[x,.214,.267*t-.023],[.095,.156,.108],.011)
    }
    g.beam(aged(iron,.821),[x,.231,-.303],[x,.923,.254],.045,.029,.006)
    g.box(aged(m.inlay,.734),[x,1.041,-.021],[.171,.287,.698],.023)
    if(fine)patch(b,[s*.5045,1.049,-.033],[s,0,0],.451,.198,ash)
    for(const t of sides)g.pipe(iron,[x,.81,.263*t],[s*.238,.693,.211*t],.021,10)
  }
  g.box(aged(m.frame,.846),[0,.904,.018],[.919,.133,.614],.017)
  g.box(iron,[0,1.052,-.277],[.826,.381,.194],.011)
  intake(b,0,1.028,.061)
  sewn(b,webbing,[0,0,-.041],[
    [.154,.217,.294],[.236,.291,.337],[.416,.271,.377],[.636,.224,.334],[.755,.258,.341],
  ],upright,fine?29:13,(y,a,i)=>(i===0||i===4?0:.012)*Math.cos(a*9+y*5),true)
  for(const s of sides)for(const t of sides)g.beam(leather,[s*.244,.668,.161*t-.041],[s*.394,.855,.271*t-.034],.059,.023,.003)
  binder(b,[.024,.738,-.021],.377,.298,.079,'ROLL 3')
  mesh(b,[0,.535,.29],Z,.874,.773,.119,aged(iron,.757))
  g.box(aged(m.panel,.711),[-.226,.597,.306],[.342,.203,.05],.013)
  label(b,[-.226,.602,.331],.247,.093,'MILL 4',linen,tar,true)
  latch(b,[.323,.594,.302])
  if(fine){
    harness(b,[-.373,.987,-.291],[.381,.902,-.31],.184,tar,2,.009)
    for(const s of sides)runoff(b,[s*.426,1.127,.328],Z,.104,.172,oxide,77+s,11)
  }
}

function vacuum(b:Bench){
  const {g,m,n,fine}=b,c:V=[0,0,-.081]
  g.turn(aged(m.inlay,.743),c,[[0,0],[0,.39],[.121,.39],[.225,.341],[.674,.341],[.804,.397],[.999,.397],[1.047,.309],[1.047,0]],n*2,upright)
  g.band(aged(m.panel,.867),c,.233,.663,.356,.328,.021,n*2,upright)
  for(const y of [.212,.648,.798])g.band(ash,c,y,y+.034,y>.7?.412:.369,.317,.009,n,upright)
  g.box(m.frame,[0,.51,.233],[.352,.382,.178],.027)
  vent(b,[0,.483,.322],.277,.191,pewter,4)
  label(b,[0,.634,.322],.263,.068,'DRY',linen,tar,true)
  g.box(aged(m.frame,.801),[0,1.153,-.234],[.666,.521,.402],.072)
  intake(b,0,1.087,.063)
  for(const s of sides){
    const x=.397*s
    g.box(m.panel,[x,1.037,-.037],[.161,.581,.608],.048)
    g.box(aged(m.inlay,.791),[x,1.071,.248],[.126,.482,.1],.028)
    g.box(m.glass,[x,1.081,.298],[.056,.337,.022],.007)
    g.box(m.glow,[x,1.079,.309],[.016,.25,.009])
    if(fine){
      g.pipe(pewter,[s*.411,.982,.065],[s*.49,.982,.065],.133,n)
      g.pipe(blueing,[s*.478,.982,.065],[s*.508,.982,.065],.106,n)
      bolt(b,[s*.508,.982,.065],.048,[s,0,0])
    }
  }
  const rad:V=[0,1.561,-.083]
  g.band(aged(m.panel,.789),rad,-.248,.176,.299,0,.029,n*2,forward)
  g.band(iron,rad,.141,.193,.237,.178,.013,n*2,forward)
  g.band(m.glass,rad,.175,.186,.191,0,.005,n,forward)
  letters(b,'SEAL',[0,1.59,.1045],.078,m.signal)
  for(let i=-3;i<=3;i++)g.box(i<1?m.glow:pewter,[i*.031,1.494,.104],[.019,.034,.008])
  if(fine)for(let j=0;j<10;j++){
    const a=j*Math.PI*.2
    bolt(b,[.213*Math.sin(a),rad[1]+.213*Math.cos(a),.11],.024)
  }
}

function chute(b:Bench){
  const {g,m,fine,tube}=b
  shoe(b,0,-.032,1.082,.773,.134,oxide)
  const x=-.109
  // The sloped collection drawer seals against the intake deck. A
  // distinct pressure line feeds the dust filter in the right cheek.
  cheek(b,aged(m.panel,.587),-.017,.889,[[.088,-.341],[.123,.356],[.397,.358],[.922,.19],[.963,-.349]])
  g.box(iron,[x,.277,.349],[.543,.169,.062],.016)
  capHook(b,[x,.278,.38],.387,.09)
  for(const s of sides){
    web(b,aged(m.trim,.754),-.017+s*.399,.082,.039,[[.173,.35],[.398,.361],[.923,.187]])
    if(fine){
      patch(b,[-.017+s*.4445,.515,-.023],[s,0,0],.397,.473,ash)
      bolt(b,[-.017+s*.398,.25,.3695],.031)
    }
  }
  // The wear plate runs parallel to the sloping chute.
  web(b,aged(oxide,.774),-.017,.679,.029,[[.431,.35],[.859,.215]])
  for(let j=0;j<4;j++){
    const v=.51+j*.077, z=.341-j*.0245
    g.box(tar,[-.03,v,z],[.467,.037,.027],.006)
    web(b,mill,-.03,.475,.013,[[v+.011,z+.007],[v-.009,z+.047]])
  }
  g.box(iron,[x,.82,.237],[.37,.101,.053],.008)
  label(b,[x,.822,.2635],.278,.056,'LOW SUCTION',linen,tar)
  g.box(aged(m.inlay,.741),[x,1.058,-.213],[.679,.331,.314],.021)
  intake(b,x,.984,.05)
  g.box(blueing,[.377,.992,-.028],[.236,.372,.374],.031)
  vent(b,[.379,.998,.159],.187,.297,pewter,7)
  g.pipe(aged(m.trim,.704),[.375,1.161,-.062],[.375,1.437,-.062],.103,12)
  g.pipe(ash,[.375,1.393,-.062],[.375,1.48,-.062],.139,12)
  g.pipe(blueing,[.375,1.469,-.062],[.375,1.501,-.062],.123,12)
  tube(iron,[[.388,1.323,-.062],[.391,1.324,-.325],[-.083,1.253,-.334],[-.079,1.154,-.245]],.038,.083)
  for(const s of sides){
    const cx=x+.299*s
    tube(iron,[[cx,1.104,-.239],[cx,1.379,-.189],[cx,1.428,.221]],.023,.064)
  }
  web(b,mill, x,.774,.033,[[1.356,-.291],[1.436,.271],[1.381,.303]])
  if(fine){
    boltSet(b,[x,.277,.38],.477,.112,.021)
    scuffs(b,[x-.156,.275,.38],X,Z,.281,.013,53)
    label(b,[.253,.247,.358],.13,.093,'H2',linen,tar,true)
  }
}

export function returns(b:Bench){
  if(b.theme==='alpine')sling(b)
  else if(b.theme==='ice')vacuum(b)
  else chute(b)
}
