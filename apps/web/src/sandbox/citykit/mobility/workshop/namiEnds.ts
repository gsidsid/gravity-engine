import { type Car, seal, steel, iron, sides } from '../../../urban/fleet/schedule'
import type { V, Coating } from '../../../vessel/geometry'
import { sheet } from '../motor/die'
import { press, roll } from '../motor/pressingDie'
import { end, pin, top } from '../heavy/form'
import { cast, flint, silver, fog, orbit } from './marqueShell'
import { coal, edge, garnet, scrub } from './shop'

// Transverse die stations from undertray up to the sill of each lid.
// A short flat end and a broad wrap into the wheel arch define the
// forward-control shape. There is no second bumper behind the wing.
type Section=[y:number,w:number,z:number,lift:number]
const front:Section[]=[
  [.269,.807,2.105,-.001],[.246,.831,2.333,.033],[.254,.845,2.378,.038],
  [.267,.85,2.397,.035],[.278,.851,2.399,.028],[.286,.852,2.387,.028],
  [.306,.853,2.374,.017],[.415,.857,2.396,.003],[.428,.858,2.401,.012],
  [.441,.86,2.413,.005],[.449,.861,2.416,.004],[.459,.862,2.415,.001],
  [.465,.862,2.407,.001],[.473,.863,2.402,.002],
  [.552,.868,2.412,0],[.627,.873,2.412,.001],
  [.707,.879,2.412,.009],[.728,.878,2.412,.005],
  [.761,.881,2.408,.002],[.831,.878,2.398,.002],
  [.854,.862,2.389,.006],[.883,.786,2.183,.015],
]
const tail:Section[]=[
  [.238,.767,2.186,.021],[.238,.8,2.265,.023],[.251,.824,2.303,.019],
  [.267,.845,2.322,.012],[.291,.848,2.326,.011],[.312,.858,2.341,.006],
  [.333,.866,2.362,.006],[.356,.879,2.378,.006],[.371,.887,2.4,.004],
  [.393,.888,2.421,.001],[.419,.888,2.422,.001],[.435,.884,2.411,.002],
  [.441,.872,2.387,.003],[.455,.869,2.37,.006],
  [.503,.867,2.364,.007],[.706,.869,2.379,.009],
  [.774,.861,2.39,0],[.82,.851,2.395,.002],[.836,.848,2.397,.004],
  [.854,.838,2.39,.006],[.868,.82,2.358,.011],
  [.908,.799,2.312,.011],[.954,.787,2.226,.008],[.982,.736,2.148,.005],
]

