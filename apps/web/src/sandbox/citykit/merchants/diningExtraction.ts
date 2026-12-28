import { type Bench, pair, seal, soot, zinc } from '../tenants/workbench'
import { ash, brass, chalk, clay, coal, elm, jade, milk, nickel, olive,
  rust, steel, tea, vertical, warm } from './diningRoom'

export type Line='tea'|'espresso'|'oven'|'cauldron'|'stockpot'|'griddle'|'saute'

// The two drink counters have no grease extraction. Steam goes up a
// local return or a vapour line in the wall behind the group heads.
function still(b:Bench,x:number,a:number,h:number,leaf:boolean){
  const {box,ice,dry,t,at,lod,fine}=b
  const n=fine?13:lod?9:6
  const skin=leaf?(ice?jade:dry?clay:elm):ice?steel:dry?brass:tea
  if(leaf){
    const water=x-.44*a
    const board=a*.536
    box(ice?tea:ash,x,1.59,.121,2*a-.058,1.458,.097)
    // Vertical tea-house slats and steam shield behind the kettle.
    for(const s of pair){
      const u=x+s*a*.741
      box(skin,u,1.699,.194,a*.394,1.641,.061)
      if(lod)for(let j=-2;j<=2;j++)box(ice?steel:elm,u+.059*j,1.684,.229,.027,1.449,.031)
    }
    t.pipe(ice?steel:brass,at(water,2.309,.291),at(water,h-.009,.291),.128,n)
    t.loft(skin,[[2.158,board,.244,.022],[2.264,board-.011,.231,.027],
      [2.366,.207,.128,.019]],at(water,0,.409),vertical)
    box(soot,water,2.169,.557,board*1.768,.097,.197)
    box(warm,water,2.114,.528,board*1.601,.039,.129)
    const u=x+a*.501
    box(elm,u,2.276,.297,a*.794,.105,.321)
    box(milk,u,2.222,.355,a*.691,.037,.109)
    if(fine)for(const s of pair)b.bolt(u+a*.276*s,2.28,.4575,.012)
  }else{
    box(ice?steel:dry?ash:coal,x,1.533,.117,2*a-.073,1.317,.111)
    const u=x+a*.797
    box(skin,u,2.159,.183,.239,1.227,.203)
    box(zinc,u,2.696,.207,.183,2*(h-2.693),.117)
    // An exposed bridge light hung from the ceiling. Offset screens
    // are for the warm-up trays, separate from the lamp.
    for(const s of pair)t.pipe(skin,at(x+a*.591*s,2.09,.533),at(x+a*.591*s,h-.021,.533),.022,n)
    box(steel,x,2.141,.31,2*a-.093,.089,.449)
    box(skin,x,2.106,.583,2*a-.183,.136,.262)
    box(ice?milk:warm,x,2.036,.604,2*a-.339,.036,.142)
    if(lod)for(const s of pair){
      box(brass,x+a*.688*s,2.099,.715,.058,.144,.017)
      if(fine)b.bolt(x+a*.688*s,2.096,.7235,.01)
    }
  }
}

