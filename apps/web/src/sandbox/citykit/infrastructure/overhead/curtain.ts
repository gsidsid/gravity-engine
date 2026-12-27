/** Split air barriers. The fan path is open from the service side: a
 * pair of squirrel cages, three induction pods with heater cartridges,
 * or two vertical grit traps feeding a narrow bleed manifold. */
import { type V, X, add,roll } from '../../../vessel/geometry.ts'
import { type Stock, signs, across, front, upright, line, gasket } from '../stock.ts'
import {
  aft,bearing,bezel,bolt,braid,clip,
  iron,pinhead,side,slip,spot,stamp,table,tag,vents,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,carbon,patch,rust,salt,tangent } from '../aging.ts'
import { blower } from '../roofs/heat.ts'
import { motor } from '../yard/fittings.ts'
import { plate } from './build.ts'
import { manometer } from './pressure.ts'

export function curtain(a:Stock){
  for(const s of signs)plate(a,1.122*s,0,.541,.648)
  if(a.frost)heater(a)
  else if(a.dust)gritTrap(a)
  else cage(a)
}

function slot(a:Stock,x:number,z:number,w:number,count:number){
  const {g,m,fine,cut}=a
  const p:V=[x,3.747,z]
  // Rolled lips outside a recessed throat. The divider hangs from the
  // cross webs instead of sinking into a solid slab at the outlet.
  g.box(carbon,p,[w,.056,.218],cut*.34)
  for(const s of signs){
    g.box(iron,[x,3.734,z+.119*s],[w-.007,.095,.051],cut*.29)
    g.box(m.trim,[x,3.688,z+.095*s],[w-.069,.109,.026],.006,roll(-.236*s))
    g.box(bluing,[x+s*(w/2-.025),3.714,z],[.029,.127,.225],cut*.26)
  }
  if(fine){
    g.box(m.inlay,[x,3.688,z],[w-.092,.086,.021],.005)
    for(let i=0;i<count;i++){
      const u=(w-.087)*((i+.5)/count-.5)
      g.box(bluing,[x+u,3.714,z],[.022,.124,.225],.006)
      pinhead(a,[x+u,3.732,z+.1445],front,.013)
    }
  }
}

