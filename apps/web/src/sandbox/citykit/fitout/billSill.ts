import type { Site } from '../../urban/fronts/site'
import { metal } from '../../port/metalwork'
import { type V, Z, Y } from '../../vessel/geometry'
import { bench, type Bench, brass, steel, gun, iron, felt, nickel, hands, oxide, seal } from './supportsKit'

const lining=metal.carbon(0x192225),patina=metal.satin(0x846d55)
const slate=metal.enamel(0x374944),oak=metal.grit(0x705641)
const rime=metal.ceramic(0xbcc6c3),wax=metal.enamel(0x294456)

// The slip joint lines up with the existing right portal shoe. Preserve
// the concrete face around the one working return in the longer span.
// All sections are kept inside the 214 mm rebate at the deck edge.
export function billSill(b:Site){
  const theme=b.dry?'badlands':b.ice?'ice':'alpine'
  const a=bench(b.t,theme,'Foyer header',0,b.v-.214,b.fine)
  const {box,fine,stud}=a
  // Recess the upper fold below the tangential line from the kerb
  // over the slab. No projection may eclipse the neon across the top.
  const h=b.base-.377,c=2.738,y=b.base-1.011
  const cover=b.dry?oxide:b.ice?wax:slate,edge=b.dry?patina:b.ice?rime:steel
  // Independent end saddles hold each side of the sliding cover.
  for(const k of hands){
    box(iron,k*4.469,h-.071,.048,.236,.324,.127)
    if(fine)stud(brass,k*4.47,h-.164,.117,.039)
  }
  box(seal,c,y+.186,.009,.163,1.403,.057)
  for(const k of hands) {
    const l=k<0?-4.68:c+.055,r=k<0?c-.059:4.68
    const w=r-l,x=l+w*.5
    box(gun,x,h,.038,w,.193,.119)
    box(cover,x,h-.063,.111,w-.023,.083,.121)
    if(!fine)continue
    box(edge,x,h+.064,.09,w-.058,.035,.072)
    box(iron,c+k*.095,y+.156,.047,.099,1.319,.084)
    for(const v of [y-.504,y+.647])stud(k>0?nickel:brass,c+k*.093,v,.098,.028)
  }
  if(b.dry)reed(a,y)
  else if(b.ice)defrost(a,y)
  else sounding(a,y)
}


// Coda. The bronze fin on each oak rail protects the edge of the
// wool absorber. Keep the panels removable from below the drip.
function sounding(a:Bench,y:number){
  const {box,fine,stud}=a,x=-.804
  box(felt,x,y,.024,4.963,.736,.104)
  box(slate,x,y+.339,.095,5.094,.109,.171)
  box(gun,x,y-.352,.091,5.085,.097,.174)
  for(const k of hands)box(iron,x+k*2.442,y,.079,.156,.725,.133)
  for(let i=0;i<8;i++){
    const u=x-2.079+i*.594
    box(oak,u,y,.113,.129,.665,.132)
    if(fine)box(patina,u-.048,y+.012,.168,.054,.621,.061)
  }
  if(!fine)return
  for(const k of hands){
    const q=x+k*2.445
    box(slate,q,y,.141,.13,.428,.047)
    for(const v of hands)stud(brass,q,y+v*.141,.167,.032)
  }
}

// Opera. Three folded sun traps turn down in front of a deep
// induction slot. They exhaust into the canopy's acoustic shadow.
function reed(a:Bench,y:number) {
  const {box,t,at,fine,stud}=a,x=-1.077
  box(lining,x,y,.016,5.39,.977,.083)
  for(const k of hands){
    box(oxide,x,y+k*.46,.077,5.568,.104,.17)
    box(iron,x+k*2.648,y,.065,.172,.906,.164)
  }
  const pair=(v:number,d:number):[V,V]=>[at(x-2.607,v,d),at(x+2.607,v,d)]
  for(const c of [-.247,0,.247]){
    const back=pair(y+c+.091,.04),lip=pair(y+c-.019,.172)
    const edge=pair(y+c-.073,.172),tail=pair(y+c-.073,.117)
    t.face([back[0],back[1],lip[1],lip[0]],gun,[0,1,1])
    t.face([lip[0],lip[1],edge[1],edge[0]],patina,Z)
    t.face([tail[0],tail[1],edge[1],edge[0]],iron,[0,-1,0])
    t.face([back[0],back[1],tail[1],tail[0]],lining,[0,-1,-1])
  }
  if(!fine)return
  for(const u of [x-2.643,x+.716,x+2.643]){
    box(iron,u,y,.132,.096,.876,.106)
    for(const k of hands){
      box(oxide,u,y+k*.393,.154,.147,.098,.077)
      stud(brass,u,y+k*.398,.187,.032)
    }
  }
}

// Elsi. The narrow second module contains the hot return. The
// continuous cap above both bays sheds thaw water clear of the seals.
function defrost(a:Bench,y:number){
  const {box,t,at,stud,fine}=a
  const x=-.916
  box(wax,x,y,.056,4.633,.854,.152)
  const l=x-2.392,r=x+2.392
  t.face([at(l,y+.486,-.013),at(r,y+.486,-.013),at(r,y+.393,.185),at(l,y+.393,.185)],steel,Y)
  box(rime,x,y+.328,.123,4.791,.169,.135)
  box(iron,x,y-.32,.129,4.716,.158,.121)
  for(const [u,w] of [[x-.724,2.949],[x+1.523,1.33]]){
    box(lining,u,y,.127,w,.537,.085)
    for(const k of hands)box(gun,u,y+k*.081,.171,w-.083,.054,.044)
    if(fine){
      const p=u+w*.5
      box(steel,p-.024,y,.157,.093,.633,.054)
      for(const k of hands)stud(wax,p-.027,y+k*.229,.183,.033)
    }
  }
}
