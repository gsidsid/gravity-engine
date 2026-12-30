import { formedTube, metal } from '../../port/metalwork'
import type { Axes } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, chalk, clay, coal, elm, flax, jade, nickel, olive, paper,
  rust, steel, tea, vertical } from '../merchants/diningRoom'
import { type Room, gun, kiln, opal, pearl, slate, task } from './refectoryKit'

const terra=metal.grit(0xaa6953),smoke=metal.grit(0x45322c),apron=metal.cord(0x65727b)
const bronze=metal.turned(0x956342),celadon=metal.ceramic(0x7a937c)
const turntable:Axes=[[-1,0,0],[0,1,0],[0,0,-1]]

// The small central wash-up bay is open beneath. Heavy clay settles
// inside a removable trap, separated from the clean water riser.
function clayTrap(r:Room){
  const {box,t,at,ice}=r
  const x=-.142,z=.512
  box(steel,x,1.319,.153,1.016,1.193,.112)
  box(ice?tea:olive,x,1.376,.202,.969,.934,.061)
  for(const s of pair){
    const u=x+.433*s
    box(steel,u,.432,z,.073,.837,.497)
    box(gun,u,.054,z+.004,.133,.083,.564)
    box(steel,u,1.584,.241,.049,.467,.079)
  }
  box(chalk,x,.813,z,1.042,.213,.639)
  box(soot,x,.919,z+.003,.911,.024,.503)
  box(nickel,x,.939,z+.283,1.066,.077,.091)
  for(const s of pair)box(nickel,x+.479*s,.944,z,.088,.082,.58)
  box(nickel,x,.958,z-.264,1.03,.106,.104)
  t.pipe(steel,at(x,.218,z),at(x,.769,z),.132,10)
  t.turn(tea,at(x,0,z),[[.114,0],[.114,.134],[.258,.223],
    [.446,.223],[.463,.133],[.456,0]],11,vertical)
  t.pipe(brass,at(x,.389,z),at(x,.448,z),.232,11)
  t.pipe(brass,at(x,.206,.089),at(x,.206,.518),.063,8)
  formedTube(t,ice?nickel:brass,[at(x,1.357,.182),at(x,1.357,.557),
    at(x,1.221,.557)],.022,.055,7)
  t.pipe(steel,at(x,1.359,.196),at(x,1.359,.289),.061,8)
  t.pipe(brass,at(x+.289,.964,.276),at(x+.289,1.139,.276),.029,7)
  box(rust,x+.289,1.112,.282,.156,.029,.048)
  const y=1.829
  box(ash,x,y,.358,1.088,.111,.519)
  box(opal,x,y-.058,.51,.908,.032,.123)
  r.light(x,y-.087,.541,.71,.92)
  t.pipe(terra,at(x-.268,1.876,.311),at(x-.268,2.112,.311),.122,9)
  box(flax,x+.168,1.915,.371,.353,.107,.364)
  box(chalk,x+.181,1.987,.386,.303,.069,.311)
}

// Damper cable, folded hood and make-up air join the original flue.
// The two tile peels hang from round pins on the cooler wall beyond.
function peels(r:Room,h:number,x:number){
  const {t,at,box}=r
  const a=-h+.322
  formedTube(t,steel,[at(x,2.936,.805),at(a,2.936,.805),at(a,2.936,2.462)],.094,.207,9)
  box(gun,a-.036,2.906,2.723,.456,.423,.772)
  box(steel,a-.029,2.901,3.102,.398,.309,.091)
  for(const i of [-1,0,1])box(seal,a-.027,2.894+.078*i,3.147,.316,.043,.046)
  for(const u of [a+.389,x-.534])t.pipe(nickel,at(u,2.936,.805),at(u+.071,2.936,.805),.118,10)
  box(steel,a-.124,1.609,.976,.224,1.672,.527)
  box(soot,a+.005,1.011,.971,.178,.224,.268)
  t.pipe(brass,at(a,1.042,.998),at(x-.902,1.042,.998),.037,9)
  t.pipe(steel,at(a+.04,.943,1.001),at(a+.04,2.888,1.001),.043,8)
  t.pipe(steel,at(a,1.713,1.041),at(a,1.713,1.264),.146,11)
  t.pipe(chalk,at(a,1.713,1.231),at(a,1.713,1.299),.117,12)
  box(rust,a-.037,1.728,1.299,.108,.027,.013)
  box(smoke,a-.157,1.601,2.973,.147,1.833,2.383)
  box(ash,a-.098,2.273,2.983,.123,.13,2.367)
  for(const s of pair){
    const z=2.967+s*.5
    t.pipe(nickel,at(a-.167,2.263,z),at(a+.131,2.263,z),.042,8)
    const y=s===1?1.361:1.619
    const b=a+.052
    t.pipe(ash,at(b,y+.02,z),at(b,2.419,z),.041,7)
    const width=s===1?.272:.214
    t.loft(s===1?elm:flax,[[y-.333,width*.831,.037,.019],
      [y-.263,width,.038,.027],[y+.233,width,.032,.022],
      [y+.34,.044,.026,.014]],at(b,0,z),[[0,1,0],[0,0,1],[1,0,0]])
    box(bronze,b+.031,y+.166,z,.039,.047,.196)
  }
  box(steel,a-.036,2.47,2.98,.421,.146,2.395)
  box(opal,a+.118,2.395,2.948,.086,.041,2.016)
  r.light(a+.178,2.336,2.972,1.19,1.079)
}

