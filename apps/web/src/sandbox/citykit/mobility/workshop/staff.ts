import { type V, Z } from '../../../vessel/geometry'
import { type Car, sides, seal, steel, iron } from '../../../urban/fleet/schedule'
import { end, flank, pin, top, vent } from '../heavy/form'
import { roll } from '../motor/pressingDie'
import { coal, dish, edge, garnet, glass, hinge, insertMetal, latch, nickel, scrub, signal, stove, type } from './shop'
import { sash } from './sash'

// An airport crew bus has a raised full-height equipment bay behind
// the passenger cell. Its curving roof spans a low panoramic screen.
// Only the kerbside opens; the far side has a fixed bench and lockers.
function ends(b:Car){
  const {t,mid,fine}=b
  for(const s of sides){
    const f=end(s)
    // Separate crush tube under the two signal signatures. The
    // centre stops short of the beam line for two steel tow bosses.
    roll(b,iron,[
      [s*2.493,.865,.111,.063,0,.404],[s*2.662,.983,.109,.064,0,.397],
      [s*2.778,.928,.093,.052,0,.392],[s*2.848,.842,.071,.046,0,.389]])
    edge(b,[0,.605,s*2.813],f,coal,.861,.508,.33,.071)
    if(s>0)vent(b,[0,.618,2.837],f,.679,.251,5,stove)
    else dish(b,[0,.54,-2.838],f,steel,.568,.204,.061,.027,b.ink,.009)
    for(const q of sides){
      const x=.895*q
      t.box(b.accent,[x,.643,2.589*s],[.166,.634,.327],mid?.047:0)
      if(!mid)continue
      edge(b,[x,.434,2.821*s],f,stove,.174,.174,.208,.042)
      t.pipe(steel,[q*.308,.389,2.803*s],[q*.308,.389,2.869*s],.046,12)
      t.pipe(seal,[q*.308,.389,2.846*s],[q*.308,.389,2.877*s],.033,10)
    }
    if(fine)scrub(b,[0,.763,s*2.813],f,.534,.022,64+s)
  }
  roll(b,b.ink,[[2.427,.936,.136,.059,0,.886],[2.582,.953,.146,.077,0,.877],
    [2.764,.934,.092,.054,0,.847],[2.828,.81,.054,.037,0,.832]],true)
  roll(b,b.accent,[[-2.532,.891,.161,.063,0,.889],[-2.667,.956,.139,.058,0,.908],
    [-2.811,.918,.081,.052,0,.878],[-2.849,.797,.047,.031,0,.866]])
}

function hold(b:Car){
  const {t,mid,fine}=b
  const f=end(-1)
  roll(b,b.ink,[[-2.728,.883,.632,.106,0,1.573],[-2.631,.979,.729,.131,0,1.614],
    [-2.461,.997,.748,.134,0,1.632],[-1.872,.997,.733,.122,0,1.633],
    [-1.691,.96,.691,.104,0,1.628]])
  edge(b,[0,1.583,-2.763],f,coal,1.681,1.248,.101,.094)
  dish(b,[0,1.572,-2.794],f,b.ink,1.629,1.201,.061,.049,b.ink,.018)
  // Top-hinged double locker door, two independent retractable handles
  // and a knee-height bumper step for equipment bags.
  edge(b,[0,2.043,-2.796],f,iron,1.397,.177,.065,.027)
  if(mid){
    type(b,[0,2.043,-2.796],f,'CREW',.631,.119)
    for(let k=0;k<4;k++){
      const y=1.326+k*.126
      edge(b,[0,y,-2.793],f,b.accent,1.379,.049,.032,.023)
    }
    edge(b,[0,1.129,-2.794],f,stove,1.396,.048,.046,.021)
    scrub(b,[0,1.127,-2.794],f,1.173,.026,819)
  }
  for(const s of sides){
    const x=.878*s
    edge(b,[x,1.609,-2.742],f,coal,.112,1.048,.217,.04)
    edge(b,[x,1.877,-2.768],f,garnet,.068,.455,.079,.023)
    if(mid){
      latch(b,[s*.474,1.245,-2.796],f)
      t.pipe(iron,[s*.358,2.176,-2.789],[s*.646,2.176,-2.789],.044,fine?14:7)
      t.pipe(steel,[s*.428,2.176,-2.787],[s*.561,2.176,-2.787],.049,12)
      for(let j=0;j<3;j++)edge(b,[x,1.199+.13*j,-2.771],f,signal,.064,.087,.049,.022)
    }
    const side=flank(s)
    dish(b,[s*1.034,1.568,-2.222],side,iron,.557,.996,.099,.052,stove,.025)
    if(mid){
      vent(b,[s*1.034,1.734,-2.221],side,.418,.494,9,coal)
      edge(b,[s*1.021,1.274,-2.221],side,coal,.363,.187,.034,.027)
      type(b,[s*1.021,1.274,-2.221],side,s>0?'BAGS':'24 V',.291,.089)
    }
  }
}

