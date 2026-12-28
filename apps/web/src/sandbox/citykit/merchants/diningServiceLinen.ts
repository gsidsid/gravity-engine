import { formedTube } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import type { Bay } from '../tenants/returnsJoinery'
import { pair, seal, soot, zinc } from '../tenants/workbench'
import { bathPlant, pressPlant } from './linenPlant'
import { drying } from './linenCloth'
import { ash, brass, chalk, clay, coal, elm, flax, gold, jade, milk, navy, nickel,
  paper, rust, steel, tea, vertical, warm, wine } from './diningRoom'

// One folded cloth thrown over a real rail. Loft sections turn down the
// hem, giving the loose edge a different line from the fixed return.
function throwOver(b:Bay,x:number,y:number,z:number,width:number,length:number,cloth:Coating){
  const {at,t,box,fine,lod}=b
  const a=width*.5
  t.pipe(cloth,at(x-a,y,z),at(x+a,y,z),.038,fine?13:7)
  t.loft(cloth,[
    [0,a-.009,.014,.007],[.025,a,.018,.008],
    [length*.67,a-.009,.024,.01],[length,a,.014,.009],
  ],at(x,y-length,z+.021),vertical)
  box(cloth,x,y-length*.264,z-.021,width-.019,length*.54,.022)
  if(!lod)return
  box(flax,x,y-length+.031,z+.041,width-.017,.021,.012)
  for(const s of pair){
    const u=x+s*a*.717
    t.pipe(cloth,at(u,y-length+.052,z+.033),at(u,y-.003,z+.036),.013,6)
    if(fine)box(paper,u,y-length+.036,z+.046,.021,.013,.005)
  }
}

// Wash station between the bath plant and the linen slot. A sliding
// timber, porcelain or metal screen protects the upper service chase.
function washStand(b:Bay){
  const {x,w,base,top,box,ice,dry,t,at,fine,lod}=b
  const hand=dry?-1:1
  const deck=base+.146,cp=x-hand*.167
  const a=x+hand*.349
  const n=fine?22:lod?15:9
  const finish=ice?chalk:dry?ash:tea
  const tap=ice?nickel:brass
  box(finish,x,deck-.081,.139,w-.072,.191,.308)
  box(ice?steel:dry?clay:elm,x,deck,.184,w-.023,.071,.382)
  box(seal,x,deck+.119,.041,w-.116,.173,.099)
  // Recessed waste, rolled lip and inner bowl all share one profile.
  t.turn(ice?chalk:dry?brass:jade,at(cp,deck+.032,.217),[
    [-.009,0],[-.009,.091],[.027,.124],[.092,.164],[.114,.171],
    [.119,.157],[.083,.143],[.032,.085],[.024,.038],[.014,.023],[.014,0],
  ],n,vertical)
  t.pipe(steel,at(cp,deck+.042,.217),at(cp,deck+.052,.217),.024,8)
  const y=deck+(ice?.473:dry?.326:.406)
  const z=.219
  formedTube(t,tap,[at(cp,y,-.017),at(cp,y,z),at(cp,y-.086,z)],.025,.054,n)
  t.pipe(finish,at(cp,y,.064),at(cp,y,.129),.061,n)
  t.pipe(nickel,at(cp,y-.106,z),at(cp,y-.054,z),.034,n)
  for(const s of pair){
    const u=cp+s*.164
    t.pipe(tap,at(u,y,-.024),at(u,y,.174),.036,n)
    t.pipe(s<0?clay:tea,at(u,y,.148),at(u,y,.195),.054,n)
    if(lod)t.pipe(nickel,at(u-.027,y,.182),at(u+.047,y+.069,.182),.019,n)
  }
  // A single frosted partition or folding cedar blind. On the dust side
  // the top is a deep sand trap, with a scalloped fired-glaze wall below.
  const rail=top-.157
  const bottom=ice?1.763:dry?2.379:1.648
  const f=ice?jade:dry?clay:elm
  box(ice?zinc:ash,x,rail,.083,w-.05,.133,.196)
  const count=ice?5:dry?4:8
  const pitch=(w-.135)/count
  for(let j=0;j<count;j++){
    const u=x+pitch*(j-(count-1)*.5)
    if(dry){
      const h=.473+j*.064
      box(j===1?chalk:f,u,rail-h*.5,.094,pitch-.016,h+.019,.084)
      if(lod)box(brass,u,rail-h+.042,.129,pitch-.036,.039,.042)
    }else{
      const low=bottom+(ice?.086*(j%2):.032*(j%3))
      box((ice&&j===1)?chalk:f,u,(rail+low)*.5,.062,pitch-.012,rail-low+.016,.121)
      if(lod)box(ice?nickel:ash,u-.017,(rail+low)*.5,.119,.019,rail-low-.047,.034)
    }
  }
  if(dry){
    box(tea,x,1.614,.025,w-.074,1.191,.071)
    if(lod)for(let i=0;i<8;i++){
      const u=x+(i-3.5)*.14
      box(i===3?clay:jade,u,2.098,.058,.127,.12,.026)
    }
  }else if(ice){
    box(nickel,x,1.73,.065,w-.111,.106,.162)
    box(milk,x,1.679,.117,w-.211,.031,.057)
  }
  // Brackets come off the liner behind the screen. The towel masks a
  // narrow service joint without hiding either valve or the hand basin.
  const y0=ice?2.201:dry?2.411:2.042
  formedTube(t,tap,[at(a-.18,y0,-.007),at(a-.18,y0,.248),at(a+.18,y0,.248),
    at(a+.18,y0,-.007)],.023,.053,fine?12:7)
  throwOver(b,a,y0,.248,.249,dry?.724:.633,dry?gold:ice?navy:flax)
  if(!lod)return
  const soap=a-hand*.048
  box(ice?tea:chalk,soap,deck+.146,.201,.151,.239,.135)
  t.pipe(nickel,at(soap,deck+.24,.196),at(soap,deck+.327,.196),.037,n)
  box(coal,soap-hand*.043,deck+.314,.207,.144,.034,.045)
  if(fine)b.wear(x,deck+.02,.375,w-.201,.027,6,2)
}

