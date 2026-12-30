import { metal } from '../../port/metalwork'
import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, coal, nickel, steel, tea, vertical } from '../merchants/diningRoom'
import { type Room, gun, opal, slate, soffit } from './refectoryKit'

const tin=metal.satin(0x77786e),scrub=metal.turned(0x837865)
const blued=metal.satin(0x343536),scorch=metal.grit(0x383026)
const russet=metal.enamel(0x824127),gasket=metal.elastic(0x242425)

// A commercial flue, broad below the grease filters and narrower where
// the two trunks turn into the ceiling void. Folded seams tie each side
// of the collector into its skirt, just above the light recess.
function hood(r:Room,x:number){
  const {t,at,box}=r
  box(coal,x,1.563,.135,2.331,1.465,.076)
  for(const s of pair){
    const u=x+s*.569
    box(s===1?scrub:tin,u,1.527,.176,1.119,1.267,.047)
    box(slate,u,1.12,.206,1.113,.441,.033)
    r.wear(u,1.131,.2225,.54,.083,5,s+2)
    const v=x+s*.38
    box(s<0?slate:steel,v,2.985,.44,.607,.739,.579)
    box(gun,v,2.963,.443,.645,.08,.614)
    box(nickel,v,2.943,.761,.629,.018,.036)
  }
  // A service channel and two leads finish at the front of the hood.
  box(gun,x,2.012,.217,2.293,.168,.11)
  box(slate,x,2.108,.667,2.456,.177,1.094)
  box(soot,x,2.11,1.196,2.367,.109,.076)
  box(scrub,x,2.193,.671,2.483,.046,1.111)
  box(coal,x,2.022,.919,2.386,.063,.451)
  box(opal,x,1.993,.896,2.117,.034,.107)
  t.loft(steel,[[2.19,1.203,.519,.012,0,-.085],
    [2.624,.747,.334,.015,0,.103]],at(x,0,.542),vertical)
  box(gun,x,2.628,.439,1.586,.093,.723)
  for(const s of pair){
    const u=x+s*.778
    t.beam(tin,at(x+s*1.139,2.193,1.134),at(x+s*.699,2.583,.809),.047,.036)
    box(tin,u,2.11,1.23,.035,.149,.023)
    box(blued,x+s*.892,2.008,.522,.401,.029,.365)
  }
  // Inclined baffles read in silhouette behind the vapor light.
  for(let i=0;i<9;i++)box(tin,x-.824+i*.206,2.004,.492,.028,.054,.436)
  r.wear(x+.623,2.201,1.2265,.341,.019,9,5)
  // Stamped grille over the air curtain.
  for(const s of pair){
    for(let i=0;i<7;i++){
      const u=x+(i*.091+.144)*s
      t.face([at(u-.024,2.146,1.2335),at(u+.024,2.146,1.2335),
        at(u+.024,2.082,1.239),at(u-.024,2.082,1.239)],slate,[0,0,1])
    }
  }
}

