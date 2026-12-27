// A claim stand for numbered equipment keys. The rings hang from the
// spindles. Holders 2 and 4 on the return side are intentionally empty.
import { type V, type Coating, X, Z, tau } from '../../vessel/geometry'
import { type Bench, sides, upright, forward, web, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { harness, haze, linen, mill, oxide, patch, pewter, runoff, scale, tar } from './salvage.ts'
import { arch } from './architecture.ts'
import { flaps, push, shoe } from './machinery.ts'
import { letters } from './signs.ts'

function ring(b:Bench,[x,y,z]:V,text:string,tag:Coating){
  const {g,n,fine}=b
  g.pipe(iron,[x,y,z-.011],[x,y,z+.083],.014,9)
  g.pipe(nickel,[x,y,z+.078],[x,y,z+.095],.018,10)
  if(!text)return
  g.band(brass,[x,y-.041,z+.051],-.004,.005,.039,.031,.001,n,forward)
  plate(b,[x+.02,y-.106,z+.043],.079,.081,.013,tag,.013)
  letters(b,text,[x+.02,y-.106,z+.051],.042,linen)
  g.band(pewter,[x-.012,y-.074,z+.056],-.003,.006,.024,.011,.001,n,forward)
  g.box(pewter,[x-.012,y-.134,z+.058],[.014,.102,.009])
  g.box(pewter,[x-.002,y-.176,z+.058],[.031,.017,.011])
  if(fine){
    bolt(b,[x+.019,y-.079,z+.0495],.009)
    g.box(ash,[x-.01,y-.137,z+.063],[.004,.077,.003])
  }
}

function bells(b:Bench){
  const {g,m,n,fine}=b
  shoe(b,0,-.063,.957,.671,.128,aged(m.frame,.758))
  // A heavy steel horse and ratcheted return bar, with separate
  // hanging keys for short and long loans.
  for(const s of sides){
    const x=s*.339
    g.pipe(aged(m.frame,.772),[x,.077,-.069],[x,1.827,-.069],.063,n)
    for(const y of [.16,.728,1.677])g.pipe(pewter,[x,y-.048,-.069],[x,y+.034,-.069],.079,n)
    g.beam(aged(iron,.754),[x,.137,.198],[x,.641,-.067],.052,.071,.011)
  }
  g.box(aged(m.inlay,.613),[0,1.316,-.072],[.928,1.248,.16],.013)
  for(let j=0;j<3;j++){
    const y=.963+j*.269
    g.box(aged(m.panel,.738),[0,y,.022],[.897,.246,.077],.012)
    g.box(aged(m.trim,.831),[0,y+.076,.062],[.856,.067,.034],.005)
    for(let i=0;i<4;i++){
      const u=(i-1.5)*.156-.126
      const t=String(i+4*j+1).padStart(2,'0')
      ring(b,[u,y+.081,.079],i===3&&j!==0?'':t,j===1?mill:oxide)
      if(fine)label(b,[u,y+.071,.079],.119,.053,t,ash,linen,true)
    }
  }
  plate(b,[0,1.77,.026],.862,.213,.119,mill,.019)
  letters(b,'KEYS',[-.212,1.772,.087],.087,aged(linen,1.174))
  flaps(b,[.17,1.775,.0855],.102,'02')
  web(b,aged(m.panel,.611),0,1.013,.033,[[1.871,-.243],[1.943,.184],[1.899,.349]])
  g.box(aged(m.frame,.671),[0,.684,.039],[.832,.272,.361],.023)
  g.box(ash,[0,.778,.201],[.894,.091,.283],.016)
  g.box(pewter,[0,.813,.237],[.873,.047,.251],.012)
  g.box(coal,[.006,.661,.224],[.516,.119,.047],.011)
  label(b,[0,.666,.2475],.36,.068,'RETURN',linen,tar,true)
  g.box(aged(m.frame,.73),[.325,1.24,.14],[.222,.797,.203],.023)
  plate(b,[.324,1.306,.24],.182,.564,.026,iron,.024)
  g.box(coal,[.321,1.458,.251],[.127,.133,.028],.009)
  g.box(m.signal,[.321,1.492,.267],[.079,.014,.009])
  g.box(nickel,[.322,1.447,.264],[.104,.027,.017],.006)
  push(b,[.322,1.174,.253],.052,aged(brass,.766))
  label(b,[.322,1.321,.253],.144,.058,'TAP',linen,tar)
  boltSet(b,[.324,1.306,.253],.128,.518,.013)
  if(fine){
    harness(b,[-.353,.643,-.091],[.323,.614,-.092],.183,tar,3,.012)
    patch(b,[0,1.324,-.152],[0,0,-1],.729,.597,ash)
    scuffs(b,[-.393,.813,.3625],X,Z,.757,.017,41,nickel,11)
  }
}

function keeper(b:Bench){
  const {g,m,n,fine}=b
  shoe(b,0,-.074,.8,.719,.179,mill)
  g.loft(aged(m.inlay,.843),[
    [.143,.272,.342,.077,-.071],[.265,.291,.358,.081,-.073],[.526,.237,.136,.051,-.126],[.983,.191,.139,.061,-.173],
  ],undefined,upright)
  g.box(iron,[0,.671,.084],[.243,.263,.109],.029)
  vent(b,[0,.672,.1385],.188,.166,pewter,4)
  // Recovery grippers seat into two interlocking fork housings.
  for(const s of sides){
    const x=s*.237,y=s<0?1.258:1.487
    g.box(m.frame,[x,y,-.16],[.437,.912,.407],.061)
    g.box(aged(m.panel,s<0?.89:.733),[x,y,.011],[.468,.856,.374],.067)
    for(let i=0;i<3;i++){
      const u=y+(i-1)*.231,c:V=[x-.057,u,.194]
      g.band(blueing,c,-.023,.041,.111,0,.009,n,forward)
      g.band(aged(m.trim,.789),c,.031,.061,.098,.071,.004,n,forward)
      g.band(tar,c,.036,.049,.077,0,.004,n,forward)
      if(i!==1||s>0){
        g.band(iron,c,.043,.124,.057,0,.006,n,forward)
        g.box(aged(m.inlay,.812),[c[0],u,.307],[.061,.151,.067],.013)
        bolt(b,[c[0],u,.3405],.032)
      }
      const id=String((s>0?4:1)+i)
      label(b,[x+.109,u,.198],.087,.086,id,tar,linen)
      g.box(i===1&&s<0?m.glow:m.signal,[x+.101,u-.074,.198],[.061,.013,.008])
    }
    g.beam(aged(iron,.766),[.109*s,.64,-.135],[x,y-.318,-.117],.119,.136,.014)
    if(fine)patch(b,[.471*s,y,-.021],[s,0,0],.269,.466,aged(m.inlay,.617))
  }
  g.box(mill,[0,.921,-.087],[.498,.214,.539],.023)
  g.box(blueing,[-.223,1.816,-.074],[.383,.211,.289],.036)
  g.box(m.glass,[-.223,1.822,.071],[.319,.137,.037],.007)
  letters(b,'HOLD',[-.226,1.819,.091],.068,m.signal)
}

function drum(b:Bench){
  const {g,n,m,fine}=b
  shoe(b,0,-.086,.893,.792,.139,oxide)
  g.box(aged(m.panel,.57),[0,.326,-.094],[.69,.436,.506],.023)
  g.pipe(iron,[0,.358,-.151],[0,1.347,-.122],.108,n)
  arch(b,m.frame,[[-.223,.359],[-.211,.92],[0,1.173],[.216,.914],[.221,.341]],-.137,.079,.141)
  const axis:V=[0,1.293,-.176]
  g.band(aged(m.frame,.661),axis,-.128,.096,.519,0,.021,n*2,forward)
  g.band(aged(m.trim,.808),axis,.072,.141,.521,.458,.009,n*2,forward)
  g.band(aged(m.inlay,.731),axis,.066,.126,.441,0,.013,n*2,forward)
  g.band(mill,axis,.111,.241,.197,0,.012,n,forward)
  g.band(aged(m.panel,.752),axis,.233,.311,.151,0,.009,n,forward)
  for(let i=0;i<8;i++){
    const a=i*tau/8
    const x=Math.sin(a)*.385,y=axis[1]+Math.cos(a)*.385
    const u=String(i+1)
    g.pipe(ash,[x,y,-.08],[x,y,.005],.061,n)
    ring(b,[x,y,.004],i===1||i===3?'':u,mill)
    if(fine)bolt(b,[Math.sin(a)*.489,axis[1]+Math.cos(a)*.489,-.035],.028)
  }
  // A segmented grit shield covers the exposed teeth and carries
  // two body clamps without obstructing the loaded hook positions.
  const guard=Array.from({length:10},(_,j):[number,number]=>{
    const a=(j/9-.5)*3.28
    return [.548*Math.sin(a),1.293+.548*Math.cos(a)]
  })
  arch(b,aged(m.frame,.744),guard,-.076,.086,.544)
  arch(b,aged(m.trim,.719),guard.slice(1,-1),.19,.065,.036)
  for(const s of sides){
    g.box(oxide,[.52*s,1.437,-.043],[.133,.187,.551],.014)
    bolt(b,[.52*s,1.434,.2325],.038)
  }
  g.box(iron,[0,1.289,.13],[.173,.105,.04],.017)
  letters(b,'KIT',[0,1.295,.1514],.051,linen)
  g.beam(pewter,[.056,1.271,.123],[.207,1.135,.142],.043,.037)
  g.pipe(aged(scale,.691),[.205,1.137,.122],[.205,1.133,.282],.032,n)
  plate(b,[0,.345,.16],.494,.253,.047,aged(haze,.787),.017)
  flaps(b,[0,.355,.1835],.113,'206')
  if(fine){
    boltSet(b,[0,.345,.1835],.443,.181,.021)
    runoff(b,[0,.221,.159],Z,.357,.079,aged(m.panel,.434),39,14)
    patch(b,[0,1.297,-.304],[0,0,-1],.527,.337,iron)
  }
}

export function claim(b:Bench){
  if(b.theme==='alpine')bells(b)
  else if(b.theme==='ice')keeper(b)
  else drum(b)
}
