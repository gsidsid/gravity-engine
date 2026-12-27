import { X, Z, tau, type V } from '../../vessel/geometry'
import { type Bench, coal, forward, sides, steel, tin, reed } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, buff, capHook, caution, cinch, iron, label, nickel, rust, scuffs, vent } from './fabrication.ts'
import { encoder, jack, reel, scope } from './radio.ts'
import { strand, cubic } from './tailor.ts'
import { letters } from './signs.ts'
import { mill, oxide, pewter, runoff, scale, tar, webbing } from './salvage.ts'
import { orderRail } from './orders.ts'

// Field cable shop. The payoff drum, ceramic fairleads, powered pinch
// rolls and cutting bench all share the same cable height at the jaws.
const feed=1.319
function drum(b:Bench){
  const {g,m,n,fine}=b
  const x=-1.441,y=.941,z=.724,c:V=[x,y,z]
  for(const s of sides){
    const d=z+s*.439
    g.box(ash,[x,.176,d],[1.541,.151,.171],.023)
    for(const t of sides){
      g.beam(m.frame,[x+t*.673,.216,d],[x+t*.071,y,d],.084,.112,.009)
      g.box(iron,[x+t*.666,.224,d],[.216,.116,.208],.012)
      bolt(b,[x+t*.666,.222,d+.104],.039)
    }
    g.box(m.inlay,[x,y,d],[.37,.249,.211],.038)
    g.band(iron,c,s*.292-.034,s*.292+.034,.703,.608,.011,n*2,forward)
    g.band(rust,c,s*.287-.028,s*.287+.028,.602,.533,.008,n*2,forward)
    for(let j=0;j<8;j++){
      const a=tau*(j+.196)/8
      const p=(r:number):V=>[x+r*Math.sin(a),y+r*Math.cos(a),z+s*.291]
      g.beam(j%2?pewter:mill,p(.111),p(.651),.058,.063,.007)
      if(fine&&s>0){
        const [u,v]=p(.634)
        bolt(b,[u,v,z+.321],.031)
      }
    }
    g.band(m.trim,c,s*.297-.043,s*.297+.044,.189,0,.012,n,forward)
  }
  g.band(blueing,c,-.556,.627,.097,0,.018,n,forward)
  g.band(cinch,c,-.282,.282,.526,.093,.009,n*2,forward)
  const turns=fine?18:9
  for(let j=0;j<turns;j++){
    const d=.509*((j+.5)/turns-.5)
    g.band(j%7===4?oxide:aged(webbing,.846+.142*Math.sin(j*7.331)),c,d-.214/turns,d+.214/turns,.547,.511,.003,n*2,forward)
  }
  g.band(brass,c,.59,.646,.077,0,.011,n,forward)
  g.beam(rust,[x,y,z+.637],[x-.237,y+.192,z+.637],.061,.052,.009)
  g.pipe(reed,[x-.237,y+.192,z+.613],[x-.237,y+.192,z+.807],.034,n)
  bolt(b,[x-.237,y+.192,z+.807],.022)
  // Coil leaves the crown then wraps over the last guide up to the nip.
  const wire=cubic([x,1.474,z],[x+.67,1.509,z],[-.552,feed,z],[-.298,feed,z],fine?21:9)
  strand(b,webbing,wire,.023,9)
  g.pipe(webbing,[-.303,feed,z],[1.152,feed,z],.023,n)
  g.pipe(caution,[-.192,feed,z],[-.091,feed,z],.026,9)
  g.box(mill,[x,.331,1.165],[.691,.214,.112],.021)
  label(b,[x,.33,1.221],.587,.11,'COAX 50',buff,tar,true)
}

