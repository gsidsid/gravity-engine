import { formedTube, metal } from '../../port/metalwork'
import { type Coating, type V, roll, Z } from '../../vessel/geometry'
import { type Stand, charcoal, iron, rubber, tin, edge, sizes } from './merchStand'

export const saddle=metal.carbon(0x292723)
export const gun=metal.satin(0x4e5556),bronze=metal.satin(0x856443)
export const carbon=metal.elastic(0x141718),ledger=metal.grit(0xc4b190)
export const leather=metal.grit(0x644034),glass=metal.enamel(0x142329)
export const wax=metal.enamel(0x863f29),opal=metal.optic(0xc79558)
export const blue=metal.optic(0x76a8b8),pearl=metal.optic(0xadab83)

// Front lens with non-emissive sides set into the display back. The
// socket datum is the *front* of the receiving panel, not the lamp face.
export function cell(q:Stand,m:Coating,x:number,y:number,z:number,w:number,h:number){
  const p=(u:number,v:number,d:number)=>q.at(x+u*w*.5,y+v*h*.5,z+d)
  q.t.face([p(-1,-1,.004),p(1,-1,.004),p(1,1,.004),p(-1,1,.004)],m,Z)
  for(const s of sizes)
    q.t.face([p(-1,s,.004),p(1,s,.004),p(1,s,-.004),p(-1,s,-.004)],carbon,[0,s,0])
}

export function flex(q:Stand,r:number,bend:number,...path:V[]){
  formedTube(q.t,rubber,path.map(v=>q.at(...v)),r,bend,6)
}

function handover(q:Stand,h:number){
  const {box,t,at,w,ice,dry}=q
  const trim=ice?tin:dry?gun:bronze
  const material=ice?metal.grit(0x596369):dry?leather:saddle
  // Low monolithic sill with an actual exchange tray. Leave the centre
  // clear, with a softer recessed pad and narrow returns to hold coins.
  box(charcoal,0,.024,-.918,w-.135,.082,1.087)
  box(material,0,h-.042,-.909,w,.084,1.202)
  box(trim,0,h-.045,-.317,w-.035,.044,.066)
  for(const s of sizes){
    const width=w*.5-.461
    box(gun,s*(.414+width*.5),h-.011,-.286,width,.029,.063)
    box(rubber,s*.353,h+.029,-.741,.057,.084,.974)
    box(trim,s*.354,h+.069,-.709,.047,.028,.85)
    box(gun,s*.357,h+.047,-.328,.071,.072,.093)
    box(rubber,s*.358,h+.068,-.301,.045,.029,.049)
    box(iron,s*.283,h+.023,-.732,.017,.021,.719)
  }
  box(iron,0,h-.003,-.672,.768,.042,1.037)
  box(carbon,0,h+.015,-.681,.621,.022,.883)
  t.box(trim,at(0,h+.027,-.218),[.746,.027,.162],0,roll(-.212))
  // Inductive reader in an angled aluminium die, keyed into a shallow
  // socket. The opaque angled LCD has a contrast mask and a scan ledge.
  const x=dry?.749:-.72,y=h+.195,z=-.39
  const a=roll(-.621)
  const pad=(m:Coating,u:number,v:number,d:number,W:number,H:number,D:number)=>{
    const p=at(x+u,y+v*a[1][1]+d*a[2][1],z+v*a[1][2]+d*a[2][2])
    t.box(m,p,[W,H,D],0,a)
  }
  box(iron,x,h+.019,z-.068,.217,.064,.229)
  box(trim,x,h+.084,z-.028,.068,.123,.083)
  pad(charcoal,0,0,0,.188,.246,.063)
  pad(trim,0,.018,.033,.166,.169,.018)
  pad(glass,0,.022,.045,.154,.149,.014)
  pad(gun,0,.065,.052,.128,.053,.009)
  pad(tin,-.017,.068,.057,.077,.011,.006)
  for(let i=0;i<9;i++)
    pad(i===8?ledger:i===6?wax:gun,(i%3-1)*.038,.017-Math.floor(i/3)*.026,.054,.031,.017,.011)
  for(const s of sizes)pad(iron,s*.083,-.028,.026,.019,.133,.077)
  pad(iron,0,-.087,.032,.158,.031,.029)
  pad(rubber,0,-.084,.048,.129,.008,.01)
  flex(q,.009,.037,[x+.071,y-.038,z-.009],[x+.153,h+.112,z-.069],
    [x+.176,h+.034,z-.218],[x+.157,h-.013,z-.303])
}

