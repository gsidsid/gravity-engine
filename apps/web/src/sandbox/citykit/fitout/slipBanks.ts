import { heatStore } from './kilnCharge'
import { parcels } from './kilnLocker'
import { glazeRun, tradeStamp, weighPiece } from './kilnSlip'
import { formedTube, metal } from '../../port/metalwork'
import type { Site } from '../../urban/fronts/site'
import { type Coating, Z } from '../../vessel/geometry'
import { bench, pair, seal, soot } from '../tenants/workbench'
import { fixtureLight } from '../merchants/fixtureLight'
import { lineSource } from '../merchants/lineSource'
import { indoors } from '../merchants/shelter'
import { ash, brass, chalk, clay, coal, elm, flax, jade, nickel, paper, rust,
  steel, tea, vertical } from '../merchants/diningRoom'

const depth = .85
const cast = metal.enamel(0x3b5149), moss = metal.grit(0x666c59)
const linen = metal.cord(0xbca98a), iron = metal.satin(0x474841)
const fireclay = metal.grit(0xba7956), ochre = metal.ceramic(0xc38d4b)
const biscuit = metal.grit(0xd2b792), bone = metal.ceramic(0xdbcaa7)
const mortar = metal.grit(0x91755c), salt = metal.ceramic(0xb69b79)
const blue = metal.ceramic(0x627677), indigo = metal.enamel(0x243337)
const honey = metal.optic(0xffc889), pearl = metal.optic(0xc9e1db)
type Lens = { x:number, y:number, z:number, reach:number, power:number }

// The same 7.19 m opening on either side of the clay hall. Coordinates
// start at the rear of this shallow reveal. Only the original sill and
// mullions extend past the public side of the masonry.
function station(b: Site, left: number, right: number, cold: boolean) {
  const origin = (left + right) / 2
  const kit = bench(b.g, b.ice ? 'ice' : b.dry ? 'badlands' : 'alpine', 2, [origin, 0, -depth], Z)
  const lenses: Lens[] = []
  // A single optical opening folded down and forward. The ballast, caps
  // and lamp holder behind it remain dark metal in the emissive survey.
  function lamp(x: number, y: number, z: number, w: number, power = 1) {
    const {box, t, at} = kit
    box(iron, x, y + .057, z, w + .096, .103, .195)
    box(seal, x, y + .015, z + .006, w + .031, .047, .184)
    const end = (u:number) => [
      at(u, y - .017, z - .077), at(u, y - .017, z + .068),
      at(u, y + .014, z + .105), at(u, y + .026, z - .077),
    ]
    const a = end(x - w/2), c = end(x + w/2)
    const lens = cold ? pearl : honey
    t.face([a[0],c[0],c[1],a[1]], lens, [0,-1,0])
    t.face([a[1],c[1],c[2],a[2]], lens, [0,-1,1])
    t.face(a, steel, [-1,0,0])
    t.face(c, steel, [1,0,0])
    lenses.push({x: x + origin, y: y - .017, z: z - depth, reach: w*.442, power})
  }
  return {...kit, cold, half:(right-left)*.5, lenses, lamp}
}
export type Bank = ReturnType<typeof station>

