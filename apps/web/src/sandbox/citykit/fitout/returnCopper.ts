import { metal } from '../../port/metalwork'
import { X,Y,Z,type V } from '../../vessel/geometry'
import { hands, seal, gun, brass, nickel, iron, steel, oxide } from './supportsKit'
import { brake, burnished, bead, ticket, rivet } from './returnBank'
import type { Bay } from './courtBay'

const tarnish=metal.satin(0x806e57)
const red=metal.enamel(0x64372b)

// The dry line recovers crumbs before a water cycle. A stationary
// shroud protects the rotating wiper and returns powder to the rear
// of the comb rather than blowing it back across the clean drawers.
export function scrapeBank(r:Bay,x:number){
  const {t,at,box}=r
  box(tarnish,x,1.579,-.772,.82,1.043,.631)
  box(iron,x-.002,1.498,-.459,.705,.648,.151)
  box(oxide,x,1.826,-.279,.793,.105,.852)
  for(const s of hands){
    const u=x+.36*s
    box(tarnish,u,1.491,-.066,.078,.781,.867)
    box(iron,u,1.603,.368,.084,.251,.032)
    box(oxide,u,1.603,.386,.068,.228,.018)
    // Washer, hex plug and engraved groove over the bearing access.
    t.turn(iron,at(u,1.62,.395),[[-.003,.029],[.006,.029],[.009,.02],[.01,0]],12,[Z,X,Y])
    t.turn(brass,at(u,1.62,.403),[[-.002,.019],[.009,.019],[.011,.016],[.011,0]],
      6,[Z,X,Y],.2,.2+Math.PI*2,true)
    box(seal,u,1.62,.414,.019,.004,.003)
    brake(r,u,.081,[[1.861,.338],[1.854,.388],[1.829,.393],[1.803,.355]],
      [bead,nickel,gun])
  }
  const drum=at(x,1.62,.048)
  t.turn(bead,drum,[[-.357,.126],[.352,.126]],24,[X,Y,Z])
  for(let j=0;j<6;j++){
    const u=x-.27+j*.108
    t.turn(j%2?iron:gun,at(u,1.62,.048),
      [[-.024,.121],[-.021,.137],[-.012,.143],[.009,.143],[.019,.122]],16,[X,Y,Z])
  }
  // Continuous safety return rolled into the side cheeks. Only the
  // protected lower quadrant of the drum remains visible to the aisle.
  brake(r,x,.73,[[1.855,.132],[1.846,.278],[1.821,.348],[1.789,.363],
    [1.728,.363],[1.705,.338],[1.704,.185]],[tarnish,brass,nickel,red,brass,iron])
  box(iron,x-.007,1.766,.36,.532,.077,.022)
  for(let j=0;j<8;j++){
    const u=x-.226+.062*j
    brake(r,u,.049,[[1.791,.365],[1.784,.385],[1.775,.391],
      [1.749,.39],[1.74,.362]],[tarnish,nickel,brass,seal])
  }

  // The trap must fall with the comb. A flat-topped sump would block
  // the open valleys partway down and hide the teeth behind a dam.
  box(seal,x,1.196,-.083,.767,.248,.647)
  brake(r,x,.666,[[1.478,-.431],[1.449,-.133],[1.341,.34],
    [1.309,.35],[1.301,.122]],[seal,iron,bead,seal])
  for(let j=0;j<8;j++){
    const u=x-.283+.079*j
    // Bent U-sections run down to the edge of the removable trap.
    const edge=(z:number,h:number)=>[
      at(u-.03,h-.018,z),at(u-.03,h+.009,z),at(u-.022,h+.016,z),
      at(u+.022,h+.016,z),at(u+.03,h+.009,z),at(u+.03,h-.018,z),
    ]
    const a=edge(-.128,1.46),c=edge(.343,1.352)
    const stock=j===0||j===7?nickel:steel
    const guide:V[]=[[-1,0,0],[-1,1,.225],[0,1,.225],[1,1,.225],[1,0,0]]
    for(let k=0;k<5;k++)t.face([a[k],c[k],c[k+1],a[k+1]],k===2?stock:bead,guide[k])
    t.face(c,iron,Z)
  }
  box(steel,x,1.332,.342,.718,.054,.059)
  brake(r,x,.669,[[1.355,.361],[1.357,.384],[1.345,.394],
    [1.312,.391],[1.309,.357]],[bead,nickel,steel,iron])
  box(gun,x-.018,1.194,.235,.643,.201,.181)
  box(red,x-.005,1.197,.319,.611,.183,.082)
  ticket(r,x-.021,1.198,.36)
  for(const s of hands){
    const u=x+s*.231
    box(brass,u,1.196,.362,.071,.17,.017)
    box(iron,u,1.199,.37,.052,.121,.013)
    rivet(r,u,1.242,.3765,.008)
    brake(r,u,.043,[[1.213,.369],[1.202,.406],[1.165,.409],
      [1.154,.371]],[burnished,tarnish,gun])
  }
}
