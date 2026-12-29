import { type Car, sides, steel, iron, seal, alloy } from '../../../urban/fleet/schedule'
import { type Coating, type V } from '../../../vessel/geometry'
import { roll, press, type Landing } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { bonnet } from '../motor/bonnet'
import { end, top, pin } from '../heavy/form'
import { orbit, flint, silver, cast } from './marqueShell'
import { coal, edge, garnet } from './shop'

// The tail stamping retains the original lamp lands. The front
// uses a separate die to house the optics and the cooling circuit.
const shoulder=[
  [0,2.354,0,1,0,.803,  0,2.125,.858],
  [.156,2.353,.012,1,-.002,.802,  .138,2.125,.857],
  [.258,2.352,.022,.999,-.003,.801,  .224,2.124,.857],
  [.403,2.349,.035,.999,-.004,.793,  .35,2.122,.856],
  [.547,2.343,.064,.998,-.003,.784,  .476,2.12,.855],
  [.67,2.332,.133,.991,.002,.775,  .565,2.116,.854],
  [.765,2.313,.242,.968,.008,.764,  .642,2.112,.847],
  [.813,2.295,.466,.886,.013,.763,  .695,2.104,.834],
  [.847,2.268,.729,.684,.019,.764,  .731,2.096,.822],
  [.866,2.24,.869,.495,.023,.77,  .754,2.086,.813],
  [.876,2.212,.959,.284,.026,.778,  .77,2.076,.804],
  [.881,2.171,.999,.018,.028,.796,  .782,2.061,.795],
  [.876,2.117,.976,-.212,.03,.823,  .791,2.042,.789],
  [.843,2.061,.814,-.581,.031,.843,  .795,2.02,.791],
  [.812,2.032,.53,-.848,.036,.862,  .793,1.998,.794],
]

function tailPress(b:Car){
  const {mid,fine}=b
  const f=-1
  const sweep=(row:number[],s:number)=>{
    const [x,z,u,v,l,y,inside,back,crown]=row
    const p=(d:number,h:number):V=>[s*(x+u*d),h,f*(z+v*d)]
    // A constant inset folds over itself as soon as the radius of
    // the corner becomes shorter than the return. Blend to a separate
    // weld line inside the wing and stop the normal sweep at 21 mm.
    const root=(height:number):V=>[s*inside,height,f*back]
    const shelf:V=[s*(.62*(x-u*.021)+.38*inside),
      y+.34*(crown-y),f*(.62*(z-v*.021)+.38*back)]
    const lower=l+.234
    const kick=l*.372
    const relief=-.032
    const room=x<.261?-.038:0
    const rim=.327
    const r=.493
    const line=[
      root(lower+.034),p(-.021,lower-.008),
      p(.041,lower),p(.054,lower+.012),p(.055,lower+.022),
      p(.039,rim-.014+l),p(.026,rim+l),
      p(relief+.013,rim+.017+l),p(relief,rim+.041+l),
      p(relief,r-.021+kick),p(-.008+room,r-.012+kick),
      p(.041+room,r+kick),p(.047+room,r+.014+kick),
      p(.046+room,.513+kick),p(.033+room,.528+kick),
      p(.026,.595+kick),p(.034,y-.048),p(.044,y-.026),
      p(.038,y-.012),p(.025,y-.003),p(-.021,y),
      shelf,root(crown),
    ]
    if(!mid)return [line[0],line[2],line[6],line[7],line[9],line[11],line[14],line[17],line[19],line[22]]
    return line
  }
  const stations=fine?shoulder:shoulder.filter((_,i)=>!(mid?[1,9,13]:[1,3,5,7,9,11,13]).includes(i))
  const rows=[...stations.slice(1).reverse().map(r=>sweep(r,-1)),...stations.map(r=>sweep(r,1))]
  const paint=(m:Coating,i:number,j:number)=>press(b,m,rows,f,i,j)
  if(!mid){
    paint(coal,0,2)
    paint(seal,2,5)
    paint(b.ink,5,9)
    return
  }
  paint(coal,0,3)
  paint(fine?flint:cast,3,4)
  paint(cast,4,6)
  paint(coal,6,8)
  paint(seal,8,10)
  paint(iron,10,11)
  paint(cast,11,14)
  paint(b.ink,14,17)
  paint(b.ink,17,20)
  paint(b.ink,20,22)
}