function cage(a:Stock){
  const {g,m,fine,cut}=a,n=fine?28:12
  // Carry the end-loads behind the scroll. The beam and drop legs stay
  // outside a 488 mm swept diameter along the full length of each rotor.
  g.box(m.frame,[0,4.044,-.374],[2.832,.243,.182],cut)
  for(const s of signs){
    const x=.764*s,c:V=[x,4.047,.019],b=side(s)
    g.box(iron,[1.122*s,4.411,-.078],[.193,.209,.281],cut)
    g.box(m.inlay,[1.122*s,4.361,-.053],[.331,.097,.439],cut*.71)
    g.beam(iron,[1.122*s,4.401,-.162],[1.121*s,4.091,-.401],.104,.113,cut*.44)
    // The load-bearing saddle straddles a hinged grille. Both the
    // outward mouth and the return flange have folded, worn edges.
    stamp(a,m.panel,[1.123*s,4.373,.193],front,clip(.274,.146,[.044,.044,.019,.019]),.109,.009)
    if(fine) {
      for(const j of signs)bolt(a,[1.123*s+.082*j,4.394,.193],front,.021)
      bleed(a,[1.122*s-.079,4.381,.193],front,.041,.059,m.panel)
    }
    slot(a,x,.07,1.345,5)
    // Two rolled half-scrolls expose the counter-skewed impeller to the
    // intake. A formed guard stays outside the swept blade radius.
    const lo=2.623,hi=7.143
    g.turn(m.inlay,c,[[-.648,.263],[-.648,.283],[-.619,.307],[.62,.307],[.646,.289],[.646,.263]],n,across,lo,hi)
    const at=(x:number,r:number,t:number)=>spot(c,across,r*Math.cos(t),r*Math.sin(t),x)
    for(let j=0;j<n;j++){
      const t=lo+(hi-lo)*j/n,k=t+(hi-lo)/n
      g.face([at(-.648,.263,t),at(.646,.263,t),at(.646,.263,k),at(-.648,.263,k)],iron,[0,-Math.cos(t),-Math.sin(t)])
    }
    g.band(carbon,c,-.599,.597,.168,0,.011,n,across)
    for(const k of [-1,0,1]){
      const z=.599*k
      g.band(k===0?zinc:bluing,c,z-.021,z+.022,.251,.042,.006,n,across)
      g.band(iron,c,z-.023,z+.025,.322,.241,.007,n,across)
      if(fine){
        const q=at(z,.319,1.43)
        g.box(m.trim,q,[.067,.111,.041],.009)
        pinhead(a,add(q,[0,0,.0205]),front,.016)
      }
    }
    const blades=fine?20:10
    for(let j=0;j<blades;j++){
      const t=j*2*Math.PI/blades,angle=t+.47*s
      const u:V=[0,Math.cos(angle),Math.sin(angle)],v:V=[0,-Math.sin(angle),Math.cos(angle)]
      // Thin, pitched steel vanes with a slight axial skew. Both ends
      // turn with the hub, leaving the outer guard stationary.
      g.loft(j===4?zinc:m.frame,[[-.581,.037,.009,0,-.004,-.011*s],
        [.583,.037,.009,0,.004,.011*s]],at(0,.195,t),[X,u,v])
    }
    for(const t of [.948,1.286,1.615,1.961,2.295])g.pipe(zinc,at(-.618,.304,t),at(.622,.304,t),.014,n/2)
    for(const j of signs) {
      const u=.296*j
      const hoop=Array.from({length:fine?13:6},(_,i)=>at(u,.315,.68+1.99*i/(fine?12:5)))
      braid(a,hoop,.011,bluing,6)
      g.box(iron,at(u,.302,.788),[.087,.094,.072],cut*.36)
      g.box(m.trim,at(u,.315,2.528),[.053,.087,.066],cut*.38)
      if(fine){
        pinhead(a,add(at(u,.302,.788),[0,0,.036]),front,.015)
        g.pipe(m.panel,at(u-.136,.34,2.5),at(u+.136,.34,2.5),.017,8)
      }
    }
    g.box(m.inlay,[x,3.798,.206],[1.328,.102,.078],cut*.41)
    if(fine){
      stamp(a,iron,[x,3.795,.254],front,clip(.546,.081,.012),.044,.004)
      tag(a,[x,3.796,.259],front,.222,'warning')
      for(const j of signs)pinhead(a,[x+.224*j,3.795,.254],front,.016)
    }
    for(const j of signs)g.band(iron,c,.608*j-.046,.608*j+.043,.279,0,.013,n,across)
    g.band(zinc,c,.603,.702,.228,0,.021,n,b)
    if(fine){
      const p=spot(c,b,0,0,.702)
      bearing(a,p,b,.123,m.trim)
      for(let k=0;k<6;k++){
        const t=k*Math.PI/3+.136
        bolt(a,spot(p,b,.171*Math.cos(t),.171*Math.sin(t)),b,.024)
      }
      const rear=at(0,.49,4.829)
      stamp(a,m.inlay,rear,aft,clip(.732,.199,.034),.059,.013)
      for(const j of signs)bolt(a,spot(rear,aft,.303*j,-.023),aft,.021)
      for(const k of signs)g.beam(iron,[x+.427*k,3.779,-.112],[x+.427*k,3.741,.078],.051,.086,.008)
    }
  }
  g.box(iron,[0,4.034,-.008],[.263,.417,.464],cut)
  motor(a,[0,4.096,-.153],aft,.156,.334,m.panel)
  if(fine){
    const p:V=[0,4.016,.239]
    stamp(a,m.frame,p,front,clip(.213,.295,.037),.044,.011)
    tag(a,spot(p,front,0,.031,.004),front,.151,'isolation')
    for(const s of signs)bolt(a,spot(p,front,.054*s,-.091),front,.018)
    line(a,bitumen,[[-.102,4.117,-.362],[-.213,4.135,-.438],[-1.114,4.219,-.439],[-1.133,4.394,-.109]],.021,.079)
  }
}

