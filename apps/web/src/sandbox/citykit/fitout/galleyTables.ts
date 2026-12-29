import { metal } from '../../port/metalwork'
import { type Coating, Y } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, chalk, coal, elm, nickel, steel, tea, vertical } from '../merchants/diningRoom'
import { type Room, gun, slate } from './refectoryKit'

const leather=metal.cord(0x533c34),oxblood=metal.cord(0x693931)
const olive=metal.cord(0x53503c),denim=metal.cord(0x374649)
const fold=metal.cord(0xae9c77),coffee=metal.grit(0x372117)
const walnut=metal.grit(0x5d4030),rail=metal.satin(0x817b68)
const steam=metal.ceramic(0xbfb596),honey=metal.grit(0x9c6842)

// A cup on an earthenware saucer. The opening in the handle is real;
// the shadow at the water line lies below the thick turned rim.
function crock(r:Room,x:number,y:number,z:number,m:Coating){
  const {at,t}=r
  t.turn(steam,at(x,y,z),[[-.003,0],[.001,.063],[.014,.082],[.017,.077],[.008,0]],12,vertical)
  t.turn(m,at(x,y+.007,z),[[0,0],[0,.033],[.088,.046],
    [.091,.041],[.059,.038],[.057,0]],13,vertical)
  t.pipe(coffee,at(x,y+.062,z),at(x,y+.08,z),.039,10)
  const p=(u:number,v:number)=>at(x+u,y+v,z)
  t.beam(m,p(.037,.078),p(.076,.074),.013,.014)
  t.beam(m,p(.07,.079),p(.065,.037),.013,.014)
  t.beam(m,p(.068,.041),p(.033,.031),.013,.014)
}

// A skin of waxed walnut laid over the steel carcass, not a single
// oversized beam. The serving edge is rubbed through to the lighter
// finger strip. Leave the window return free for the glazing shoe.
function top(r:Room,x:number,z:number,y:number,w:number,d:number,m:Coating){
  const {box,t,at}=r
  box(ash,x,y-.049,z,w-.017,.061,d-.029)
  box(m,x,y-.014,z,w,.028,d)
  box(rail,x,y-.034,z+d*.5-.004,w-.007,.018,.021)
  for(const s of pair)box(steel,x+s*(w*.5-.005),y-.036,z-.005,.016,.032,d-.021)
  // Tapered streaks touch the top only at the worn leading edge.
  for(let i=0;i<13;i++){
    const u=x+w*((i+.835)/14-.5),v=z+d*.5-.007
    const span=(.022+.057*Math.cos(2.747*i)**2)*w
    t.face([at(u,y-.0001,v),at(u+span,y+.0014,v-.003),
      at(u+span*.24,y+.0011,v-.009)],i%4?elm:walnut,Y)
  }
}

function chair(r:Room,x:number,z:number){
  const {t,at,box}=r
  // Tubular sled with the bend above the front bearer. Pull the chair
  // away from the table to reveal the welded transverse stop.
  for(const s of pair){
    const v=z+s*.183
    t.beam(gun,at(x-.221,.037,v),at(x+.266,.037,v),.038,.033)
    t.beam(steel,at(x-.208,.026,v),at(x-.18,.416,v),.029,.033)
    t.beam(steel,at(x-.188,.407,v),at(x+.188,.407,v),.031,.036)
    t.beam(gun,at(x+.164,.398,v),at(x+.269,.822,v),.034,.03)
    t.beam(rail,at(x-.174,.188,v),at(x+.043,.403,v),.019,.021)
  }
  box(gun,x+.22,.649,z,.045,.057,.413)
  t.loft(leather,[[.419,.212,.211,.041],[.452,.218,.212,.049],[.491,.199,.196,.044]],at(x,0,z),vertical)
  // Dished plywood back. The top lip and curved cheeks return into the
  // uprights, leaving a hand opening below the leather pad.
  t.loft(walnut,[[.63,.023,.213,.015,.218],[.812,.028,.218,.016,.26],
    [.839,.021,.189,.014,.267]],at(x,0,z),vertical)
  t.loft(oxblood,[[.663,.018,.183,.011,.183],[.803,.022,.181,.01,.218]],at(x,0,z),vertical)
}