// Both lamps share a die with the outer wing and the lower air box.
// The guide itself is on the surveyed plane. Its return bends into a
// 55 mm deep pocket, cut into the pressing rather than added onto it.
// X, Z, plan normal, bottom and top of lens, crown, sill lift,
// cooling depth and the X/Z/Y coordinates of the bonnet seam.
type Rail=[number,number,number,number,number,number,number,number,number,number,number,number]
const rails:Rail[]=[
  [0,    2.406, 0,1,       .527,.611,.737, 0,   .168, 0,   2.106,.737],
  [.172, 2.405, 0,1,       .542,.617,.735, .001,.171, .15, 2.106,.736],
  [.211, 2.422, 0,1,       .567,.617,.728, .001,.183, .186,2.105,.735],
  [.232, 2.431, 0,1,       .542,.624,.725, .001,.19,  .207,2.104,.735],
  [.273, 2.436, 0,1,       .517,.632,.721, .001,.192, .24, 2.104,.734],
  [.379, 2.439, .002,1,    .501,.643,.717, .003,.195, .335,2.101,.733],
  [.506, 2.438, .009,1,    .497,.651,.711, .005,.191, .446,2.097,.732],
  [.543, 2.437, .013,1,    .496,.652,.709, .006,.169, .478,2.096,.731],
  [.573, 2.436, .017,1,    .496,.654,.708, .007,.062, .505,2.095,.73],
  [.602, 2.435, .021,1,    .497,.655,.707, .008,.034, .531,2.094,.73],
  [.628, 2.434, .026,1,    .498,.656,.706, .009,.039, .554,2.093,.729],
  [.671, 2.433, .035,.999, .501,.657,.706, .011,.148, .591,2.092,.728],
  [.739, 2.433, .098,.995, .514,.658,.707, .014,.143, .651,2.088,.726],
  [.771, 2.428, .224,.974, .523,.658,.708, .016,.056, .679,2.086,.724],
  [.799, 2.417, .395,.919, .532,.657,.71,  .018,.031, .699,2.083,.723],
  [.831, 2.396, .608,.794, .546,.655,.711, .021,.026, .72, 2.08, .721],
  [.858, 2.368, .81,.586,  .561,.652,.713, .024,.026, .741,2.074,.718],
  [.88,  2.328, .935,.354, .579,.647,.715, .027,.027, .758,2.068,.714],
  [.895, 2.269, .988,.148, .592,.637,.718, .03, .028, .77, 2.058,.711],
  [.899, 2.224, .999,.022, .597,.625,.722, .032,.029, .777,2.051,.707],
  [.897, 2.165, .996,-.09, .598,.62, .726, .034,.03,  .785,2.038,.704],
  [.883, 2.107, .93,-.36,  .597,.623,.731, .035,.029, .791,2.028,.702],
  [.85,  2.057, .796,-.605,.593,.627,.736, .036,.028, .798,2.013,.701],
  [.81,  2.027, .565,-.825,.585,.633,.733, .037,.028, .802,1.993,.698],
]

// Follow the exact cut of the corner as it disappears down the flank.
// Only the leading turn guide carries the scheduled emission.
export function wingGuide(b:Car,s:number){
  if(!b.mid)return
  const arc=rails.slice(13,19)
  const rows=arc.map(([x,z,u,v,lo,hi],i)=>{
    const y=.596+.017*i/(arc.length-1)
    const h=Math.min(.01,.32*(hi-y),.32*(y-lo))
    const p=(k:number,d:number):V=>[s*(x-u*d),y+h*k,z-v*d]
    const depth=i===arc.length-1?.041:.069
    return [p(-1.31,depth),p(-1,.006),p(-.7,.003),p(.7,.003),p(1,.006),p(1.31,depth)]
  })
  press(b,coal,rows,s,0,1)
  press(b,silver,rows,s,1,2)
  press(b,flint,rows,s,2,3)
  press(b,cast,rows,s,3,5)
  for(const i of [0,rows.length-1]){
    const [,,u,v]=arc[i]
    b.t.face(rows[i],coal,i?[s*v,0,-u]:[-s*v,0,u])
  }
}