function doors(b:Car){
  const {t,mid,fine}=b
  const curb=flank(1)
  t.box(seal,[.982,.751,0],[.118,.851,1.458],mid?.044:0)
  for(const s of sides){
    const z=s*.346
    edge(b,[1.061,.827,z],curb,b.ink,.667,.901,.077,.044)
    // Door shoes and kick plates move with their own glazing leaf.
    dish(b,[1.071,.754,z],curb,iron,.523,.491,.054,.027,coal,.009)
    edge(b,[1.064,.502,z],curb,insertMetal,.61,.061,.048,.017)
    if(mid){
      t.beam(coal,[1.038,1.234,s*.674],[.963,2.277,s*.674],.062,.071)
      t.beam(steel,[1.055,1.26,s*.674],[.982,2.183,s*.674],.018,.026)
      // Wear shoes flanking the sill. Door locks seat in separate
      // pin sockets behind the skirt, with no pull across the glass.
      edge(b,[1.077,.65,z],curb,stove,.419,.163,.027,.026)
      for(let k=-1;k<=1;k++)edge(b,[1.086,.652+.041*k,z],curb,iron,.341,.019,.023,.009)
      if(fine){
        for(const q of sides)pin(b,[1.062,.92,z+.174*q],curb,.015)
        scrub(b,[1.086,.652,z],curb,.29,.004,567+s)
      }
      for(const h of [.786,1.135])hinge(b,[1.076,h,s*.681],curb,stove)
      scrub(b,[1.064,.503,z],curb,.537,.046,796+s)
    }
  }
  t.beam(iron,[1.034,1.187,0],[.961,2.284,0],.047,.066)
  edge(b,[1.089,.346,.003],curb,stove,1.57,.151,.178,.035)
  if(mid){
    edge(b,[1.101,.381,.006],curb,steel,1.443,.047,.112,.014)
    scrub(b,[1.101,.375,.006],curb,1.193,.026,731)
    edge(b,[1.066,1.099,.847],curb,iron,.159,.296,.141,.031)
    t.pipe(steel,[1.044,1.155,.849],[1.08,1.155,.849],.057,14)
    t.pipe(signal,[1.07,1.155,.849],[1.093,1.155,.849],.044,12)
    if(fine)for(const q of [-1,0,1])
      t.box(seal,[1.067,1.016+.019*q,.849],[.013,.008,.071])
  }
  const off=flank(-1)
  edge(b,[-1.04,.639,.025],off,coal,2.32,.521,.132,.064)
  for(const s of sides){
    const z=s*.568+.024
    dish(b,[-1.058,.639,z],off,b.ink,1.092,.473,.079,.043,b.ink,.014)
    if(mid){
      latch(b,[-1.067,.67,z],off)
      edge(b,[-1.069,.479,z],off,stove,.963,.054,.064,.017)
    }
  }
}