function hood(b:Bench,x:number,a:number,h:number,line:Line){
  const {t,at,box,pan,ice,dry,lod,fine}=b
  const n=fine?15:lod?10:6
  const metal=dry?brass:ice?steel:line==='oven'?ash:tea
  const w=2*a
  if(line==='oven'){
    // Short grease-free canopy over the ovens. The stepped chase is
    // unique to the bread room.
    pan(steel,x,2.192,.378,w+.026,.227,.712,.053)
    t.loft(metal,[[2.253,a-.022,.328,.019],[2.376,a-.109,.266,.027],
      [2.518,a*.57,.172,.036]],at(x,0,.353),vertical)
    box(steel,x,(2.449+h)*.5,.304,a*.674,h-2.423,.345)
    box(soot,x,2.18,.726,w-.113,.162,.037)
    box(nickel,x,2.061,.619,w-.066,.066,.193)
    box(warm,x,2.03,.613,w-.223,.028,.123)
    box(dry?clay:ice?chalk:elm,x,1.499,.111,w-.047,1.19,.099)
    if(lod){
      const slots=fine?14:7
      for(let i=0;i<slots;i++){
        const u=x+(i-(slots-1)*.5)*(w-.251)/slots
        box(i%3===0?zinc:steel,u,2.191,.745,(w-.347)/slots-.021,.104,.018)
        if(fine)box(coal,u,2.186,.751,(w-.407)/slots-.044,.016,.012)
      }
      box(brass,x,2.311,.53,w*.642,.041,.076)
    }
  }else if(line==='cauldron'){
    // Split steam boxes with a single duct over the existing service
    // kiosk outlet at x=0 in this frame. Preserve the roof connector.
    box(ice?tea:dry?clay:olive,x,1.538,.132,w-.062,1.277,.118)
    // Finish inside the ceiling with 21 mm of engagement over datum.
    // The kiosk riser starts 97 mm below it on this same centreline.
    box(zinc,x,(h+2.287)*.5,.318,.409,h-2.245,.398)
    box(coal,x,2.278,.326,w-.187,.226,.297)
    for(const s of pair){
      const u=x+s*a*.457
      box(s<0?metal:steel,u,2.128,.377,a*.893,.296,.567)
      box(soot,u,2.052,.648,a*.822,.16,.128)
      box(s<0?warm:milk,u,1.97,.569,a*.697,.033,.211)
      if(lod)for(let j=-2;j<=2;j++)box(zinc,u+a*.133*j,2.049,.713,.044,.113,.019)
    }
  }else if(line==='stockpot'){
    const u=x-.29*a
    box(ice?jade:dry?elm:tea,x,1.522,.129,w-.064,1.292,.129)
    t.pipe(nickel,at(u,2.31,.328),at(u,h-.034,.328),.176,n)
    t.loft(coal,[[2.033,.668,.278,.06],[2.15,.651,.262,.05],
      [2.405,.187,.191,.042]],at(u,0,.416),vertical)
    box(warm,u,2.021,.566,1.161,.057,.151)
    const z=x+.708*a
    box(metal,z,2.012,.223,.291,.692,.256)
    box(steel,z,1.724,.344,.198,.127,.109)
    if(lod)box(milk,z,1.69,.392,.134,.037,.042)
  }else{
    const grill=line==='griddle'
    const hood=grill?coal:ice?chalk:dry?brass:rust
    box(ice?zinc:dry?ash:steel,x,1.531,.127,w-.016,1.288,.108)
    const sign=grill?-1:1
    const vent=x+a*.512*sign
    // The griddle has a full blackened grease canopy and a narrow
    // blast shield. Saute uses a shorter metal hood and a utensil rail.
    box(hood,vent,(2.242+h)*.5,.34,grill?.771:.429,h-2.208,.397)
    const q=grill?x:x+a*.16
    const size=grill?w+.017:w*.774
    const head=grill?2.159:2.248
    box(hood,q,head,.405,size,grill?.432:.237,.662)
    box(soot,q,head-.082,.73,size-.095,.106,.032)
    box(grill?steel:brass,q,head-.109,.745,size-.137,.031,.019)
    box(grill?warm:milk,q,head-(grill?.218:.118),.588,size-.23,.046,.107)
    if(lod){
      if(grill){
        const slots=fine?13:7
        for(let j=0;j<slots;j++)box(steel,x+((j+.5)/slots-.5)*(w-.237),2.213,.736,
          (w-.24)/slots-.052,.116,.027)
      }else for(const s of pair)box(nickel,q+size*.406*s,head+.014,.73,.071,.151,.041)
    }
  }
}

// Hold the same working top, sill and walk. Below it the tea bar is
// open, the coffee counter is fluted, and the hot line has vented doors.
export function extraction(b:Bench,x:number,a:number,h:number,line:Line){
  const {box,pan,dry,ice,lod,fine}=b
  const drinks=line==='tea'||line==='espresso'
  const stock=ice?nickel:dry?ash:steel
  const width=a*2
  box(steel,x,.883,.34,width+.037,.092,.615)
  if(drinks){
    const skin=line==='tea'?(ice?jade:elm):ice?tea:dry?rust:coal
    for(const s of pair){
      const u=x+s*(a-.098)
      box(stock,u,.445,.348,.153,.862,.519)
      box(skin,u,.446,.612,.137,.766,.073)
    }
    box(skin,x,.731,.335,width-.162,.236,.536)
    box(coal,x,.506,.168,width-.109,.703,.227)
    if(line==='espresso'){
      box(skin,x,.387,.524,width-.258,.552,.198)
      const n=fine?12:6
      for(let i=0;i<n;i++)box(steel,x+((i+.5)/n-.5)*(width-.282),.399,.623,.032,.495,.023)
    }else{
      box(skin,x,.182,.386,width-.131,.098,.556)
      for(const s of pair)box(ash,x+s*a*.526,.571,.389,a*.616,.112,.389)
    }
    still(b,x,a,h,line==='tea')
  }else{
    const cladding=line==='oven'?elm:line==='stockpot'?jade:line==='griddle'?coal:ice?chalk:dry?clay:olive
    box(soot,x,.106,.336,width-.094,.198,.509)
    box(stock,x,.493,.306,width,.741,.576)
    box(ash,x,.818,.617,width-.029,.061,.041)
    for(const s of pair){
      const u=x+s*a*.491
      pan(cladding,u,.478,.593,a-.058,.586,.063,.029)
      box(seal,u,.643,.628,a-.206,.107,.049)
      box(nickel,u,.649,.665,a-.284,.041,.066)
      if(lod){
        box(soot,u,.362,.631,a-.183,.247,.024)
        if(fine)for(let j=-1;j<=1;j++)box(steel,u,.357+j*.053,.643,a-.261,.024,.009)
        b.bolt(u-a*.337,.736,.6245,.014)
      }
    }
    hood(b,x,a,h,line)
  }
  if(lod)b.wear(x,.914,.6475,width-.282,.017,7,drinks?1:3)
}