export function nook(r:Room,x:number,z:number){
  const {at,t,box}=r
  const wall=-r.w*.5,m=r.dry?olive:r.ice?oxblood:denim
  // Bent back above a recessed heater. The aisle end exposes the shoe,
  // the separate sprung seat and the return of the end wall.
  const a=wall+.509,v=3.426
  box(soot,a,.156,v,.449,.287,2.481)
  box(timberSide,a,.294,v,.602,.199,2.504)
  box(rail,a+.3,.314,v,.017,.048,2.485)
  box(gun,a,.392,v,.625,.051,2.576)
  for(const s of pair){
    const p=v+s*.635
    t.loft(m,[[.405,.29,.626,.028],[.466,.31,.63,.038],[.497,.297,.619,.039]],at(a,0,p),vertical)
    box(r.ice?leather:olive,wall+.227,.698,p,.184,.717,1.253)
    t.loft(m,[[.479,.061,.616,.017,.364],[1.006,.061,.616,.021,.281]],at(wall,0,p),vertical)
    box(walnut,wall+.253,1.035,p,.221,.058,1.248)
  }
  // Cast cruciform foot, square upright and tapered steel knees.
  box(seal,x,.037,z,.628,.044,.131)
  box(coal,x,.044,z,.138,.053,.623)
  box(steel,x,.367,z,.083,.659,.088)
  for(const s of pair)t.beam(gun,at(x+s*.028,.577,z),at(x+s*.283,.704,z),.042,.101)
  top(r,x,z,.776,.759,.823,walnut)
  chair(r,x+.793,z+.056)
  crock(r,x+.168,.776,z+.175,chalk)
  const q=x-.146
  t.turn(steam,at(q,.773,z),[[0,0],[.002,.079],[.022,.119],[.026,.117],[.011,0]],12,vertical)
  // Toast and preserves. Splay the crust and upper face separately so
  // the edge stays legible from a low position outside the window.
  t.loft(ash,[[.781,.064,.049,.016],[.799,.07,.052,.018],[.81,.063,.049,.014]],at(q,0,z),vertical)
  t.loft(honey,[[.808,.059,.045,.013],[.813,.057,.044,.013]],at(q,0,z),vertical)
  const butter=metal.grit(0xc3a65d)
  t.beam(butter,at(q-.032,.814,z-.021),at(q+.028,.815,z+.012),.005,.029)
  for(let i=0;i<5;i++){
    const u=q+.071+.0029*i,v=z+.035*Math.sin(2.778*i)
    t.face([at(u,.79,v),at(u+.004,.799,v-.001),at(u+.002,.798,v+.003)],honey,Y)
  }
  box(fold,x+.201,.781,z-.162,.169,.014,.191)
  t.beam(rail,at(x+.156,.792,z-.239),at(x+.161,.792,z-.117),.012,.013)
  t.beam(nickel,at(x+.16,.791,z-.126),at(x+.166,.791,z-.051),.007,.021)
  t.beam(rail,at(x+.202,.791,z-.222),at(x+.226,.791,z-.091),.009,.015)
  box(nickel,x+.228,.792,z-.096,.023,.006,.018)
  for(const s of [-1,0,1])box(nickel,x+.227+s*.008,.792,z-.078,.004,.004,.028)
}

const timberSide=metal.grit(0x493828)

// Fixed dinette stools. A rolled socket, telescoping column and bearing
// carry the separate seat pad. Socket flanges sit against the tile finish.
function stool(r:Room,x:number,z:number,m:Coating){
  const {t,at}=r
  const p=at(x,0,z)
  t.turn(gun,p,[[.016,0],[.017,.164],[.043,.159],[.069,.102],
    [.083,.063],[.424,.048],[.424,0]],10,vertical)
  t.turn(rail,p,[[.385,.046],[.407,.059],[.46,.052],[.465,.039],
    [.657,.036],[.683,.154],[.712,.167],[.712,0]],9,vertical)
  t.turn(m,p,[[.701,0],[.697,.146],[.722,.188],[.766,.184],[.788,.151],[.78,0]],11,vertical)
}

