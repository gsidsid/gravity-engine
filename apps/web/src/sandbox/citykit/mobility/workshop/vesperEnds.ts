import { type Car, sides, steel, iron, seal, alloy } from '../../../urban/fleet/schedule'
import { type Coating, type V } from '../../../vessel/geometry'
import { type Frame, rib } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { metal } from '../../../port/metalwork'
import { end, top, pin } from '../heavy/form'
import { orbit, flint, silver, cast } from './marqueShell'
import { coal, edge, garnet } from './shop'

// Vesper fastback. The duct, brake window and pressure lip are parts of
// the same deep-drawn assembly. The centre is a constant-depth land for
// the fleet plate. Its wings roll aft into the lamp socket before the
// wall turns into the rear quarter. All dimensions in metres.
// X, Z, normal X, aperture heel, head, shoulder, underbody lift,
// collector lower and upper folds, return X, Z, rise.
type RailEnd=[number,number,number,number,number,number,number,number,number,number,number,number]
// The cassette is carried between parallel decks. Turn it in plan
// with a square cut at both ends. The cooler below uses its own lip
// and aft support, with the same clear height through every station.
const rearDie:RailEnd[]=[
  [0,    2.412,0,    .583,.646,.797,0, .322,.563,0,   2.125,.858],
  [.114, 2.412,0,    .582,.645,.797,0, .321,.563,.09, 2.123,.858],
  [.173, 2.414,.007, .58, .64, .797,0, .32, .563,.146,2.122,.857],
  [.229, 2.426,.026, .565,.645,.797,0, .329,.537,.19, 2.121,.857],
  [.254, 2.435,.018, .532,.655,.797,0, .338,.474,.216,2.12, .856],
  [.264, 2.438,.008, .532,.655,.797,0, .342,.461,.228,2.118,.856],
  [.281, 2.441,0,    .532,.655,.797,0, .342,.461,.234,2.117,.856],
  [.31,  2.443,0,    .532,.655,.797,0, .342,.461,.264,2.117,.856],
  [.356, 2.443,0,    .532,.655,.797,0, .342,.461,.31, 2.116,.856],
  [.417, 2.443,0,    .532,.655,.797,0, .342,.461,.367,2.115,.856],
  [.554, 2.443,0,    .532,.655,.797,0, .342,.461,.479,2.112,.856],
  [.671, 2.443,0,    .532,.655,.797,0, .342,.461,.561,2.11, .855],
  [.693, 2.443,0,    .532,.655,.797,0, .342,.461,.583,2.109,.854],
  [.712, 2.443,0,    .532,.655,.797,0, .342,.461,.598,2.107,.853],
  [.768, 2.44, .115, .532,.655,.797,0, .342,.461,.642,2.103,.848],
  [.793, 2.433,.322, .532,.655,.797,0, .342,.461,.668,2.1,  .844],
  [.824, 2.415,.571, .532,.655,.797,0, .342,.461,.694,2.096,.839],
  [.853, 2.388,.765, .532,.655,.797,0, .342,.461,.717,2.091,.835],
  [.875, 2.352,.889, .532,.655,.797,0, .342,.461,.739,2.087,.83],
  [.892, 2.31, .951, .532,.655,.797,0, .342,.461,.752,2.081,.826],
  [.905, 2.265,.986, .532,.655,.797,0, .342,.461,.766,2.075,.824],
  [.912, 2.211,.999, .532,.655,.797,0, .342,.461,.778,2.063,.821],
  [.911, 2.161,1,    .532,.655,.802,0, .342,.461,.785,2.048,.819],
  [.897, 2.098,1,    .532,.655,.812,0, .342,.461,.791,2.033,.814],
  [.855, 2.038,1,    .532,.655,.821,0, .342,.461,.797,2.018,.808],
]
const rearRoute=(b:Car)=>rearDie.filter((_,j)=>b.fine||
  !(b.mid?[5,9,17,20,23]:[3,5,8,9,11,15,17,18,20,23,24]).includes(j))

// Location of the *actual* brake window. The same sections drive the
// body aperture and the optical cassette. Near the wing the normal
// setback is reduced, so adjacent inner flanges never cross.
function rearPoint([x,z,u]:RailEnd,s:number,y:number,d:number):V {
  const v=Math.sqrt(1-u*u)
  return [s*(x-u*d),y,-z+v*d]
}
export function tailWindow(b:Car,s:number){
  // The heel also has X=.855 after turning forward. Stop the lens at
  // the surveyed corner instead of drawing a chord across the flank.
  return rearRoute(b).filter(([x,z])=>x>=.254&&z>=2.31).map(r=>{
    const point=(y:number,d:number)=>rearPoint(r,s,y,r[0]===.254||r[0]===.892?d+.034:d)
    return {x:r[0],lo:r[3],hi:r[4],point}
  })
}

// Fold the bumper end against the flank from the actual wing dies. In
// profile the collector fold becomes a straight swage
// before it dies into the wheel arch. The last roll is tucked inboard.
const saturate=(x:number)=>Math.max(0,Math.min(1,x))
function flank(b:Car,f:Frame,z:number,y:number){
  const [,heel,foot,rail,shoulder,,,cut]=rib(f,Math.max(z,-2.211))
  const v=saturate((y-b.r)/(shoulder-b.r))
  const bend=.043*saturate((heel+.034-y)/.034)
  return foot+(rail-foot)*v-bend-cut*Math.min(v/.524,(1-v)/.476)
}

