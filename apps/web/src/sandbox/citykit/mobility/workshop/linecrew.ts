import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, iron, seal, steel, sides } from '../../../urban/fleet/schedule'
import { driver } from '../heavy/cab'
import { winding, guides, insulation, collector } from './lineGear'
import { end, flank, pin, top, vent } from '../heavy/form'
import { roll } from '../motor/pressingDie'
import { chalk, coal, dish, edge, hinge, insertMetal, latch, nickel, scrub, signal, stove, type } from './shop'

const jacket=metal.cord(0x292a29),brass=metal.turned(0x936543)
// HV cable drum. The cable bears on a steel barrel. Open cheeks, hub
// keyways, twin arm supports and jacking legs let a crew remove the
// entire reel without dismantling the powered fairlead over the tail.
function drum(b:Car){
  const {t,mid,fine,theme}=b
  const z=-1.926,y=1.55
  const steps=fine?40:mid?22:12
  const barrel:V=[0,y,z]
  const colour=theme==='ice'?chalk:theme==='badlands'?stove:signal
  t.pipe(iron,[-.761,y,z],[.761,y,z],.202,steps)
  winding(b)
  for(const s of sides){
    const f=flank(s),x=.792*s
    t.turn(b.ink,barrel,[[.625,.391],[.625,.484],[.646,.512],[.698,.512],
      [.716,.494],[.716,.451],[.682,.434],[.682,.391],[.625,.391]],steps,f)
    t.turn(colour,barrel,[[.707,.466],[.707,.489],[.72,.489],[.72,.466],[.707,.466]],steps,f)
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3
      const p=(h:number,r:number):V=>[s*h,y+r*Math.cos(a),z+r*Math.sin(a)]
      t.beam(b.ink,p(.697,.112),p(.665,.446),.078,.063,mid?.012:0)
      if(fine){
        t.beam(stove,p(.726,.147),p(.691,.429),.041,.019)
        pin(b,p(.72,.466),f,.015)
      }
    }
    // Service yoke with a split bronze bearing, supported at two feet.
    t.box(coal,[x,1.089,z],[.193,.126,1.603],mid?.019:0)
    for(const j of sides){
      t.beam(steel,[x,1.084,z+j*.626],[x,y,z],.138,j<0?.14:.126,mid?.019:0)
      t.box(stove,[x,1.142,z+j*.593],[.202,.102,.189],mid?.014:0)
      if(fine)pin(b,[x+s*.101,1.154,z+j*.613],f,.021)
    }
    t.pipe(iron,[s*.659,y,z],[s*.919,y,z],.148,steps)
    t.pipe(brass,[s*.905,y,z],[s*.952,y,z],.101,mid?18:8)
    if(!mid)continue
    t.pipe(stove,[s*.937,y,z],[s*.976,y,z],.069,12)
    pin(b,[s*.976,y,z],f,.042)
    for(let j=0;j<4;j++){
      const a=(j+.5)*Math.PI*.5
      pin(b,[s*.919,y+.121*Math.cos(a),z+.121*Math.sin(a)],f,.014)
    }
    if(s<0){
      t.box(iron,[x,1.371,z-.221],[.219,.221,.283],.034)
      t.pipe(stove,[-.881,1.389,z-.249],[-.999,1.389,z-.249],.09,fine?20:12)
      t.pipe(steel,[-.982,1.389,z-.249],[-1.071,1.389,z-.249],.073,12)
      if(fine)for(const k of [-.083,.065])
        t.pipe(seal,[-.808,1.392,z-.26+k],[-.779,1.155,z-.414+k],.021,8)
    }
  }
}

