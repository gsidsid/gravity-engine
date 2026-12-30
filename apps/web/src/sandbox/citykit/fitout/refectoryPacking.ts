import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, chalk, coal, elm, flax, jade, nickel, paper,
  rust, steel, tea, vertical } from '../merchants/diningRoom'
import { type Room, claywash, gun, opal, pearl, plaster, slate, soffit, taskbar, trestle } from './refectoryKit'

// The ceramic shop receives fragile pieces in nests of folded board.
// Work from an overhead paper cradle to a dividing screen and a short
// packing bench, then out to the weigh table at the collection window.
export function wrapping(r:Room,x:number){
  const {box,at,t}=r
  const a=x+1.131
  trestle(r,a,.896,4.038,.908,ash,1.252,true)
  box(r.wall,a,1.767,.147,3.971,1.878,.141)
  const u=a+.397
  box(slate,u,1.703,.222,2.561,1.651,.126)
  for(const s of pair){
    const q=u+s*1.012
    box(nickel,q,1.669,.638,.071,1.574,.077)
    box(gun,q,2.237,.511,.134,.268,.511)
    t.beam(steel,at(q,1.891,.653),at(q,2.183,.31),.071,.048)
  }
  t.pipe(steel,at(u-1.146,2.217,.67),at(u+1.152,2.217,.67),.046,9)
  t.pipe(paper,at(u-.777,2.217,.67),at(u+.777,2.217,.67),.226,14)
  t.pipe(flax,at(u-.672,2.22,.667),at(u+.672,2.22,.667),.235,14)
  const row=(side:number,j:number)=>{
    const [y,z]=[[2.278,.871],[2.017,.918],[1.213,.837],[1.054,.996],[.931,1.341]][j]
    return at(u+.644*side,y,z)
  }
  for(let i=0;i<4;i++)t.face([row(-1,i),row(1,i),row(1,i+1),row(-1,i+1)],flax,[0,.42,1])
  t.pipe(steel,at(u-1.041,1.247,.844),at(u+1.048,1.247,.844),.046,9)
  for(const s of pair)box(gun,u+1.009*s,1.233,.749,.082,.154,.317)
  const v=a-1.338
  box(elm,v,.987,.944,.794,.181,.961)
  for(const s of pair)box(paper,v+.348*s,1.202,.967,.068,.361,.812)
  t.turn(jade,at(v,1.058,.945),[[0,0],[.002,.126],[.23,.227],[.375,.14],
    [.423,.091],[.438,.083],[.438,.066],[.32,.101],[.304,0]],13,vertical)
  box(ash,a,2.552,.432,3.938,.184,.77)
  box(opal,a+.145,2.448,.672,3.216,.044,.123)
  r.light(a,2.418,.813,1.778,1.124)
  const p=a+3.497
  // Folded cartons and an unwound spool of twine inside the wall bin.
  box(slate,p,1.269,.179,2.271,2.206,.227)
  box(elm,p,1.132,.36,2.174,.111,.497)
  for(const s of pair)box(elm,p+.983*s,1.512,.378,.103,.841,.497)
  box(plaster,p-.326,1.473,.426,.963,.582,.392)
  box(flax,p-.374,1.523,.618,.143,.547,.044)
  t.pipe(steel,at(p+.516,1.167,.433),at(p+.516,1.891,.433),.069,8)
  t.pipe(flax,at(p+.516,1.235,.433),at(p+.516,1.674,.433),.223,11)
  t.pipe(ash,at(p+.516,1.627,.433),at(p+.516,1.719,.433),.259,11)
  taskbar(r,p,.773,1.681,2.252,false)
}

// A compact load bay with a traversing pneumatic balancer. The cable is
// guided over a pair of return sheaves to the handle. The two webbing
// tails are pinned to the cradle on a low floor scale.
export function freight(r:Room,x:number){
  const {box,t,at}=r
  const a=x-2.467,z=1.229
  for(const s of pair){
    const u=a+2.186*s
    box(steel,u,1.523,z,.124,3.017,.211)
    box(rust,u,.513,z,.249,1.001,.349)
    box(gun,u,.106,z,.351,.193,.528)
    t.beam(slate,at(u,2.319,z),at(u-.597*s,2.924,z),.104,.117)
  }
  box(steel,a,2.997,z,4.61,.227,.221)
  box(gun,a,2.895,z,4.669,.071,.288)
  const u=a-.557
  box(tea,u,2.861,z,.831,.271,.39)
  box(rust,u,2.667,z,.612,.194,.337)
  for(const s of pair){
    const q=u+.237*s
    t.pipe(coal,at(q,2.874,z+.143),at(q,2.874,z+.235),.107,10)
    t.pipe(brass,at(q,2.874,z+.221),at(q,2.874,z+.279),.052,8)
    t.pipe(seal,at(u+.166*s,1.974,z),at(u+.166*s,2.582,z),.024,7)
  }
  box(steel,u,1.973,z,.472,.177,.276)
  t.pipe(brass,at(u,1.738,z),at(u,1.912,z),.054,11)
  box(steel,u,1.749,z,.287,.081,.126)
  box(gun,u,.09,z,2.159,.156,1.373)
  box(nickel,u,.193,z,2.097,.113,1.279)
  box(ash,u,.697,z,1.464,.921,1.003)
  box(flax,u,.778,z+.458,1.332,.591,.174)
  box(plaster,u-.203,.844,z+.546,.511,.239,.043)
  for(const s of pair){
    const x1=u+.526*s
    t.beam(rust,at(u+.123*s,1.746,z),at(x1,1.127,z),.064,.111)
    box(rust,x1,1.138,z,.074,.074,1.129)
    box(rust,x1,.706,z+.537,.081,.903,.054)
  }
  const q=x+.586
  box(r.field,q,1.047,.488,1.602,2.059,.804)
  box(steel,q,2.102,.51,1.741,.129,.94)
  box(soot,q,1.486,.886,1.343,.603,.141)
  box(slate,q,1.476,.947,1.231,.491,.059)
  box(pearl,q-.23,1.51,.983,.58,.09,.032)
  box(claywash,q+.412,1.509,.983,.138,.092,.036)
  box(brass,q,.552,.912,.133,.702,.181)
  t.pipe(steel,at(q,2.142,.462),at(q,soffit,.462),.088,10)
  taskbar(r,a+.225,z+.496,3.164,2.677)
}

export function receiver(r:Room,x:number,z:number){
  const {box,t,at}=r
  trestle(r,x,z,2.833,.767,steel,.934)
  for(const s of pair){
    box(gun,x,.82,z+.349*s,2.742,.124,.081)
    box(rust,x+1.327*s,.786,z,.106,.17,.808)
  }
  for(let i=-6;i<=6;i++){
    const a=x+i*.191
    t.pipe(nickel,at(a,.861,z-.339),at(a,.861,z+.339),.054,7)
  }
  box(chalk,x+.397,1.082,z,.82,.348,.582)
  box(tea,x+.392,1.266,z,.861,.084,.624)
  box(gun,x+.381,1.147,z+.291,.328,.089,.037)
}