// Timber lab stools in the bakery, drawn steel in the coffee bar.
// The ring rail is shorter than the seat, so both knees fit between
// the two diagonals. The coffee seats carry a low formed-ply back.
function highChair(r:Room,x:number,z:number,oven:boolean,m:Coating){
  const {t,box,at}=r
  const frame=oven?walnut:gun
  for(const s of pair){
    const u=x+.204*s
    t.beam(frame,at(u,.017,z-.18),at(x+.143*s,.724,z-.14),.037,.039)
    t.beam(frame,at(u,.017,z+.18),at(x+.143*s,.724,z+.14),.036,.04)
    t.beam(oven?elm:rail,at(x+.175*s,.383,z-.177),at(x+.175*s,.383,z+.179),.027,.031)
    if(!oven)t.beam(gun,at(x+.149*s,.666,z-.139),at(x+.154*s,.987,z-.209),.027,.031)
  }
  box(oven?ash:steel,x,.386,z+.16,.367,.023,.029)
  box(frame,x,.708,z,.354,.047,.318)
  t.loft(oven?elm:m,[[.712,.189,.172,.029],[.747,.201,.178,.026],[.779,.185,.161,.04]],at(x,0,z),vertical)
  if(!oven)t.loft(walnut,[[.896,.19,.021,.014,0,.199],[1.025,.194,.019,.013,0,.218]],at(x,0,z),vertical)
}

// The newspaper runs down a slope towards the reader. A slim wood
// latch at the lower edge keeps the whole broadsheet in the cradle.
function folio(r:Room,x:number,z:number){
  const {box,t,at}=r
  box(walnut,x,1.094,z-.141,.563,.063,.072)
  box(gun,x,1.145,z+.128,.498,.162,.048)
  t.beam(rail,at(x,1.102,z-.148),at(x,1.224,z+.153),.022,.548)
  for(const s of pair){
    const u=x+s*.121
    t.beam(fold,at(u,1.118,z-.148),at(u,1.239,z+.153),.011,.232)
    t.beam(gun,at(u,1.223,z+.099),at(u,1.232,z+.121),.005,.196)
    for(let j=0;j<2;j++){
      const a=u+(j-.5)*.096
      t.beam(j?rail:slate,at(a,1.14,z-.112),at(a,1.199,z+.034),.006,.077)
    }
  }
  box(rail,x,1.141,z-.159,.602,.037,.022)
}

function lateSeat(r:Room,x:number,z:number,m:Coating){
  const {t,box,at}=r
  // Wide banquette chair in the music lounge, buckled over a brass sled.
  for(const s of pair){
    const v=x+s*.192
    box(gun,v,.037,z,.039,.041,.417)
    t.beam(brass,at(v,.034,z+.184),at(v,.688,z+.136),.029,.032)
    t.beam(brass,at(v,.685,z+.145),at(v,.682,z-.193),.032,.034)
    t.beam(rail,at(v,.671,z-.176),at(v,.983,z-.222),.036,.033)
    t.beam(gun,at(v,.283,z+.17),at(v,.685,z-.069),.029,.031)
  }
  t.loft(m,[[.69,.228,.189,.041],[.736,.234,.196,.062],[.788,.213,.167,.053]],at(x,0,z),vertical)
  t.loft(oxblood,[[.817,.218,.039,.027,0,.194],[.988,.236,.041,.026,0,.212],
    [1.018,.208,.028,.02,0,.217]],at(x,0,z),vertical)
}