function die(b:Car,f:number){
  const {fine,mid}=b
  // z is the fraction of the overhang left at each plan station.
  // Hold the first three stations level across the load aperture.
  const road=f>0
  // Stations on the nose carry the inner duct wall in the third field.
  // The centre section recedes behind the vanes. The outside shoulder
  // continues down the tip of the wing to the rocker, on one tangent.
  const plan=road?[
    [0,1,1],[.283,1,1],[.452,.999,1],[.535,.996,1],
    [.577,.994,.96],[.619,.991,.26],[.639,.989,.056],[.658,.987,0],
    [.768,.979,0],[.838,.964,0],[.894,.928,0],[.933,.867,0],
    [.963,.767,0],[.985,.615,0],[.997,.418,0],[1,.21,0],[1,0,0],
  ].filter((_,i)=>fine||!(mid?[2,4,6,10,14]:[2,4,5,6,8,10,12,14]).includes(i)):[
    [0,1,1],[.274,1,1],[.592,.995,1],[.749,.976,.999],[.841,.934,.997],
    [.896,.879,.991],[.944,.783,.977],[.974,.676,.928],[.993,.54,.806],[1,.392,.626],
    [.999,.273,.418],[.987,.157,.233],[.959,.069,.097],[.899,0,0],
  ].filter((_,i)=>fine||!(mid?[5,8,11]:[3,5,7,8,10,11,12]).includes(i))
  const all=road?front:tail
  const distant=road?[0,3,5,6,7,9,11,13,14,17,19,21]:[0,2,5,7,10,13,15,17,19,all.length-1]
  const stations=mid?all:all.filter((_,i)=>distant.includes(i))
  const sections=(s:number,[u,t,shoulder]:number[])=>stations.map(([y,w,h,c]):V=>{
    if(road){
      // Locate the service opening in the pressing, including the lower
      // roll and upper wipe. The wing overlaps its hem by just 9 mm.
      const draw=y===.286?.033:y===.306?.091:y===.415?.106:y===.428?.048:0
      const fold=y>=.286&&y<=.428?Math.min(1,(.428-y)/.122):0
      const kick=fold*.043*shoulder*(u/.535)
      const bed=y>=.552&&y<=.728&&u<=.283?.015:0
      // Turn the wipe down into the existing stone guard at .343.
      // Fold its whole section rather than ending the horizontal
      // extrusion abruptly at the wing. The load rail and lamp are
      // untouched, as is the outer point of the lower chin.
      const level=y+c*(1-t)
      const turn=Math.max(0,1-t/.59)
      const heel=Math.max(0,Math.min((level-.296)/.179,(.552-level)/.077))
      const roll=turn*turn*(3-2*turn)*heel
      // Slip under the wheelhouse draw at the common tangent.
      // The upper shoulder is further inboard there than the
      // return of the lens case. Ease out the tool over 98 mm.
      const lap=Math.max(0,1-t/.42)*Math.max(0,Math.min(1,(level-.492)/.212))
      return [s*(w*(u-kick)-.012*roll-.0086*lap),level-.132*roll,2.135+(h-2.135)*t-draw*shoulder-bed]
    }
    const collapse=Math.min(1,Math.max(0,(u-.676)*3))
    const foot=1.996
    // The aft mark remains on the flat upper land of the tail pressing.
    const land=u<=.274&&y>=.706&&y<=.82
    const tray=u<=.274&&y>=.455&&y<=.503
    const z=foot+(h-foot)*t
    return [s*w*u,y+c*collapse,f*(land?2.412:tray?2.387:z)]
  })
  const arc=(s:number,p:number[])=>{
    const row=sections(s,p)
    if(!road){
      // Fold the upper reveal clear of the production number and the
      // two plate lights, then rise into the constant badge support.
      const i=stations.findIndex(v=>v[0]===.706)
      const prev=row[i-1],next=row[i]
      const edge:V=[prev[0]*.25+next[0]*.75,.674,p[0]<=.274?-2.387:prev[2]*.25+next[2]*.75]
      row.splice(i,0,edge)
    }
    return row
  }
  const ribs=[...plan.slice(1).reverse().map(a=>arc(-1,a)),...plan.map(a=>arc(1,a))]
  const tool=(m:Coating,i:number,j:number)=>press(b,m,ribs,f,i,j)
  if(!mid){
    if(road){
      tool(coal,0,2)
      tool(seal,2,4)
      tool(cast,4,6)
      tool(b.ink,6,ribs[0].length-1)
      return
    }
    tool(coal,0,2)
    tool(cast,2,4)
    tool(coal,4,5)
    tool(b.ink,5,ribs[0].length-1)
    return
  }
  tool(coal,0,3)
  tool(road?flint:cast,3,5)
  tool(road?seal:iron,5,7)
  tool(cast,7,9)
  tool(flint,9,11)
  tool(coal,11,13)
  tool(b.ink,13,16)
  tool(b.ink,16,19)
  tool(b.ink,19,ribs[0].length-1)
}

// A matched pair of service cassettes sharing the lid seam at x=.612.
// X, distance aft, outward normal X. Both optical guides run level
// through the corner and continue onto the quarter as a side marker.
// Keep the four production sockets and their active areas at z=-2.445.
type Corner=[x:number,z:number,normal:number]
const glazing:Corner[]=[
  [.238,2.358,0],[.26,2.394,0],[.271,2.424,0],[.28,2.434,0],
  [.294,2.44,0],[.312,2.443,0],[.342,2.443,0],[.411,2.443,0],
  [.484,2.443,0],[.589,2.443,0],[.612,2.443,0],[.618,2.443,0],
  [.688,2.443,0],[.706,2.443,0],[.731,2.443,0],[.755,2.443,.022],
  [.778,2.441,.126],[.803,2.436,.305],[.831,2.424,.529],
  [.856,2.405,.712],[.874,2.384,.844],[.886,2.357,.937],
  [.892,2.328,.993],[.893,2.279,1],[.892,2.236,1],[.885,2.216,1],[.88,2.205,1],
]
export function liftback(b:Car,s:number){
  const line=glazing.filter((_,i)=>!(b.fine?[9,14]:b.mid?[1,3,7,9,14,17,21,25]:
    [1,2,5,7,8,9,10,11,14,17,19,21,23,25]).includes(i))
  return line.map(([x,z,u])=>{
    const v=Math.sqrt(1-u*u)
    const bury=Math.max(0,(2.236-z)*.714)
    const shoulder=Math.max(0,(.304-x)/.066)
    const h=.683,y=.594,half=.014
    const low=.548,top=.716,rim=.451,cap=.798-.017*shoulder-.022*u
    const p=(height:number,d:number):V=>[s*(x-u*(d+bury)),height,-z+v*d]
    const lamp=(height:number):V=>x>=.312&&x<=.755?
      [s*x,height,-2.445]:p(height,-.0015)
    return {x,h,cap,y,half,rim,toe:y-half,lip:y+half,top,low,p,lamp}
  })
}

