import { metal } from '../../../port/metalwork'
import { type Rig, bronze, ebony, edge, gun, jade, linen, milk, nickel, oak, pair,
  pearl, putty, steel, terracotta, up, zinc } from './kit'
import { fern, specimen, spilling } from './stockFoliage'
import { workLight } from './stockLight'

const sap=metal.enamel(0x183d36),soil=metal.grit(0x362e22),moss=metal.grit(0x5a6e35)
const cork=metal.grit(0x745337),brass=metal.turned(0xb98346),ceramic=metal.ceramic(0x599090)

export function pot(b:Rig,x:number,y:number,z:number,r:number,h:number,seed:number,main=false){
  const {t,at,fine,ice,dry}=b
  const vessel=ice?seed%2?ceramic:putty:dry?terracotta:seed%2?jade:cork
  const n=fine?19:10,v=1.41*r,c=at(x,y,z)
  t.turn(vessel,c,[[-.004,0],[-.004,.632*r],[v*.073,.678*r],[v*.824,r*.923],
    [v-.04,r],[v-.008,r],[v,.943*r],[v,.862*r],[v-.065,r*.832],[v-.072,0]],n,up)
  t.band(soil,c,v-.084,v-.035,r*.885,0,0,n,up)
  if(fine||main){
    t.band(ice?nickel:dry?ebony:bronze,c,v-.043,v-.025,r+.004,r-.021,0,n,up)
    t.band(ice?zinc:vessel,c,.002,.037,r*.808,r*.613,0,n,up)
  }
  specimen(b,x,y+v-.011,z,h,seed,main)
  if(main)fern(b,x,y+v-.029,z+.101,.36,seed)
}

// The large specimen takes the raised pedestal. The companion is
// planted toward the shop centre. Space between them frames the mill
// and propagation beds through the low panes.
export function display(b:Rig,x:number,seed:number){
  const {box,p,mid,dry,ice,fine}=b
  const z=(1.565+p.depth-.18)*.5,dir=x>mid?-1:1
  const h=dry?.247:ice?.388:.287
  const m=dry?cork:ice?steel:oak,a=x+dir*.633
  box(sap,x,h*.5+.007,z,.608,h-.009,.443)
  box(m,x,h-.023,z,.657,.089,.491)
  box(ice?zinc:brass,x,h-.061,z+.248,.549,.036,.031)
  pot(b,x,h+.02,z,.239,ice?1.432:dry?1.536:1.387,seed,true)
  box(steel,a,.091,z,.567,.159,.471)
  box(m,a,.176,z,.593,.037,.487)
  pot(b,a,.191,z-.009,.183,.697,seed+1)
  if(fine){
    for(let i=-2;i<=2;i++)box(m,a+.099*i,.105,z+.227,.062,.099,.034)
    box(linen,x+.104,h-.042,z+.256,.137,.077,.024)
  }
}