// Fold the upper corner and the trailing wheel shoe from the same
// last section of the rear die. The lower folds follow the wing joint
// all the way under the car. Keep the actual compressed seal between
// the two returns rather than stopping one panel over an open tray.
function wingJoint(b:Car,f:Frame,edge:V[],s:number){
  const {mid,fine}=b
  const stop=fine?7:mid?6:3
  const end=edge.slice(stop,fine?28:24)
  const form=(set:number,rise:number)=>end.map(([,y],i):V=>{
    const z=-2.105+set+.037*(y-.519)
    const hem=i===end.length-1?-.021:!i&&rise<0?.019:0
    return [s*(flank(b,f,z,y)+rise+hem),y,z]
  })
  const lip=form(-.004,.008),returnLip=form(.004,.006)
  const skin=fine?[end,form(-.016,.011),lip]:[end,lip]
  const joint=fine?[lip,form(.001,.002),returnLip]:[lip,returnLip]
  const far=form(.025,-.011)
  if(mid){
    press(b,b.ink,skin,-s)
    press(b,seal,joint,-s)
    press(b,b.ink,[returnLip,far],-s)
  }

  // The folded leg takes the same 224 mm trailing floor height in all
  // drawings. Its outer edge straightens to a 198 mm sacrificial shoe
  // before the rolled opening. Use the unbent wing width at the toe.
  const stations=[edge.slice(0,stop+1)]
  const keel=(crest:V,h:number,depth:number)=>{
    const z=crest[2]
    const w=flank(b,f,z,b.r)
    const p=(k:number,y:number):V=>[s*(w+k),y,z]
    const row=[p(-.071,h+.023),p(depth-.037,h+.004),p(depth-.006,h),
      p(depth,h+.006),p(depth+.001,h+.019),p(depth-.007,h+.033),
      p(Math.max(.002,crest[0]*s-w-.005),crest[1]-.011),crest]
    stations.push(fine?row:mid?[...row.slice(0,4),...row.slice(5)]:
      [row[0],row[3],row[5],row[7]])
  }
  if(fine)keel(skin[1][0],.221,.018)
  if(mid)keel(lip[0],.219,.017)
  const sealAt=stations.length-1
  if(fine)keel(joint[1][0],.219,.011)
  if(mid)keel(returnLip[0],.218,.016)
  const metalAt=stations.length-1
  if(mid)keel(far[0],.213,.017)
  const tailAt=stations.length-1
  const rake:V[]=[]
  // Use the two actual levels of the bumper swage. The reveal then
  // carries the same highlight through the hinge to the wheel opening,
  // even as the sacrificial shoe changes height underneath it.
  const [bead,upper]=mid?far:end
  const lap=s*upper[0]-flank(b,f,upper[2],upper[1])
  const wing=(z:number,h:number,depth:number,crown:number)=>{
    const v:V=[s*(flank(b,f,z,bead[1])+crown),bead[1],z]
    keel(v,h,depth)
    rake.push([s*(flank(b,f,z,upper[1])+lap),upper[1],z])
  }
  if(fine)wing(-2.056,.207,.018,.009)
  if(mid)wing(-2.019,.202,.018,.010)
  else wing(-2.062,.204,.016,.010)
  if(fine)wing(-1.989,.199,.018,.010)
  if(fine)wing(-1.959,.198,.017,.009)
  if(mid)wing(-1.936,.198,.014,.007)
  wing(b.axles[0]-f.arch-f.welt-.0007,.202,.01,.005)

  const strip=(part:V[][])=>{
    const hem=mid?3:1
    if(mid)press(b,coal,part,-s,1,hem)
    if(fine)press(b,flint,part,-s,hem,hem+1)
    press(b,mid?cast:coal,part,-s,fine?hem+1:hem,hem+(fine?2:1))
    press(b,b.ink,part,-s,hem+(fine?2:1))
  }
  if(mid){
    strip(stations.slice(0,sealAt+1))
    press(b,seal,stations.slice(sealAt,metalAt+1),-s,1)
  }
  strip(stations.slice(metalAt))
  // Lap the crown under the existing wheel surround. The foot of the
  // last station stays pinned to the arch through the steering sweep.
  const crown=stations.slice(tailAt).map((v,i)=>[v[stop],i?rake[i-1]:mid?far[1]:edge[stop+1]])
  press(b,b.ink,crown,-s)
  const closure=stations.at(-1)!
  // The undertray datum is already forward of the corner. Fan into
  // it from the folded edge to avoid drawing a turned-over quad.
  for(let k=1;k<stations.length;k++)
    b.t.face([edge[0],stations[k-1][1],stations[k][1]],coal,[0,-1,0])
  b.t.face([edge[0],closure[0],closure[1]],coal,[0,-1,0])
  const cap=[...closure,rake.at(-1)!]
  for(let i=1;i<cap.length-1;i++)b.t.face([cap[0],cap[i],cap[i+1]],iron,[0,0,1])
}
function tailPress(b:Car,f:Frame){
  const {mid,fine}=b
  const route=rearRoute(b).filter(r=>!mid||r[1]>=2.161)
  const sweep=(row:RailEnd,s:number)=>{
    const [x,z,u,lo,hi,h,l,a,c,inside,back,crown]=row
    const p=(d:number,y:number)=>rearPoint(row,s,y,d)
    const root=(y:number):V=>[s*inside,y,-back]
    const pan=x<=.254
    const cheek=x>=.264&&x<.905
    const rim=.201+l+.023*u
    const outside=Math.min(1,Math.max(0,(x-.765)/.14))
    const edge=.024-.015*outside
    const tray=pan?z-2.387:.021
    // Pull the lower rail up beneath the pressure outlets. Opposite
    // the plate the same profile folds into the registration reveal.
    const floor=pan?z-2.386:.046+.044*(1-outside)
    // Roll the two short ends of each cooler back into the surround.
    // The vertical return picks up the outside edge of the plate seal.
    // Give it the same fillet as the top and bottom of the grille.
    const vent=x>=.264&&x<=.824
    const turn=vent?saturate((.304-x)/.04)**2+saturate((x-.777)/.047)**2:0
    const screen=vent?floor+(.027-floor)*turn:pan?floor:.027
    const well=cheek?.038+.007*(1-outside):.008
    const metal=pan?z-2.412:edge
    const seal=.007-.003*outside
    const lamp=x>=.254&&x<=.892
    const shoulder=p(.081-.033*u,h)
    const cap:V=[.71*shoulder[0]+.29*s*inside,h+.51*(crown-h),.71*shoulder[2]-.29*back]
    const shelf=c+(lo-c)*.39
    const rows=[
      root(rim+.036),p(.19-.142*u,rim+.004),p(.091-.053*u,rim),
      p(.046-.028*u,rim+.006),p(.037-.018*u,rim+.019),p(.032-.017*u,rim+.046),
      p(edge+.022,a-.012),p(edge+.008,a+.018*turn),p(edge+.006,a+.009+.017*turn),
      p(screen,a+.022+.014*turn),p(screen,c-.023-.014*turn),p(tray,c-.011-.017*turn),
      p(tray,c-.018*turn),p(pan?tray-.005:edge,shelf),
      p(pan?metal:seal+.008,lo-.005),p(lamp?seal:metal,lo),
      p(lamp?seal+.003:metal,lo+.003),p(well,lo+.007),
      p(well,hi-.006),p(lamp?seal+.003:metal,hi-.002),p(lamp?seal:metal,hi),
      p(lamp?.003:metal,hi+.006),p(lamp?.002:metal,hi+.011),
      p(metal,x<=.173?.761:h-.047),p(metal+.004,h-.024),
      p(.026,h-.014),p(.034,h-.008),shoulder,cap,root(crown),
    ]
    // Flat centre die. The mark is bedded into the back
    // panel, without the separate deep packing box of the old tooling.
    if(x<=.173)for(let j=18;j<=24;j++)rows[j][2]=-2.412
    if(z<=2.265){
      const bead=[0,-.019,.012,.018,.019,.011,.004,.012]
      const blend=saturate((2.31-z)/.149)
      for(let i=1;i<=27;i++){
        const point=rows[i],y=point[1]
        const fold=.016*saturate((y-h+.025)/.025)
        const feature=.005*saturate(1-Math.abs(y-.556)/.052)
        const lift=.006*saturate((y-.426)/.31)
        const wing=flank(b,f,point[2],Math.max(y,b.r))
        const target=i<8?wing+bead[i]:!mid&&z<2.17?wing-.014:wing+.012+lift+feature-fold
        point[0]+=blend*(s*target-point[0])
      }
    }
    return rows
  }
  const frame=[...route.slice(1).reverse().map(r=>sweep(r,-1)),...route.map(r=>sweep(r,1))]
  const stops=fine?null:mid?[0,1,2,3,5,6,7,8,9,10,11,12,13,14,15,17,18,20,21,22,23,24,26,27,29]:
    [0,3,5,7,9,10,12,15,17,18,20,23,27,29]
  const rows=stops?frame.map(r=>stops.map(i=>r[i])):frame
  wingJoint(b,f,rows[0],-1)
  wingJoint(b,f,rows.at(-1)!,1)
  const paint=(m:Coating,i:number,j:number)=>press(b,m,rows,-1,i,j)
  const mask=(m:Coating,base:Coating,i:number,j:number,lo:number,hi:number)=>{
    const n=route.length-1,k=route.findIndex(v=>v[0]===lo),u=route.findIndex(v=>v[0]===hi)
    press(b,base,rows.slice(n-k,n+k+1),-1,i,j)
    for(const piece of [rows.slice(n+k,n+u+1),rows.slice(n-u,n-k+1)])press(b,m,piece,-1,i,j)
    for(const piece of [rows.slice(0,n-u+1),rows.slice(n+u)])press(b,base,piece,-1,i,j)
  }
  const heat=(coat:Coating,i:number,j:number)=>mask(coat,b.ink,i,j,fine?.264:.281,.824)
  const bead=(coat:Coating,i:number,j:number)=>mask(coat,b.ink,i,j,.254,.892)
  if(!mid){
    paint(coal,0,2)
    paint(b.ink,2,3)
    heat(coal,3,6)
    paint(b.ink,6,7)
    bead(orbit,7,10)
    paint(b.ink,10,13)
  }else if(fine){
    paint(coal,0,3)
    paint(flint,3,4)
    paint(cast,4,5)
    paint(b.ink,5,7)
    heat(flint,7,8)
    heat(coal,8,9)
    heat(seal,9,10)
    heat(coal,10,11)
    heat(flint,11,12)
    paint(b.ink,12,15)
    bead(cast,15,16)
    bead(seal,16,19)
    bead(orbit,19,20)
    paint(b.ink,20,22)
    paint(b.ink,22,25)
    paint(b.ink,25,27)
    paint(b.ink,27,29)
  }else{
    paint(coal,0,3)
    paint(cast,3,4)
    paint(b.ink,4,6)
    heat(flint,6,7)
    heat(seal,7,10)
    paint(b.ink,10,14)
    bead(orbit,14,17)
    paint(b.ink,17,19)
    paint(b.ink,19,22)
    paint(b.ink,22,24)
  }
}