// Shut all the way from the loading lip to the viewing slot. The lens
// rests deep in the return, with an opaque well behind the reversing
// louvres. The service split crosses paint, rubber and light guides.
function casework(b:Car,s:number) {
  // Flat portion of the sealed lamp housing. Only the service seam
  // and two ends need stations here. The independent optical strips
  // retain all marker splits and sockets.
  const course=liftback(b,s).filter(({x})=>x<=.312||x>=.755||x===.612||x===.618)
  const rows=course.map(({x,cap,rim,top,low,p})=>{
    const joint=x===.612||x===.618?.003:0
    return [
      p(rim-.052,.092),p(rim-.035,.044),p(rim-.027,.026),
      p(rim-.016,.018),p(rim-.009,.018),p(rim,.024),
      p(rim+.013,.024),p(low-.034,.012),p(low-.019,.007),
      p(low-.009,.007),p(low-.005,.013+joint),p(low+.003,.027+joint),
      p(top-.002,.025+joint),p(top+.001,.011+joint),p(top+.006,.006),
      p(top+.013,.006),p(top+.018,.01),p(cap-.021,.013),
      p(cap,.035),p(cap+.017,.094),
    ]
  })
  const divide=course.findIndex(k=>k.x===.612)
  const stamp=(m:Coating,i:number,j:number)=>{
    if(divide<0){press(b,m,rows,-s,i,j);return}
    press(b,m,rows.slice(0,divide+1),-s,i,j)
    press(b,seal,rows.slice(divide,divide+2),-s,i,j)
    press(b,m,rows.slice(divide+1),-s,i,j)
  }
  if(!b.mid){
    const draw=rows.map(r=>[r[0],r[6],r[8],r[11],r[12],r[19]])
    press(b,cast,draw,-s,0,1)
    press(b,b.ink,draw,-s,1,2)
    press(b,orbit,draw,-s,2,4)
    press(b,b.ink,draw,-s,4)
    return
  }
  if(!b.fine){
    const form=rows.map(r=>[r[0],r[3],r[4],r[6],r[8],r[11],r[12],r[14],r[15],r[18],r[19]])
    press(b,cast,form,-s,0,2)
    press(b,seal,form,-s,2,3)
    press(b,b.ink,form,-s,3,4)
    press(b,orbit,form,-s,4,7)
    press(b,flint,form,-s,7,8)
    press(b,b.ink,form,-s,8)
    return
  }
  stamp(coal,0,3);stamp(flint,3,4)
  stamp(seal,4,6);stamp(b.ink,6,9)
  stamp(coal,9,11);stamp(orbit,11,12)
  stamp(seal,12,14);stamp(flint,14,15)
  stamp(b.ink,15,18);stamp(b.ink,18,19)
}