// Glaze samples on the right-hand wing. The three rims have different
// sections. Each has a lip, an inner well and two lower hanging clips.
function fired(r:Room,h:number){
  const {box,t,at,dry,ice}=r
  const a=h-.212
  box(ash,a+.048,1.718,2.643,.114,1.891,3.153)
  box(dry?smoke:ice?tea:olive,a-.012,1.721,2.644,.081,1.76,3.028)
  for(const [j,[z,y,radius]] of [[1.785,1.911,.443],[2.76,1.574,.338],[3.565,1.979,.36]].entries()){
    const m=j===0?chalk:j===1?terra:celadon
    const origin=at(a-.027,y,z)
    const p=radius
    t.turn(m,origin,[[0,0],[0,.47*p],[.044,.66*p],[.104,p],
      [.131,.979*p],[.081,.711*p],[.063,.611*p],[.063,0]],15,turntable)
    t.turn(j===1?chalk:clay,origin,[[.079,.914*p],[.126,.982*p],[.137,.961*p],
      [.113,.892*p],[.085,.888*p]],15,turntable)
    t.pipe(j===0?jade:j===1?rust:tea,at(a-.076,y,z),at(a-.098,y,z),p*.349,11)
    for(const s of pair){
      const q=z+s*.148
      box(brass,a-.087,y-.851*p,q,.199,.062,.045)
    }
  }
  box(steel,a-.027,2.653,2.645,.374,.104,3.212)
  box(task,a-.153,2.591,2.719,.092,.046,2.807)
  r.light(a-.218,2.559,2.683,1.445,1.211,true)
}

export function ceramicStudio(r:Room){
  const {w,d,box,t,at}=r
  const h=w*.5,x=-h+1.751
  clayTrap(r)
  peels(r,h,x)
  fired(r,h)
  // Leave the sight line to the brick arch clear over a short firing
  // shelf. Two bisque tests sit on a removable refractory bat.
  box(kiln,x,1.122,1.242,.852,.046,.224)
  t.turn(terra,at(x-.126,1.138,1.243),[[0,0],[.001,.086],[.113,.145],
    [.147,.117],[.138,.098],[.047,.068],[.041,0]],11,vertical)
  t.pipe(terra,at(x+.183,1.126,1.219),at(x+.183,1.421,1.219),.078,9)
  r.light(x,.807,1.263,.769,.674,false,.294)
  const u=-h+1.447,z=d-1.314
  // Lower ware board and clay blocks, below the kneading bench.
  box(ash,u,.194,z,1.777,.074,.639)
  r.pan(flax,u-.281,.328,z-.029,.892,.211,.419,.067)
  box(paper,u-.372,.434,z-.013,.511,.053,.414)
  box(apron,u+.564,.663,z+.221,.336,.052,.316)
  box(apron,u+.561,.496,z+.376,.321,.371,.037)
  box(chalk,u+.563,.372,z+.391,.315,.036,.022)
  // A trimming wire and a wooden rib lie clear of the unfired bowl.
  t.pipe(brass,at(u-.316,.727,z-.189),at(u-.281,.727,z+.142),.021,8)
  t.pipe(ash,at(u-.248,.733,z+.176),at(u+.143,.734,z+.194),.028,8)
  const b=h-1.118,q=d-.696
  t.turn(tea,at(b,.803,q),[[0,0],[0,.074],[.154,.102],[.217,.097],[.218,.072],
    [.139,.076],[.033,.064],[.034,0]],12,vertical)
  for(const s of pair){
    t.pipe(s===1?steel:elm,at(b,.85,q+.01*s),at(b+s*.108,1.317,q+.097*s),.019,7)
    t.pipe(s===1?bronze:coal,at(b+s*.093,1.257,q+.084*s),at(b+s*.128,1.391,q+.106*s),.032,8)
  }
  box(steel,b-.093,.625,q+.049,.063,.173,.093)
  box(gun,b-.093,.537,q+.074,.264,.087,.105)
  box(slate,b-.093,.473,q+.076,.225,.119,.091)
  box(pearl,b-.093,.491,q+.127,.145,.042,.037)
}
