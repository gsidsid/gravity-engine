import { type V, Z } from '../../../vessel/geometry'
import { type Car, sides, seal, steel, iron } from '../../../urban/fleet/schedule'
import { end, flank, pin, top, vent } from '../heavy/form'
import { roll } from '../motor/pressingDie'
import { chalk, coal, dish, edge, garnet, glass, hinge, insertMetal, latch, scrub, signal, stove, type } from './shop'
import { sash } from './sash'

// Parcel body with a full-height nearside slider and a 60/40 split
// delivery gate. Continuous van roof, short cab and separate tumblehome
// leave space for the guide rail above the curbside opening.
function bin(b:Car){
  const {t,mid,fine}=b
  roll(b,b.ink,[
    [-1.926,.846,.564,.104,0,1.573],
    [-1.875,.897,.633,.098,0,1.582],
    [-1.748,.916,.652,.124,0,1.573],
    [.186,.916,.652,.124,0,1.573],
    [.302,.891,.611,.119,.019,1.56],
  ])
  for(const s of sides){
    t.box(iron,[s*.291,.89,-.747],[.186,.17,2.102],mid?.024:0)
    edge(b,[s*.94,1.017,-.771],flank(s),coal,2.207,.121,.105,.038)
    // Between the arches a roll-out kick step doubles as a guard for
    // the low-voltage tray. Both ends clear the swept front tyre.
    t.box(coal,[s*.599,.665,-.036],[.583,.646,1.137],mid?.058:0)
    const f=flank(s)
    dish(b,[s*.919,.686,-.03],f,b.ink,1.118,.527,.103,.041,stove,.014)
    edge(b,[s*.97,.418,-.051],f,iron,1.158,.108,.176,.032)
    if(mid){
      if(s>0){
        edge(b,[.981,.444,-.047],f,insertMetal,1.043,.038,.096,.011)
        for(let j=-3;j<=3;j++)t.box(seal,[.947,.465,j*.134-.062],[.092,.011,.071])
        scrub(b,[.981,.441,-.047],f,.93,.029,672)
        // Isolate the traction battery at the step without sliding
        // the cargo leaf back. Its locks sit under a separate drip.
        dish(b,[.936,.708,-.115],f,iron,.63,.29,.057,.032,b.ink,.021)
        edge(b,[.947,.718,.29],f,stove,.136,.28,.064,.024)
        t.pipe(steel,[.938,.772,.29],[.957,.772,.29],.05,12)
        t.pipe(signal,[.953,.772,.29],[.968,.772,.29],.034,10)
        for(const q of sides)edge(b,[.962,.638,.29+.029*q],f,seal,.029,.052,.031,.008)
        if(fine){
          for(const q of sides)for(const v of sides)pin(b,[.915,.708+.078*q,-.115+.226*v],f,.013)
          edge(b,[.927,.711,-.115],f,coal,.262,.098,.035,.011)
          type(b,[.927,.711,-.115],f,'LOCK',.207,.063)
        }
      }else{
        vent(b,[-.941,.699,-.204],f,.596,.302,6,coal)
        latch(b,[-.934,.733,.301],f,.211)
      }
    }
  }
  // The fixed quarter carries the rearmost roller and a flush skid.
  const side=flank(1)
  dish(b,[.952,1.603,-1.492],side,b.ink,.664,.939,.074,.038,b.accent,.019)
  edge(b,[.949,1.59,-.458],side,seal,1.391,1.094,.086,.071)
  dish(b,[.967,1.595,-.458],side,b.ink,1.357,1.056,.047,.044,b.ink,.013)
  dish(b,[.984,1.817,-.461],side,b.livery,1.111,.422,.069,.032,chalk,.012)
  type(b,[.972,1.82,-.461],side,'POST',.749,.207,coal)
  if(mid){
    latch(b,[.975,1.383,.035],side)
    vent(b,[.956,1.813,-1.498],side,.496,.256,b.theme==='badlands'?8:4,stove)
    edge(b,[.959,1.451,-1.497],side,coal,.39,.146,.047,.021)
    type(b,[.959,1.451,-1.497],side,'MAIL',.286,.081)
    // Exposed top and waist tracks terminate in a cushioned stop.
    for(const [h,z,w] of [[2.112,-.749,2.12],[1.254,-1.387,.922],[1.079,-.749,2.072]]){
      const x=h>2?.956:.984
      edge(b,[x,h,z],side,iron,w,.051,.099,.018)
      edge(b,[x+.008,h+.003,z-.014],side,steel,w-.059,.019,.022,.008)
      t.box(seal,[x-.011,h,z-.5*w+.023],[.056,.075,.053],.009)
    }
    edge(b,[1.011,1.25,-1.057],side,stove,.211,.103,.069,.029)
    if(fine){
      for(const z of [-1.112,-1.009])pin(b,[1.011,1.249,z],side,.018)
      edge(b,[.965,1.337,-.321],side,stove,.273,.069,.017,.012)
      type(b,[.965,1.337,-.321],side,'PUSH',.189,.038)
      scrub(b,[.992,1.082,-.479],side,.994,.006,41)
    }
  }
  // Left wall uses deep-drawn ribs instead of a second sliding door.
  const fixed=flank(-1)
  dish(b,[-.946,1.582,-.757],fixed,b.ink,2.124,.999,.093,.048,b.livery,.02)
  if(mid){
    for(let i=0;i<3;i++){
      const z=-1.512+i*.18
      edge(b,[-.946,1.571,z],fixed,b.ink,.107,.745,.037,.051)
    }
    edge(b,[-.958,1.765,-.319],fixed,coal,1.127,.412,.042,.024)
    type(b,[-.958,1.772,-.319],fixed,'POST',.715,.194)
    // The exterior transfer slot is sealed shut in traffic. The
    // bright lower return is worn by mail trays coming off the cart.
    dish(b,[-.963,1.439,-.334],fixed,stove,.937,.147,.064,.019,seal,.013)
    edge(b,[-.972,1.448,-.334],fixed,insertMetal,.849,.08,.031,.017)
    scrub(b,[-.972,1.422,-.334],fixed,.742,.011,97)
    if(fine){
      edge(b,[-.932,1.242,-.314],fixed,stove,1.1,.088,.013,.017)
      type(b,[-.932,1.242,-.314],fixed,'DISTRICT MAIL',.749,.062)
    }
  }
}