// Warm light falls across the weigh pan and glazing samples. Across the
// hall cool light picks out parcels under the hatch. Evaluate the long
// diffuser before turning the complete shop. The opaque worktop shades
// the doors and kick, and only reflected light reaches a shelf underside.
function exposure(r: Bank, first: number) {
  const {pos, norm, finish} = r.t.content()
  const gain = fixtureLight(r.g, first)
  lineSource(r.t, first, r.lenses.map(p => ({ ...p, half:p.reach/.884 })))
  const top = r.cold ? 1.014 : .966
  for (let j=first, k=3*j; k<pos.length; j++, k+=3) {
    if (finish[j*2+1] === 70 || finish[j*2+1] === 71) continue
    let energy = 0
    for (const lamp of r.lenses) {
      const u = lamp.x-pos[k], y = lamp.y-pos[k+1], z = lamp.z-pos[k+2]
      if (y<-.033) continue
      const x = Math.sign(u)*Math.max(0,Math.abs(u)-lamp.reach)
      const span = x*x+z*z
      if (span>5.2) continue
      const dot = norm[k]*x+norm[k+1]*y+norm[k+2]*z
      const direct = Math.max(0,dot)/Math.sqrt(.075+span+y*y)
      const shade = pos[k+1] < top-.016 ? .105 : 1
      const reflected = .083+.12*Math.max(0,norm[k+2])
      energy += lamp.power*(shade*direct+reflected)/((.796+.267*y*y)*(1+1.245*span+.241*span*span))
    }
    gain[j-first] = (r.cold ? 1 : -1)*Math.min(121,Math.round(145*energy/(.823+.423*energy)))
  }
}

function reveal(r: Bank) {
  const {box, t, at, cold, half} = r
  const trim = r.ice ? (cold ? metal.enamel(0x612c32) : steel) : cold ? indigo : iron
  // The subdivided lining samples the work lights under their housings.
  // A steel bottom pan returns against the existing sill and breastwork.
  box(soot,0,.43,.425,half*2-.016,.041,.845)
  box(iron,0,3.318,.425,half*2-.002,.118,.848)
  box(trim,0,3.21,.712,half*2-.019,.164,.256)
  box(seal,0,3.131,.739,half*2-.131,.049,.137)
  for (const s of pair) {
    box(trim,s*(half-.038),1.856,.414,.069,2.866,.827)
    box(cold ? nickel : brass,s*(half-.074),1.87,.731,.023,2.769,.057)
  }
  // Sample illumination at the vertical joints. The fired splashback
  // stops at the upper rail. The dry side has a plaster lining instead.
  const ny = cold ? 4 : 6, nx = cold ? 9 : 13
  const corner = (x:number,y:number) => at((x/nx-.5)*(half*2-.068),.438+2.855*y/ny,.039)
  for (let j=0;j<ny;j++) for (let i=0;i<nx;i++) {
    const stock = r.ice ? (cold?i%2?indigo:blue:i%3?mortar:steel) :
      cold ? j<2 ? blue : moss : j<4 ? salt : fireclay
    t.face([corner(i,j),corner(i+1,j),corner(i+1,j+1),corner(i,j+1)],
      stock,Z,[Z,Z,Z,Z])
  }
  if(r.ice){
    // Lift-out thermal blankets and a sealed top receiver. The hot
    // side's coupling shrouds are bolted through both sheets.
    box(cold?indigo:iron,.044,2.976,.138,half*2-.33,.262,.174)
    for(const s of pair){
      const x=s*(half-.123)
      box(cold?trim:steel,x,1.745,.423,.083,2.48,.739)
      box(cold?nickel:brass,x,1.972,.792,.059,1.969,.071)
      box(seal,x,1.352,.786,.091,.306,.079)
      for(const i of [1.237,1.445])r.bolt(x,i,.825,.023)
    }
  }else if(!cold) {
    const pitch=(half*2-.068)/nx
    // Grout beds enter the lining on one edge. The other edge lies
    // proud of the biscuit, with no extrusion behind the tiled wall.
    for(let i=1; i<nx; i++){
      const x=(i-nx*.5)*pitch
      t.face([at(x-.0045,.923,.0385),at(x+.0045,.923,.044),
        at(x+.0045,2.385,.044),at(x-.0045,2.385,.0385)],mortar,Z)
    }
    for(let j=0; j<6; j++){
      const a=.438+2.855*(j+2)/12,q=half-.07
      t.face([at(-q,a-.004,.0386),at(q,a-.004,.0386),
        at(q,a+.004,.045),at(-q,a+.004,.045)],mortar,Z)
    }
    box(ash,0,2.363,.056,half*2-.138,.062,.061)
    box(steel,0,2.343,.088,half*2-.148,.014,.014)
  }
  box(trim,0,2.961,.074,half*2-.109,.157,.092)
  box(soot,0,2.877,.079,half*2-.133,.024,.108)
}