function frontPress(b:Car){
  const {fine,mid}=b
  // Keep the lens corners, ducts and both metal lands at every level.
  const keep=mid?[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,22,23]:
    [0,1,2,4,7,9,11,12,14,15,16,17,18,19,21,23]
  const course=fine?rails:keep.map(i=>rails[i])
  const station=([x,z,u,v,lo,hi,h,r,draw,w,back,root]:Rail,s:number)=>{
    const p=(d:number,y:number):V=>[s*(x-d*u),y,z-d*v]
    const foot=(y:number):V=>[s*w,y,back]
    const mouth=.248+.94*r,deck=.429+.5*r
    const split=.182+r
    const aperture=Math.min(1,Math.max(0,(x-.211)/.049),Math.max(0,(z-2.224)/.086))
    const mount=.011+.044*aperture
    const lean=x>.8?0:Math.max(0,Math.min(1,(.217-x)/.046))
    const shoulder=p(.063,h)
    const tie:V=[shoulder[0]*.58+.42*s*w,h+.32*(root-h),shoulder[2]*.58+.42*back]
    // In one section from the undertray to the outer hem of the lid.
    // The pressure rail is proud below the badge and levels out over
    // the inner brake duct. The lower lip closes into the wing behind it.
    const a=[
      foot(split+.024),p(.052,split-.004),p(.015,split),
      p(.01,split+.009),p(.011,split+.019),p(.016,split+.023),
      p(.037,split+.027),p(.033,mouth-.011),p(.029,mouth),
      p(.036,mouth+.01),p(draw,mouth+.025),p(draw+.004,deck-.024),
      p(.023,deck-.009),p(.014,deck+.001),p(.01,deck+.014),
      p(.008-.025*lean,lo-.026),p(.009-.018*lean,lo-.011),p(.013,lo),
      p(.019,lo+.004),p(mount+.011,lo+.009),p(mount,hi-.008),
      p(.014,hi-.004),p(.006,hi),p(.001,hi+.007),
      p(0,hi+.016),p(.008,h-.016),p(.029,h-.004),shoulder,tie,foot(root),
    ]
    const selection=fine?null:mid?
      [0,2,4,6,8,9,10,11,12,14,16,17,18,19,20,21,22,24,25,27,29]:
      [0,2,5,8,9,10,11,12,13,17,19,20,22,24,27,29]
    const row=selection?selection.map(i=>a[i]):a
    if(!mid)return row
    // Upper half of the lamp rises to the light guide. The projectors
    // below sit further back. Fade the step to a straight ruling at
    // both jambs to leave a single continuous face on the painted wing.
    const bottom=a[19][1],height=a[20][1]-bottom
    const edge=.578+.008*Math.max(0,Math.min(1,(x-.39)/.28))
    const y=Math.max(bottom+.24*height,Math.min(bottom+.66*height,edge))
    const lift=Math.min(aperture,Math.max(0,(z-2.341)/.084))
    const ridge=x>.76?.01:.002
    const prism=(at:number,d:number)=>{
      const base=mount+.011*(1-(at-bottom)/height)
      return p(base+(d-base)*lift,at)
    }
    const remain=bottom+height-y
    row.splice(fine?20:14,0,
      prism(y-Math.min(.006,.1*height),.047),prism(y,.011),
      prism(y+Math.min(.003,.09*height),ridge),prism(y+.58*remain,ridge+.001),
      prism(y+.81*remain,.023))
    return row
  }
  const sections=[...course.slice(1).reverse().map(r=>station(r,-1)),...course.map(r=>station(r,1))]
  const coat=(m:Coating,a:number,c:number)=>press(b,m,sections,1,a,c)
  // Split only across existing press lines. At the end of each masked
  // face the next finish starts on the very same pair of vertices.
  const mask=(base:Coating,inside:Coating,a:number,c:number,left:number,right:number,second?:[number,number])=>{
    const i=course.length-1
    const bounds=[0,left,right,...(second??[]),23].map(n=>course.indexOf(rails[n]))
    for(let k=1;k<bounds.length;k++){
      const low=bounds[k-1],high=bounds[k]
      if(high===low)continue
      const m=k%2?base:inside
      if(!low)press(b,m,sections.slice(i-high,i+high+1),1,a,c)
      else {
        press(b,m,sections.slice(i+low,i+high+1),1,a,c)
        press(b,m,sections.slice(i-high,i-low+1),1,a,c)
      }
    }
  }
  if(!mid){
    coat(coal,0,2)
    coat(b.ink,2,3)
    mask(b.ink,coal,3,5,0,7,[9,12])
    mask(b.ink,seal,5,6,0,7,[9,12])
    mask(b.ink,coal,6,8,0,7,[9,12])
    coat(b.ink,8,9)
    mask(b.ink,orbit,9,12,2,19)
    coat(b.ink,12,15)
    return
  }
  const paint=b.ink
  // Central cooler, separate side coolers and a dark visor around the
  // corner lamps. No painted support pillars across a false opening.
  const shutter=(m:Coating,a:number,c:number)=>mask(paint,m,a,c,0,7,[10,12])
  const housing=(m:Coating,a:number,c:number)=>mask(paint,m,a,c,2,19)
  if(fine){
    coat(coal,0,3)
    coat(flint,3,4)
    coat(coal,4,6)
    coat(paint,6,9)
    shutter(cast,9,10)
    shutter(seal,10,11)
    shutter(coal,11,12)
    coat(paint,12,15)
    coat(paint,15,17)
    housing(flint,17,18)
    housing(coal,18,19)
    housing(orbit,19,20)
    housing(seal,20,21)
    housing(orbit,21,24)
    housing(coal,24,25)
    housing(seal,25,27)
    coat(paint,27,31)
    coat(paint,31,34)
  }else{
    coat(coal,0,3)
    coat(paint,3,5)
    shutter(coal,5,6)
    shutter(seal,6,7)
    shutter(coal,7,8)
    coat(paint,8,11)
    housing(cast,11,13)
    housing(orbit,13,14)
    housing(seal,14,15)
    housing(orbit,15,18)
    housing(coal,18,19)
    housing(seal,19,21)
    coat(paint,21,23)
    coat(paint,23,25)
  }
}

