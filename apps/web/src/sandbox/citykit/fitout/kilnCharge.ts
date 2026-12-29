import { metal } from '../../port/metalwork'
import { Z, type Coating } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { brass, nickel, steel, coal, vertical } from '../merchants/diningRoom'
import { tradeStamp } from './kilnSlip'
import type { Bank } from './slipBanks'

const tank=metal.enamel(0x203e43),marine=metal.enamel(0x3e5c61)
const slab=metal.ceramic(0x908c77),cordierite=metal.ceramic(0xada289)
const flash=metal.ceramic(0xe1c398),bronze=metal.turned(0x745137)
const violet=metal.carbon(0x302e32),oxide=metal.grit(0x734534)
const porcelain=metal.ceramic(0xb6afa1),copper=metal.satin(0x945237)
const copperEdge=metal.turned(0xc3845c),ferrule=metal.turned(0x70695d)
const aged=metal.satin(0x41655a),graphite=metal.grit(0x3d3831)

// Embossed graduations in the moving rail. The witness is swaged back
// into the stock on one edge. Nothing on the tool face is emissive.
function stamp(r:Bank,m:Coating,x:number,y:number,z:number,w:number,h:number){
  const {at,t}=r
  t.face([at(x-w*.5,y-h*.5,z-.0002),at(x+w*.5,y-h*.5,z+.002),
    at(x+w*.5,y+h*.5,z+.002),at(x-w*.5,y+h*.5,z-.0002)],m,Z)
}

// KALDER. The local works fits ceramic accumulators to the old furnace
// openings. Gloved hands take a cold rack off the sled at the left,
// the press clamps a hot core at centre, and the air return is at right.
function sled(r:Bank){
  const {t,box,pan,at,lamp}=r,x=-2.327
  box(tank,x,1.684,.173,1.959,1.452,.288)
  box(soot,x,1.462,.322,1.651,1.053,.116)
  box(steel,x,1.091,.543,1.68,.182,.529)
  box(seal,x,1.096,.804,1.249,.106,.052)
  // Two opposed pawls retain the pan. The toothed rack is buried
  // in the black front rail and carries the load to both cheeks.
  for(const s of pair){
    box(steel,x+s*.481,1.091,.831,.099,.076,.029)
    box(brass,x+s*.369,1.103,.832,.193,.026,.026)
  }
  box(coal,x+.032,1.102,.83,.227,.089,.025)
  box(copperEdge,x+.026,1.093,.841,.12,.021,.014)
  // Two rails run continuously from the exchange aperture forward
  // under the outgoing cartridge. Its tines are visible between ribs.
  for(const s of pair){
    const p=x+s*.899
    box(marine,p,1.581,.445,.209,1.223,.593)
    box(steel,p,1.576,.743,.136,1.136,.048)
    box(nickel,p-s*.073,1.566,.706,.029,1.096,.161)
    box(coal,p,1.546,.764,.096,.447,.034)
    box(s>0?aged:copper,p,1.623,.791,.081,.155,.058)
    box(ferrule,p,1.568,.816,.102,.022,.031)
    box(coal,x+s*.572,1.19,.55,.144,.135,.494)
    box(bronze,x+s*.559,1.254,.594,.082,.056,.389)
  }
  box(violet,x,1.293,.548,1.551,.079,.551)
  box(steel,x,1.667,.329,1.462,.581,.141)
  for(const s of pair){
    const a=x+s*.381
    box(oxide,a,1.561,.525,.691,.411,.271)
    box(s<0?graphite:slab,a,1.559,.589,.649,.482,.215)
    // Flat ceramic cells live behind rolled copper returns. The left
    // unit shows its heat faces and the right unit the cooler risers.
    box(coal,a,1.568,.706,.539,.384,.052)
    const fold=(y:number,z:number)=>[at(a-.276,y,z),at(a+.276,y,z)]
    for(let i=-2;i<=2;i++){
      const v=1.56+i*.078
      const [f,g]=fold(v+.029,.722),[h,j]=fold(v+.012,.766)
      const [k,l]=fold(v-.013,.768),[m,n]=fold(v-.026,.719)
      t.face([f,g,j,h],s<0?slab:i===0?aged:copper,[0,1,1])
      t.face([h,j,l,k],s<0?(i%2?porcelain:cordierite):i===0?aged:copperEdge,Z)
      t.face([k,l,n,m],s<0?graphite:bronze,[0,-1,1])
    }
    for(const h of pair){
      const p=a+h*.277
      box(h===s?copper:ferrule,p,1.567,.721,.04,.469,.113)
      if(h===s)box(aged,p,1.689,.769,.052,.147,.036)
    }
    box(s===1?marine:tank,a,1.826,.547,.652,.093,.334)
  }
  box(steel,x,1.923,.481,1.478,.09,.382)
  for(const s of pair)box(brass,x+s*.503,1.904,.698,.058,.084,.162)
  t.pipe(coal,at(x-.587,1.911,.764),at(x+.594,1.911,.764),.041,9)
  box(tank,x,2.102,.387,1.789,.307,.429)
  pan(soot,x,2.113,.597,1.635,.264,.099,.038)
  tradeStamp(r,x-.011,2.112,.6465,1.053,.179,flash)
  for(let i=-1;i<=1;i++)
    stamp(r,copperEdge,x+.632-i*.008,2.104+i*.051,.6465,.147+i*.01,.012)
  // The extractor flange spans the aperture. A folded baffle
  // stands off from the tray so the task strip washes the front.
  box(steel,x,2.464,.333,1.946,.157,.572)
  box(coal,x,2.711,.303,1.614,.422,.491)
  for(let i=0;i<4;i++){
    const v=2.561+i*.099
    t.face([at(x-.738,v+.042,.537),at(x+.738,v+.042,.537),
      at(x+.738,v-.011,.641),at(x-.738,v-.011,.641)],i===0?copper:marine,[0,1,1])
  }
  for(const s of pair)box(nickel,x+s*.756,2.732,.569,.056,.413,.147)
  lamp(-2.31,2.327,.397,1.497,1.396)
}