function crimper(b:Bench){
  const {g,m,n,tube,fine}=b
  g.box(aged(blueing,.79),[.901,.578,.548],[.961,.946,.786],.042)
  g.box(steel,[.524,1.026,.603],[1.827,.099,.821],.017)
  g.box(mill,[.898,.58,.944],[.858,.754,.063],.014)
  vent(b,[.882,.438,.974],.681,.283,iron,6)
  for(const s of sides){
    jack(b,[.903+s*.168,.766,.975],.068,s>0?m.accent:coal)
    boltSet(b,[.891+s*.247,.59,.9755],.263,.638,.021)
  }
  for(const x of [-.264,.086]){
    g.box(m.inlay,[x,1.243,.618],[.087,.382,.094],.023)
    for(const s of sides){
      const c:V=[x,feed+s*.082,.723]
      g.band(tin,c,-.153,.073,.068,0,.007,n,forward)
      g.band(ash,c,.045,.094,.081,0,.01,n,forward)
      bolt(b,[x,c[1],.817],.029)
    }
  }
  // The lever operates a replaceable split die via a short eccentric.
  // Full-height cheek plates carry the load into the bench.
  for(const s of sides){
    const u=.703+s*.258
    g.box(m.panel,[u,1.438,.511],[.148,.761,.279],.028)
    g.pipe(steel,[u,1.075,.758],[u,1.791,.758],.033,n)
    g.box(iron,[u,1.729,.714],[.17,.154,.432],.029)
    bolt(b,[u,1.733,.93],.039)
    g.box(ash,[u,1.141,.73],[.193,.169,.253],.016)
  }
  g.box(blueing,[.701,1.715,.659],[.621,.179,.357],.019)
  g.pipe(iron,[.703,1.495,.716],[.703,1.714,.716],.089,n)
  g.box(m.accent,[.701,1.46,.737],[.607,.097,.187],.018)
  g.box(nickel,[.704,1.385,.719],[.189,.079,.161],.009)
  g.box(steel,[.704,1.181,.741],[.264,.219,.191],.009)
  g.pipe(iron,[.706,1.714,.785],[.706,1.714,.991],.102,n)
  g.beam(blueing,[.709,1.714,.953],[1.229,2.061,.953],.058,.041,.011)
  g.pipe(reed,[1.137,1.999,.953],[1.321,2.122,.953],.034,n)
  bolt(b,[.706,1.714,.991],.038)
  g.pipe(brass,[1.012,feed,.724],[1.121,feed,.724],.037,n)
  g.pipe(tin,[1.118,feed,.724],[1.213,feed,.724],.012,n)
  // Shallow pull-out bin for finished harnesses. The return socket on
  // the upper lip stays accessible below the moving cable.
  for(const s of sides){
    const x=-.318+s*.312
    g.beam(iron,[x,.153,1.178],[x,.725,1.178],.065,.071,.008)
    g.box(ash,[x,.141,1.173],[.162,.083,.209],.017)
    g.beam(nickel,[x,.369,1.177],[x,.694,1.408],.033,.047)
    g.box(mill,[x,.759,1.209],[.044,.18,.571],.008)
  }
  g.box(aged(iron,1.117),[-.318,.728,1.234],[.643,.092,.536],.011)
  g.box(m.inlay,[-.318,.746,1.497],[.679,.166,.052],.014)
  capHook(b,[-.318,.753,1.518],.359,.083)
  for(let j=0;j<3;j++){
    const x=-.517+j*.195
    tube(j===1?webbing:coal,[[x-.053,.792,1.281],[x-.053,.792,1.024],[x+.053,.792,1.024],[x+.053,.792,1.281]],.019,.046)
    for(const s of sides)g.pipe(j?steel:brass,[x+s*.053,.792,1.269],[x+s*.053,.792,1.339],.024,8)
  }
  if(fine){
    runoff(b,[.901,.862,.9755],Z,.772,.439,oxide,47,19)
    scuffs(b,[-.341,1.006,1.0135],X,Z,1.66,.012,34,scale,14)
    label(b,[.694,1.456,.8305],.302,.061,'DIE 4',buff,tar,true)
  }
}

export function coaxWorks(b:Bench){
  drum(b)
  crimper(b)
  const {g,m,fine}=b
  // Solar cells are already under the right jamb. The analyzer shares
  // their rack but stays inboard of the brush guard.
  g.box(iron,[1.867,.57,.527],[.687,.94,.872],.021)
  g.box(m.frame,[1.869,1.566,.531],[.82,1.164,.792],.03)
  g.box(m.trim,[1.869,1.003,.554],[.943,.108,.841],.013)
  scope(b,[1.869,1.79,.938],.791,.489,'VSWR')
  encoder(b,[1.733,1.283,.924],.119,.567)
  jack(b,[2.043,1.284,.924],.053,m.accent)
  label(b,[1.935,1.108,.927],.369,.066,'LINE TEST',buff,ash)
  strand(b,coal,cubic([2.043,1.284,.949],[2.114,.914,1.334],[1.275,1.159,1.604],[1.071,.766,.986],fine?24:11),.015,8)
  // Rack of replacement spools on the dry rear wall.
  g.box(mill,[-1.102,1.826,-1.604],[2.201,.964,.211],.029)
  for(let j=0;j<3;j++)reel(b,-1.776+.671*j,1.867,-1.427,.282,[webbing,coal,rust][j])
  g.box(tar,[-1.104,1.492,-1.447],[1.964,.221,.15],.017)
  letters(b,'STOCK',[-1.101,1.494,-1.368],.123,buff)
  orderRail(b,[-.542,2.14,.273],.917,['23','51','86'])
}
