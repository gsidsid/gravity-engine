import { metal } from '../../port/metalwork'
import type { Axes, Coating } from '../../vessel/geometry'
import { type Bench, pair, seal, zinc } from '../tenants/workbench'
import { atRail } from './diningServiceware'
import { cloth, ladder, seatEdge } from './diningVeneer'
import type { DiningRoom } from './diningPlan'

const steel=metal.satin(0x414543),nickel=metal.turned(0xafad98),button=metal.turned(0xc49854)
const ash=metal.grit(0x533826),elm=metal.grit(0xaa7654),cane=metal.cord(0xb89769)
const up:Axes=[[0,1,0],[1,0,0],[0,0,-1]]

// Loose chairs use two continuous runners. A bent lower strap takes the
// load off the outboard joints. The exposed back shows a split rail or a
// short upholstered lumbar pad, not the oversized profile of a booth.
export function chair(b:Bench,x:number,z:number,w:number,back:number,cloth:Coating,code:number){
  const {box,lod,t,at,fine}=b
  const light=code%2===0
  const trim=light?elm:ash,s=back>x?1:-1
  for(const a of pair){
    const u=x+a*w*.366
    if(!lod)box(steel,u,.228,z,.035,.424,.406)
    else{
      for(const k of pair)box(steel,u,.219,z+.186*k,.031,.407,.033)
      box(zinc,u,.082,z,.034,.026,.385)
      if(fine)box(seal,u,.033,z+.186,.045,.037,.042)
    }
  }
  box(trim,x,.412,z,w,.066,.488)
  if(!lod){
    box(cloth,x,.463,z,w-.012,.073,.467)
    box(trim,back,.658,z,.053,.498,.422)
    return
  }
  t.loft(cloth,[[.436,w*.46,.215,.032],[.454,w*.487,.244,.048],
    [.491,w*.481,.243,.045],[.509,w*.421,.216,.029]],at(x,0,z),up)
  // The cheeks are carried through the rear corners of the seat pan.
  const height=light?.837:.968
  for(const k of pair){
    box(trim,back,(height+.383)*.5,z+k*.174,.041,height-.383,.048)
    if(fine)box(button,back,.436,z+k*.198,.037,.025,.017)
  }
  if(light){
    box(trim,back,.826,z,.063,.071,.471)
    box(cane,back-s*.011,.737,z,.061,.074,.43)
    if(fine)box(nickel,back,.672,z,.022,.023,.389)
  }else{
    t.loft(cloth,[[.673,.027,.181,.012],[.717,.046,.211,.019],
      [.902,.046,.218,.023],[.948,.026,.201,.016]],at(back-s*.016,0,z),up)
    box(trim,back,.958,z,.066,.038,.468)
    if(fine)box(button,back-s*.016,.852,z+.213,.048,.017,.021)
  }
}

export function banquette(b:Bench,x:number,z:number,w:number,back:number,cloth:Coating,code:number){
  const {pan,box,t,at,fine,lod,dry}=b
  const s=back>x?1:-1
  pan(steel,x,.214,z,w-.054,.399,.549,.027)
  if(!lod){
    pan(cloth,x,.437,z,w,.129,.611,.039)
    pan(cloth,back,.649,z,.119,.827,.586,.043)
    return
  }
  const top=code%2?.981:1.089
  t.loft(cloth,[[.376,w*.473,.274,.029],[.412,w*.501,.309,.041],
    [.477,w*.493,.304,.037],[.511,w*.431,.267,.033]],at(x,0,z),up)
  box(ash,back,.631,z,.072,.781,.579)
  t.loft(cloth,[[.466,.052,.266,.034],[.514,.083,.301,.044],
    [top-.048,.074,.296,.036],[top,.054,.26,.025]],at(back-.034*s,0,z),up)
  box(dry?button:elm,back-.014*s,top-.003,z,.104,.029,.558)
  box(seal,x,.107,z+.269,w-.087,.075,.037)
  seatEdge(b,x,z,w,back,code)
  if(fine){
    box(cane,x,.414,z+.308,w-.096,.012,.013)
    box(zinc,back-.033*s,.609,z+.301,.101,.029,.019)
    box(ash,x,.247,z+.272,w-.119,.167,.024)
  }
}

// At the tea window alternate two-tops with a settee and a single
// cantilevered tray. The knee rail returns into the seat supports. Its
// entire footprint stays on the window side of the continuous aisle.
export function settle(b:Bench,x:number,w:number,d:number,style:number,seed:number,sash:DiningRoom['sash']){
  const {box,lod,t,at,ice,dry,fine}=b
  const fabric=cloth(b,sash,seed)
  const trim=dry?elm:ice?nickel:ash
  const width=Math.min(w-.19,2.634),z=d-.341
  for(const s of pair){
    const u=x+width*.387*s
    box(steel,u,.211,z-.078,.099,.392,.513)
    box(trim,u,.826,z+.166,.064,.944,.056)
  }
  box(ash,x,.393,z,width-.072,.114,.422)
  box(fabric,x,.479,z-.021,width-.044,.137,.453)
  const n=width>2.04?3:2
  ladder(b,x,z,width,n,sash,trim)
  for(let j=0;j<n;j++){
    const u=x+width*((j+.5)/n-.5)
    b.pan(fabric,u,.787,z+.13,width/n-.042,.537,.122,.056)
    if(lod)b.pan(fabric,u,1.117,z+.121,width/n-.064,.133,.168,.043)
    if(fine)box(cane,u,1.057,z+.181,width/n-.118,.018,.047)
  }
  box(trim,x,1.229,z+.163,width,.057,.095)
  const u=x+width*(seed%2?-.117:.117)
  const tray=Math.min(1.033,width*.552)
  box(steel,u,.394,z-.432,.069,.749,.092)
  box(zinc,u,.053,z-.249,.214,.073,.543)
  // A cross rail physically ties the tray base to both feet.
  box(steel,x,.087,z-.108,width*.84,.065,.133)
  box(ash,u,.729,z-.422,tray-.071,.086,.347)
  box(trim,u,.785,z-.422,tray,.048,.429)
  if(lod){
    t.pipe(nickel,at(x-width*.379,.209,z-.302),at(x+width*.379,.209,z-.302),.026,7)
    atRail(b,u,.809,z-.423,style,seed-seed%2)
  }
}
