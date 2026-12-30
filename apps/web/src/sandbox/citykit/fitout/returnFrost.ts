import { metal } from '../../port/metalwork'
import { X,Y,Z } from '../../vessel/geometry'
import { hands, gun, nickel, brass, seal, iron, steel } from './supportsKit'
import { brake, burnished, bead, ticket, rivet } from './returnBank'
import type { Bay } from './courtBay'

const porcelain=metal.ceramic(0xe1dcc4),red=metal.enamel(0x8c3224)
const lake=metal.enamel(0x356664)
const inner=metal.satin(0x636f71)

// Rear-connected bimetal thermometer. The dial is behind its rolled
// bezel and the red pointer is staked through the dial by a central pin.
function dial(r:Bay,x:number,y:number,z:number){
  const {at,t}=r,p=at(x,y,z)
  t.turn(seal,p,[[-.011,.079],[.009,.079],[.011,.069]],24,[Z,X,Y])
  t.turn(nickel,p,[[.005,.074],[.016,.074],[.021,.069],[.02,.063],[.012,.061]],24,[Z,X,Y])
  t.turn(porcelain,p,[[.014,.065],[.014,0]],24,[Z,X,Y])
  for(let i=0;i<=12;i++){
    const a=-.812+i*.397
    const q=(d:number,l:number,h:number)=>at(x+Math.cos(a)*l-Math.sin(a)*h,
      y+Math.sin(a)*l+Math.cos(a)*h,z+d)
    const radius=i%3?.049:.044
    t.face([q(.013,radius,-.003),q(.015,radius,.002),q(.015,.057,.002),
      q(.013,.057,-.003)],i<2?red:gun,Z)
  }
  t.turn(brass,p,[[.006,.009],[.019,.009],[.021,0]],10,[Z,X,Y])
  t.face([at(x-.008,y-.014,z+.017),at(x-.012,y-.011,z+.017),
    at(x+.026,y+.042,z+.017),at(x+.028,y+.041,z+.017)],red,Z)
}

// Insulated mug steriliser, formed liner and a removable slotted deck.
// There is real space for a mug between the wet rack and the steam head.
// The hose unions remain on the hot side of the stainless splash plane.
export function steamDoor(r:Bay,x:number){
  const {at,box,t}=r
  box(steel,x,1.472,-.653,.748,.821,.803)
  box(iron,x,1.512,-.249,.541,.366,.069)
  box(steel,x,1.227,-.046,.733,.309,.551)
  box(gun,x,1.768,-.044,.732,.238,.531)
  for(const s of hands){
    const u=x+s*.304
    box(bead,u,1.517,-.034,.136,.521,.54)
    box(lake,u,1.513,.226,.117,.392,.041)
    box(burnished,u-s*.055,1.51,.243,.015,.319,.019)
    // A captive slide runs from the back of the liner to the lip.
    box(inner,x+.239*s,1.393,.013,.049,.066,.539)
    rivet(r,u+s*.009,1.603,.2465)
  }
  box(seal,x,1.525,-.218,.416,.126,.029)
  for(const h of [1.503,1.551]){
    brake(r,x,.408,[[h+.029,-.215],[h+.024,-.19],[h-.006,-.188],
      [h-.009,-.207]],[iron,inner,seal])
  }
  brake(r,x,.518,[[1.677,.182],[1.676,.253],[1.663,.269],
    [1.631,.266],[1.626,.254],[1.633,.182]],[inner,burnished,nickel,bead,iron])
  // Draw the insulated front panel over the chassis. Its upper bend
  // and the narrower door seal use different bend radii.
  t.loft(lake,[[-.053,.109,.368,.016],[.014,.109,.368,.016],
    [.031,.098,.361,.011]],at(x,1.783,.216),[Z,Y,X])
  dial(r,x-.177,1.784,.247)
  box(iron,x+.126,1.782,.247,.274,.117,.012)
  for(let i=0;i<4;i++){
    const y=1.748+.026*i
    brake(r,x+.126,.243,[[y+.012,.249],[y+.011,.262],
      [y+.004,.267],[y-.008,.267],[y-.01,.25]],[inner,burnished,steel,seal])
  }
  for(const s of hands)rivet(r,x+.319*s,1.788,.247,.011)
  // Grate bars overlap the channels, with open slots into the return.
  box(seal,x,1.377,.042,.505,.032,.432)
  for(let i=0;i<7;i++){
    const z=.269-.068*i
    brake(r,x,.489,[[1.406,z-.053],[1.412,z-.048],
      [1.412,z-.009],[1.405,z],[1.39,z-.002]],[inner,nickel,burnished,bead])
  }
  box(steel,x,1.387,.268,.558,.051,.038)
  box(iron,x,1.237,.223,.693,.221,.057)
  box(inner,x,1.243,.251,.671,.199,.021)
  ticket(r,x-.029,1.244,.2615)
  for(const s of hands){
    const a=x+s*.266
    box(bead,a,1.243,.264,.071,.142,.016)
    box(gun,a,1.248,.274,.044,.083,.023)
    brake(r,a,.046,[[1.271,.281],[1.269,.3],[1.251,.302],[1.246,.28]],
      [burnished,steel,iron])
  }
}