function heater(a:Stock){
  const {g,m,fine,cut,facets:n}=a
  for(const s of signs){
    const x=s*1.122
    for(const j of signs){
      const u:V=[x,4.504,.189*j]
      const v:V=[1.324*s,4.056,.253*j]
      g.beam(m.frame,u,v,.096,.074,cut*.42)
      g.box(iron,v,[.131,.237,.141],cut*.48)
      if(fine)bearing(a,add(v,[.0655*s,0,0]),side(s),.041,zinc)
    }
  }
  // Three plenums taper down onto a common heater bank. The roof of the
  // centre cartridge sits below the outer pair to clear the supply loop.
  for(const j of [-1,0,1]){
    const x=.929*j,y=j===0?4.047:4.112
    g.loft(m.panel,[[3.809,.138,.369,.057],[3.934,.259,.407,.112],[y+.132,.294,.401,.127],
      [y+.28,.184,.267,.081]],[x,0,-.025],upright)
    blower(a,[x,y,.249],front,.312,j<0?-1:1)
    if(fine){
      const rear:V=[x,y,-.341]
      stamp(a,iron,rear,aft,clip(.477,.341,[.054,.047,.081,.071]),.089,.018)
      vents(a,spot(rear,aft,0,.011,.008),aft,.324,.179,5,m.trim)
      for(const k of signs)bolt(a,spot(rear,aft,.177*k,-.123),aft,.019)
      bleed(a,spot(rear,aft,.177,-.116),aft,.033,.044,iron,salt)
    }
  }
  g.box(m.inlay,[0,3.821,-.091],[2.891,.181,.359],cut)
  g.box(m.tread,[0,3.799,-.296],[2.717,.161,.096],cut*.49)
  g.band(zinc,[0,3.874,-.364],-1.357,1.361,.054,0,.009,n,across)
  for(const j of [-1,0,1])slot(a,j*.965,-.023,.959,4)
  // Heat exchanger in the two interstitial channels. Fan cartridges
  // withdraw from the front without disturbing either riser.
  for(const s of signs){
    const x=.464*s
    g.box(m.frame,[x,4.09,.061],[.169,.48,.331],cut*.73)
    g.pipe(zinc,[x,3.816,.279],[x,4.36,.279],.046,fine?12:6)
    for(const y of [3.857,4.269]){
      g.box(m.inlay,[x,y,.237],[.167,.121,.171],cut*.71)
      if(fine)bolt(a,[x,y,.3225],front,.024)
    }
    if(fine)for(let k=0;k<5;k++)g.band(k===2?m.panel:iron,[x,3.946+k*.046,.279],-.014,.014,.071,.043,.003,10,upright)
  }
  line(a,iron,[[-.464,4.263,.279],[-.464,4.458,.279],[.464,4.458,.279],[.464,4.263,.279]],.05,.08)
  g.box(m.inlay,[0,4.413,.157],[.435,.153,.409],cut)
  if(fine){
    const t:V=[0,4.421,.377]
    bezel(a,t,front,.358,.101,.021,.038,.017,iron,m.glass)
    for(let i=0;i<7;i++)g.box(i<3?m.signal:zinc,[.039*(i-3),4.419,.372],[.018,.033,.009])
    for(const s of signs)bolt(a,[.185*s,4.414,.3615],front,.017)
  }
  if(fine){
    for(const k of [-2,-1,0,1,2])g.band(iron,[k*.58,3.874,-.364],-.042,.04,.076,.051,.007,n,across)
    for(const s of signs){
      const q:V=[1.429*s,3.815,-.182]
      g.box(m.trim,q,[.127,.223,.274],.019)
      g.pipe(iron,[1.344*s,3.876,-.364],[1.436*s,3.874,-.283],.067,n)
      bearing(a,add(q,[.0635*s,0,0]),side(s),.061,m.inlay)
    }
    line(a,gasket,[[-.203,4.046,-.279],[-.351,4.16,-.412],[-.943,4.266,-.417],[-1.117,4.485,-.093]],.024,.101)
  }
}