// Both lamps key to a ruled die with the outer wing and the lower air box.
// The guide itself is on the surveyed plane. Its return bends into a
// 55 mm deep pocket, cut into the pressing rather than added onto it.
// X, Z, plan normal, bottom and top of lens, crown, sill lift,
// cooling depth and the X/Z/Y coordinates of the bonnet seam.
type Rail=[number,number,number,number,number,number,number,number,number,number,number,number]
const rails:Rail[]=[
  [0,    2.406, 0,1,       .527,.611,.737, 0,   .168, 0,   2.106,.737],
  [.172, 2.405, 0,1,       .542,.617,.735, .001,.171, .15, 2.106,.736],
  [.211, 2.422, 0,1, .508,.639,.728, .001,.183, .186,2.105,.735],
  [.232, 2.431, 0,1, .508,.639,.725, .001,.19,  .207,2.104,.735],
  [.273, 2.436, 0,1, .508,.639,.721, .001,.192, .24, 2.104,.734],
  [.379, 2.439, .002,1, .508,.639,.717, .003,.195, .335,2.101,.733],
  [.506, 2.438, .009,1, .508,.639,.711, .005,.191, .446,2.097,.732],
  [.543, 2.437, .013,1, .508,.639,.709, .006,.169, .478,2.096,.731],
  [.573, 2.436, .017,1, .508,.639,.708, .007,.062, .505,2.095,.73],
  [.602, 2.435, .021,1, .508,.639,.707, .008,.034, .531,2.094,.73],
  [.628, 2.434, .026,1, .508,.639,.706, .009,.039, .554,2.093,.729],
  [.671, 2.433, .035,.999, .508,.639,.706, .011,.148, .591,2.092,.728],
  [.739, 2.433, .098,.995, .508,.639,.707, .014,.143, .651,2.088,.726],
  [.771, 2.428, .224,.974, .508,.639,.708, .016,.056, .679,2.086,.724],
  [.799, 2.417, .395,.919, .508,.639,.71,  .018,.031, .699,2.083,.723],
  [.831, 2.396, .608,.794, .508,.639,.711, .021,.026, .72, 2.08, .721],
  [.858, 2.368, .81,.586, .508,.639,.713, .024,.026, .741,2.074,.718],
  [.88,  2.328, .935,.354, .508,.639,.715, .027,.027, .758,2.068,.714],
  [.895, 2.269, .988,.148, .508,.639,.718, .03, .028, .77, 2.058,.711],
  [.894, 2.224, .994,-.11, .508,.639,.722, .032,.029, .777,2.051,.707],
  [.882, 2.165, .969,-.249,.508,.639,.726, .034,.028, .783,2.038,.704],
  [.863, 2.107, .918,-.397,.508,.639,.731, .035,.027, .783,2.028,.702],
  [.837, 2.057, .834,-.55, .508,.639,.736, .036,.025, .777,2.013,.701],
  [.804, 2.027, .565,-.825,.508,.639,.733, .037,.021, .767,1.993,.698],
]