// Return chute and its pull-down spring cover. Its counterweight runs
// in the wide jamb opposite the cord and the bottom bumper.
function chute(b:Bay){
  const {x,w,base,top,box,ice,dry,lod,at,t,fine}=b
  const track=ice?1:-1
  const skin=ice?tea:dry?rust:ash
  const v=base+.482,h=top-.223
  const a=x-.153*track,q=x+track*(w*.5-.171)
  box(skin,x,(top+base)*.5,.036,w-.092,top-base-.131,.104)
  box(soot,a,(v+h)*.5,.086,w-.479,h-v+.047,.046)
  box(ice?nickel:dry?ash:elm,a,v-.073,.174,w-.324,.248,.358)
  const slots=ice?5:dry?8:4
  const size=Math.min((h-v-.268)/slots,.151)
  const closed=slots*size
  box(steel,a,h+.07,.158,w-.372,.223,.162)
  for(let j=0;j<slots;j++){
    const u=h-(j+.5)*size
    box(dry?clay:ice?chalk:elm,a,u,.161,w-.541,size-.006,.143)
    if(lod)box(dry?brass:zinc,a,u-size*.319,.237,w-.579,.016,.028)
  }
  // The draw tube clamps to the last shutter slat, with the pendant
  // driven back to the ceiling-mounted reversing wheel on the right.
  const y=h-closed
  box(coal,a,y,.194,w-.501,.087,.137)
  for(const s of pair)box(steel,a+.174*s,y-.021,.248,.069,.074,.14)
  t.pipe(nickel,at(a-.188,y-.034,.294),at(a+.188,y-.034,.294),.023,lod?11:7)
  t.pipe(steel,at(q,v-.134,.174),at(q,h+.128,.174),.029,fine?12:7)
  for(const r of [v-.072,h+.07])box(skin,q,r,.121,.157,.104,.228)
  const u=v+(ice?.376:dry?.207:.531)
  box(dry?brass:ice?nickel:zinc,q,u,.178,.118,.344,.109)
  if(!lod)return
  box(seal,q,u+.071,.234,.081,.141,.019)
  box(warm,q,u+.104,.244,.049,.021,.011)
  b.wear(a,v-.036,.353,w-.489,.019,5,a)
  if(fine)for(const s of pair)b.bolt(a+s*(w*.5-.238),v-.077,.353,.013)
}

