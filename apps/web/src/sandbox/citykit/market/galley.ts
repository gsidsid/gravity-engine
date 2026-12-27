// Wholesale galley return and refit. Stock is picked by rack rather than
// sold one place setting at a time. A partly packed crate, heated serving
// cassette or paper wrapping rail indicates which way the orders travel.
import { type V, X, Z } from '../../vessel/geometry'
import { type Bench, coal, sides } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, capHook, iron, label, nickel, noise, scuffs, vent } from './fabrication.ts'
import { cutout, harness, haze, linen, mesh, mill, oxide, pewter, runoff, tar, webbing } from './salvage.ts'
import { cheek, flaps, push, shoe } from './machinery.ts'
import { jobs, signCase, sill } from './trade.ts'
import { bone, bowls, celadon, clay, cobalt, cup, firedOrder, glaze, pitcher, umber } from './pottery.ts'
import { cashbox } from './cashbox.ts'
import { strand, cubic } from './tailor.ts'
import { clothRoof } from './architecture.ts'

function busBox(b:Bench,[x,y,z]:V){
  const {g,m,fine}=b
  g.box(aged(mill,.757),[x,y+.035,z],[.849,.071,.506],.011)
  for(const s of sides){
    const d=z+s*.233
    g.box(aged(m.inlay,.719),[x,y+.139,d],[.821,.198,.033],.009)
    g.box(ash,[x,y+.228,d],[.843,.037,.061],.007)
    g.box(aged(m.frame,.841),[x+s*.404,y+.193,z],[.049,.331,.459],.011)
    g.box(iron,[x+s*.399,y+.317,z],[.053,.079,.298],.007)
    for(const t of sides)g.box(aged(iron,.799),[x+s*.382,y+.144,z+t*.229],[.047,.224,.059],.009)
  }
  for(const s of sides)bowls(b,[x+s*.184,y+.069,z],.17,s<0?5:4,s<0?bone:celadon)
  if(fine){
    const d=z+.2495
    label(b,[x-.133,y+.137,d],.273,.084,'MESS',linen,tar,true)
    capHook(b,[x+.176,y+.137,d],.141,.072)
    scuffs(b,[x-.316,y+.234,z+.2635],X,Z,.633,.011,26,oxide,11)
  }
}

function counting(b:Bench){
  const {g,m,n,fine,tube}=b
  // The paired yokes rock about a weighing platform. Load is read from
  // the spring under the hook. A spare cradle has been left on the sled.
  for(const s of sides){
    const x=s*1.139
    shoe(b,x,.037,.269,.851,.139,aged(iron,.733))
    g.box(aged(m.inlay,.742),[x,.474,-.012],[.154,.759,.617],.013)
    g.box(ash,[x,.703,-.013],[.243,.081,.781],.011)
  }
  g.box(mill,[.031,.321,-.026],[2.342,.113,.514],.013)
  busBox(b,[-.423,.377,-.017])
  g.box(aged(m.panel,.679),[.601,.451,.123],[.728,.149,.446],.017)
  sill(b,[0,.945,-.013],2.793,.926,aged(m.inlay,.887))
  const x=-.754
  tube(aged(m.frame,.677),[[x,.763,-.329],[x,2.256,-.328],[x,2.259,.172]],.073,.113)
  g.box(aged(m.trim,.613),[x,2.199,.106],[.513,.344,.281],.053)
  flaps(b,[x-.041,2.227,.246],.099,'36')
  push(b,[x+.143,2.23,.244],.036,m.accent)
  g.pipe(aged(iron,.821),[x,1.817,.05],[x,2.064,.059],.051,n)
  g.box(haze,[x,1.826,.05],[.136,.099,.177],.023)
  for(const s of sides)for(const t of sides){
    const u=x+s*.451,d=.074+t*.281
    g.pipe(pewter,[x+s*.036,1.828,.051+t*.037],[u,1.113,d],.011,8)
    g.pipe(iron,[u,1.102,d],[u,1.167,d],.024,9)
  }
  g.box(aged(m.frame,.824),[x,1.118,.073],[.961,.076,.647],.017)
  busBox(b,[x,1.154,.079])
  cashbox(b,[.991,.945,.184],'64')
  firedOrder(b,[.361,.945,.187],.153,.469,cobalt,2)
  jobs(b,[.739,.945,-.288],1.038,['36','57','62'],.657)
  if(fine){
    for(const s of sides){
      const v=2.172+s*.118
      g.box(mill,[x,v,-.34],[.233,.032,.197],.009)
      boltSet(b,[x,v,-.2415],.123,.011,.01)
    }
    harness(b,[x,2.139,-.338],[.305,1.019,-.297],.447,tar,2,.017)
    g.box(ash,[.586,.461,.332],[.449,.086,.047],.013)
    label(b,[.586,.464,.3555],.34,.053,'ORDERS',linen,tar,true)
  }
}