// Three rake sections with their two splayed aisles preserved on the
// little selection display. Printed figures, with a live pair of seats.
// The folded lower edge keys each printed row to the existing monitor.
function seating(q:Stand,x:number,y:number,z:number,colour:Coating){
  const {t,at}=q
  for(let i=0;i<5;i++){
    const w=.147+i*.011
    for(let j=-1;j<=1;j++){
      const a=j*.639*w,b=y+.053-i*.027-Math.abs(j)*.014
      const k=w*(j===0?.323:.227),s=.009*j
      const point=(hand:number,l:number,r=0)=>at(x+a+hand*k,b+s*hand+l*.008,z+r)
      const left=point(-1,-1),right=point(1,-1)
      t.face([left,right,point(1,1),point(-1,1)],i===2?ledger:tin,Z)
      t.face([left,right,point(1,-1,-.008),point(-1,-1,-.008)],carbon,[0,-1,0])
    }
  }
  cell(q,colour,x+.097,y-.015,z,.021,.014)
  cell(q,colour,x+.122,y-.011,z,.019,.014)
  cell(q,colour,x,y+.093,z-.003,.172,.009)
}

// A customer display on a counterbalanced arm. The cable drops through
// a hooded grommet into the foot instead of vanishing behind the display.
function plan(q:Stand,h:number){
  const {box,pipe,t,at,dry,ice}=q
  const x=dry?-1.118:ice?1.342:.99
  const y=h+(ice?.475:dry?.387:.436),z=dry?-.869:ice?-.998:-.877
  const enamel=ice?gun:dry?saddle:bronze
  const m=ice?blue:dry?opal:pearl
  const u=x+(dry?-.282:.257)
  box(charcoal,u,h+.022,z-.167,.198,.063,.227)
  pipe(enamel,[u,h+.029,z-.167],[u,y+.073,z-.167],.031,8)
  pipe(iron,[u,y-.083,z-.167],[u,y-.016,z-.167],.054,8)
  t.beam(gun,at(u,y-.047,z-.167),at(x,y,z-.108),.043,.051)
  box(iron,x,y,z-.092,.187,.176,.113)
  box(enamel,x,y,z-.039,.508,.319,.076)
  box(rubber,x,y,z-.003,.469,.284,.027)
  box(glass,x,y,z+.009,.445,.256,.016)
  box(charcoal,x,y+.156,z-.006,.537,.036,.116)
  for(const side of sizes)box(gun,x+side*.243,y+.062,z+.001,.038,.211,.088)
  seating(q,x,y,z+.021,m)
  for(const s of sizes)box(gun,x+s*.211,y-.12,z+.012,.019,.042,.016)
  pipe(iron,[u,y+.061,z-.167],[u,y+.097,z-.167],.041,8)
  box(gun,u,h+.078,z-.162,.111,.073,.126)
  box(carbon,x-.047,y-.139,z-.072,.118,.083,.051)
  flex(q,.012,.039,[x-.054,y-.04,z-.099],[x-.088,y-.129,z-.162],
    [x-.021,h+.087,z-.197],[u,h+.079,z-.178])
}

// The talkback transducer is 96 mm across. Its stem comes up behind
// the card pad; a flex boot and a short brass ball joint let it tilt.
function voice(q:Stand,h:number){
  const {box,face,pipe,dry}=q
  const x=dry?1.223:-1.112,y=h+.413,z=-.563
  const s=dry?-1:1
  box(iron,x,h+.018,z-.222,.127,.058,.164)
  box(edge,x,h+.044,z-.158,.094,.023,.054)
  pipe(gun,[x,h+.02,z-.222],[x,h+.093,z-.222],.032,8)
  formedTube(q.t,gun,[[x,h+.058,z-.222],[x,h+.236,z-.208],[x+s*.042,y-.05,z-.112],
    [x+s*.04,y,z-.048]].map(([a,b,c])=>q.at(a,b,c)),.013,.039,6)
  const u=x+s*.04
  face(q.ice?tin:bronze,u,y,z,[[-.083,0],[-.083,.025],[-.034,.051],[.009,.047],[.009,0]],10)
  face(rubber,u,y,z,[[.002,0],[.002,.04],[.016,.037],[.016,0]],9)
  for(const j of [-1,0,1])box(gun,u,y+.014*j,z+.016,j?.046:.054,.005,.008)
}

// A shielded feed climbs the hollow upright to the sign transformer.
// The slack in the tail lets the service cover come off. Keep all of it
// outside the transfer opening and clear of the header letters.
function feed(q:Stand,h:number){
  const {box,dry,ice}=q
  const s=ice?1:-1,x=.184+s*1.812
  box(charcoal,x,.774,-1.334,.169,.17,.184)
  box(dry?saddle:gun,x,.793,-1.248,.151,.114,.052)
  box(iron,x-s*.385,.943,-1.09,.192,.099,.215)
  flex(q,.014,.082,[x,.765,-1.312],[x-s*.048,.642,-1.174],
    [x-s*.262,.599,-1.111],[x-s*.39,.748,-1.079],[x-s*.39,.928,-1.076])
  for(const k of sizes){
    const a=.184+1.812*k
    box(gun,a,h+.099,-1.381,.133,.067,.189)
    box(rubber,a,h+.127,-1.383,.122,.036,.167)
    box(saddle,a,.961,-1.384,.166,.147,.183)
  }
}
export function desk(q:Stand,h:number){
  handover(q,h)
  feed(q,h)
  plan(q,h)
  voice(q,h)
}