export function windowRail(r:Room,x:number,z:number,w:number,n:number){
  const {box,t,at}=r
  const bake=r.name==='BAKEHOUSE',coffeeBar=r.name==='COFFEE'
  const reading=r.name==='DAILIES',late=r.name==='INTERVAL'
  const morning=bake||reading
  const m=r.name==='INTERVAL'?leather:morning?denim:r.name==='PANTRY'?oxblood:olive
  const d=.468
  top(r,x,z,1.073,w,d,bake?elm:reading?ash:late?slate:walnut)
  box(r.ice?slate:ash,x,.946,z+.083,w-.141,.151,.081)
  // Bridge the rail between the end frames, with a raking brace back
  // to the shallow wall of the sill. No moulding touches the pane.
  for(const s of pair){
    const a=x+s*(w*.5-.113)
    if(bake||coffeeBar){
      t.beam(bake?walnut:gun,at(a,.026,z-.14),at(a,.988,z+.12),.051,.073)
      t.beam(bake?walnut:gun,at(a,.983,z-.15),at(a,.03,z+.123),.048,.062)
      box(gun,a,.039,z-.005,.112,.049,.351)
      box(nickel,a,.511,z-.012,.091,.076,.097)
    }else{
      box(gun,a,.526,z+.069,.072,.999,.082)
      box(seal,a,.052,z+.065,.131,.076,.129)
    }
    box(steel,a,.98,z-.005,.081,.075,.417)
    if(!bake&&!coffeeBar){
      t.beam(rail,at(a,.712,z+.059),at(a,.957,z-.142),.039,.046)
      t.beam(coal,at(a,.285,z+.06),at(a,.34,z-.164),.04,.039)
    }
  }
  if(bake||coffeeBar)box(bake?walnut:nickel,x,.519,z-.018,w-.159,.044,.046)
  else t.pipe(brass,at(x-w*.5+.057,.337,z-.157),at(x+w*.5-.057,.337,z-.157),.024,8)
  for(let i=0;i<n;i++){
    const a=x+w*((i+.5)/n-.5)
    const v=z-.502-.047*(i%2)
    if(bake||coffeeBar)highChair(r,a,v,bake,m)
    else if(late)lateSeat(r,a,v,i?m:denim)
    else stool(r,a,v,i===0&&n===3?leather:m)
  }
  // Keep most stools available. One enamel cup, a napkin dispenser, a
  // sugar tin and the day sheet indicate the scale of the occupied end.
  crock(r,x+w*.233,1.073,z-.031,r.dry?chalk:tea)
  if(reading){
    folio(r,x-.77,z+.014)
    box(fold,x+.16,1.075,z-.001,.361,.01,.271)
    box(slate,x+.197,1.086,z-.019,.29,.018,.179)
    return
  }
  if(late){
    // Stacked check folders and a dark carafe with a brushed neck.
    const q=x-w*.25
    t.turn(tea,at(q,1.069,z+.019),[[0,0],[.001,.075],[.185,.069],
      [.261,.028],[.32,.026],[.321,0]],12,vertical)
    t.pipe(brass,at(q,1.358,z+.019),at(q,1.398,z+.019),.032,8)
    box(leather,x-.351,1.083,z-.021,.172,.029,.233)
    box(ash,x-.338,1.097,z-.029,.176,.024,.219)
    return
  }
  const a=x-w*.263
  box(coal,a,1.087,z+.112,.311,.038,.149)
  box(steel,a-.042,1.151,z+.111,.178,.132,.128)
  box(gun,a-.042,1.193,z+.172,.125,.024,.018)
  box(fold,a-.037,1.159,z+.188,.087,.093,.031)
  t.pipe(steam,at(a+.095,1.095,z+.101),at(a+.095,1.209,z+.101),.041,7)
  t.pipe(nickel,at(a+.095,1.193,z+.101),at(a+.095,1.224,z+.101),.045,7)
  // Bound account book with one loose slip beneath a spring clip.
  t.loft(leather,[[1.069,.077,.119,.01],[1.088,.078,.12,.01]],at(x+.018,0,z),vertical)
  box(fold,x+.016,1.089,z-.015,.091,.003,.173)
  box(rail,x+.013,1.092,z-.089,.116,.008,.019)
  for(let i=0;i<3;i++)box(gun,x+.009,1.091,z-.043+i*.021,.059,.002,.005)
}