function fairlead(b:Car){
  const {t,mid,fine}=b
  const f=end(-1)
  const z=-2.777
  t.box(stove,[0,1.123,z],[1.934,.157,.259],mid?.024:0)
  for(const s of sides){
    const x=s*.541
    t.box(iron,[x,1.42,z],[.097,.583,.243],mid?.016:0)
    t.box(b.ink,[x,1.689,z],[.212,.128,.299],mid?.024:0)
    t.pipe(steel,[x,1.182,z-.068],[x,1.652,z-.068],.077,mid?18:8)
    t.pipe(iron,[x,1.581,z],[x,1.226,z],.044,8)
    t.beam(stove,[x,1.218,z],[x,1.104,z+.294],.097,.101)
    if(mid){
      for(const h of [1.248,1.595])
        t.pipe(brass,[x,h-.012,z-.068],[x,h+.012,z-.068],.083,fine?18:10)
      pin(b,[x,1.753,z-.066],top,.041)
      edge(b,[.796*s,1.133,z-.143],f,signal,.212,.067,.035,.015)
    }
  }
  for(const h of [1.277,1.579]){
    t.pipe(iron,[-.563,h,z+.047],[.574,h,z+.047],.061,mid?16:8)
    t.pipe(insertMetal,[-.481,h,z+.047],[.481,h,z+.047],.084,mid?24:10)
    if(fine)for(const s of sides)
      t.pipe(nickel,[s*.413,h,z+.047],[s*.432,h,z+.047],.089,20)
  }
  // Secured tail feeds down from the top of the loaded drum and
  // between the guides to a capped test socket.
  const chain:V[]=[[.201,1.945,-2.038],[.191,1.884,-2.199],[.181,1.759,-2.373],
    [.167,1.513,-2.564],[.162,1.459,-2.674],[.149,1.425,-2.81],[.123,1.375,-2.953]]
  for(let i=1;i<chain.length;i++)t.pipe(jacket,chain[i-1],chain[i],.035,mid?12:7)
  t.box(iron,[.123,1.293,-2.941],[.193,.271,.167],mid?.022:0)
  t.pipe(brass,[.123,1.371,-2.943],[.123,1.371,-3.063],.078,mid?16:8)
  t.pipe(seal,[.123,1.371,-3.052],[.123,1.371,-3.092],.068,12)
  if(!mid)return
  // Seat the warning on the fairlead's upper flange. The low corner
  // clears the closer, 1.098 m high tow beam even from bumper height.
  // Keep both roller journals and the test socket fully accessible.
  // Return the heel past the forward edge of the cable socket so the
  // outboard driver can still read the R across the full length of it.
  const caution:V=[-.247,1.169,z-.188]
  edge(b,caution,f,coal,.430,.087,.080,.015)
  type(b,caution,f,'KEEP CLEAR',.365,.051)
  scrub(b,[.229,1.113,z-.1295],f,.392,.044,471)
}

// The port side step and curbside control case bridge the gap between
// the steering wheel and the first drive axle. Feet stay locked up
// inside the tyre envelope; the two ram diameters telescope separately.
function hydraulic(b:Car,s:number){
  const {t,mid,fine}=b
  const x=s*1.006,z=-.114,f=flank(s)
  t.box(iron,[s*.666,.659,z],[.718,.269,.337],mid?.043:0)
  t.box(stove,[x,.916,z],[.276,.821,.292],mid?.037:0)
  t.pipe(nickel,[x,.399,z],[x,.779,z],.091,mid?16:8)
  t.pipe(coal,[x,.413,z],[x,.592,z],.113,mid?16:8)
  t.box(iron,[x,.349,z],[.364,.103,.35],mid?.017:0)
  t.box(seal,[x,.289,z],[.339,.047,.329],mid?.013:0)
  t.box(b.ink,[s*.627,.714,.697],[.897,.681,1.118],mid?.058:0)
  edge(b,[s*1.105,.433,.673],f,stove,1.059,.092,.127,.017)
  if(!mid)return
  edge(b,[s*1.159,.819,z],f,b.ink,.245,.404,.057,.029)
  for(const h of [.714,.831,.948])edge(b,[s*1.173,h,z],f,signal,.178,.062,.023,.01)
  for(const h of [.567,1.217])pin(b,[s*1.144,h,z],f,.033)
  if(s<0){
    dish(b,[-1.124,.717,.672],f,coal,1.073,.429,.117,.027,stove,.043)
    edge(b,[-1.164,.58,.678],f,steel,.915,.088,.139,.023)
    scrub(b,[-1.164,.585,.678],f,.837,.064,225)
    if(fine)for(let k=-5;k<=5;k++)
      t.box(seal,[-1.125,.625,.672+k*.078],[.083,.016,.048],.003)
  }else{
    dish(b,[1.117,.724,.684],f,iron,1.071,.457,.095,.044,coal,.024)
    latch(b,[1.113,.742,.99],f)
    for(const u of [.36,.64]){
      t.pipe(steel,[1.08,.726,u],[1.129,.726,u],.104,16)
      t.pipe(iron,[1.117,.726,u],[1.152,.726,u],.086,12)
      pin(b,[1.152,.726,u],f,.042)
    }
    if(fine)for(const u of [.317,1.094])hinge(b,[1.127,.942,u],f)
  }
}