// Feed roll and its spring-loaded nip. A single unbroken apron feeds
// over the upper roll and hangs partly out of the open lower guard.
function calender(b:Bay){
  const {x,w,base:y,top,t,at,box,lod,ice,dry,fine}=b
  const skin=dry?ash:ice?zinc:tea
  const v=y+.946,z=.172,n=fine?18:lod?11:7
  const bearing=w*.5-.139
  box(skin,x,v-.645,.124,w-.139,.612,.274)
  box(ice?chalk:dry?rust:elm,x,v-.401,.169,w-.046,.117,.352)
  for(const s of pair){
    const a=x+bearing*s
    box(steel,a,v,.112,.151,1.216,.247)
    t.pipe(nickel,at(a,v+.102,.124),at(a,top-.167,.124),.049,n)
    box(coal,a,v+.124,.162,.183,.316,.253)
    if(lod)for(const j of [-1,1]){
      const h=v+.124+j*.082
      t.pipe(j<0?brass:steel,at(a,h,.246),at(a,h,.312),.051,n)
    }
  }
  box(skin,x,top-.157,.138,w-.088,.222,.294)
  const p=x-(ice?.11:dry?-.083:0),cloth=ice?flax:dry?gold:wine
  for(const s of pair){
    const u=v+s*.126
    t.pipe(nickel,at(x-bearing,u,z),at(x+bearing,u,z),.116,n)
    if(lod)t.pipe(s<0?steel:cloth,at(p-.297,u,z),at(p+.297,u,z),s>0?.128:.119,n)
  }
  box(cloth,p,v-.179,.287,.565,.682,.034)
  box(flax,p,v-.486,.304,.526,.022,.025)
  if(!lod)return
  for(const i of [-1,0,1]){
    const a=p+.14*i
    box(cloth,a,v-.219,.302,.036,.503,.021)
  }
  if(ice){
    for(let i=0;i<6;i++)box(coal,x+.103*(i-2.5),top-.172,.278,.044,.107,.052)
  }else{
    t.pipe(soot,at(x,top-.132,.271),at(x,top-.132,.303),.073,n)
    t.pipe(brass,at(x,top-.175,.278),at(x+.139,top-.111,.324),.026,n)
  }
}

// A table iron under a tool balancer. The heel has a real sole, steam
// button and grip. Cable and hose run behind the clear light above.
function ironing(b:Bay){
  const {x,w,base:y,top,box,at,t,ice,dry,lod,fine}=b
  const v=y+.289
  const metal=ice?nickel:dry?brass:steel
  box(ice?chalk:dry?clay:elm,x,v-.052,.156,w-.016,.122,.336)
  for(const s of pair){
    const a=x+s*(w*.5-.111)
    box(coal,a,v-.133,.113,.078,.308,.242)
    box(metal,a,v-.116,.274,.051,.076,.135)
  }
  const a=x-.135
  const ink=ice?navy:dry?rust:tea
  box(flax,a-.061,v+.044,.164,.774,.085,.312)
  box(ice?jade:paper,a-.066,v+.087,.301,.726,.057,.127)
  box(coal,a,v+.132,.202,.483,.052,.236)
  t.loft(ink,[[-.227,.018,.017,.009],[-.122,.072,.077,.016],
    [.157,.105,.099,.022],[.22,.092,.087,.016]],at(a,v+.226,.188),b.across)
  const n=fine?12:7
  formedTube(t,metal,[at(a-.124,v+.24,.187),at(a-.124,v+.397,.187),
    at(a+.163,v+.397,.187),at(a+.163,v+.244,.187)],.025,.052,n)
  t.pipe(seal,at(a-.091,v+.397,.187),at(a+.123,v+.397,.187),.032,n)
  const u=x+(ice?.281:.413),r=top-.274
  t.pipe(ink,at(u,r,-.012),at(u,r,.179),.167,n)
  t.pipe(zinc,at(u,r,.145),at(u,r,.205),.113,n)
  t.pipe(soot,at(u,r,.191),at(u,r,.239),.057,n)
  formedTube(t,seal,[at(u-.111,r,.136),at(u-.111,v+.578,.136),
    at(a+.173,v+.578,.136),at(a+.173,v+.241,.136)],.017,.061,n)
  const p=x-w*.33
  box(ink,p,r,.038,.246,.398,.113)
  box(coal,p,r+.054,.097,.172,.214,.027)
  box(milk,p,r+.117,.112,.098,.047,.022)
  if(!lod)return
  for(const s of pair){
    box(zinc,p+s*.034,r-.097,.111,.033,.049,.039)
    t.pipe(metal,at(u+s*.134,r,.095),at(u+s*.134,r,.185),.018,7)
  }
  if(fine){
    b.wear(a,v+.143,.32,.409,.023,5,x)
    box(nickel,a+.017,v+.318,.186,.121,.057,.079)
  }
}

// One hanging pair at most, a pressed gate and three stations in the
// actual order in which laundry moves in each municipal franchise.
export function laundry(b:Bay[]){
  pressPlant(b[0])
  if(b[0].ice){
    calender(b[1]);ironing(b[2]);chute(b[4]);drying(b[5],1,2)
  }else if(b[0].dry){
    chute(b[1]);drying(b[2],3,2);calender(b[4]);ironing(b[5])
  }else{
    drying(b[1],5,2);calender(b[2]);ironing(b[4]);chute(b[5])
  }
}

export function bathing(b:Bay[]){
  bathPlant(b[0])
  washStand(b[1])
}