function gritTrap(a:Stock){
  const {g,m,fine,cut}=a,n=fine?26:11
  for(const s of signs){
    const x=1.111*s,c:V=[x,4.139,.204]
    g.box(iron,[1.122*s,4.311,-.116],[.323,.391,.257],cut)
    g.box(m.frame,[1.122*s,4.269,.11],[.318,.191,.449],cut)
    // Tangential admission from the back of the installation. The dust
    // cup can be unclipped below without removing the clean air takeoff.
    g.turn(m.tread,c,[[-.424,0],[-.416,.083],[-.376,.116],[-.208,.182],[-.071,.231],
      [.153,.231],[.209,.193],[.234,.121],[.239,0]],n,upright)
    g.band(iron,c,-.392,-.336,.146,.081,.009,n,upright)
    g.band(zinc,c,-.497,-.376,.097,0,.013,n,upright)
    g.band(m.trim,c,-.097,-.047,.244,.181,.008,n,upright)
    g.band(iron,c,.119,.189,.249,.191,.011,n,upright)
    g.band(m.inlay,c,.179,.319,.123,0,.011,n,upright)
    g.band(bluing,c,.212,.26,.172,.094,.007,12,upright)
    for(const j of signs) {
      const v:V=[x+.156*j,4.131,.386]
      g.beam(m.frame,v,[x+.089*j,3.772,.314],.041,.024,cut*.28)
      if(fine){
        g.box(zinc,v,[.082,.117,.061],.009)
        bolt(a,add(v,[0,0,.0305]),front,.019)
        g.band(iron,[x+.087*j,3.787,.313],-.032,.029,.044,0,.006,10,front)
      }
    }
    const rear:V=[1.317*s,4.13,-.13]
    g.box(m.inlay,rear,[.273,.302,.66],cut)
    vents(a,add(rear,[0,0,-.343]),aft,.223,.223,fine?5:3,m.trim)
    line(a,m.trim,[[x,4.258,.379],[.873*s,4.333,.452],[.499*s,4.302,.353],[.421*s,4.138,.029]],.079,.146)
    if(fine) {
      g.band(iron,[.744*s,4.315,.418],-.036,.034,.104,.059,.011,n,across)
      for(let j=0;j<8;j++){
        const t=Math.PI*j/4+.074
        pinhead(a,[x+.223*Math.cos(t),4.328,.204+.223*Math.sin(t)],table,.019)
      }
      g.box(m.trim,add(c,[0,-.331,.137]),[.076,.167,.048],.009)
      pinhead(a,add(c,[0,-.355,.161]),front,.017)
      const p=tangent(c,upright,.231,n,0,.093)
      bleed(a,p.c,p.axes,.042,.107,m.tread,rust)
      line(a,iron,[[1.133*s,4.049,-.058],[1.168*s,3.881,-.136],[1.169*s,3.781,-.257]],.066,.074)
    }
  }
  // A compact positive pressure stage feeds a single cylindrical trunk.
  // The bottom lips can be set independently along the width of the door.
  const c:V=[0,3.867,-.208]
  g.band(m.frame,c,-1.404,1.404,.13,0,.017,n,across)
  for(const k of [-2,-1,0,1,2]){
    const x=k*.583
    slot(a,x,-.232,.568,2)
    g.band(bluing,c,x-.059,x+.058,.152,.086,.006,n,across)
    if(fine)bolt(a,[x,3.878,-.058],front,.018)
  }
  for(const s of signs){
    g.box(m.inlay,[1.176*s,4.019,-.184],[.171,.412,.139],cut*.67)
    g.band(m.trim,c,1.356,1.46,.161,.084,.009,n,side(s))
    g.band(iron,c,1.398,1.478,.103,0,.007,n,side(s))
    if(fine)bearing(a,[1.476*s,3.867,-.208],side(s),.081,m.trim)
  }
  // Two inlet horns feed a flanged scroll. Its expanding tangential leg
  // returns behind the service face and lands on the discharge trunk.
  const head:V=[0,4.127,-.005]
  g.turn(m.tread,head,[[-.271,0],[-.214,.237],[-.136,.302],[.143,.301],
    [.181,.276],[.219,.251],[.219,0]],n,front)
  g.band(m.frame,head,.119,.192,.327,.241,.011,n,front)
  g.loft(iron,[[3.822,.13,.181,.043,-.211,.171],[3.984,.164,.199,.052,-.087,.193],
    [4.131,.178,.186,.062,0,.126]],[0,0,0],upright)
  for(const s of signs){
    g.beam(m.frame,[.224*s,4.163,-.02],[.439*s,4.16,.071],.198,.211,cut*.71)
    g.band(m.trim,[.409*s,4.161,.082],-.082,.096,.117,.052,.011,12,front)
  }
  stamp(a,iron,[0,4.131,.261],front,clip(.474,.311,[.082,.033,.069,.024]),.087,.009)
  if(fine) {
    patch(a,[-.094,4.141,.261],front,.196,.177,bluing)
    manometer(a,[.097,4.131,.319],front,.103)
    vents(a,[.034,4.109,-.286],aft,.311,.137,4,zinc)
    for(let k=0;k<10;k++){
      const t=Math.PI*.2*k
      bolt(a,spot(head,front,.295*Math.cos(t),.295*Math.sin(t),.192),front,.018)
    }
    for(const s of signs) {
      g.pipe(slip,[.41*s,4.173,.13],[.41*s,4.258,.306],.044,10)
      g.band(iron,[.411*s,4.211,.212],-.056,.038,.062,0,.005,10,front)
    }
    line(a,bitumen,[[.044,4.218,-.12],[.227,4.343,-.273],[.996,4.378,-.312],[1.106,4.449,-.04]],.034,.117)
  }
}

