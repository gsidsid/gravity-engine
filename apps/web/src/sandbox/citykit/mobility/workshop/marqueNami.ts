import { type Car, sides, iron, seal, steel } from '../../../urban/fleet/schedule'
import { type V, type Coating } from '../../../vessel/geometry'
import { type Body, cast, chalk, closure, flint, fog, orbit, rail, repeater, teal } from './marqueShell'
import { end, pin, top } from '../heavy/form'
import { sheet, duct } from '../motor/die'
import { roll, press } from '../motor/pressingDie'
import { coal, edge, garnet } from './shop'

// Forward control with a deep screen, slim rear post and minimal hood.
// The second hinge lies above the rear window, under the ceramic spoiler.
export const nami:Body={
  ink:teal,accent:chalk,paintwork,
  frame:{
    rear:-2.061,front:1.611,arch:.386,welt:.034,
    ribs:[
      [-2.167,.29,.779,.81,.941,.713,1.051,0],
      [-2.061,.265,.827,.865,.978,.776,1.087,.004],
      [-1.93,.25,.855,.901,.921,.811,1.024,0],
      [-1.712,.243,.86,.931,.852,.839,.944,0],
      [-1.51,.24,.847,.939,.833,.843,.883,0],
      [-1.09,.231,.863,.927,.854,.842,.972,0],
      [-.937,.229,.875,.922,.845,.836,.959,.017],
      [-.63,.23,.892,.921,.803,.834,.907,.026],
      [-.184,.227,.899,.919,.791,.828,.899,.033],
      [.108,.227,.897,.917,.783,.826,.892,.034],
      [.944,.239,.878,.921,.799,.831,.906,.021],
      [1.07,.24,.86,.926,.802,.838,.911,0],
      [1.49,.244,.861,.932,.804,.816,.882,0],
      [1.611,.245,.852,.93,.796,.798,.859,0],
      [1.91,.261,.829,.892,.763,.778,.822,0],
      [2.058,.268,.813,.854,.721,.729,.788,.012],
      [2.144,.274,.766,.796,.671,.638,.741,0],
    ],
  },
  posts:[
    [-2.061,-1.326,.608,1.393],
    [-1.51,-.991,.673,1.511],
    [-.184,-.221,.734,1.599],
    [.944,.537,.706,1.589],
    [1.611,.878,.632,1.486],
  ],
}

// The replaceable lower shell has an elliptic plan. Vary the shoulder
// radius at each transverse station to carry the highlight from bumper
// to sill, ending the broad panels below the corners of the lights.
function wrap(b:Car,s:number,rows:number[][],m:Coating){
  const count=b.fine?18:b.mid?10:6
  const frames:V[][]=[]
  for(const [h,w,d,overhang,tuck] of rows){
    const curve:V[]=[]
    for(let i=-count;i<=count;i++){
      const k=i/count,p=Math.sin(k*Math.PI*.5)
      const x=w*p
      const y=h+tuck*p*p
      const z=d+overhang*Math.pow(Math.max(0,1-p*p),.382)
      curve.push([x,y,s*z])
    }
    frames.push(curve)
  }
  press(b,m,frames,-s)
  for(const i of [0,frames.length-1]){
    const row=frames[i]
    for(let j=0;j<row.length-1;j++){
      const a=row[j],d=row[j+1]
      const k:V=[a[0]*.751,a[1]-.006,1.981*s],l:V=[d[0]*.751,d[1]-.006,1.981*s]
      sheet(b,cast,a,d,l,k,[0,i?1:-1,0])
    }
  }
  for(const q of sides){
    const ix=q<0?0:2*count
    for(let i=1;i<frames.length;i++){
      const a=frames[i-1][ix],d=frames[i][ix]
      sheet(b,m,a,d,[q*.611,d[1],1.974*s],[q*.611,a[1],1.974*s],[q,0,0])
    }
  }
}