export function linecrew(b:Car){
  const {t,mid,fine}=b
  driver(b)
  for(const s of sides){
    t.box(iron,[s*.298,.983,-.923],[.176,.172,3.931],mid?.017:0)
    hydraulic(b,s)
  }
  drum(b)
  fairlead(b)
  guides(b)
  // A transverse isolator cabinet, copper manifold and diagnostic
  // centre sit between the cab bulkhead and the reel.
  roll(b,b.ink,[[-1.122,.879,.214,.057,0,1.338],[-1.061,1.041,.257,.073,0,1.333],
    [-.802,1.048,.27,.079,0,1.336],[.591,1.048,.27,.079,0,1.336],[.735,.957,.232,.069,0,1.332]])
  // A removable oil service panel on the compressor cabinet, with a
  // sight gauge across the hinge line and a bolted-down lifting eye.
  dish(b,[-.328,1.651,-.158],top,iron,1.104,1.212,.124,.044,stove,.021)
  edge(b,[-.331,1.663,-.149],top,b.accent,.988,1.069,.053,.043)
  if(mid){
    edge(b,[-.321,1.682,-.531],top,coal,.623,.161,.053,.021)
    type(b,[-.321,1.682,-.531],top,'ISOLATE',.478,.092)
    vent(b,[-.359,1.675,-.069],top,.671,.354,6,stove)
    t.pipe(iron,[-.743,1.655,.446],[.088,1.655,.446],.028,mid?12:7)
    for(const x of [-.667,.051]){
      t.pipe(steel,[x-.056,1.653,.447],[x+.056,1.653,.447],.038,12)
      for(const z of [-.582,.069])pin(b,[x-.051,1.663,z],top,.015)
    }
    edge(b,[.087,1.673,-.122],top,iron,.108,.477,.051,.021)
    edge(b,[.087,1.687,-.122],top,coal,.063,.374,.021,.013)
    edge(b,[.087,1.691,-.189],top,signal,.037,.192,.012,.008)
    for(const x of [-.541,-.102]){
      t.pipe(iron,[x,1.656,.238],[x,1.714,.238],.039,10)
      t.pipe(brass,[x,1.706,.238],[x,1.739,.238],.027,10)
    }
    t.pipe(steel,[-.553,1.735,.238],[-.088,1.735,.238],.018,12)
  }
  const roof=flank(1)
  for(const s of sides){
    const f=flank(s)
    dish(b,[s*1.084,1.334,-.693],f,iron,.556,.343,.087,.028,coal,.016)
    insulation(b,s)
    if(mid){
      // Replaceable diagnostic cover. Three circular contact sockets
      // register with the test points on the inside of the door.
      for(const x of [-.293,-.201]){
        edge(b,[s*1.064,1.323,x],f,iron,.065,.311,.046,.019)
        for(const y of [1.231,1.416])pin(b,[s*1.064,y,x],f,.012)
      }
      for(let j=0;j<3;j++){
        const u=-.846+.157*j
        edge(b,[s*1.104,1.356,u],f,stove,.098,.137,.048,.021)
        edge(b,[s*1.122,1.365,u],f,j===1?signal:steel,.063,.071,.035,.015)
      }
      if(fine){
        for(const h of [1.227,1.441])pin(b,[s*1.068,h,-.929],f,.011)
        for(const z of [-.84,-.685,-.524]){
          const x=s*1.082
          t.pipe(seal,[s*1.063,1.223,z],[x,1.223,z],.029,10)
          t.pipe(brass,[s*1.076,1.223,z],[s*1.097,1.223,z],.017,8)
        }
      }
    }
  }
  roll(b,b.accent,[[.553,.329,.304,.058,.717,1.292],[1.037,.37,.33,.081,.727,1.31],
    [2.561,.37,.33,.081,.727,1.31],[2.948,.339,.247,.065,.71,1.283],[3.012,.297,.143,.043,.71,1.26]])
  edge(b,[.727,1.639,1.742],top,stove,.589,1.524,.107,.068)
  collector(b)
  for(const u of [.548,.858]){
    t.pipe(iron,[u,1.709,.032],[u,1.709,2.376],.093,mid?20:10)
    for(const z of [.253,2.101]){
      t.box(steel,[u,1.676,z],[.227,.268,.081],mid?.034:0)
      if(fine)for(const q of sides)pin(b,[u+.069*q,1.81,z],top,.014)
    }
    if(mid)t.pipe(brass,[u,1.709,2.365],[u,1.709,2.411],.073,12)
  }
  if(mid){
    vent(b,[1.127,1.298,1.907],roof,1.061,.334,7,steel)
    edge(b,[.719,1.263,3.037],end(1),coal,.509,.143,.061,.023)
    type(b,[.719,1.263,3.037],end(1),'HV',.232,.083)
  }
}