// Positive-down closed leading edge and a folded trailing edge. Blades
// have depth so the open areas stay dark from a low driver's viewpoint.
function cooling(b:Car,s:number){
  if(!b.mid)return
  const {t,fine}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const frost=b.theme==='ice',copper=b.theme==='badlands'
  const n=frost?3:copper?5:4
  const pitch=.155/n
  for(let i=0;i<n;i++){
    const y=.261+pitch*(i+.5)
    const vane=(x:number,drop:number,z:number)=>{
      const v=(h:number,d:number)=>p(x,y+h+drop,z-d)
      const chord=(frost?.63:.32)*pitch
      return [v(-chord,.132),v(-.004,.007),v(.001,0),v(.004,.002),v(chord,.129)]
    }
    const land=[vane(0,0,2.371-i*.002),vane(.251,.001,2.37-i*.002),
      vane(.451,.005,2.364-i*.002),vane(.587,.008,2.356-i*.002)]
    press(b,coal,land,s,0,2)
    press(b,frost?silver:flint,land,s,2,3)
    press(b,cast,land,s,3)
  }
  for(let j=0;j<2;j++){
    const x=.684+j*.043
    // Brake-cooling vanes hook into the upper and lower throat.
    const blade=(y:number,d:number,z:number)=>{
      const v=(a:number,h:number)=>p(x+a+d,y,z-h)
      return [v(-.021,.103),v(-.01,.008),v(-.004,0),v(.003,.002),v(.016,.078)]
    }
    const blades=[blade(.251,.009,2.352),blade(.313,.004,2.379),
      blade(.411,-.009,2.39),blade(.451,-.017,2.372)]
    press(b,seal,blades,-s,0,2)
    press(b,flint,blades,-s,2,3)
    press(b,cast,blades,-s,3)
  }
  if(!fine)return
  const count=copper?19:14
  for(let j=0;j<count;j++){
    const x=.017+.514*j/count
    t.beam(iron,p(x,.27,2.264),p(x,.427,2.292),copper?.008:.011,.024)
  }
  // A rolled shear web bears on the air box and the back of each vane.
  t.beam(cast,p(.413,.252,2.334),p(.405,.444,2.346),.061,.018,.004)
  for(const x of [.18,.453]){
    const z=x<.2?2.373:2.403
    pin(b,p(x,.225+.009*x,z),end(1),.006,steel)
  }
}