function charger(r:Bank){
  const {at,t,box,lamp}=r
  const x=-.212,z=.451
  box(marine,x,1.082,.409,1.451,.242,.702)
  box(soot,x,1.078,.754,.971,.126,.058)
  // Foot of the clamping press. The sector selector is outboard
  // of a travel record cut in the steel shoe of the ram.
  box(steel,x-.151,1.081,.783,.482,.063,.018)
  box(seal,x-.147,1.083,.793,.408,.017,.011)
  box(nickel,x-.231,1.071,.816,.069,.053,.049)
  box(flash,x-.227,1.085,.841,.013,.019,.008)
  for(let i=0;i<6;i++)
    stamp(r,i===5?copperEdge:steel,x-.334+i*.069,1.121,.783,.012,.014)
  for(const s of pair){
    const u=x+.324+s*.078
    t.turn(s>0?aged:copper,at(u,1.075,0),[[.771,.049],[.809,.049],[.809,0]],10,r.view)
    t.turn(coal,at(u,1.075,0),[[.801,.038],[.833,.038],[.833,0]],10,r.view)
    t.beam(s>0?nickel:flash,at(u-.014*s,1.053,.833),at(u+.018*s,1.098,.833),.012,.018)
  }
  for(const s of pair){
    const a=x+s*.596
    box(coal,a,1.759,.245,.114,1.397,.219)
    box(steel,a,1.743,.357,.119,1.229,.072)
    box(brass,a,2.133,.375,.161,.109,.116)
    box(nickel,a,1.458,.405,.054,.477,.049)
  }
  // A ram and sprung bridge pin the fluted heat store on the seat.
  box(tank,x,2.288,.328,1.415,.247,.611)
  box(steel,x,2.184,.391,1.206,.076,.522)
  box(steel,x,2.528,.329,1.718,.094,.607)
  box(tank,x,2.656,.384,1.501,.237,.461)
  const axis=at(x,0,z)
  t.turn(nickel,axis,[[2.038,.118],[2.183,.118]],10,vertical)
  t.turn(soot,axis,[[1.982,.221],[2.001,.265],[2.054,.265],
    [2.056,.102]],18,vertical)
  // A dark ceramic spine and two oxide-coated flutes, brazed copper
  // shoes at either end. Matching angular stations at every tangency
  // leave continuous machined edges, including in the grazing view.
  t.turn(steel,axis,[[1.196,.32],[1.244,.32],[1.26,.282],[1.26,.214]],18,vertical)
  t.turn(graphite,axis,[[1.26,.214],[1.339,.214],[1.363,.179],
    [1.927,.179],[1.951,.225],[1.996,.225]],18,vertical)
  for(const s of pair){
    const y=1.648+s*.204
    t.turn(s<0?copper:bronze,axis,[[y-.039,.176],[y-.024,.264],
      [y+.024,.264],[y+.043,.176]],18,vertical)
    const v=1.647+s*.067
    t.turn(s<0?cordierite:slab,axis,[[v-.048,.174],[v-.009,.235],
      [v+.021,.239],[v+.049,.17]],18,vertical)
  }
  // The take-off ribbons pass through individual insulating shoes.
  // Keep the moving bridge physically separate from the front ties.
  for(const s of pair){
    const a=x+s*.399,y=1.648+s*.204
    box(s<0?copper:aged,a,1.737,.366,.047,.901,.117)
    box(copperEdge,x+s*.321,y,.399,.203,.046,.084)
    box(slab,a,1.336,.387,.103,.117,.185)
    box(ferrule,a,y,.415,.073,.087,.079)
    stamp(r,bronze,a,y,.4545,.031,.016)
  }
  // Two thermally isolated pressure rods in front of the conductors.
  // Each foot bears in an inboard saddle under the compression frame.
  for(const s of pair){
    const p=x+s*.349
    box(ferrule,p,1.237,.541,.121,.108,.224)
    t.turn(s>0?nickel:ferrule,at(p,0,.551),[[1.265,.021],[2.193,.021]],10,vertical)
    box(s>0?steel:aged,p,2.136,.537,.078,.097,.106)
  }
  lamp(-.162,2.439,.52,1.571,1.32)
  box(coal,.789,1.573,.27,.393,1.264,.469)
  r.pan(marine,.788,1.815,.516,.369,.583,.077,.036)
  box(soot,.786,1.871,.557,.277,.373,.042)
  // A slotted indicator and its mechanical threshold. Only the cursor
  // carries the bright witness colour. The stem disappears into the slot.
  box(aged,.789,1.87,.577,.033,.321,.031)
  box(nickel,.788,1.877,.59,.01,.303,.02)
  box(copperEdge,.784,1.941,.604,.122,.036,.036)
  for(let j=0;j<7;j++)stamp(r,j===1?flash:slab,.871,1.728+j*.043,.578,j%3?.034:.066,.011)
  t.turn(ferrule,at(.795,1.382,0),[[.454,.122],[.557,.122],[.58,.088],[.58,0]],16,r.view)
  t.beam(steel,at(.763,1.341,.583),at(.831,1.427,.583),.035,.052)
  stamp(r,flash,.795,1.335,.58,.008,.014)
}

