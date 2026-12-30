import { primaryWeather } from './rainFrame'
import { metal } from '../../port/metalwork'
import { type Yard, iron, seal, steel, sides } from './yard'

const frost=metal.enamel(0xa0b2b5),oxide=metal.enamel(0x93492b)
const bark=metal.satin(0x69534a),zinc=metal.satin(0x8c9489)
const bronze=metal.satin(0x927960),cord=metal.cord(0x433f3d)

// Snow baffles. The deep edge of each vertical vane faces into the
// prevailing wind. The return is on the sheltered face, with space
// between each pair to shed collected meltwater to the tray below.
function breakWind(b:Yard,l:number,r:number,primary:boolean){
  const {box,t,v,fine}=b
  const stop=l+(primary?1.221:.826),span=r-stop,n=primary?6:3
  box(b.frame,(l+stop)*.5,6.872,v-.865,stop-l-.054,2.796,.568)
  box(b.skin,(l+stop)*.5,6.083,v-.533,stop-l-.119,1.057,.217)
  box(steel,(l+stop)*.5,7.424,v-.441,stop-l-.228,.967,.341)
  for(let j=0;j<n;j++){
    const x=stop+(j+.5)*span/n
    box(j===0?b.frame:frost,x,6.856,v-.807,.182,2.761,.699)
    box(b.frame,x-.074,6.846,v-.54,.21,2.684,.213)
    if(!fine)continue
    box(steel,x-.126,6.85,v-.427,.083,2.621,.064)
    for(const y of [5.658,8.064])
      box(iron,x,y,v-.576,.281,.113,.382)
  }
  if(!fine)return
  const x=(l+stop)*.5
  for(let j=0;j<4;j++)box(iron,x,7.137+j*.185,v-.267,stop-l-.339,.082,.073)
  for(const y of [5.739,6.459]){
    box(b.frame,x,y,v-.388,stop-l-.206,.131,.164)
    for(const s of sides)t.pipe(zinc,[x+s*.28*(stop-l),y,v-.335],[x+s*.28*(stop-l),y,v-.276],.038,6)
  }
  // The rear rails are visible through the vane openings.
  for(const y of [5.817,7.866])box(seal,(stop+r)*.5,y,v-1.182,span+.117,.104,.142)
}

// Rain screens. Removable blades have a rolled leading edge. Their
// loading is carried by two side frames and an intermediate mullion;
// the collector discharges into an independent vertical rain leader.
function cascade(b:Yard,l:number,r:number,primary:boolean){
  const {box,t,v,fine}=b
  const left=l+.126,right=r-.464,x=(left+right)*.5,w=right-left
  for(const k of [left,x+(primary?.884:.376),right])
    box(b.frame,k,6.86,v-.778,.148,2.809,.689)
  const n=primary?5:3
  for(let i=0;i<n;i++){
    const y=primary?5.846+.47*i:6.948+.408*i
    box(i===0?b.paint:zinc,x,y,v-.803,w+.047,.137,.628)
    if(fine){
      box(iron,x,y-.062,v-.523,w+.073,.126,.135)
      box(steel,x,y-.113,v-.459,w-.136,.043,.053)
    }
  }
  const a=r-.167
  box(b.paint,(r+l)*.5,5.682,v-.587,r-l-.052,.241,.449)
  t.pipe(bronze,[a,5.636,v-.686],[a,8.259,v-.686],.119,fine?12:7)
  if(!fine)return
  for(const y of [6.083,7.647]){
    t.pipe(iron,[a,y-.055,v-.686],[a,y+.055,v-.686],.143,10)
    box(steel,a-.174,y,v-.747,.202,.089,.116)
  }
  box(zinc,x,5.78,v-.389,w-.075,.065,.112)
}

// Copper. A braced truss keeps most of the opening free. The captive
// sand filter sits at one end, away from the interchange clear span.
// Both struts terminate on plated seats and are exactly 45 degrees.
function truss(b:Yard,l:number,r:number,primary:boolean){
  const {box,v,t,fine}=b
  const base=l+.207,x=base+2.57
  for(const s of sides){
    const top=x+s*2.57,start=x+s*.132
    t.beam(s<0?oxide:b.frame,[start,5.635,v-.756],[top,8.073,v-.756],.249,.512)
    box(iron,top,8.105,v-.713,.384,.269,.614)
    if(fine)t.beam(steel,[start,5.631,v-.494],[top,8.069,v-.494],.096,.071)
  }
  box(b.frame,x,5.666,v-.663,.805,.284,.714)
  for(const h of [7.603,7.873]){
    t.pipe(h===7.603?cord:bronze,[l+.057,h,v-1.09],[r-.039,h,v-1.09],.073,fine?8:5)
  }
  const end=primary?r-.537:l+.733
  box(b.frame,end,6.862,v-.828,.943,2.744,.552)
  box(oxide,end,6.129,v-.524,.777,1.05,.226)
  box(bark,end,7.476,v-.467,.764,1.362,.339)
  if(!fine)return
  for(let j=0;j<6;j++)box(j%2?iron:steel,end,6.939+j*.197,v-.278,.623,.074,.139)
  for(const u of [x-.251,x+.251])
    t.pipe(zinc,[u,5.676,v-.338],[u,5.676,v-.259],.059,6)
  for(const y of [5.865,6.421])box(steel,end,y,v-.396,.536,.094,.111)
}

export function deckScreen(b:Yard,l:number,r:number,primary:boolean){
  const {box,v,mid,ice,dry}=b
  const x=(l+r)*.5,w=r-l
  // Keep the main and secondary ventilators over the charger and first
  // pair of tables. All other parking positions have a full open face.
  if(!mid){
    if(!primary)return
    box(b.frame,x,8.217,v-.716,w+.449,1.024,.39)
    for(const s of sides)box(b.paint,x+s*(w*.5-.54),6.514,v-.833,1.076,2.717,.58)
    return
  }
  box(iron,x,5.465,v-.661,w+.246,.223,.76)
  box(b.frame,x,8.263,v-.74,w+.318,.229,.862)
  if(primary)return primaryWeather(b,l,r)
  if(ice)breakWind(b,l,r,primary)
  else if(dry)truss(b,l,r,primary)
  else cascade(b,l,r,primary)
}
