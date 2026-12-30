import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { flightLabel as inscription } from '../letterpress/cast'
import { bench } from '../tenants/workbench'
import { jamb, lamp, slab, weld } from '../fabric/armour'

const line=metal.optic(0x99e4d9)
const gold=metal.optic(0xffbd69)
const pearl=metal.optic(0xd2d8c4)
const cabinet=metal.enamel(0x324844)
const iron=metal.carbon(0x242c2f)

// Opposed cleats hang from the crossbeam, with the lit text proud of
// the dark tray. Both hanger heads remain above the operator's sightline.
function lineName(d:Yard,bearing:number) {
  const {box,g,mid,fine,p}=d
  const x=-2.469,y=2.632
  const stock=d.dry?gold:d.ice?pearl:line
  const title=d.dry?'PORT LINE':d.ice?'NORTH LINE':'RIVER LINE'
  const w=d.dry?5.683:d.ice?6.331:6.088
  const shell=d.ice?p.shell:d.dry?p.flank:cabinet
  const cut=d.ice?.086:d.dry?.219:.143
  slab(d,[x,y,w,.747,cut],.744,1.032,shell,.043)
  slab(d,[x,y,w-.123,.627,cut*.75],.995,1.069,ink,.008)
  inscription(g,title,[x,y,1.098],w-.682,.503,stock,true,true)
  for(const s of sides) {
    const u=x+s*(w*.5-.457),q=x+s*(w*.5-.257)
    const y0=2.906,y1=bearing+.089
    box(iron,u,(y0+y1)*.5,.876,.14,y1-y0,.163)
    box(stock,q,y,1.074,.064,.296,.049)
    if(!mid)continue
    box(p.flank,u,bearing-.043,.887,.233,.193,.234)
    if(fine) {
      box(zinc,u,bearing-.064,1.001,.092,.073,.029)
      box(weld,q,y-.201,1.076,.137,.023,.042)
    }
  }
}

// Destination cells are set into the backplate. The leading stop has
// a warm telltale and the more distant stops have ascending tick counts.
// Retain the timetable on a medium approach as well as at street level.
function departures(d:Yard) {
  const {box,g,mid,fine,p}=d
  const x=-5.529
  slab(d,[x,1.474,2.098,1.827,.126],-.901,-.585,p.frame,.059)
  jamb(d,[x,1.478,2.019,1.752,.08],-.605,.162,.078,weld)
  box(iron,x,1.459,-.544,1.892,1.618,.189)
  box(d.dry?p.flank:p.trim,x,2.016,-.436,1.771,.401,.076)
  inscription(g,'NEXT',[x,2.014,-.372],1.246,.26,lamp,true,true)
  const names=d.ice?['EAST','FERRY','HILL']:d.dry?['SHOPS','YARD','DOCKS']:['MARKET','PARK','WEST']
  for(let i=0;i<3;i++){
    const y=1.613-i*.333
    const u=x-.186
    box(i===0?cabinet:ink,x,y,-.448,1.718,.302,.061)
    if(mid||i===0)inscription(g,names[i],[u,y,-.389],1.162,.221,i?pearl:line,true,true)
    else box(pearl,u,y,-.416,i===1?.715:.481,.064,.03)
    for(let j=0;j<=i;j++)
      box(i?d.dim:gold,x+.509+j*.107,y,-.401,.062,.122,.061)
    if(fine)box(weld,x+.817,y,-.411,.019,.206,.041)
  }
  box(rib,x,.721,-.469,1.782,.109,.253)
  if(mid)for(const s of sides){
    box(zinc,x+s*.78,.725,-.339,.076,.05,.023)
    if(fine)box(ink,x+s*.78,.724,-.328,.052,.021,.011)
  }
}

// The map lives above the rail. Both returns enter the two uprights.
// The grab rail projects 230 mm past the map, leaving the whole deck
// from z=-.33 to the kerb available for a chair and its approach.
function route(d:Yard) {
  const {box,g,mid,fine,p,t}=d
  const x=5.644
  slab(d,[x,1.766,1.419,1.293,.083],-.891,-.673,p.frame,.031)
  box(ink,x,1.771,-.672,1.291,1.208,.103)
  inscription(g,'TRAM',[x,2.201,-.592],1.079,.222,lamp,true,true)
  const colors=[d.ice?line:d.light,gold,pearl]
  for(let i=0;i<3;i++){
    const q=x-.439+i*.216,y=1.404+i*.215
    box(colors[i],q,1.656,-.61,.032,.727,.038)
    box(colors[i],q+.264,y,-.614,.543,.028,.031)
    if(mid)for(let k=-1;k<=1;k++) {
      const v=1.444+k*.19
      t.pipe(i===1&&k===0?gold:zinc,[q,v,-.595],[q,v,-.562],.051,fine?10:6)
      if(fine)box(ink,q,v,-.558,.033,.024,.014)
    }
  }
  box(p.frame,x,.894,-.432,1.619,.11,.114)
  box(d.ice?gold:d.dim,x,.895,-.374,1.408,.036,.028)
  for(const s of sides){
    const q=x+s*.793
    box(rib,q,.896,-.647,.114,.157,.551)
    box(p.trim,q,.899,-.426,.151,.164,.129)
    if(fine)box(zinc,q,.887,-.359,.052,.067,.044)
  }
}

// From the road the line name on the timetable is small. A lit cab
// outline and two rails identify the stop across the carriageway.
// The lamp tray and hinged service cover share the map's outer wall.
function identification(d:Yard) {
  const b=bench(d.g,d.theme,d.lod,[5.644,0,-.9545],[0,0,-1])
  const {pan,box,t,at,accent,coat,bolt,wear}=b
  const glow=d.dry?gold:d.ice?pearl:line
  pan(iron,0,1.417,.047,1.437,1.798,.121,.127)
  pan(coat,0,1.629,.111,1.348,1.264,.066,.102)
  pan(ink,0,1.632,.149,1.217,1.154,.069,.077)
  pan(glow,0,1.623,.189,.796,.581,.046,.11)
  pan(iron,0,1.701,.211,.687,.278,.039,.053)
  box(glow,0,1.706,.225,.041,.334,.037)
  box(glow,0,2.028,.184,.616,.053,.043)
  for(const s of sides) {
    box(glow,s*.152,1.966,.191,.053,.151,.044)
    box(ink,s*.216,1.456,.213,.138,.055,.037)
    t.beam(glow,at(s*.199,1.349,.188),at(s*.394,1.154,.188),.064,.052)
  }
  pan(d.service,0,.785,.099,1.236,.316,.069,.041)
  box(iron,-.232,.785,.138,.671,.207,.046)
  box(accent,.338,.789,.139,.279,.112,.047)
  if(!d.mid)return
  for(let j=0;j<3;j++)box(weld,-.221,.722+j*.06,.161,.575,.031,.024)
  for(const s of sides) {
    box(weld,s*.608,1.649,.147,.068,.571,.037)
    box(zinc,s*.469,.923,.135,.119,.067,.038)
    for(const y of [1.447,1.865])bolt(s*.608,y,.1655,.021)
  }
  wear(0,.903,.1335,.994,.052,9,73)
}

export function routeBoards(d:Yard,bearing:number){
  lineName(d,bearing)
  departures(d)
  route(d)
  identification(d)
}