// Hanging scale head in a cast iron saddle. The pan sits on a pivot
// independent of the readout, so a lump cannot obscure the needle.
function scale(r: Bank) {
  const {box,t,at} = r
  const x = -.64
  box(soot,x,1.003,.466,.702,.103,.535)
  t.loft(cast,[[-.084,.38,.297,.051],[.041,.384,.301,.051],
    [.113,.338,.269,.042]],at(x,1.085,.454),vertical)
  t.turn(steel,at(x,0,.496),[[1.174,.085],[1.305,.085]],10,vertical)
  t.turn(nickel,at(x,1.281,.496),[[-.023,0],[-.021,.144],[.017,.261],
    [.108,.287],[.117,.276],[.038,.235],[.034,0]],14,vertical)
  weighPiece(r,x)
  box(cast,x,1.438,.207,.118,.691,.125)
  t.turn(iron,at(x,1.831,.28),[[-.11,0],[-.074,.211],[-.048,.261],
    [.058,.269],[.078,.243],[.079,0]],18,r.view)
  t.turn(brass,at(x,1.831,0),[[.337,.237],[.371,.237],[.371,.211]],18,r.view)
  t.turn(bone,at(x,1.831,0),[[.369,.218],[.377,.218],[.377,0]],18,r.view)
  for (let j=-5;j<=5;j++) {
    const a = j*.406, s = Math.sin(a), c = Math.cos(a), d = j%2 ? .169 : .144
    const end=(rad:number,w:number,z:number)=>at(x+s*rad+c*w,1.831+c*rad-s*w,z)
    t.face([end(d,-.006,.3764),end(d,.006,.3764),end(.202,.006,.38),
      end(.202,-.006,.38)],j===5?rust:coal,Z)
    if (j===5) break
    for(const f of [.25,.5,.75]){
      const angle=a+f*.406, q=Math.sin(angle), v=Math.cos(angle)
      const inner=f===.5?.17:.184
      // Engraved graduations run slightly into the porcelain dial.
      const tip=(rad:number,w:number,z:number)=>at(x+q*rad+v*w,1.831+v*rad-q*w,z)
      t.face([tip(inner,-.003,.3767),tip(inner,.003,.3767),
        tip(.2,.003,.3788),tip(.2,-.003,.3788)],iron,Z)
    }
  }
  box(iron,x,1.737,.378,.111,.014,.005)
  box(rust,x,1.712,.378,.052,.008,.006)
  t.turn(iron,at(x,1.831,.363),[[0,.032],[.047,.032],[.047,.013]],8,r.view)
  t.pipe(brass,at(x,1.831,.406),at(x,1.831,.415),.019,8)
  t.beam(rust,at(x-.047,1.805,.396),at(x+.149,1.922,.396),.019,.013)
  box(soot,x,1.108,.743,.327,.062,.04)
  box(brass,x-.072,1.113,.767,.118,.019,.011)
  for(const s of pair){
    t.pipe(iron,at(x+s*.282,1.083,.729),at(x+s*.282,1.083,.768),.031,8)
    t.pipe(nickel,at(x+s*.282,1.083,.765),at(x+s*.282,1.083,.779),.022,7)
  }
}