// Hanging vines flank the propagation frame. The longer shoot lies
// entirely inside the front display well. No stems hang in the route.
export function overhead(b:Rig,centre:number,width:number){
  const {t,at,rod,box,dry,ice,fine,p}=b
  const z=1.198,v=2.969,r=width*.5-.321
  const metal=ice?nickel:bronze
  rod(metal,[centre-r,v,z],[centre+r,v,z],.037,11)
  for(const s of pair){
    const u=centre+s*(r-.127)
    rod(gun,[u,v-.033,z],[u,3.166,z],.022,8)
    box(steel,u,3.133,z,.209,.071,.152)
  }
  const count=width>6.62?3:2
  for(let j=0;j<count;j++){
    const x=centre+r*[-.704,.514,-.226][j]
    const low=2.487+.053*((j+p.scheme)%3),long=j===1
    const d=long?p.depth-.544:z
    const seed=3*p.index+3*j+p.scheme
    if(long){
      rod(steel,[x,v,z],[x,v,d+.056],.038,8)
      t.beam(zinc,at(x,v+.018,z+.154),at(x,3.16,d),.044,.045)
    }
    const vessel=ice?putty:dry?terracotta:jade
    t.turn(vessel,at(x,low,d),[[0,0],[0,.099],[.119,.203],[.182,.211],[.209,.19],[.209,0]],fine?17:10,up)
    rod(sap,[x,low+.091,d],[x,v+.011,d],.011,7)
    for(const s of pair){
      rod(steel,[x+.181*s,low+.141,d],[x+.031*s,v,d],.009,6)
      if(fine)box(nickel,x+.187*s,low+.144,d,.032,.081,.067)
    }
    spilling(b,x,low+.193,d,seed,long)
  }
  const x=centre+r*.319,span=width*.368
  for(const s of pair)rod(zinc,[x+span*.398*s,v,z],[x+span*.398*s,v,z+.052],.027,8)
  for(const s of pair)rod(zinc,[x+span*.398*s,v,z+.035],[x+span*.398*s,2.735,z+.035],.014,7)
  box(steel,x,2.715,z+.038,span,.109,.29,.019)
  box(dry?milk:pearl,x,2.661,z+.026,span-.128,.038,.192)
}

export function bed(b:Rig,x:number,w:number,y:number,high:number,seed:number){
  const first=b.t.pos.length/3
  const {box,rod,fine,ice,t,at}=b
  const n=Math.max(3,Math.min(6,Math.round(w/.631)))
  for(let i=0;i<n;i++){
    const a=(i+.5)/n-.5,h=.577+.293*(.5+.5*Math.sin(i*2.6+seed))
    const u=x+(w-.218)*a
    specimen(b,u,y+.139,.474,h,seed+i,i===1||n>4&&i===4)
    if(i===0||i===n-1)fern(b,u,y+.142,.565,.412,seed+i)
  }
  const guide=w*.389
  for(const s of pair){
    const u=x+s*guide
    box(ice?steel:oak,u,(y+high)*.5+.131,.193,.056,high-y+.427,.079)
    box(steel,u,high+.201,.4,.061,.076,.439)
    box(gun,u,y+.367,.188,.092,.041,.134)
  }
  box(ice?steel:ebony,x,high+.214,.592,w-.192,.12,.169)
  box(ice?pearl:milk,x,high+.158,.616,w-.313,.037,.084)
  if(fine){
    const n=Math.ceil(w/.437)
    for(let j=0;j<n;j++)box(moss,x+(w-.411)*((j+.5)/n-.5),y+.142,.631,.19,.064,.066,.016)
    t.beam(steel,at(x-guide,high+.166,.191),at(x-guide+.132,high+.218,.527),.023,.018)
  }
  // Moisture channel, drain bottle and hinged cleaning panel beneath.
  const a=x+w*.288
  box(sap,x,y-.234,.341,w-.294,.198,.232)
  box(metalPlate,x,y-.188,.462,w-.419,.066,.033)
  rod(zinc,[a,y-.256,.382],[a,.091,.382],.038,8)
  rod(ice?ceramic:terracotta,[a,.016,.414],[a,.39,.414],.129,11)
  workLight(b,first,x,high+.143,.669,w*.418)
}
const metalPlate=metal.satin(0x617471)

export function pottingKit(b:Rig,x:number,w:number){
  const {box,rod,ice,dry,fine}=b
  const u=x+.179
  // Loose cuttings on damp felt, an empty crock and a hand dibber.
  box(moss,u,1.007,.562,.428,.046,.245)
  fern(b,u,1.026,.55,.326,37)
  const a=x+Math.min(.537,w*.36)
  b.t.band(ice?putty:dry?terracotta:jade,b.at(a,.989,.51),-.013,.187,.127,.101,.008,fine?17:9,up)
  rod(oak,[x+.111,1.011,.436],[x+.278,1.09,.677],.022,8,.017)
  rod(edge,[x+.265,1.087,.658],[x+.341,1.127,.748],.021,8,.008)
}