function charging(b:Car){
  // A flush upper hinge, V seal and return enclosing one load-bearing
  // charge door. Keep the badge directly on the central datum, even
  // in the skyline drawing. The die underneath drops into its pocket.
  const {t,mid,fine}=b
  const face=end(1),lip=[
    [0,.749],[.179,.749],[.203,.748],[.218,.741],[.227,.724],[.23,.698],
    [.23,.605],[.226,.585],[.218,.575],[.176,.538],[.158,.529],[.138,.527],[0,.527],
  ].filter((_,i)=>fine||!(mid?[1,4,7,10]:[1,3,4,6,7,9,11]).includes(i))
  const contour=[...lip,...lip.slice(1,-1).reverse().map(([x,y])=>[-x,y])]
  const perimeter=contour.map(([x,y])=>{
    // The debossed badge occupies y=.651… .7372. Fold a narrower
    // hinge bead at the top and extend its return under the bonnet.
    const taper=y>.631?5.4:9.6
    const p=(k:number,z:number):V=>[x*(1-4.3*k),.631+(y-.631)*(1-taper*k),z]
    return [p(0,y>.734?2.316:2.389),p(0,2.408),p(.002,2.41),p(.005,2.404),
      p(.009,2.404),p(.011,2.411),p(.013,2.412)]
  })
  const closed=[...perimeter,perimeter[0]]
  if(mid){
    press(b,b.ink,closed,-1,0,2)
    press(b,seal,closed,-1,2,4)
    press(b,b.ink,closed,-1,4,6)
  }else press(b,seal,closed.map(r=>[r[0],r[2],r[6]]),-1)
  t.face(perimeter.map(a=>a[6]),b.ink,face[0])
  if(!mid)return
  // Thumb recess below the push catch. The two ultrasonic sensors
  // have their own compliant collars, away from the working door.
  edge(b,[0,.562,2.416],face,seal,.132,.021,.015,.009)
  edge(b,[0,.557,2.42],face,flint,.103,.008,.011,.003)
  for(const s of sides){
    const probe:V=[s*.273,.607,2.408]
    t.turn(iron,probe,[[-.021,.016],[0,.016],[.003,.014],[.003,.01]],fine?18:10,face)
    // Carry the cell through the nose pressing. The back of the glass
    // bears on the inside of the collar below the polished outer ring.
    t.turn(fog,probe,[[-.016,.0115],[.0027,.0115],[.0045,.009],[.0045,0]],fine?16:8,face)
  }
}

function shutter(b:Car){
  const {t,mid,fine}=b
  const ice=b.theme==='ice',dust=b.theme==='badlands'
  const count=mid?ice?2:dust?4:3:2
  // Real rolled airfoils in the recess. The outer ends rake forward
  // into the side pockets. In the cold specification broader shutters
  // close against one another when the traction pack is below duty.
  for(let i=0;i<count;i++){
    const k=(i+.5)/count,y=.306+.108*k,z=2.354+.019*k
    const h=(ice?.043:.058)/count,w=.486+.048*k
    const fins=(mid?[-1,-.88,-.436,0,.436,.88,1]:[-1,-.82,0,.82,1]).map(u=>{
      const run=Math.abs(u)
      const p=(a:number,d:number):V=>[w*u,y+a,z+d+.019*run*run]
      return [p(-h*.35,-.103),p(-h*.53,-.017),p(-h*.33,-.002),
        p(-h*.078,0),p(.263*h,-.001),p(.433*h,-.009),p(.72*h,-.104)]
    })
    if(!mid){
      press(b,cast,fins.map(r=>[r[0],r[2],r[4],r[6]]),1)
      continue
    }
    press(b,seal,fins,1,0,2)
    press(b,flint,fins,1,2,3)
    press(b,ice?iron:steel,fins,1,3,4)
    press(b,cast,fins,1,4,6)
  }

  // Sweep a shallow chin below the inlet. Only its leading edge is
  // exposed metal. Tuck both ends under the painted brake-air cheek.
  const lip=[[0,.27,2.416],[.355,.27,2.416],[.414,.271,2.415],
    [.454,.276,2.413],[.492,.288,2.409],[.531,.31,2.404],
    [.569,.344,2.398],[.598,.367,2.394],[.628,.378,2.392],
    [.683,.381,2.388],[.734,.378,2.376],[.775,.365,2.349],
    [.803,.339,2.282]].filter((_,i)=>mid||![1,3,5,7,10,11].includes(i))
  const jaw=[...lip.slice(1).reverse().map(([x,y,z])=>[-x,y,z]),...lip].map(([x,y,z])=>{
    const p=(h:number,d:number):V=>[x,y+h,z+d]
    return [p(-.017,-.104),p(-.009,-.009),p(-.003,0),
      p(.003,0),p(.008,-.003),p(.011,-.013),p(.019,-.102)]
  })
  if(!mid){
    press(b,flint,jaw.map(r=>[r[0],r[2],r[4],r[6]]),1)
    return
  }
  press(b,coal,jaw,1,0,2);press(b,flint,jaw,1,2,3)
  press(b,silver,jaw,1,3,4);press(b,cast,jaw,1,4,6)
  if(fine){
    // Set the condenser supports behind the operating louvres.
    for(const x of [-.386,-.226,-.081,.081,.226,.386])
      t.beam(iron,[x,.303,2.321],[x,.42,2.33],.009,.021)
  }
  for(const s of sides){
    // Flared cheek moulding carries a replaceable scuff pad. Return
    // it under the side wall rather than ending in a floating plate.
    const rows=[[.519,.329,2.352],[.552,.355,2.381],[.601,.391,2.399],
      [.657,.396,2.393],[.713,.394,2.384],[.763,.381,2.372],
      [.805,.36,2.341],[.835,.341,2.29],[.849,.333,2.2]].map(([x,y,z])=>{
      const p=(h:number,d:number):V=>[x*s,h,z+d]
      return [p(y,-.072),p(y+.003,-.007),p(y+.004,0),p(.408,.008),
        p(.423,.012),p(.431,.009),p(.436,-.046)]
    })
    press(b,coal,rows,s,0,2)
    press(b,b.ink,rows,s,2,5)
    press(b,iron,rows,s,5,6)
    if(!fine)continue
    t.turn(steel,[.62*s,.505,2.407],[[-.032,.016],[-.004,.016],[0,.013],[0,.01]],14,end(1))
    t.pipe(seal,[.62*s,.505,2.39],[.62*s,.505,2.406],.011,12)
  }
}