function hopper(r: Bank) {
  const {t,box,at} = r
  // Gravity pot for slip. Cone discharges via a gated outlet above a
  // removable earthenware pail. Open legs let the pail slide forward.
  const x=1.872
  for (const s of pair) {
    const a = x+s*.467
    box(iron,a,1.636,.313,.073,1.379,.086)
    box(steel,a,1.008,.369,.162,.099,.452)
    box(steel,a,2.298,.266,.097,.126,.512)
    t.beam(cast,at(a,1.539,.323),at(a-s*.211,1.903,.454),.05,.054)
  }
  box(iron,x,1.935,.279,1.016,.095,.124)
  t.turn(steel,at(x,0,.394),[[1.598,.088],[1.705,.112],[1.987,.308]],14,vertical)
  for (const y of [1.988,2.362])
    t.pipe(iron,at(x,y-.022,.394),at(x,y+.016,.394),.325,14)
  t.turn(cast,at(x,0,.394),[[1.993,.311],[2.354,.311]],14,vertical)
  t.pipe(iron,at(x,2.366,.394),at(x,2.446,.394),.146,11)
  formedTube(t,brass,[at(x,2.414,.394),at(x,2.691,.394),
    at(x+.931,2.691,.394),at(x+.931,2.691,.018)],.057,.125,9)
  box(iron,x+.623,2.708,.247,.113,.174,.464)
  t.pipe(brass,at(x,1.536,.394),at(x,1.667,.394),.102,9)
  t.pipe(iron,at(x,1.614,.351),at(x,1.614,.546),.036,8)
  t.beam(rust,at(x,1.614,.538),at(x+.318,1.721,.538),.029,.042)
  t.turn(clay,at(x,0,.431),[[.953,0],[.957,.152],[1.29,.222],
    [1.328,.226],[1.33,.207],[1.014,.146],[1.01,0]],12,vertical)
  t.turn(kilnSlurry,at(x,0,.431),[[1.224,.193],[1.224,0]],12,vertical)
  t.turn(steel,at(x,2.211,0),[[.671,.101],[.733,.101],[.733,.084]],10,r.view)
  t.turn(chalk,at(x,2.211,0),[[.714,.085],[.738,.085],[.738,0]],10,r.view)
  t.beam(iron,at(x-.014,2.195,.737),at(x+.062,2.24,.737),.012,.013)
}
const kilnSlurry=metal.grit(0x80533f)

// A divided rack of trial firings hangs over the trimming batt.
// Fired specimens retain their unglazed heels and pooled edge.
function samples(r: Bank) {
  const {box,t,at} = r
  const x=-2.336
  glazeRun(r)
  // Project the signature from the swatch rail on a shallow folded
  // return. A recessed plate here would disappear behind the near jamb.
  const name=x+.117
  box(iron,name,2.068,.442,1.287,.093,.596)
  box(indigo,name,2.118,.748,1.237,.191,.037)
  tradeStamp(r,name-.169,2.119,.7665,.742,.132,r.dry?ochre:bone)
  // The three return marks are inlaid flashes. Their lower edges
  // terminate in the enamel, with a shallow polished facet above.
  for(const y of [2.076,2.125,2.174])
    t.face([at(name+.264,y-.01,.7654),at(name+.509,y-.01,.7654),
      at(name+.516,y+.009,.773),at(name+.271,y+.009,.773)],brass,Z)
  const u=x-.511
  t.turn(tea,at(u,0,.513),[[.958,0],[.969,.098],[1.149,.136],
    [1.204,.128],[1.204,.115],[.988,.081],[.988,0]],10,vertical)
  for(const s of pair) {
    const a=u+s*.156
    t.beam(elm,at(u+s*.018,.975,.51),at(a,1.409,.491),.024,.041)
    t.beam(brass,at(a-.024*s,1.358,.496),at(a+.018*s,1.421,.491),.043,.054)
    t.beam(s>0 ? ash : linen,at(a+.017*s,1.42,.491),at(a+.043*s,1.492,.491),.034,.046)
  }
  // A hardwood rib and loop tool hang from sprung clips. The wire
  // returns into the handle instead of ending on the tiles.
  box(iron,.461,1.976,.093,.838,.098,.109)
  for(const u of [.261,.666]) {
    t.turn(brass,at(u,1.979,0),[[.107,.034],[.207,.034]],8,r.view)
    t.turn(ash,at(u,0,.19),[[1.716,.039],[2.048,.039],[2.048,0]],8,vertical)
    t.pipe(nickel,at(u,1.698,.19),at(u,1.769,.19),.044,8)
    r.bolt(u,1.978,.227,.023)
  }
  t.loft(elm,[[1.399,.056,.015,.012],[1.481,.093,.016,.008],
    [1.567,.082,.019,.013],[1.713,.034,.025,.006]],at(.261,0,.19),vertical)
  formedTube(t,iron,[at(.656,1.731,.19),at(.592,1.529,.19),
    at(.724,1.529,.19),at(.675,1.731,.19)],.011,.041,6)
}