function glasshouse(b:Car){
  const {t,mid,fine}=b
  const toe=(s:number):V=>[s*.866,.949,2.561],head=(s:number):V=>[s*.807,2.224,2.055]
  sash(b,[head(-1),head(1),toe(1),toe(-1)],Z,false,true)
  for(const s of sides){
    const toeSide:V=[s*1.007,1.016,2.37],headSide:V=[s*.947,2.266,1.939]
    const hi=(z:number):V=>[s*.947,2.266,z]
    const lo=(z:number):V=>[s*1.007,1.211,z]
    const n:V=[s,0,0]
    const stations=s>0?[-1.797,-.674,0,.674,1.554]:[-1.797,-.823,.326,1.554]
    for(let j=1;j<stations.length;j++){
      const a=stations[j-1],c=stations[j]
      sash(b,[hi(a),hi(c),lo(c),lo(a)],n)
    }
    sash(b,[hi(1.554),headSide,toeSide,lo(1.554)],n)
    t.face([head(s),headSide,toeSide,toe(s)],b.ink,[s,0,1])
    t.beam(b.accent,head(s),toe(s),.089,.108,mid?.022:0)
    const x=.959*s
    t.box(b.ink,[x,1.088,.011],[.113,.335,3.661],mid?.029:0)
    t.beam(b.ink,[x,1.096,1.569],[x,.953,2.476],.174,.174,mid?.039:0)
    if(!mid)continue
    t.beam(coal,[s*1.038,1.107,1.671],[s*1.038,.995,2.394],.049,.034)
    t.beam(insertMetal,[s*1.049,1.112,1.713],[s*1.049,1.018,2.344],.017,.021)
    for(const [z,w] of s>0?[[-1.243,.934],[1.334,.661]]:[[.017,3.361]]){
      edge(b,[s*1.022,1.121,z],flank(s),b.accent,w,.174,.079,.037)
      if(fine)for(const q of sides)pin(b,[s*1.022,1.122,z+q*(w*.5-.043)],flank(s),.013)
    }
    edge(b,[x,2.267,-.249],flank(s),iron,4.297,.096,.081,.027)
    if(s<0){
      edge(b,[-1.031,1.126,.024],flank(s),coal,1.528,.153,.039,.018)
      type(b,[-1.031,1.126,.024],flank(s),'STAFF TRANSFER',1.271,.096)
      for(const q of sides){
        edge(b,[-1.038,1.111,.024+q*1.23],flank(s),signal,.273,.043,.032,.011)
        if(fine)for(const u of sides)pin(b,[-1.022,1.141,.024+q*1.23+u*.203],flank(s),.014)
      }
    }
    // Curb camera and low-mounted convex mirror on the armoured post.
    t.beam(iron,[s*.883,1.711,2.226],[s*1.034,1.761,2.132],.057,.069)
    edge(b,[s*1.032,1.79,2.231],end(1),stove,.137,.236,.186,.045)
    edge(b,[s*1.031,1.799,2.037],end(-1),glass,.116,.169,.048,.031)
  }
}

function duct(b:Car){
  const {t,mid,fine}=b
  roll(b,b.livery,[[-2.673,.859,.092,.064,0,2.277],[-2.497,.993,.121,.104,0,2.308],
    [-1.672,1.001,.138,.109,0,2.336],[1.71,.999,.142,.114,0,2.34],
    [2.049,.925,.131,.089,0,2.316],[2.211,.808,.077,.048,0,2.289]])
  const front=end(1)
  edge(b,[0,2.326,2.236],front,coal,1.297,.177,.137,.044)
  type(b,[0,2.326,2.236],front,'CREW',.623,.119)
  // Visible from an overpass, the removable egress hatch has its
  // own flange, two emergency hand releases and visible hinge pins.
  dish(b,[0,2.521,-.109],top,steel,.84,1.146,.117,.038,coal,.021)
  edge(b,[0,2.527,-.109],top,b.ink,.727,1.01,.054,.084)
  if(b.theme==='badlands'){
    roll(b,coal,[[2.038,.863,.051,.041,0,2.424],[2.244,.89,.037,.026,0,2.428],
      [2.469,.752,.018,.016,0,2.396]])
  }
  if(mid)for(const q of sides){
    const z=-.109+q*.377
    edge(b,[0,2.539,z],top,coal,.307,.104,.034,.026)
    t.box(signal,[0,2.551,z],[.208,.038,.044],.007)
    t.pipe(stove,[-.363,2.528,z-.081],[-.363,2.528,z+.081],.019,10)
    if(b.theme==='ice'){
      edge(b,[q*.213,2.563,1.606],top,coal,.346,.436,.143,.047)
      vent(b,[q*.213,2.568,1.546],top,.261,.203,4,stove)
      t.pipe(steel,[q*.213,2.521,1.734],[q*.213,2.506,1.982],.024,10)
      t.box(iron,[q*.213,2.475,1.977],[.092,.128,.076],.014)
    }
  }
  for(const s of sides){
    const x=s*.678
    // Exchangeable plate coolers on skids. A lower gutter doubles
    // as the slide rail for the boarding doors.
    roll(b,stove,[[-2.249,.153,.106,.063,x,2.449],[-1.952,.221,.091,.074,x,2.473],
      [1.386,.221,.081,.068,x,2.483],[1.871,.172,.058,.05,x,2.451]])
    if(!mid)continue
    const n=b.theme==='badlands'?3:2
    for(let j=0;j<n;j++)vent(b,[x,2.572,-1.519+2.441*j/(n-1)],top,.285,.574,8,iron)
    edge(b,[s*.511,2.329,2.249],front,signal,.122,.041,.037,.014)
    if(fine)for(let j=0;j<4;j++)
      t.box(nickel,[x,2.57,-1.143+.591*j],[.374,.038,.026],.008)
  }
}

export function staff(b:Car){
  ends(b)
  hold(b)
  glasshouse(b)
  doors(b)
  duct(b)
}