function heated(b:Bench){
  const {g,m,fine}=b
  shoe(b,0,-.033,2.904,1.376,.158,blueing)
  g.loft(aged(m.panel,.842),[[.112,.381,.639,.071],[.659,.401,.723,.083],[1.791,.397,.646,.09],[1.967,.321,.561,.128]],[.777,0,-.257],[[0,1,0],Z,X])
  // Two issuing cassettes with dish separators. One is fully extended.
  for(let j=0;j<2;j++){
    const v=.643+j*.666,lead=j?.134:.016
    g.box(aged(m.frame,.816),[.782,v,.173],[1.177,.551,.169],.043)
    g.box(aged(m.inlay,.786),[.767,v+.034,.226],[1.096,.387,.119],.029)
    g.box(blackout,[.768,v+.042,.283],[.979,.312,.045],.019)
    g.box(ash,[.76,v-.139,.39+lead],[1.064,.066,.631],.019)
    for(const s of sides){
      const x=.766+s*.441
      g.box(nickel,[x,v-.111,.443+lead],[.047,.082,.529],.011)
      bowls(b,[.767+s*.193,v-.109,.462+lead],.169,4-j,glaze[1+j+s])
    }
    g.box(mill,[.762,v-.181,.693+lead],[1.143,.181,.101],.017)
    capHook(b,[.875,v-.176,.7435+lead],.286,.089)
    label(b,[.387,v-.173,.7435+lead],.247,.074,j?'GALLEY':'MESS',linen,tar,true)
  }
  signCase(b,[.779,1.778,.161],.937,.192,'HOLD',aged(m.inlay,.719),m.signal)
  g.box(aged(m.frame,.819),[-.708,.471,-.067],[1.376,.681,.793],.066)
  sill(b,[-.732,.894,.004],1.441,1.082,aged(m.trim,.838))
  cashbox(b,[-1.072,.894,.208],'14')
  vent(b,[-.998,.442,.33],.636,.356,aged(m.panel,.694),6)
  cutout(b,[-.409,.471,.33],.436,.521,'H2',aged(m.inlay,.693))
  for(const s of sides)for(const t of sides){
    const c:V=[-.396+s*.133,.894,.139+t*.143]
    cup(b,c,.116,.187,s<0?celadon:aged(bone,.91))
  }
  if(fine){
    g.box(ash,[.749,1.147,-.631],[.854,1.27,.213],.039)
    for(let j=0;j<8;j++)g.box(iron,[.733,.741+j*.113,-.735],[.557,.053,.064],.011)
    harness(b,[.197,.38,-.366],[-.821,.547,-.389],.162,tar,2,.017)
    runoff(b,[-.661,.713,.3295],Z,.959,.281,oxide,11,13)
  }
}
const blackout=aged(coal,1.134)

function shade(b:Bench){
  const {g,m,fine,tube}=b
  g.box(mill,[.021,.074,-.093],[2.882,.148,1.019],.021)
  for(const x of [-1.136,-.424,.614,1.241]){
    cheek(b,aged(m.panel,.67),x,.173,[[.121,-.391],[.127,.278],[.807,.247],[.826,-.29]])
  }
  sill(b,[0,.918,-.041],2.784,.941,aged(m.trim,.739))
  g.box(aged(clay,.814),[-.836,.466,.051],[.789,.644,.517],.031)
  g.box(aged(oxide,.78),[.671,.459,.018],[1.211,.639,.538],.023)
  signCase(b,[.655,.461,.299],1.017,.187,'WARE',aged(m.inlay,.697),linen)
  cashbox(b,[-.955,.918,.162],'38')
  busBox(b,[-.066,.918,.077])
  for(const s of sides){
    const x=.833+s*.209
    pitcher(b,[x,.918,.113],.166,.479,s<0?umber:celadon,s<0)
  }
  // Cargo cloth is carried over the two uprights. Bowed hems reveal
  // the hand tie on one side and the hook hanging loose at the other.
  for(const s of sides){
    const x=.276+s*.998
    g.pipe(aged(m.frame,.714),[x,.792,-.329],[x,2.179,-.324],.039,b.n)
    g.pipe(aged(m.trim,.688),[x,2.153,-.337],[x,2.037,.521],.034,b.n)
    tube(aged(iron,.778),[[x,1.776,-.348],[x,1.972,.292],[x,2.084,.291]],.017,.044)
  }
  clothRoof(b,(u,t)=>[.277+(u-.5)*(2.108+.111*t),2.153-.121*t-.113*Math.sin(Math.PI*u)-.049*Math.sin(Math.PI*t),-.336+.913*t],webbing,aged(linen,.614),pewter,12)
  g.box(aged(m.inlay,.696),[.28,1.449,-.277],[2.118,.056,.462],.011)
  for(let i=0;i<6;i++)cup(b,[-.478+i*.302,1.476,-.188+.027*noise(i+3)],.112,.194,glaze[(i*3)%5])
  if(fine){
    mesh(b,[1.327,1.279,-.174],X,.478,.741,.116)
    g.box(ash,[1.304,1.329,-.292],[.078,.864,.074],.009)
    strand(b,aged(m.trim,.641),cubic([1.365,2.021,.559],[1.418,1.902,.38],[1.262,1.681,.347],[1.263,2.042,.426],17),.009,7)
    for(let i=0;i<4;i++){
      const x=-1.088+i*.183
      g.box(aged(linen,.93),[x,.199,.297],[.083,.033,.063],.006)
      bolt(b,[x,.199,.3285],.016)
    }
    g.pipe(iron,[-.735,1.766,-.33],[1.304,1.773,-.332],.029,9)
    for(const i of [0,1,3]){
      const x=-.497+i*.41
      const stock=i===1?aged(linen,.783):linen
      g.box(stock,[x,1.697,-.307],[.127,.158,.009])
      g.box(iron,[x,1.766,-.304],[.062,.059,.026],.006)
      label(b,[x,1.688,-.3025],.09,.077,''+(12+i),stock,tar,true)
    }
    label(b,[-.848,.459,.3095],.491,.137,'ORDER',linen,tar,true)
  }
}

export function wares(b:Bench){
  if(b.theme==='alpine')counting(b)
  else if(b.theme==='ice')heated(b)
  else shade(b)
}