function tub(b:Car){
  const {t,mid,fine}=b
  roll(b,teal,[[1.586,.736,.044,.023,0,.842],[1.718,.765,.053,.027,0,.833],
    [1.886,.747,.063,.027,0,.816],[2.115,.671,.066,.029,0,.767],
    [2.276,.561,.043,.027,0,.737],[2.351,.348,.029,.017,0,.719]])
  wrap(b,1,[[.469,.881,2.018,.291,-.017],[.547,.894,2.031,.354,-.011],
    [.631,.903,2.034,.368,.022],[.709,.874,2.051,.344,.037],[.748,.791,2.077,.243,.036]],teal)
  wrap(b,1,[[.251,.772,2,.271,.019],[.293,.875,2.043,.245,-.003],
    [.376,.887,2.058,.252,.009],[.459,.897,2.041,.271,.013],[.492,.88,2.026,.302,-.022]],cast)
  duct(b,1,[[-.372,.318],[.372,.318],[.437,.387],[.437,.428],[.361,.476],
    [-.361,.476],[-.437,.428],[-.437,.387]],coal,3,.042)
  roll(b,teal,[[2.21,.416,.081,.04,0,.654],[2.336,.369,.119,.061,0,.63],
    [2.399,.251,.106,.046,0,.62],[2.404,.179,.084,.041,0,.641]])
  for(const s of sides){
    roll(b,teal,[[1.938,.103,.189,.083,s*.774,.598],
      [2.04,.125,.161,.108,s*.751,.597],[2.193,.153,.152,.109,s*.713,.603],
      [2.296,.112,.16,.103,s*.662,.602],[2.346,.061,.099,.046,s*.633,.594]])
    roll(b,flint,[[2.084,.136,.058,.043,s*.743,.436],[2.264,.12,.058,.042,s*.689,.429],
      [2.394,.091,.036,.027,s*.635,.435]])
    if(!mid)continue
    // Painted corner returns tie the ovoid optical sockets into the
    // front wings. The toe is a replaceable shoe below the ash guard.
    roll(b,teal,[[2.218,.123,.052,.026,s*.605,.73],[2.358,.145,.051,.029,s*.589,.732],
      [2.412,.078,.027,.018,s*.568,.718]])
    t.beam(chalk,[s*.522,.427,2.374],[s*.708,.444,2.382],.018,.034,.004)
    t.beam(iron,[s*.685,.421,2.354],[s*.782,.453,2.219],.027,.052,.006)
    // Rolled wing shut with a single washer jet close to the scuttle.
    const points:V[]=[[s*.582,.892,1.651],[s*.603,.879,1.789],
      [s*.56,.859,1.942],[s*.476,.825,2.115],[s*.386,.777,2.276],[s*.302,.743,2.35]]
    for(let j=1;j<points.length;j++)t.beam(iron,points[j-1],points[j],.008,.015)
    t.pipe(flint,[s*.316,.862,1.797],[s*.316,.899,1.792],.018,fine?12:6,.015)
    if(fine){
      t.pipe(coal,[s*.286,.577,2.349],[s*.286,.577,2.405],.022,14)
      t.pipe(fog,[s*.286,.577,2.397],[s*.286,.577,2.409],.016,14)
    }
  }
}

// The clamshell glass runs below the hinges to the trailing cut in
// both shoulders. The black lower observation strip is over the hatch
// crossmember, and the V in the side pane lands just above the rear axle.
function hatch(b:Car){
  const {t,mid,fine}=b, aft=end(-1)
  wrap(b,-1,[[.244,.793,2.023,.237,.021],[.292,.853,2.046,.264,.016],
    [.391,.873,2.043,.318,-.005],[.526,.859,2.021,.324,-.05]],cast)
  wrap(b,-1,[[.45,.831,2.031,.298,.027],[.543,.876,2.011,.353,.017],
    [.741,.873,2.024,.358,-.024],[.948,.838,2.03,.314,-.019],
    [1.062,.744,2.042,.143,-.011]],teal)
  // The rear observation glass lies flush with a full-width ledge.
  // Align its top edge with the hatch screen instead of capping the
  // beltline with a solid pod. Rubber rebate at either end of the gap.
  roll(b,teal,[[-2.01,.728,.055,.031,0,1.009],[-2.15,.639,.063,.04,0,1.007],
    [-2.247,.528,.063,.043,0,.967],[-2.344,.352,.062,.033,0,.948]])
  roll(b,teal,[[-2.215,.627,.088,.039,0,.778],[-2.339,.538,.086,.046,0,.786],
    [-2.398,.391,.065,.044,0,.771]])
  roll(b,chalk,[[-1.207,.619,.043,.023,0,1.503],[-1.353,.647,.043,.025,0,1.481],
    [-1.452,.651,.032,.016,0,1.469],[-1.5,.557,.016,.009,0,1.456]])
  edge(b,[0,1.454,-1.514],aft,garnet,.454,.026,.061,.006)
  for(const s of sides){
    // A concealed dark post beside the hatch. Body paint stops
    // beneath this trim just where the outer seal turns downward.
    t.beam(orbit,[s*.787,1.057,-2.072],[s*.611,1.428,-1.349],.07,.093,mid?.016:0)
    t.beam(flint,[s*.834,.933,-1.701],[s*.795,1.081,-2.081],.043,.063,mid?.012:0)
    roll(b,teal,[[-1.991,.104,.195,.053,s*.789,.702],[-2.13,.113,.178,.056,s*.763,.716],
      [-2.274,.077,.138,.051,s*.739,.693],[-2.332,.048,.081,.034,s*.713,.694]])
    roll(b,garnet,[[-1.859,.019,.031,.013,s*.914,.703],
      [-2.052,.034,.049,.017,s*.874,.735],[-2.231,.03,.057,.019,s*.819,.724],
      [-2.399,.024,.042,.014,s*.741,.684]])
    if(!mid)continue
    t.beam(steel,[s*.395,.368,-2.34],[s*.703,.391,-2.246],.031,.042,.006)
    t.beam(cast,[s*.712,.392,-2.242],[s*.837,.415,-2.117],.045,.073,.008)
    edge(b,[s*.332,.564,-2.376],aft,flint,.087,.042,.074,.012)
  }
  const n=fine?20:mid?10:4
  const edgeLoop=(j:number,v:number,d=0):V=>{
    const u=2*j/n-1,z=-2.405+.071*u*u+.163*v+d
    return [(.509+.088*v)*u,.905+.162*v-.016*u*u,z]
  }
  const sill=(i:number):V=>[.765*(2*i/n-1),1.077,-2.054]
  for(let i=0;i<n;i++){
    const a=edgeLoop(i,1),u=edgeLoop(i+1,1)
    sheet(b,fog,edgeLoop(i,0),a,u,edgeLoop(i+1,0),[0,0,-1])
    sheet(b,orbit,a,sill(i),sill(i+1),u,[0,1,0])
    for(const k of [0,1]){
      const d=edgeLoop(i,k),c=edgeLoop(i+1,k)
      sheet(b,seal,d,c,edgeLoop(i+1,k,.18),edgeLoop(i,k,.18),[0,2*k-1,0])
      if(mid)t.beam(iron,d,c,k?.013:.021,k?.019:.026)
    }
    if(fine)for(const k of [.26,.511])t.beam(steel,edgeLoop(i,k,-.001),edgeLoop(i+1,k,-.001),.002,.003)
  }
  for(const i of [0,n]){
    const q=i?1:-1, a=edgeLoop(i,0),d=edgeLoop(i,1)
    const p:V=[q*.753,.951,-2.184]
    sheet(b,teal,a,d,sill(i),p,[q,0,-1])
    sheet(b,teal,a,p,[p[0],p[1]-.142,p[2]+.072],edgeLoop(i,0,.188),[0,0,-1])
    if(mid)t.beam(coal,a,d,.022,.024)
  }
}