function bonnet(b:Car){
  const {t,mid,fine}=b
  // Make a shallow full-width lid. Above the outboard rail the
  // pressing breaks along the front wing. The last three stations
  // turn down into the reveal above the charge door. Keep the gap
  // between the lid and the wing a constant 6 mm right round the tip.
  // z, half width, height, pullback of the outside corner.
  const sections=[
    [1.453,.788,.958,0],[1.559,.814,.978,0],[1.72,.815,.974,0],
    [1.944,.816,.956,0],[2.159,.814,.933,.008],[2.284,.813,.919,.027],
    [2.355,.804,.908,.052],[2.391,.799,.901,.072],
    [2.402,.797,.893,.078],[2.407,.795,.879,.08],[2.389,.788,.85,.08],
  ]
  for(const s of sides){
    const ribs=sections.filter((_,i)=>fine||!(mid?[2,8]:[2,4,6,8]).includes(i)).map(([z,w,y,corner])=>{
      const p=(k:number,h:number):V=>[s*w*k,y+h,z-corner*k*k*k*k*k*k]
      const edge=.805
      return [p(0,0),p(.47,-.002),p(edge,-.009),p(edge+.003/w,-.013),p(edge+.006/w,-.009),
        p(.852,-.003),p(.919,-.002),p(.964,-.009),p(.992,-.027),p(1,-.047),p(.933,-.09)]
    })

    if(!mid){
      press(b,b.ink,ribs.map(r=>[r[0],r[2],r[6],r[9],r[10]]),s)
      continue
    }
    press(b,b.ink,ribs,s,0,2)
    press(b,iron,ribs,s,2,4)
    press(b,b.ink,ribs,s,4,8)
    press(b,b.ink,ribs,s,8)
    const points:V[]=[[.132,.972,1.516],[.298,.969,1.538],[.468,.965,1.565]]
    for(let i=1;i<points.length;i++){
      const [x,y,z]=points[i-1],[u,h,k]=points[i]
      t.beam(coal,[x*s,y,z],[u*s,h,k],.014,.03)
    }
    if(fine)t.pipe(flint,[s*.317,.942,1.583],[s*.317,.981,1.588],.014,12,.009)
  }
}

// The side press runs from the back edge of the wheelhouse right round
// to the loading panel. At the pane the last two returns follow the
// rake of the glass exactly. Retain the wide spot-weld flange beneath
// the seal. This also covers the black end cap of the passenger cell.
function cheeks(b:Car,s:number){
  const rows=[
    // distance aft, shoulder, waist, lower swage, inner corner, edge
    [2.011,.837,.912,.433,.682,.996],
    [2.052,.878,.955,.424,.683,1.036],
    [2.091,.882,.956,.417,.671,1.018],
    [2.108,.881,.951,.416],
    [2.165,.88,.927,.413],
    [2.249,.876,.884,.414],
    [2.321,.869,.846,.422],
    [2.375,.843,.801,.441,.585,.893],
    [2.391,.814,.78,.463,.499,.876],
    [2.403,.77,.761,.485,.407,.833],
    [2.407,.616,.727,.501,.303,.782],
  ].filter((_,j)=>b.mid||![3,4,6,8].includes(j)).map(([z,x,y,h,l,k])=>{
    const v=(2.375-z)/.284
    const u=l??.585+.086*v,r=k??.893+.125*v
    const p=(x:number,y:number):V=>[s*x,y,-z]
    const line=[p(x-.173,h+.014),p(x-.064,h-.007),p(x-.035,h),
      p(x-.007,h+.04),p(x-.001,h+.075),p(x,y-.117),
      p(x-.002,y-.026),p(x-.004,y),p(x-.019,y+.025),
      p(x-.095,r+.017),p(u+.024,r+.009),p(u,r),p(u-.031,r-.079)]
    return b.mid?line:[line[0],line[2],line[4],line[7],line[8],line[9],line[11],line[12]]
  })
  // Close the short return under the reflector, also in the skyline mesh.
  const limit=rows[0].length-2
  press(b,b.ink,rows,s,0,limit)
  press(b,seal,rows,s,limit)
  const a=rows.at(-1)!
  const toe:V=[s*.483,.653,-2.397]
  for(let i=1;i<a.length;i++)b.t.face([a[i-1],a[i],toe],b.ink,[0,0,-1])
  b.t.face([a.at(-1)!,a[0],toe],b.ink,[0,0,-1])
}