function gate(b:Car){
  const {t,fine,mid}=b
  const aft=end(-1)
  edge(b,[0,1.599,-1.945],aft,seal,1.648,1.158,.19,.086)
  for(const [x,w] of [[-.324,.956],[.484,.623]]){
    edge(b,[x,1.589,-1.962],aft,b.ink,w,1.117,.062,.057)
    dish(b,[x,1.808,-1.986],aft,iron,w-.11,.522,.049,.047,glass,.022)
    if(mid){
      for(const y of [1.662,1.817,1.971])
        t.box(stove,[x,y,-1.984],[w-.143,.018,.022],.003)
      for(const y of [1.207,1.957])hinge(b,[Math.sign(x)*.793,y,-1.991],aft)
      if(x>0){
        edge(b,[x,1.319,-1.978],aft,coal,w-.163,.168,.031,.018)
        type(b,[x,1.319,-1.978],aft,'MAIL',.309,.086)
      }else{
        latch(b,[-.011,1.298,-1.993],aft)
        if(fine)for(const u of [-.554,-.46,-.386]){
          t.box(b.livery,[u,1.193,-1.97],[.048,.115,.021],.005)
        }
      }
    }
  }
  edge(b,[0,1.01,-2.024],aft,iron,1.457,.079,.194,.023)
  if(mid){
    edge(b,[0,1.026,-2.036],aft,insertMetal,1.281,.031,.045,.008)
    scrub(b,[0,1.027,-2.036],aft,1.229,.025,129)
    for(const s of sides){
      const x=.847*s
      t.box(coal,[x,1.57,-1.929],[.08,.481,.136],.017)
      t.box(garnet,[x,1.618,-2.004],[.054,.317,.042],.011)
      t.box(signal,[x,1.402,-2.002],[.057,.068,.047],.009)
    }
    edge(b,[0,2.173,-1.949],aft,coal,.415,.081,.17,.026)
    edge(b,[0,2.168,-1.968],aft,garnet,.338,.03,.042,.01)
  }
}