// The wake is attached at the bottom of the hatch, above a full-width
// stone shield. Three vertical diffuser fences bolt to the undertray.
function returnAir(b:Car,s:number){
  const {t,fine,mid}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,-z]
  const r=[
    [.265,.312,.499,2.334],[.299,.319,.488,2.352],[.407,.34,.471,2.357],
    [.614,.354,.459,2.353],[.715,.352,.47,2.336],[.797,.332,.489,2.317],
    [.837,.299,.511,2.295],[.87,.278,.528,2.246],[.878,.271,.52,2.168],
  ].map(([x,y,h,z])=>[
    p(x-.034,y-.034,z-.091),p(x,y-.019,z-.008),p(x,y,z),
    p(x-.002,y+.012,z-.009),p(x-.018,y+.029,z-.055),
    p(x-.018,h-.023,z-.054),p(x,h-.014,z-.012),p(x,h,z+.017),
    p(x,h+.019,z+.012),p(x-.032,h+.039,z-.089),
  ])
  if(!mid){
    const rail=r.filter((_,i)=>![1,3,5].includes(i)).map(a=>[a[0],a[2],a[4],a[5],a[7],a[9]])
    press(b,cast,rail,-s,0,2)
    press(b,coal,rail,-s,2,3)
    press(b,b.ink,rail,-s,3)
    return
  }
  press(b,cast,r,-s,0,2)
  press(b,b.ink,r,-s,2,4)
  press(b,coal,r,-s,4,6)
  press(b,b.ink,r,-s,6,9)
  for(let j=0;j<3;j++){
    const x=.161+.187*j
    const side=(d:number)=>[
      p(x+d,.185,2.045),p(x+d,.2,2.262),p(x+d,.247,2.388),
      p(x+d,.299,2.372),p(x+d,.26,2.085),
    ]
    const a=side(-.011),c=side(.011)
    t.face(a,iron,[-s,0,0]);t.face(c,cast,[s,0,0])
    for(let k=0;k<5;k++){
      const u=(k+1)%5
      sheet(b,k===2?flint:coal,a[k],c[k],c[u],a[u],[0,a[u][2]-a[k][2],a[k][1]-a[u][1]])
    }
  }
  // Exhaust venting for the aft power pack discharges below the lamp.
  t.beam(steel,p(.271,.397,2.337),p(.744,.418,2.342),.013,.03)
  for(const [x,h] of [[.301,.399],[.731,.417]]){
    t.beam(cast,p(x,h,2.345),p(x,h,2.285),.021,.023)
  }
  if(!fine)return
  for(let j=0;j<12;j++){
    const x=.317+.033*j
    t.beam(iron,p(x,.347,2.325),p(x+.025,.469,2.336),.011,.019)
  }
  pin(b,p(.715,.482,2.35),end(-1),.008,alloy)
}

function lids(b:Car){
  const nose:Landing[]=[
    [1.143,.733,.024,.015,0,.821],[1.228,.748,.041,.023,0,.828],
    [1.583,.745,.046,.024,0,.819],[1.876,.701,.038,.018,0,.772],
    [2.118,.661,.032,.016,0,.732],[2.247,.625,.024,.015,0,.717],
    [2.318,.573,.016,.009,0,.706],
  ]
  bonnet(b,nose)
  roll(b,b.ink,[[-2.302,.759,.045,.018,0,.795],[-2.254,.812,.064,.027,0,.827],
    [-2.154,.802,.067,.036,0,.851],[-2.053,.762,.055,.031,0,.878]],true)
  // A pressure lip is stowed above dark pivot pockets. Keep the coat
  // visible around its ends rather than spanning the car with a block.
  roll(b,cast,[[-2.353,.593,.017,.009,0,.838],[-2.303,.716,.022,.012,0,.856],
    [-2.188,.773,.021,.012,0,.869],[-2.117,.759,.014,.009,0,.879]])
  edge(b,[0,.837,-2.361],end(-1),garnet,.508,.018,.035,.008)
  if(!b.mid)return
  for(const s of sides){
    roll(b,b.ink,[[1.133,.069,.039,.017,s*.802,.825],[1.517,.083,.041,.023,s*.791,.84],
      [1.822,.084,.038,.029,s*.77,.804],[2.023,.081,.031,.018,s*.729,.757],
      [2.147,.076,.024,.013,s*.702,.724],[2.261,.057,.017,.009,s*.684,.691]],true)
    if(!b.fine)continue
    pin(b,[s*.585,.881,-2.233],top,.008)
    for(let i=0;i<4;i++){
      const z=1.232+.026*i
      b.t.beam(iron,[s*.191,.872,z],[s*.403,.87,z],.011,.013)
    }
  }
}

export function vesperEnds(b:Car){
  lids(b)
  tailPress(b)
  frontPress(b)
  for(const s of sides){
    cooling(b,s)
    returnAir(b,s)
  }
}