// Pull the full width of a gloved hand from the shadow below the lip.
// Ends follow the face round the observation window. No bolt-on boss.
function latch(b:Car){
  const draw=[
    [-.293,.829,2.377],[-.247,.84,2.394],[-.183,.848,2.405],
    [-.119,.85,2.409],[.119,.85,2.409],[.183,.848,2.405],
    [.247,.84,2.394],[.293,.829,2.377],
  ].filter((_,i)=>b.mid||![1,3,4,6].includes(i))
  const rows=draw.map(([x,y,z])=>{
    const p=(v:number,u:number):V=>[x,y+v,-z-u]
    return [p(-.024,-.037),p(-.02,.001),p(.004,.003),
      p(.008,.021),p(.016,.023),p(.022,.015),p(.028,-.038)]
  })
  press(b,coal,rows,-1,0,3)
  press(b,b.mid?silver:flint,rows,-1,3,5)
  press(b,b.ink,rows,-1,5)
  if(b.fine)edge(b,[0,.849,-2.416],end(-1),cast,.08,.012,.019,.004)
}

function loading(b:Car){
  const {t,mid,fine}=b
  // Folded loading lip. The side bosses retain the rub plate clear
  // of both the registration panel and the lamp service opening.
  roll(b,cast,[[-2.435,.522,.021,.013,0,.417],[-2.411,.589,.029,.015,0,.413],
    [-2.298,.657,.034,.017,0,.408]])
  latch(b)
  const f=end(-1)
  for(const s of sides){
    cheeks(b,s)
    casework(b,s)
  }
  if(mid){
    for(const s of sides){
      if(!fine)continue
      for(let j=0;j<5;j++){
        const x=s*(.071+j*.094)
        edge(b,[x,.444,-2.385],top,iron,.054,.069,.027,.008)
      }
      pin(b,[s*.451,.423,-2.436],f,.008)
    }
    if(fine)scrub(b,[0,.414,-2.435],f,.661,.017,591)
  }
  // The lower screen is recessed into the door. Its folded seals
  // stop at both side columns, below the swept main rear window.
  const n=fine?12:mid?8:4
  const edgeLoop=(j:number,v:number,d=0):V=>{
    const u=2*j/n-1
    return [(.585+.086*v)*u,.902+.125*v-.009*u*u,-2.399+.024*u*u+.284*v+d]
  }
  for(let i=0;i<n;i++){
    const c=edgeLoop(i,0),d=edgeLoop(i+1,0),a=edgeLoop(i,1),r=edgeLoop(i+1,1)
    sheet(b,fog,c,a,r,d,[0,1,-1])
    for(const k of [0,1]){
      const u=edgeLoop(i,k),v=edgeLoop(i+1,k)
      sheet(b,orbit,u,v,edgeLoop(i+1,k,.137),edgeLoop(i,k,.137),[0,2*k-1,-.2])
      if(mid)t.beam(seal,u,v,.016,.014)
    }
    if(fine)for(const k of [.28,.587])t.beam(steel,edgeLoop(i,k,-.002),edgeLoop(i+1,k,-.002),.002,.003)
  }
  for(const i of [0,n]){
    const a=edgeLoop(i,0),c=edgeLoop(i,1)
    t.beam(coal,a,c,.024,.019)
  }
  edge(b,[0,.328,-2.383],f,garnet,.143,.027,.071,.007)
}

export function namiEnds(b:Car){
  die(b,1)
  die(b,-1)
  bonnet(b)
  charging(b)
  shutter(b)
  loading(b)
}