function weighing(r: Bank) {
  const {box,at,t,lamp,wear} = r
  // The hopper has an open steel stand. The samples end of the bench
  // uses plinth drawers, with one broad stretcher beneath the scale.
  box(iron,.043,.858,.386,6.723,.133,.511)
  box(ash,.023,.926,.405,6.847,.08,.732)
  box(nickel,.018,.934,.774,6.874,.053,.024)
  box(soot,-2.101,.641,.377,2.31,.411,.541)
  for (const s of pair) {
    const x = -2.112+s*.55
    box(cast,x,.644,.632,1.073,.343,.073)
    box(iron,x,.699,.672,.266,.065,.027)
    box(nickel,x,.717,.688,.281,.022,.018)
  }
  for(const x of [-.661,.777,2.881]){
    box(iron,x,.649,.501,.076,.477,.081)
    box(steel,x,.469,.406,.113,.083,.583)
  }
  box(steel,.143,.975,.475,2.616,.025,.567)
  wear(1.649,.948,.786,.855,.03,7,41)
  samples(r)
  scale(r)
  hopper(r)
  // Separate sieves on a stand opposite the tap, with a dark inset mesh.
  // The calibrated sieves stack on their rims. Only the top sieve
  // needs an inner section and a mesh, the lower ones nest below.
  const end=at(2.843,.961,.432)
  t.turn(iron,end,[[0,.23],[.088,.242],[.098,.231]],12,vertical)
  t.turn(brass,end,[[.098,.231],[.181,.24],[.195,.226]],12,vertical)
  t.turn(iron,end,[[.195,.226],[.282,.242],[.294,.231],[.224,.212],[.222,0]],12,vertical)
  // Extraction hood over the grit bench and the adjustable task arm.
  t.loft(cast,[[2.421,.972,.271,.054],[2.517,.973,.274,.064],
    [2.751,.667,.16,.057],[2.841,.666,.157,.049]],at(-2.291,0,.317),vertical)
  t.turn(iron,at(-2.223,0,.326),[[2.725,.147],[3.271,.147]],10,vertical)
  box(steel,-2.307,2.448,.613,1.906,.071,.062)
  lamp(-2.31,2.327,.397,1.497,1.396)
  for (const x of [-.73,.406]) {
    t.beam(iron,at(x,2.933,.061),at(x,2.525,.519),.049,.059)
    box(brass,x,2.931,.107,.099,.086,.054)
  }
  lamp(-.162,2.439,.52,1.571,1.32)
  for(const x of [1.613,2.609])
    box(steel,x,3.017,.576,.044,.377,.056)
  lamp(2.116,2.746,.581,1.734,1.147)
}

