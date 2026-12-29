import { metal } from '../../port/metalwork'
import { pair, seal, soot } from '../tenants/workbench'
import { brass, nickel, steel, coal, vertical } from '../merchants/diningRoom'
import { tradeStamp } from './kilnSlip'
import type { Bank } from './slipBanks'

const tank=metal.enamel(0x21434e),marine=metal.enamel(0x416476)
const slab=metal.ceramic(0xafa795),cordierite=metal.ceramic(0xc6b492)
const flash=metal.enamel(0xdca156),bronze=metal.turned(0x9c6d3e)
const violet=metal.carbon(0x373947),oxide=metal.grit(0x885444)
const porcelain=metal.ceramic(0xe1d4ae),copper=metal.satin(0xc17d55)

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
  box(flash,x+.046,1.093,.841,.157,.047,.014)
  // Two rails run continuously from the exchange aperture forward
  // under the outgoing cartridge. Its tines are visible between ribs.
  for(const s of pair){
    const p=x+s*.899
    box(marine,p,1.581,.445,.209,1.223,.593)
    box(steel,p,1.576,.743,.136,1.136,.048)
    box(nickel,p-s*.073,1.566,.706,.029,1.096,.161)
    box(coal,p,1.546,.764,.096,.447,.034)
    box(brass,p,1.623,.791,.081,.155,.058)
    box(coal,x+s*.572,1.19,.55,.144,.135,.494)
    box(bronze,x+s*.559,1.254,.594,.082,.056,.389)
  }
  box(violet,x,1.293,.548,1.551,.079,.551)
  box(steel,x,1.667,.329,1.462,.581,.141)
  for(const s of pair){
    const a=x+s*.381
    box(oxide,a,1.561,.525,.691,.411,.271)
    box(slab,a,1.559,.589,.649,.482,.215)
    // The inlet and outlet halves are keyed differently. The
    // unglazed chamfers surround genuine recessed convection slots.
    box(coal,a,1.568,.706,.523,.347,.052)
    for(let i=-2;i<=2;i++){
      const v=1.563+i*.078
      box(i===2?cordierite:porcelain,a,v,.731,.595,.048,.082)
      if(s<0)box(oxide,a+.092,v-.019,.766,.327,.022,.021)
    }
    box(copper,a+s*.306,1.576,.68,.054,.482,.129)
    box(s===1?marine:tank,a,1.826,.547,.652,.093,.334)
  }
  box(steel,x,1.923,.481,1.478,.09,.382)
  for(const s of pair)box(brass,x+s*.503,1.904,.698,.058,.084,.162)
  t.pipe(coal,at(x-.587,1.911,.764),at(x+.594,1.911,.764),.041,9)
  box(tank,x,2.102,.387,1.789,.307,.429)
  pan(soot,x,2.113,.597,1.635,.264,.099,.038)
  tradeStamp(r,x-.011,2.112,.6465,1.053,.179,flash)
  for(let i=-1;i<=1;i++)box(brass,x+.642,2.104+i*.051,.649,.177,.018,.019)
  // The extractor flange spans the aperture. A folded baffle
  // stands off from the tray so the task strip washes the front.
  box(steel,x,2.464,.333,1.946,.157,.572)
  box(coal,x,2.711,.303,1.614,.422,.491)
  for(let i=0;i<4;i++)
    box(i===0?copper:marine,x,2.561+i*.099,.562,1.548,.046,.127)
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
    box(i===5?flash:steel,x-.334+i*.069,1.121,.782,.017,.014,.013)
  for(const s of pair){
    const u=x+.324+s*.078
    t.pipe(copper,at(u,1.075,.771),at(u,1.075,.809),.049,12)
    t.pipe(coal,at(u,1.075,.801),at(u,1.075,.833),.038,12)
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
  t.pipe(steel,at(x,2.026,z),at(x,2.183,z),.118,10)
  t.pipe(soot,at(x,1.996,z),at(x,2.075,z),.259,12)
  t.pipe(brass,at(x,1.958,z),at(x,2.026,z),.231,13)
  t.turn(steel,at(x,1.196,z),[[0,.317],[.055,.317],[.068,.28],[.079,.232]],14,vertical)
  t.turn(porcelain,at(x,1.241,z),[
    [0,.187],[.118,.233],[.199,.204],[.602,.204],[.661,.242],[.75,.216],
  ],14,vertical)
  for(let i=0;i<5;i++){
    const y=1.416+i*.102
    t.turn(i===0||i===4?copper:cordierite,at(x,y,z),
      [[0,.19],[.016,.284],[.042,.296],[.069,.185]],14,vertical)
  }
  // A pair of flat conductors runs from the insulating standoffs
  // to the two live end rings. The front is free for axial withdrawal.
  for(const s of pair){
    const a=x+s*.399,y=1.648+s*.204
    box(copper,a,1.737,.366,.047,.901,.117)
    box(brass,x+s*.324,y,.398,.196,.057,.084)
    box(slab,a,1.336,.387,.103,.117,.185)
  }
  lamp(-.162,2.439,.52,1.571,1.32)
  box(coal,.789,1.573,.27,.393,1.264,.469)
  r.pan(marine,.788,1.815,.516,.369,.583,.077,.036)
  box(soot,.786,1.871,.557,.277,.373,.042)
  for(let i=0;i<4;i++)
    box(i===3?flash:steel,.717+.044*i,1.718+i*.033,.581,.024,.143+.066*i,.014)
  t.pipe(nickel,at(.795,1.382,.452),at(.795,1.382,.573),.131,12)
  t.pipe(steel,at(.795,1.382,.536),at(.795,1.382,.609),.099,12)
  t.beam(flash,at(.757,1.331,.613),at(.833,1.433,.613),.034,.029)
}

function exchanger(r:Bank){
  const {box,at,t,lamp}=r,x=2.321
  box(tank,x,1.929,.131,2.061,1.927,.207)
  box(soot,x,2.124,.249,1.829,.846,.126)
  // Deep vertical vanes behind a turned copper distributor.
  for(let i=-6;i<=6;i++){
    const u=x+.13*i
    box(i%3?steel:nickel,u,2.125,.401,.049,.781,.252)
  }
  for(const s of pair){
    const y=2.121+s*.384
    t.pipe(copper,at(x-.978,y,.486),at(x+.951,y,.486),.063,11)
    box(marine,x+s*.859,2.133,.381,.095,1.028,.441)
  }
  t.pipe(brass,at(x+.93,1.214,.5),at(x+.93,2.596,.5),.065,10)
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
  t.pipe(coal,at(p-.369,1.32,.445),at(p+.373,1.32,.445),.209,12)
  for(let i=-2;i<=2;i++){
    const u=p+i*.154
    t.pipe(i%2?cordierite:porcelain,at(u-.038,1.32,.445),at(u+.038,1.32,.445),.237,13)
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
