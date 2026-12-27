import { X, Y, Z, type V } from '../../vessel/geometry'
import { type Bench, upright, sides, coal, steel, reed, tin } from './craft.ts'
import { counterTop as top, floor } from './booth.ts'
import { aged, ash, iron, label, brass, nickel, scuffs, bolt, rust, buff, blueing } from './fabrication.ts'
import { linen, mesh, mill, oxide, runoff, tar, west } from './salvage.ts'
import { loaf, basket, urn, tongs, flourBag } from './bakery.ts'
import { handwheel, register } from './orders.ts'
import { clothRoof } from './architecture.ts'
import { pendant } from './structure.ts'

// The dry market reuses a brine cart as a prep bench. Short return pipes
// feed the hand pump. A removable guard protects the glazed storage jars.
function trolley(b:Bench){
  const {g,m,n,tube,fine}=b
  for(const z of [.603,1.241]){
    for(const x of [-.841,1.947]){
      g.beam(iron,[x,.131,z],[x,.951,z],.081,.092,.008)
      g.box(ash,[x,.14,z],[.164,.082,.161],.017)
      g.box(m.trim,[x,.877,z],[.117,.134,.131],.008)
    }
    g.box(mill,[.55,.919,z],[3.033,.122,.134],.021)
    g.box(oxide,[.553,.235,z],[2.931,.091,.109],.012)
  }
  g.box(m.frame,[.556,.256,.918],[2.912,.071,.668],.011)
  g.box(aged(buff,.813),[.561,.992,.927],[3.138,.07,.804],.016)
  g.box(nickel,[.564,.972,1.331],[3.126,.031,.014],.006)
  for(let i=0;i<4;i++){
    const x=-.494+i*.672,c:V=[x,.289,.917]
    const glaze=[m.inlay,rust,ash,m.panel][i]
    g.turn(glaze,c,[[0,0],[0,.185],[.081,.238],[.242,.266],[.379,.254],[.461,.221],[.512,.132],[.521,.132],[.521,0]],n,upright)
    g.band(coal,c,.504,.541,.148,0,.009,n,upright)
    g.band(m.trim,c,.108,.147,.257,.228,.005,n,upright)
    g.band(iron,c,.349,.398,.265,.231,.008,n,upright)
    g.box(aged(linen,1.2),[x,.542,1.172],[.223,.112,.028],.009)
    label(b,[x,.542,1.186],.202,.093,['OIL','MEAL','SALT','WATER'][i],linen,tar,true)
    for(const s of sides)tube(iron,[[x+s*.189,.681,.918],[x+s*.282,.681,.918],[x+s*.282,.603,.918],[x+s*.232,.603,.918]],.011,.031)
    if(fine)g.pipe(pewterLid,[x,.829,.917],[x,.857,.917],.052,9)
  }
  g.pipe(iron,[-.869,.368,1.247],[1.984,.368,1.247],.021,n)
  mesh(b,[-.063,.538,1.263],Z,1.497,.583,.127,mill)
  tube(nickel,[[1.522,.729,.917],[1.522,.729,1.359],[.939,.729,1.359],[.939,.974,1.184]],.027,.061)
  g.pipe(iron,[1.371,.729,1.349],[1.371,.729,1.437],.027,n)
  handwheel(b,[1.371,.729,1.426],.081)
  scuffs(b,[-.971,.972,1.338],X,Z,2.664,.019,19,iron,37)
  runoff(b,[.516,.945,1.308],Z,2.394,.071,tar,37,29)
}
const pewterLid=aged(nickel,.818)

// A press for thin griddle bread. Its twin tie rods restrain the crown,
// screw and sliding platen. The valve is reachable behind the sales rack.
function screwPress(b:Bench){
  const {g,m,n,fine}=b
  const x=.059,z=-.242,c:V=[x,0,z]
  g.box(m.frame,[x,.456,z],[.782,.719,.669],.031)
  g.box(steel,[x,.846,z],[.917,.086,.712],.019)
  for(const s of sides){
    const u=x+s*.363
    g.pipe(iron,[u,.874,z],[u,1.861,z],.039,n)
    for(const y of [.878,1.347,1.712])g.pipe(aged(brass,.82),[u,y,z],[u,y+.092,z],.067,n)
  }
  g.box(m.panel,[x,1.753,z],[.873,.131,.247],.021)
  g.box(rust,[x,1.396,z],[.823,.084,.174],.019)
  g.band(blueing,c,.882,1.011,.314,0,.017,n,upright)
  g.band(iron,c,1.302,1.381,.311,0,.011,n,upright)
  g.band(tin,c,1.277,1.315,.292,0,.009,n,upright)
  g.pipe(iron,[x,1.37,z],[x,1.983,z],.051,n)
  g.band(brass,c,1.599,1.871,.087,0,.012,n,upright)
  for(let j=0;j<(fine?8:4);j++)g.pipe(steel,[x,1.443+.021*j,z],[x,1.454+.021*j,z],.059,n)
  g.pipe(nickel,[x-.327,1.948,z],[x+.327,1.948,z],.022,n)
  g.pipe(reed,[x+.201,1.948,z],[x+.371,1.948,z],.035,n)
  loaf(b,[x,1.01,z],.219,23)
}

export function breadStand(b:Bench){
  trolley(b)
  screwPress(b)
  const {g,m,n,fine}=b
  // A mesh-sided bread safe under waxed canvas. Hot rounds cool on the
  // open upper grille. The bottom tier holds jars above the wet bench.
  for(const x of [.437,1.361])for(const z of [.597,1.228]){
    const high=z<1?1.947:1.786
    g.pipe(m.trim,[x,top-.011,z],[x,high,z],.021,n)
    g.band(iron,[x,top,z],-.001,.059,.038,0,.007,n,upright)
    bolt(b,[x,1.405,z+.021],.023)
  }
  const awning=(u:number,t:number):V=>[.386+u*1.047,1.955-.169*t-.048*Math.sin(Math.PI*u),.553+.755*t]
  for(const x of [.437,1.361])g.pipe(iron,[x,1.936,.567],[x,1.775,1.292],.017,n)
  clothRoof(b,awning,aged(m.inlay,.889),oxide,reed,9)
  mesh(b,[.439,1.405,.918],west,.624,.694,.093)
  mesh(b,[1.359,1.405,.918],X,.624,.694,.093)
  basket(b,[.891,1.382,.913],.883,.579)
  for(const [i,x] of [.683,1.091].entries()){
    for(let j=0;j<2+i;j++)loaf(b,[x+j*.006,1.408+j*.058,.906+.009*j],.186,9+j+i*7)
  }
  for(let j=0;j<4;j++)urn(b,[.582+.209*j,top,1.079],.248+.041*Math.sin(j),.083,[ash,reed,rust,m.inlay][j],['OIL','NUT','FIG','RYE'][j])
  register(b,[1.725,top,.869],'17')
  loaf(b,[-.527,top,.979],.253,69)
  tongs(b,[.134,1.03,1.117],[-.201,1.04,.883])
  if(fine)scuffs(b,[-.843,top,1.268],X,Y,.896,.061,27,ash,17)
  flourBag(b,[-.353,floor,-.974],.247,.713)
  pendant(b,[-.489,2.093,.569],.148,oxide)
}