function dispatchRack(r: Bank) {
  const {box,t,at,lamp} = r
  // Three shelf heights for a plate carton, a nested pair and a vase.
  // Short dividers span individual shelves, leaving the broad shelf free.
  const x = -2.359
  box(ash,x,1.899,.112,2.162,1.861,.158)
  for (const s of pair){
    box(indigo,x+s*1.043,1.901,.403,.079,1.83,.652)
    box(brass,x+s*1.049,1.913,.722,.047,1.793,.046)
  }
  for (const y of [1.495,2.136,2.739]){
    box(elm,x,y,.426,2.064,.072,.547)
    box(iron,x,y+.004,.697,2.044,.039,.041)
  }
  box(ash,x-.224,1.259,.404,.057,.498,.528)
  box(ash,x+.253,1.83,.409,.077,.629,.551)
  box(ash,x-.036,2.433,.414,.056,.593,.537)
  const pack = (u:number,y:number,w:number,h:number,d:number,m:Coating,inset=0) => {
    const z=.686-d*.5-inset
    box(m,u,y+h*.5-.004,z,w,h,d)
    box(flax,u,y+h-.048,z,w+.013,.071,d+.014)
    const p=u-w*.228
    box(linen,p,y+h*.5,z+d*.5+.004,.051,h+.009,.016)
    box(linen,p,y+h-.002,z,.052,.016,d+.012)
    box(chalk,u+.129*w,y+.363*h,.692-inset,.237,Math.min(.104,h*.382),.019)
    box(iron,u+.106*w,y+.357*h,.702-inset,.137,.018,.007)
  }
  pack(x-.601,1.013,.63,.311,.427,flax)
  pack(x+.375,1.013,.854,.21,.45,paper)
  pack(x+.31,1.22,.757,.168,.401,linen,.029)
  pack(x-.391,1.528,.961,.403,.474,paper)
  pack(x+.641,1.528,.48,.451,.418,ash)
  pack(x-.52,2.168,.648,.277,.367,fireclay)
  // Nest the last plates in an open return crate.
  box(iron,x+.467,2.203,.444,.664,.075,.476)
  for(const s of pair)
    box(iron,x+.467+s*.307,2.314,.453,.052,.265,.463)
  for (const z of [.251,.449,.629])
    t.pipe(bone,at(x+.462,2.348,z-.044),at(x+.462,2.348,z+.046),.183,12)
  box(indigo,x+.467,2.274,.677,.649,.152,.044)
  lamp(x,2.628,.549,1.79,.867)
}

function hatch(r:Bank) {
  const {box,t,at,lamp} = r
  // A half-open roller screen hung from a geared spindle. Its side
  // guides continue to the serving counter. The dark rear sash spans
  // the secure slot behind the turntable.
  for (const s of pair){
    box(indigo,s*1.104,1.958,.316,.083,1.956,.58)
    box(steel,s*1.072,1.953,.579,.051,1.923,.074)
    box(soot,s*1.056,1.787,.606,.016,1.484,.037)
    box(iron,s*.982,2.788,.367,.101,.283,.617)
  }
  box(iron,0,1.612,.105,2.215,1.182,.126)
  for(const s of pair){
    const x=s*.509
    box(indigo,x,1.671,.161,.993,.968,.096)
    box(s<0 ? smoked : bottle,x,1.686,.201,.926,.861,.036)
    box(jade,x,1.294,.222,.919,.017,.009)
    // The two sashes overlap in a stepped channel. The inner brass catch
    // seats against the overlap with a clear return for the operator.
    const u=s*.116
    box(iron,u,1.491,.226,.053,.197,.03)
    for(const y of [1.424,1.558])box(brass,u,y,.257,.033,.031,.079)
    t.pipe(nickel,at(u,1.396,.286),at(u,1.583,.286),.016,7)
  }
  box(nickel,.009,1.608,.193,.032,1.069,.072)
  t.pipe(coal,at(-1.127,2.783,.581),at(1.13,2.783,.581),.082,9)
  t.pipe(linen,at(-1.018,2.783,.581),at(1.011,2.783,.581),.116,12)
  box(moss,-.002,2.406,.486,2.119,.773,.052)
  box(linen,-.007,2.431,.515,2.078,.669,.013)
  box(indigo,0,2.026,.502,2.122,.094,.142)
  box(nickel,.004,1.991,.575,2.083,.031,.022)
  box(ash,.031,2.391,.526,.081,.606,.016)
  box(steel,.031,2.093,.544,.192,.074,.045)
  for(const s of pair) {
    const u=s*.844
    box(flax,u,2.369,.523,.033,.568,.013)
    box(iron,u,2.112,.531,.076,.061,.041)
    box(nickel,u,2.118,.546,.033,.017,.02)
  }
  box(flax,-.013,2.149,.52,2.05,.016,.011)
  lamp(-.012,1.902,.454,1.869,1.236)
  t.pipe(brass,at(.923,2.733,.636),at(.923,2.733,.72),.091,9)
  t.pipe(seal,at(.923,2.733,.673),at(.923,1.449,.673),.009,5)
  t.pipe(elm,at(.923,1.368,.673),at(.923,1.505,.673),.033,7)

  // Rolled annular rim with a dark receiving pad, transfer slip and
  // an actual empty space centred at the opening for a tall parcel.
  const x=-.312
  t.pipe(iron,at(x,1.005,.518),at(x,1.051,.518),.237,14)
  t.turn(nickel,at(x,1.045,.518),[[0,0],[.005,.266],[.047,.291],
    [.057,.279],[.023,.255],[.021,0]],15,vertical)
  t.pipe(cast,at(x,1.061,.518),at(x,1.077,.518),.234,14)
  box(chalk,x-.06,1.08,.481,.148,.009,.211)
  box(iron,x-.056,1.084,.535,.109,.006,.022)
}
const smoked=metal.glass(0x253537), bottle=metal.glass(0x354344)