function cooker(r:Room,x:number){
  const {t,box,at}=r
  box(soot,x,.117,.493,2.092,.203,.657)
  box(gun,x,.444,.521,2.238,.569,.731)
  box(steel,x,.758,.537,2.271,.212,.753)
  box(tin,x,.894,.549,2.303,.091,.799)
  const oven=x-.327
  box(steel,oven,.434,.882,1.472,.521,.071)
  box(gasket,oven,.412,.919,1.268,.366,.043)
  box(blued,oven,.405,.945,1.228,.317,.038)
  box(soot,oven,.404,.963,1.123,.249,.014)
  for(const dy of [-.078,.025])box(slate,oven,.418+dy,.971,1.093,.011,.008)
  for(const s of pair){
    box(coal,oven+s*.576,.638,.956,.079,.064,.119)
    box(nickel,oven+s*.523,.192,.913,.16,.039,.127)
  }
  t.pipe(tin,at(oven-.628,.642,1.004),at(oven+.628,.642,1.004),.027,7)
  box(coal,x,.785,.923,2.201,.134,.041)
  for(const [j,v] of [-.918,-.639,-.354,.116,.402].entries()){
    const a=x+v
    t.pipe(j===3?russet:tin,at(a,.785,.933),at(a,.785,.979),.054,8)
    t.beam(gasket,at(a-.011,.747,.982),at(a+(j===0?.023:-.018),.821,.982),.024,.028)
  }
  const hatch=x+.769
  box(slate,hatch,.443,.903,.622,.503,.07)
  box(soot,hatch,.457,.938,.507,.303,.031)
  for(let i=0;i<4;i++)box(tin,hatch,.353+i*.067,.957,.526,.035,.024)
  box(steel,hatch,.634,.952,.207,.037,.036)
  r.wear(oven,.667,.9175,1.236,.043,17,23)
  // Stovetop with the burner aprons seated below the stockpot and a
  // black-steel sauté pan. A nested lid, a small steam knob and riveted
  // ears catch the light from the hood.
  box(scorch,x,.931,.519,2.192,.052,.596)
  for(const v of [-.483,.346]){
    const u=x+v
    box(blued,u,.965,.537,.584,.037,.503)
    for(const s of pair)box(soot,u+s*.136,.989,.542,.043,.033,.438)
  }
  const u=x-.483
  t.turn(tin,at(u,1.001,.538),[[0,0],[0,.154],[.028,.195],[.349,.201],
    [.365,.214],[.376,.208],[.367,.162],[.347,0]],12,vertical)
  t.turn(scrub,at(u,1.362,.538),[[0,.193],[.046,.156],[.058,0]],11,vertical)
  box(coal,u,1.437,.547,.101,.058,.068)
  for(const s of pair)t.beam(blued,at(u+s*.19,1.269,.536),at(u+s*.269,1.294,.536),.045,.106)
  const a=x+.346
  t.turn(blued,at(a,1.001,.548),[[0,0],[0,.137],[.087,.197],
    [.089,.179],[.014,.131],[.014,0]],12,vertical)
  t.beam(scrub,at(a+.147,1.048,.551),at(a+.308,1.109,.592),.029,.047)
  t.beam(ash,at(a+.282,1.097,.584),at(a+.562,1.171,.634),.049,.062)
  // Brass feed and isolator tucked behind the seasoning shelf.
  t.pipe(brass,at(x-.803,.926,.245),at(x-.803,2.029,.245),.026,7)
  box(gun,x-.804,1.342,.251,.087,.116,.094)
  box(russet,x-.796,1.344,.314,.174,.033,.048)
  box(steel,x+.386,1.589,.291,1.21,.037,.231)
  box(ash,x+.164,1.737,.271,.276,.292,.11)
  box(slate,x+.573,1.692,.32,.431,.176,.149)
}

function chill(r:Room){
  const {t,at}=r
  const x=r.w*.5-.708
  const skin=metal.satin(r.ice?0x506364:r.dry?0x6c5742:0x556254)
  // Close the door hardware behind the oven pull datum. Preserve the
  // wall depth and run the chiller a little shallower than the range.
  const set=.115
  const box:typeof r.box=(m,u,y,z,w,h,d)=>r.box(m,u,y,z-set,w,h,d)
  r.box(soot,x,.115,.472,.911,.192,.628)
  r.box(slate,x,1.193,.481,1.019,2.071,.73)
  box(gasket,x,1.133,.968,.971,1.536,.083)
  box(skin,x,1.13,1.003,.918,1.491,.101)
  // Narrow glass panel with recessed shelf edges and a pull-down latch.
  box(coal,x+.063,1.198,1.05,.571,1.153,.061)
  box(tea,x+.063,1.197,1.081,.513,1.098,.021)
  for(let j=0;j<4;j++)box(tin,x+.062,.786+j*.264,1.093,.504,.022,.016)
  box(slate,x,2.058,.96,.988,.312,.083)
  box(soot,x-.138,2.057,1.005,.663,.229,.031)
  for(let j=0;j<5;j++)box(tin,x-.137,1.971+j*.044,1.021,.672,.021,.026)
  box(gun,x+.308,2.064,1.004,.174,.128,.048)
  box(nickel,x+.314,2.072,1.027,.112,.042,.019)
  box(gun,x,.275,.963,.941,.161,.059)
  for(const s of pair){
    box(nickel,x+.474,1.153+s*.588,1.015,.068,.129,.092)
    box(gun,x-.35,1.169+s*.275,1.096,.073,.081,.112)
    const a=x+s*.144
    t.pipe(s<0?gun:scrub,at(a,2.157,.548),at(a,soffit,.548),.061,7)
    box(slate,a,2.786,.54,.169,.084,.17)
  }
  t.pipe(nickel,at(x-.354,.873,1.143-set),at(x-.354,1.46,1.143-set),.024,7)
  box(seal,x-.35,1.464,1.112,.084,.098,.084)
  r.wear(x,.544,1.0535-set,.861,.136,22,9)
}

export function hearthLine(r:Room,x:number){
  hood(r,x)
  cooker(r,x)
  chill(r)
}