function exchanger(r:Bank){
  const {box,at,t,lamp}=r,x=2.321
  box(tank,x,1.929,.131,2.061,1.927,.207)
  box(soot,x,2.124,.249,1.829,.846,.126)
  // Each vane is folded channel stock captured by two continuous
  // brazed manifolds. The vane tips stop 76 mm from the pipe axis.
  // This leaves an air gap to the round tube even at the full throw.
  const lo=1.813,hi=2.429
  for(let i=-6;i<=6;i++){
    const u=x+.13*i
    const rib=(a:number,z:number)=>[at(u+a,lo,z),at(u+a,hi,z)]
    const [a,b]=rib(-.034,.295),[c,d]=rib(-.013,.488)
    const [e,f]=rib(.01,.488),[j,k]=rib(.028,.305)
    t.face([a,c,d,b],i%4?steel:aged,[-1,0,0])
    t.face([c,e,f,d],i%3?ferrule:nickel,Z)
    t.face([e,j,k,f],graphite,[1,0,0])
  }
  for(const s of pair){
    const y=2.121+s*.384
    t.turn(s<0?copper:bronze,at(x,y,.486),[[-.864,.058],[.922,.058]],14,r.across)
    box(s<0?aged:steel,x,y-.073*s,.44,1.657,.048,.175)
    box(marine,x+s*.859,2.133,.381,.095,1.028,.441)
    // Both ferrules straddle the flow header. The bottom one shows
    // where the copper was cleaned back at the inlet.
    t.turn(s<0?copperEdge:aged,at(x,y,.486),
      [[-.818,.057],[-.812,.07],[-.74,.069],[-.734,.057]],10,r.across)
  }
  t.pipe(aged,at(x+.93,1.214,.5),at(x+.93,2.596,.5),.065,10)
  box(marine,x-.147,2.914,.404,1.942,.171,.513)
  lamp(2.116,2.746,.581,1.734,1.147)
  // Empty rail at one end accepts a full rack. Put the retaining
  // ears where the latches would actually bear on the ceramic cartridge.
  box(steel,x+.071,1.048,.455,1.761,.171,.617)
  box(coal,x,1.094,.718,1.693,.216,.109)
  for(const s of pair){
    box(steel,x+s*.701,1.302,.46,.131,.487,.398)
    box(bronze,x+s*.706,1.466,.673,.096,.135,.128)
  }
  const p=x-.15
  t.pipe(graphite,at(p-.369,1.32,.445),at(p+.373,1.32,.445),.193,14)
  for(let i=-1;i<=1;i++){
    const u=p+i*.241
    t.turn(i<0?copper:i>0?aged:slab,at(u,1.32,.445),
      [[-.066,.185],[-.052,.229],[.043,.229],[.061,.183]],14,r.across)
  }
  box(brass,x,1.163,.763,.883,.061,.033)
}

export function heatStore(r:Bank){
  const {box}=r
  // Three independent drawer shoes carry the machines. The black
  // channel below their bright top is the common flexible return.
  box(steel,0,.915,.366,6.834,.102,.711)
  box(seal,.031,.846,.455,6.783,.082,.476)
  box(nickel,.024,.93,.724,6.841,.053,.034)
  for(const [x,w] of [[-2.306,2.111],[-.012,1.93],[2.262,2.003]]){
    box(tank,x,.634,.39,w,.394,.573)
    box(marine,x,.691,.681,w-.116,.178,.082)
    box(steel,x,.723,.726,w*.432,.046,.061)
  }
  sled(r)
  charger(r)
  exchanger(r)
}