function printer(r: Bank) {
  const {box,at,t,lamp} = r
  // Split cast feet, paper feed and platen. A short curled waybill
  // drapes over the tear bar, with the supply spool on its own pin.
  const x=2.261
  box(seal,x,1.047,.476,.673,.094,.503)
  box(tea,x,1.146,.48,.649,.167,.521)
  box(jade,x,1.212,.417,.587,.099,.434)
  for (const s of pair) {
    const u=x+.266*s
    box(indigo,u,1.317,.286,.053,.299,.217)
    t.pipe(brass,at(u-.038,1.425,.28),at(u+.033,1.425,.28),.059,9)
  }
  t.pipe(steel,at(x-.273,1.425,.28),at(x+.273,1.425,.28),.027,8)
  t.pipe(biscuit,at(x-.131,1.425,.28),at(x+.134,1.425,.28),.101,12)
  t.pipe(iron,at(x-.281,1.262,.599),at(x+.284,1.262,.599),.054,9)
  const path=[[1.394,.37],[1.261,.459],[1.316,.603],[1.304,.664],
    [1.211,.728],[1.168,.779]]
  for (let i=1;i<path.length;i++) {
    const [y,z]=path[i-1],[v,w]=path[i]
    t.face([at(x-.126,y,z),at(x+.126,y,z),at(x+.126,v,w),at(x-.126,v,w)],
      bone,[0,w-z,y-v])
  }
  box(iron,x-.236,1.132,.742,.074,.061,.024)
  box(ochre,x-.234,1.137,.755,.042,.028,.015)
  const a=x+.533
  box(ash,a,1.041,.516,.317,.064,.354)
  box(indigo,a,1.151,.537,.124,.193,.113)
  box(coal,a,1.328,.501,.346,.239,.154)
  box(moss,a,1.339,.577,.283,.145,.021)
  box(bone,a-.032,1.355,.589,.144,.026,.009)
  box(steel,a,1.232,.579,.191,.036,.031)
  // One dispatch docket and an interlocked return for sealed toll
  // tags. The copper station has a folded dust shutter and lateral
  // extraction across the waybill, below the lamp.
  box(indigo,2.359,1.967,.072,1.921,1.613,.098)
  box(jade,2.34,2.019,.117,1.832,1.381,.034)
  box(iron,2.342,2.477,.144,1.672,.062,.055)
  for (const [u,h,w] of (r.dry?[[1.867,.46,.485]]:[[1.867,.46,.485],[2.755,.648,.659]])) {
    box(ash,u,2.431-h*.5,.168,w,h,.081)
    box(bone,u,2.373-h*.434,.211,w-.091,h-.097,.016)
    box(brass,u,2.405,.217,.231,.059,.037)
    box(rust,u-.081*w,2.296,.219,w*.488,.027,.006)
    box(ash,u+.229*w,2.299,.221,.071,.034,.008)
    for(const i of [0,1,2,3]) {
      const y=2.233-.037*i
      box(iron,u-.148*w,y,.219,w*(i===2?.337:.263),.012,.007)
      box(steel,u+.193*w,y,.219,w*(i===3?.102:.178),.01,.007)
    }
    box(moss,u,2.074,.22,w*.612,.007,.009)
    if(w>.5){
      box(jade,u-.139*w,1.98,.218,w*.404,.102,.006)
      for (let i=0;i<5;i++)
        box(soot,u+.084+i*.026,1.998,.219,.008+i*.001,.092,.004)
      box(ash,u+.152,1.927,.22,.153,.016,.009)
    }
  }
  if(r.dry){
    const ux=2.753
    box(ash,ux,2.142,.276,.991,.717,.311)
    box(soot,ux,2.284,.429,.957,.316,.053)
    box(brass,ux-.012,2.114,.44,.932,.046,.102)
    tradeStamp(r,ux-.017,2.287,.4555,.831,.17,metal.ceramic(0xe6de9e))
    box(iron,ux,1.955,.438,.891,.279,.104)
    box(seal,ux-.013,1.975,.488,.789,.134,.042)
    for(const s of pair){
      box(nickel,ux+s*.423,1.954,.492,.051,.24,.078)
      box(rust,ux+s*.42,1.874,.532,.06,.059,.035)
    }
    t.pipe(steel,at(ux-.361,1.998,.507),at(ux+.333,1.998,.507),.025,9)
    box(ash,ux,1.89,.511,.76,.031,.192)
    box(biscuit,ux-.136,1.916,.567,.184,.025,.308)
    for(let i=0;i<4;i++){
      const d=ux-.154+.038*i
      box(iron,d,1.93,.668,.012,.006,.055)
    }
    box(soot,1.861,1.779,.206,.641,.267,.178)
    for(let i=0;i<5;i++)
      box(i===0?brass:steel,1.864,1.679+i*.049,.29,.538,.024,.079)
    // Fold over the back of a single stepped treadle and catch both
    // ends of the belt on the right-hand case.
    box(iron,3.229,1.605,.251,.105,.689,.338)
    t.pipe(brass,at(3.231,1.545,.392),at(3.231,1.545,.513),.047,9)
    t.turn(elm,at(3.231,1.545,.483),[[0,.139],[0,.172],[.034,.172],
      [.044,.147],[.03,.139],[0,.139]],15,r.view)
    for(const s of pair)box(steel,3.231+s*.078,1.545,.496,.149,.031,.023)
    box(rust,3.351,1.545,.551,.056,.06,.149)
  }
  for (const u of [1.593,3.066]) box(steel,u,2.802,.332,.083,.091,.616)
  lamp(2.323,2.665,.538,1.697,1.405)
}

function collection(r: Bank) {
  const {box, wear} = r
  box(soot,0,.69,.379,6.814,.517,.689)
  box(iron,0,.927,.416,6.883,.086,.751)
  box(tea,0,.986,.423,6.928,.056,.792)
  box(brass,0,.962,.819,6.881,.027,.026)
  for (let i=-1;i<=1;i++) {
    const x=i*2.258
    box(indigo,x,.706,.733,2.219,.372,.064)
    box(i===0 ? moss : cast,x,.712,.767,2.063,.248,.042)
    box(steel,x,.561,.771,2.132,.037,.023)
  }
  wear(.006,.97,.832,.92,.018,11,19)
  dispatchRack(r)
  hatch(r)
  printer(r)
}

export function slipBank(b:Site, left:number, right:number, name:'CLAY'|'ORDERS') {
  const r=station(b,left,right,name==='ORDERS')
  indoors(b.g,()=>{
    const first=r.t.pos.length/3
    reveal(r)
    if(r.ice){
      if(r.cold)parcels(r)
      else heatStore(r)
    }else if(r.cold)collection(r)
    else weighing(r)
    exposure(r,first)
  })
}