function forward(b:Car){
  const {t,mid,fine}=b
  // Raised wheel arches under a short single-piece windscreen.
  roll(b,b.ink,[[.221,.904,.12,.062,.023,1.034],[1.551,.896,.114,.057,.023,1.037],
    [1.837,.836,.106,.061,.023,1.041],[1.976,.713,.07,.044,.009,.985]],true)
  const lo=(s:number,z:number):V=>[.023+s*.881,1.142,z]
  const hi=(s:number,z:number):V=>[.023+s*.845,2.001,z]
  const upper=(s:number):V=>[.023+s*.736,2.001,1.699]
  const toe=(s:number):V=>[.023+s*.768,1.142,1.872]
  sash(b,[upper(-1),upper(1),toe(1),toe(-1)],Z,false,true)
  edge(b,[.023,2.084,1.679],end(1),coal,1.571,.194,.267,.049)
  for(const s of sides){
    const n:V=[s,0,0]
    t.face([hi(s,1.587),upper(s),toe(s),lo(s,1.753)],b.ink,[s,0,1])
    sash(b,[hi(s,.291),hi(s,1.232),lo(s,1.218),lo(s,.259)],n)
    sash(b,[hi(s,1.232),hi(s,1.587),lo(s,1.753),lo(s,1.218)],n)
    const x=.023+s*.885
    t.box(b.ink,[.023+s*.774,2.061,.914],[.169,.153,1.452],mid?.038:0)
    if(!mid)continue
    t.beam(coal,lo(s,.257),hi(s,.291),.073,.059)
    t.beam(iron,lo(s,1.753),hi(s,1.587),.03,.026)
    edge(b,[x+.014*s,1.117,1.009],flank(s),b.accent,1.44,.072,.101,.023)
    latch(b,[x+.024*s,1.058,.491],flank(s),.204)
    t.beam(iron,[x-s*.095,1.298,1.517],[x+s*.071,1.311,1.548],.049,.058)
    edge(b,[x+s*.069,1.383,1.592],end(1),b.ink,.154,.249,.096,.048)
    if(fine)edge(b,[x+s*.067,1.39,1.487],end(-1),glass,.132,.201,.031,.04)
  }
  roll(b,b.ink,[
    [-1.92,.755,.066,.056,0,2.16],[-1.816,.873,.102,.098,0,2.218],
    [-1.48,.926,.12,.11,0,2.222],[.586,.917,.173,.143,.01,2.167],
    [1.409,.882,.151,.116,.023,2.122],[1.727,.806,.062,.06,.023,2.051],
  ])
  if(!mid)return
  for(const s of sides){
    t.beam(coal,[s*.907,2.136,-1.767],[s*.906,2.112,1.293],.056,.043)
    for(const q of [.192,.459]){
      t.beam(b.ink,[s*q,2.324,-1.546],[s*q,2.298,.188],.057,.038,.012)
    }
  }
  vent(b,[.023,1.034,1.995],end(1),.676,.094,3,coal)
  dish(b,[0,2.356,-.91],top,iron,.661,.756,.109,.041,stove,.018)
  if(b.theme==='badlands')vent(b,[0,2.351,-.927],top,.54,.633,8,coal)
  else {
    edge(b,[0,2.362,-.921],top,b.livery,.551,.659,.058,.084)
    if(fine)for(const s of sides){
      t.pipe(steel,[-.115,2.358,-.925+.329*s],[.115,2.358,-.925+.329*s],.014,10)
      for(const q of sides)pin(b,[s*.208,2.362,-.921+.224*q],top,.013)
    }
  }
}

export function parcel(b:Car){
  bin(b)
  gate(b)
  forward(b)
}