function roof(b:Car){
  const {t,mid,fine}=b
  roll(b,orbit,[[-1.083,.486,.028,.014,0,1.569],[-.714,.559,.041,.024,0,1.628],
    [-.219,.598,.035,.016,0,1.684],[.339,.543,.028,.017,0,1.681],
    [.586,.492,.024,.014,0,1.663]])
  // Small ceramic aerial and compliant rearward whip on a rubber boot.
  edge(b,[0,1.714,-.491],top,coal,.152,.254,.086,.032)
  t.pipe(coal,[0,1.683,-.536],[0,1.79,-.604],.034,mid?12:6,.017)
  t.pipe(flint,[0,1.781,-.603],[0,1.851,-.711],.011,mid?10:6,.006)
  if(!mid)return
  for(const s of sides){
    roll(b,seal,[[-1.056,.019,.023,.009,s*.449,1.571],[-.71,.024,.023,.01,s*.517,1.633],
      [-.221,.023,.021,.009,s*.561,1.687],[.342,.022,.019,.011,s*.509,1.68],
      [.567,.021,.014,.008,s*.431,1.664]])
    if(fine)pin(b,[s*.059,1.715,-.478],top,.008)
  }
}

function doors(b:Car,s:number){
  closure(b,nami.frame,s,-.937,-.184,.766,-.711,11)
  closure(b,nami.frame,s,-.184,.944,.719,.021,11)
  repeater(b,s,nami.frame,.227)
  rail(b,s,nami.posts,chalk)
  const rows=[
    [-1.062,.899,.273,.479],[-.968,.927,.238,.526],[-.611,.935,.226,.494],
    [.681,.938,.228,.453],[.949,.933,.256,.48],[1.052,.911,.293,.493],
  ].map(([z,x,y,h])=>{
    const at=(u:number,v:number):V=>[s*(x-u),y+v*(h-y),z]
    const row=[at(.108,.032),at(.012,0),at(0,.135),at(.005,.702),at(.018,.853),at(.039,1),at(.102,.994)]
    return [...row,row[0]]
  })
  press(b,coal,rows,-s,0,3)
  press(b,flint,rows,-s,3,4)
  press(b,cast,rows,-s,4)
  for(const j of [0,rows.length-1])b.t.face(rows[j].slice(0,-1),iron,[0,0,j?1:-1])
}

function paintwork(b:Car){
  tub(b)
  hatch(b)
  roof(b)
  for(const s of sides)doors(b,s)
}