// Return the two edges horizontally round the fender.
// Only the leading turn guide carries the scheduled emission.
export function wingGuide(b:Car,s:number){
  if(!b.mid)return
  const arc=[[.764,2.443,.094,.995,.508,.639],[.775,2.436,.327,.945,.508,.639],
    ...rails.slice(14,20)]
  // Carry the horizontal blade in a smoked wraparound end cap. The
  // guide is 18 mm tall but its carrier fills the full 131 mm opening.
  // Return the cap against the steel rebates, including the outboard
  // side where the projector plate lies much further inboard.
  const bed=[...arc.slice(2),[.889,2.201,.987,-.159]]
  const carrier=bed.map(([x,z,u,v])=>{
    const p=(h:number,d:number):V=>[s*(x-u*d),h,z-v*d]
    return [
      p(.506,.029),p(.514,.01),p(.519,.008),
      p(.562,.011),p(.578,.006),p(.614,.006),
      p(.625,.009),p(.632,.011),p(.64,.033),
    ]
  })
  press(b,coal,carrier,s,0,1)
  press(b,flint,carrier,s,1,2)
  press(b,orbit,carrier,s,2,4)
  press(b,cast,carrier,s,4,5)
  press(b,orbit,carrier,s,5,7)
  press(b,seal,carrier,s,7,8)
  for(const i of [0,carrier.length-1]){
    const [x,z,u,v]=bed[i]
    const n:V=i?[s*v,0,-u]:[-s*v,0,u]
    const back=(p:V):V=>[s*(x-.049*u),p[1],z-.049*v]
    const edge=carrier[i]
    for(let j=1;j<edge.length;j++){
      const a=edge[j-1],c=edge[j]
      sheet(b,seal,a,c,back(c),back(a),n)
    }
  }
  const rows=arc.map(([x,z,u,v],i)=>{
    const y=.594,h=.009
    const p=(a:number,d:number):V=>[s*(x-u*d),y+h*a,z-v*d]
    const depth=i===arc.length-1?.029:.051
    return [p(-1.31,depth),p(-1,.003),p(-.7,.0007),p(.7,.0007),p(1,.003),p(1.31,depth)]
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
  const seats:[V[],V[]]=[[],[]]
  // Keep the lens corners, ducts and both metal lands at every level.
  const keep=mid?[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,22,23]:
    [0,1,2,4,7,9,11,12,14,15,16,17,18,19,21,23]
  const course=fine?rails:keep.map(i=>rails[i])
  const station=([x,z,u,v,lo,hi,h,r,draw,w,back,root]:Rail,s:number)=>{
    // The forward splitter sets back under the nose and turns up at
    // the outside brakes. On the quarter the sweep dies into the wing,
    // leaving the lamp datum and the rolled shoulder undisturbed.
    const lead=Math.min(1,Math.max(0,(z-2.15)/.221))
    const corner=Math.min(1,Math.max(0,(x-.59)/.307))
    const split=.182+r
    const p=(d:number,y:number):V=>{
      const skirt=Math.min(1,Math.max(0,(.513-y)/.319))
      const step=skirt*skirt*(.032+.017*corner)
      // Separate the stone blade from the soft painted bumper above.
      // Fade out in front of the shared return at the wing tangent.
      const blade=.009*saturate((z-2.224)/.126)*saturate((split+.027-y)/.012)
      return [s*(x-u*d-.017*corner*skirt),y,z-v*d-step*lead+blade]
    }
    const foot=(y:number):V=>[s*w,y,back]
    // Both exposed edges of the bumper follow the rise of the sill.
    // Round the three duct corners in the back of the draw only. A
    // varying setback at the outer fold dimples the painted bridge
    // over the brake vanes, and pulls the lower stone lip up with it.
    const mouth=.248+.94*r,deck=.429+.5*r
    const relief=x===.543||x===.628||x===.739?.011:x===.506?.004:0
    const aperture=Math.min(1,Math.max(0,(x-.211)/.049),Math.max(0,(z-2.224)/.086))
    const mount=.011+.044*aperture
    const bridge=x<=.172
    const shoulder=p(.063,h)
    const tie:V=[shoulder[0]*.58+.42*s*w,h+.32*(root-h),shoulder[2]*.58+.42*back]
    // In one section from the undertray to the outer hem of the lid.
    // The pressure rail is proud below the badge and levels out over
    // the inner brake duct. The lower lip closes into the wing behind it.
    const a=[
      foot(split+.024),p(.052,split-.004),p(.015,split),
      p(.01,split+.009),p(.011,split+.019),p(.016,split+.023),
      p(.037,split+.027),p(.033,mouth-.011),p(.029,mouth),
      p(.036,mouth+.01),p(draw,mouth+.025+relief),p(draw+.004,deck-.024-.74*relief),
      p(.023,deck-.009),p(.014,deck+.001),p(.01,deck+.014),
      p(.014,lo-.026),p(.013,lo-.011),p(.013,lo),
      p(.019,lo+.004),p(mount+.011,lo+.009),p(mount,hi-.008),
      p(.014,hi-.004),p(.006,hi),p(.001,hi+.007),
      p(0,hi+.016),p(.008,h-.016),p(.029,h-.004),shoulder,tie,foot(root),
    ]
    // Draw the 344 mm bridge with the lamp surround. The crest sits
    // on the original 2.412 m land, without any rectangular packing
    // block beneath it. Preserve the full height on the low drawing.
    if(bridge){
      a[17]=p(.016,lo)
      a[18]=p(.016,lo+.004)
      a[19]=p(.017,lo+.009)
      a[20]=p(.004,hi-.008)
      for(let j=21;j<=25;j++)a[j][2]=2.412
      a[26]=p(.011,h-.004)
    }
    // Station 19 is the tangent behind the lamp, available in all
    // three meshes. Keep its physical lip for the return from the arch.
    if(z===rails[19][1])seats[s>0?1:0]=a
    const selection=fine?null:mid?
      [0,2,4,6,8,9,10,11,12,14,16,17,18,19,20,21,22,24,25,27,29]:
      [0,2,5,8,9,10,11,12,13,17,19,20,22,25,27,29]
    const row=selection?selection.map(i=>a[i]):a
    if(!mid)return row
    // Upper half of the lamp rises to the light guide. The projectors
    // below sit further back. Fade the step to a straight ruling at
    // both jambs to leave a single continuous face on the painted wing.
    const bottom=a[19][1],height=a[20][1]-bottom
    const edge=.578
    const y=Math.max(bottom+.24*height,Math.min(bottom+.66*height,edge))
    const lift=Math.min(aperture,Math.max(0,(z-2.341)/.084))
    const ridge=x>.76?.01:.002
    const prism=(at:number,d:number)=>{
      const frac=(at-bottom)/height
      const base=bridge?.017-.013*frac:mount+.011*(1-frac)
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
    return seats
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
    coat(paint,6,8)
    shutter(flint,8,9)
    shutter(cast,9,10)
    shutter(seal,10,11)
    shutter(coal,11,12)
    shutter(coal,12,13)
    coat(paint,13,15)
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
  return seats
}

const shade=metal.elastic(0x080e11),graphite=metal.carbon(0x22272a)
const nickel=metal.satin(0x756f63)

// Inner and outer ends hook into the exchanger. Viewed from above,
// there is a deep dark gap between the pressure faces, with a thin
// turned edge facing the forward airflow. Avoid an expanse of broad
// grey upward-facing slats across the lower nose.
function cooling(b:Car,s:number){
  const {t,fine}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const frost=b.theme==='ice',copper=b.theme==='badlands'
  const n=!b.mid||frost?3:copper?5:4
  const pitch=.143/n
  for(let i=0;i<n;i++){
    const y=.266+pitch*(i+.5),inset=.0023*i
    const vane=(x:number,drop:number,z:number)=>{
      const v=(h:number,d:number)=>p(x,y+h+drop,z-d-inset)
      const root=Math.min(.008,.226*pitch)
      return [v(-root,.133),v(-.006,.034),v(-.003,.003),
        v(-.0004,0),v(.0021,.0017),v(.004,.018),v(root,.131)]
    }
    const land=[vane(0,0,2.345),vane(.151,.0005,2.354),
      vane(.332,.004,2.367),vane(.461,.006,2.362),
      vane(.526,.007,2.349),vane(.567,.009,2.32)]
    if(!b.mid){
      const row=[land[0],land[2],land[5]].map(v=>[v[0],v[2],v[4],v[6]])
      press(b,shade,row,s,0,1)
      press(b,cast,row,s,1,2)
      press(b,graphite,row,s,2,3)
      continue
    }
    press(b,shade,land,s,0,2)
    press(b,frost?silver:flint,land,s,2,3)
    press(b,i===n-1?nickel:cast,land,s,3,4)
    press(b,graphite,land,s,4,5)
    press(b,shade,land,s,5)
  }
  if(!b.mid)return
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
    press(b,j?nickel:flint,blades,-s,2,3)
    press(b,graphite,blades,-s,3)
  }
  if(!fine)return
  const count=copper?19:14
  for(let j=0;j<count;j++){
    const x=.017+.514*j/count
    t.beam(graphite,p(x,.27,2.264),p(x,.427,2.292),copper?.008:.011,.024)
  }
  // A rolled shear web bears on the air box and the back of each vane.
  t.beam(graphite,p(.407,.242,2.296),p(.396,.444,2.334),.018,.056,.004)
  t.beam(shade,p(.143,.236,2.295),p(.133,.444,2.319),.014,.046,.003)
  for(const x of [.18,.453]){
    const z=x<.2?2.3485:2.379
    pin(b,p(x,.225+.009*x,z),end(1),.006,steel)
  }
}

// The wake is attached at the bottom of the hatch, above a full-width
// stone shield. Three vertical diffuser fences bolt to the undertray.
// Air drawn over the aft transaxle exits below the optical return.
// Level vanes sit deeper than both bumper edges.
// In the end cells their feet are taken behind the return stringer.
function returnAir(b:Car,s:number){
  if(!b.mid)return
  const {fine,t}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,-z]
  const duct=rearRoute(b).filter(v=>v[0]>=.264&&v[0]<=.824)
  for(const k of fine?[.29,.515,.728]:[.343,.669]){
    const rows=duct.map((r,j)=>{
      const aperture=r[8]-r[7]
      const h=r[7]+k*aperture
      const w=Math.min(.006,aperture*.061)
      const inboard=Math.min(1,(r[0]-.264)/.064)
      const outboard=Math.min(1,(.824-r[0])/.073)
      const front=.089-.058*inboard*outboard
      const at=(u:number,d:number)=>rearPoint(r,s,h+w*u,front+d)
      return [at(-1.11,.081),at(-1,.019),at(-.61,.004),
        at(-.27,0),at(.46,0),at(.84,.007),at(1,.045+j*.0004)]
    })
    press(b,coal,rows,-s,0,3)
    press(b,k>.49&&k<.6?silver:flint,rows,-s,3,4)
    press(b,cast,rows,-s,4,5)
    press(b,graphite,rows,-s,5)
  }
  if(fine){
    for(let j=0;j<11;j++){
      const x=.327+j*.0381,y=.401
      const z=2.376+.006*(x-.327)
      t.beam(iron,p(x,y-.067,z),p(x+.012,y+.068,z+.004),.053,.006)
    }
    pin(b,p(.273,.304,2.394),end(-1),.007,alloy)
  }
  // Wear trays bolt to the lower deck inboard of the wheels.
  for(const [x,span,h] of [[.173,.316,.185],[.454,.353,.189],[.672,.31,.191]]){
    const spanZ=2.393-span
    const fin=(offset:number)=>[
      p(x+offset,h,spanZ),p(x+offset,h+.004,2.257),
      p(x+offset,h+.033,2.359),p(x+offset,h+.088,2.367),
      p(x+offset,.282,spanZ+.037),
    ]
    const a=fin(-.009),c=fin(.009)
    t.face(a,iron,[-s,0,0]);t.face(c,cast,[s,0,0])
    for(let i=0;i<a.length;i++){
      const u=(i+1)%a.length
      sheet(b,i===2?flint:coal,a[i],c[i],c[u],a[u],[0,a[u][2]-a[i][2],a[i][1]-a[u][1]])
    }
  }
}

// Longitudinal crown stations from the cowl datum to the lamp brow.
// Each carries a centre, the cut of the service panel, a turned wing
// crest and the buried foot of the shoulder. Both panels share the
// entire gutter down to the last station. No freestanding wing rib.
const die=[
  // Z    centre    joint X/Y   wing X/Y     heel X/Y
  [1.143,.822,   .597,.819,   .806,.817,   .895,.767],
  [1.178,.852,   .604,.843,   .808,.853,   .905,.772],
  [1.232,.872,   .613,.858,   .817,.871,   .916,.774],
  [1.374,.879,   .626,.863,   .823,.878,   .919,.778],
  [1.509,.87,    .63, .858,   .821,.876,   .921,.781],
  [1.686,.85,    .629,.838,   .817,.853,   .914,.762],
  [1.846,.828,   .623,.817,   .807,.835,   .897,.733],
  [1.985,.801,   .609,.788,   .795,.802,   .877,.699],
  [2.089,.774,   .593,.758,   .783,.771,   .858,.675],
  [2.183,.759,   .575,.741,   .774,.751,   .848,.673],
  [2.263,.749,   .551,.731,   .758,.736,   .84, .672],
  [2.304,.744,   .536,.726,   .743,.728,   .832,.671],
  [2.321,.739,   .526,.72,    .728,.72,    .817,.67],
  [2.336,.717,   .517,.701,   .712,.695,   .806,.667],
]
function bonnetDraw(b:Car){
  const {fine,mid}=b
  const ribs=fine?die:die.filter((_,i)=>!(mid?[1,5,8,11]:[1,3,5,7,9,11,12]).includes(i))
  for(const s of sides){
    const rows=ribs.map(([z,h,w,y,r,k,x,foot])=>{
      const pt=(u:number,a:number):V=>[s*u,a,z]
      if(!mid)return [pt(0,h),pt(w,y),pt(r,k),pt(x,foot)]
      const shoulder=(x-r)*.37
      const row=[pt(0,h),pt(w*.51,h-.0034),pt(w-.019,y+.0012),
        pt(w-.006,y-.001),pt(w,y-.0047),pt(w+.006,y-.0047),pt(w+.012,y+.0008)]
      if(fine)row.push(pt(w+.036,y+.002))
      row.push(pt(r-.039,k-.004),pt(r,k),pt(r+shoulder,k-.007))
      if(fine)row.push(pt(x-.013,foot+.026))
      row.push(pt(x,foot))
      return row
    })
    if(!mid){press(b,b.ink,rows,s);continue}
    press(b,b.ink,rows,s,0,4)
    press(b,shade,rows,s,4,5)
    press(b,b.ink,rows,s,5)
    if(!fine)continue
    // Louvered cowl air pickup, a tight folded extrusion at each
    // end rather than a row of bars resting on the bonnet.
    const inlet=(x:number,y:number,z:number):V=>[s*x,y,z]
    for(let i=0;i<4;i++){
      const z=1.239+i*.026,base=.872+.007*(z-1.232)/.142
      const grille=[.178,.192,.302,.421,.434].map((x,j)=>{
        const a=base-.0034*x/.314-(j===0||j===4?.008:0)
        return [inlet(x,a-.006,z-.008),inlet(x,a+.004,z-.004),
          inlet(x,a+.005,z),inlet(x,a-.009,z+.008)]
      })
      press(b,shade,grille,-s,0,1)
      press(b,flint,grille,-s,1,2)
      press(b,graphite,grille,-s,2,3)
    }
  }
}

function lids(b:Car){
  bonnetDraw(b)
  // A split seam under the top return lets the pressure lip stow
  // back into the luggage lid. The outer tips tie into the sails.
  const crown=[
    [0,2.387,.799,.865,.905],[.173,2.384,.799,.865,.905],
    [.362,2.378,.799,.865,.905],[.526,2.37,.799,.865,.905],
    [.622,2.353,.799,.865,.905],[.703,2.322,.799,.865,.904],
    [.757,2.284,.799,.865,.899],[.797,2.221,.799,.865,.893],
    [.826,2.165,.799,.863,.884],
  ].filter((_,i)=>b.fine||!(b.mid?[2]:[1,3,5,7]).includes(i))
  for(const s of sides){
    const lid=crown.map(([x,z,h,v,c])=>{
      const p=(d:number,y:number,q=0):V=>[s*(x-q),y,-z+d]
      const inside=.09*x*x
      return [p(.089,h-.059),p(.047,h-.023),p(.014,h-.008),
        p(.01,h+.001),p(.011,h+.006),p(.013,h+.012),
        p(.016,h+.017),p(.026,v-.019),p(.042,v-.011),p(.057,v-.006),
        p(.097,v-.001,inside*.26),p((z-2.038)*.71,v+.46*(c-v),inside*.55),p(z-2.031,c,inside),
        p(z-2.048,c-.074,inside)]
    })
    const die=(m:Coating,i:number,j:number)=>press(b,m,lid,-s,i,j)
    if(b.mid){
      die(b.ink,0,3);die(seal,3,5)
      die(iron,5,6);die(b.ink,6,9);die(b.ink,9,13)
    }else{
      press(b,b.ink,lid.map(r=>[r[0],r[3],r[8],r[12],r[13]]),-s)
    }
    // Each half of the foil tapers into the same rolled rear stand.
    const foil=crown.slice(0,-1).map(([x,z,h,v])=>{
      const root=v-.028,tip=root+.014
      const p=(d:number,y:number):V=>[s*x,y,-z+d]
      return [p(.131,h),p(.014,root-.023),p(-.005,root-.009),
        p(-.014,root),p(-.014,tip-.005),p(-.009,tip),p(.039,tip+.011),
        p(.088,tip+.014),p(.119,tip+.01),p(.149,v-.024)]
    })
    if(b.mid){
      press(b,coal,foil,-s,0,3)
      press(b,cast,foil,-s,3,5)
      press(b,silver,foil,-s,5,6)
      press(b,b.ink,foil,-s,6)
      b.t.face(foil.at(-1)!,cast,[s,0,0])
    }else press(b,cast,foil.map(r=>[r[0],r[3],r[6],r[9]]),-s)
    if(b.fine)pin(b,[s*.524,.867,-2.285],top,.007)
  }
  edge(b,[0,.839,-2.404],end(-1),garnet,.462,.012,.038,.005)
}

// The exposed flange between the plastic wheel liner and the bumper
// receives a pressed lower apron. The part turns back over the iron
// tray and laps under the upper skin. Its heel stands outside the
// tyre sweep, with an opening inboard to clear the formed splash dog.
function spat(b:Car,f:Frame,s:number,seat:V[]){
  const {fine,mid}=b
  const outer=f.arch+f.welt
  const edge=b.axles[1]+outer+.0007
  // This is the lower return of the front die, beginning behind
  // the lamp and ending on the folded arch seam. The original short
  // cover ended where the front casting was still pulling away. Carry
  // the fold into the pressure slot so its end is inside the nose.
  // Z, heel height, scuff line X, upper swage height, root.
  const shape=[
    [edge,.191,.855,.351,.372],[1.921,.189,.861,.352,.376],
    [1.961,.191,.868,.355,.383],[2.026,.196,.873,.363,.401],
    [2.099,.205,.874,.374,.424],[2.154,.211,.872,.385,.435],
    [2.186,.215,.87,.391,.438],[2.247,.217,.832,.397,.439],
  ]
  const stations=fine?shape:(mid?[0,2,4,6,7]:[0,4,7]).map(i=>shape[i])
  const rows=stations.map(([z,h,width,crown,top])=>{
    const foot=flank(b,f,z,b.r)
    const upper=Math.max(foot+.004,width-.004)
    // Break the reflection along a single flat scroll. A narrow
    // dark heel separates the coloured cheek from the ground blade.
    const p=(x:number,y:number):V=>[s*x,y,z]
    return [p(foot-.066,h+.018),p(width-.029,h-.003),p(width-.009,h),
      p(width-.002,h+.007),p(width,h+.014),p(width-.004,h+.019),
      p(width-.013,h+.027),p(upper-.004,crown-.046),
      p(upper-.001,crown-.017),p(upper+.001,crown),
      p(upper-.002,crown+.009),p(foot+.001,top-.009),
      p(foot-.024,top)]
  })
  // Mate the two leading edges exactly. The wing runs on under the
  // cheek. Only the pressure edge, its bead and lower turn share
  // the bumper contour. The hidden shelf folds into the undertray.
  const toe=rows.at(-1)!
  if(fine){
    for(let i=1;i<=6;i++)toe[i]=seat[i]
    toe[0]=[s*.789,.232,seat[1][2]]
  }else{
    toe[0]=[s*.789,.232,seat[2][2]]
    toe[mid?3:2]=seat[2]
    toe[mid?5:4]=seat[mid?4:5]
    if(mid)toe[7]=seat[6]
  }
  const hand=-s
  const join=(endLine:V[])=>{
    // Split at the valley between the lower curl and the shoulder
    // bead. The two flanges turn away from each other here and a
    // single fan would span the small reverse draw at the upper arris.
    const last=endLine.length-1,fold=fine?8:last
    const panel=(i:number,j:number,k:number)=>
      b.t.face([endLine[i],endLine[j],endLine[k]],iron,[0,0,-1])
    for(let i=1;i<fold;i++)panel(0,i,i+1)
    if(fold<last){
      panel(0,fold,last)
      for(let i=fold;i<last-1;i++)panel(last,i,i+1)
    }
  }
  if(fine){
    press(b,coal,rows,hand,0,3)
    press(b,flint,rows,hand,3,5)
    press(b,seal,rows,hand,5,6)
    press(b,b.ink,rows,hand,6,8)
    press(b,b.ink,rows,hand,8,10)
    press(b,b.ink,rows,hand,10)
    join(rows[0])
  }else{
    const skin=rows.map(v=>mid?[v[0],v[3],v[5],v[7],v[9],v[11],v[12]]:[v[0],v[2],v[4],v[9],v[12]])
    press(b,coal,skin,hand,0,2)
    press(b,b.ink,skin,hand,2)
    join(skin[0])
  }
}

export function vesperEnds(b:Car,f:Frame){
  lids(b)
  tailPress(b,f)
  const seats=frontPress(b)
  for(const s of sides){
    cooling(b,s)
    returnAir(b,s)
    spat(b,f,s,seats[s>0?1:0])
  }
}
