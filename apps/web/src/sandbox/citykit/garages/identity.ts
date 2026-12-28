import { metal } from '../../port/metalwork'
import { Z, type Coating } from '../../vessel/geometry'
import { merchant } from '../merchants/shops'
import { fastCharge, salesMark } from '../mobility/marques/registry'
import { signature } from '../merchants/lettering'
import { finishes } from '../merchants/paint'
import { castText } from '../letterpress/cast'
import { iron, nickel, ochre, openLight, paper, seal, sides, steel, type Yard } from './yard'

const glass=metal.glass(0x20303a),carbon=metal.carbon(0x1f2729)
const tarnish=metal.turned(0x906646),umber=metal.grit(0x5b453b)
const frost=metal.optic(0xacf1e4),amber=metal.optic(0xffb55a)

// The independent repair tenant, utility operator and city share a
// forecourt, but each owns only its own fascia and the equipment below.
export function chargerMark(b:Yard){
  const {box,lid,t,g,fine,v,theme}=b
  const owner=fastCharge(theme,b.family)
  const m=salesMark(theme,owner)
  const {field,bead,letter,leaf}=finishes(m)
  const y=4.518,z=v-.068
  function logo(x:number,w:number,h:number,f:Coating){
    signature(g,m,[x,y,z+.043],w,h,.062,fine?2:1,'signature',Z,f)
  }
  if(owner==='HARROW'){
    // A split, fired clay header with a permanently potted inductor seal.
    for(let j=0;j<7;j++){
      const x=-9.613+.898*j
      box(j===2||j===6?umber:field,x,y,v-.121,.87,.731,.184,.032)
      if(fine)for(const a of sides)box(tarnish,x+a*.318,y-.302,z+.024,.083,.047,.063)
    }
    logo(-7.32,3.794,.467,letter)
    for(let j=0;j<6;j++)box(j===4?amber:tarnish,-5.061+.184*j,y,z+.02,.113,.467,.061)
  }else if(owner==='SEN'){
    // Insulated enamel rail with the operating name reverse-lit
    // through a full opal window. Latches stay clear of the lettering.
    lid(steel,-6.847,y,v-.052,5.761,.796,.213,.118)
    lid(glass,-6.859,y,v-.036,5.518,.704,.131,.173)
    logo(-6.809,4.462,.499,frost)
    for(const a of sides)for(let j=0;j<4;j++)
      box(j===1?frost:bead,-6.859+a*2.532,y-.194+j*.128,v-.036,.153,.063,.062,.013)
  }else{
    lid(field,-7.868,y,v-.039,3.783,.707,.178,.053)
    logo(-7.863,3.419,.529,leaf)
    for(let i=0;i<3;i++){
      const x=-4.847-i*.091
      box(i===0?openLight:bead,x,y+.167-.17*i,v-.087,1.692-.191*i,.083,.149,.025)
    }
    if(fine)for(const a of sides){
      const x=-7.857+a*1.803
      t.pipe(nickel,[x,y-.19,v-.069],[x,y-.19,v-.013],.038,9)
    }
  }
}

// Count empty tables using the very same roster that the parking worker
// draws. One indicator per stand carries farther than another word.
export function vacancy(b:Yard,x:number){
  const {t,fine,v,tables,cells,lid,box}=b
  const y=5.846
  lid(iron,x,y,v-.089,6.695,.884,.225,.065)
  const free=tables.filter(a=>!cells.some(q=>q.x===a&&q.y>1)).length
  const w=3.34/tables.length
  for(let j=0;j<tables.length;j++){
    const a=x+.936+(j-(tables.length-1)/2)*w
    const full=cells.some(q=>q.x===tables[j]&&q.y>1)
    lid(carbon,a,y,v-.073,w-.061,.58,.107,.041)
    box(full?b.frame:openLight,a,y,v-.067,w-.131,full?.061:.342,.057,.024)
    if(fine)box(full?ochre:paper,a,y-.241,v-.067,w*.29,.042,.044)
  }
  lid(seal,x-1.889,y,v-.072,1.843,.739,.067,.029)
  castText(t,b.theme,'P 0'+free,1.377,.409,b.light,Z,(a,h)=>[x-1.894+a,y+h,v-.069],0,b.light,true)
  for(const a of sides){
    const u=x+a*3.114
    box(steel,u,y,v-.109,.246,.676,.129,.011)
    if(fine)for(const j of sides)
      t.pipe(iron,[u,y+.194*j,v-.059],[u,y+.194*j,v-.021],.041,8)
  }
}

export function bayOperator(b:Yard){
  const {box,lid,t,bed:x,v,g,family,theme,fine}=b
  const m=merchant(theme,family===99?'REPAIRS':family===100?'METALS':'TOOLS')
  const {field,letter,bead,leaf}=finishes(m)
  const y=4.734
  if(family===99){
    // Ribbed steel shutter cassette and crew company's enamel mark.
    lid(field,x-.703,y,v-.131,5.883,.981,.314,.027)
    signature(g,m,[x-.614,y,v-.073],4.984,.579,.072,1,'signature',Z,leaf)
    for(let j=0;j<7;j++)
      box(j===0?amber:bead,x+2.966,y-.406+j*.139,v-.214,1.091,.083,.241)
  }else if(family===100){
    // Flush porcelain name and independent twin blade retainers.
    lid(bead,x,y,v-.097,6.611,.927,.237,.096)
    lid(field,x,y,v-.072,6.155,.801,.167,.061)
    signature(g,m,[x,y,v-.048],5.821,.553,.044,1,'name',Z,letter)
    for(const a of sides)for(let j=0;j<2;j++)
      box(steel,x+a*(3.468+.191*j),y,v-.19,.118,1.095,.227)
  }else{
    // Suspended letter bed and outboard removable die.
    lid(field,x+.732,y,v-.081,4.928,.791,.293,.019)
    lid(bead,x-2.396,y,v-.098,1.047,1.039,.297,.099)
    signature(g,m,[x+.653,y,v-.042],4.13,.536,.048,1,'name',Z,letter)
    signature(g,m,[x-2.396,y,v-.053],.72,.697,.057,1,'seal',Z,iron)
    if(fine)for(const a of sides)for(const d of sides){
      const u=x-2.396+a*.414,h=y+.411*d
      t.pipe(nickel,[u,h,v-.119],[u,h,v-.056],.03,8)
    }
  }
}

// Paired wheel datums and active target are readable even without a
// common language. The middle lamp marks the rotational table's axis.
export function locator(b:Yard){
  const {box,lid,v,fine}=b
  const y=2.221,z=v-10.561,x=b.ev.bay[0]
  lid(iron,x,y,z,2.943,.726,.237,.049)
  lid(glass,x,y,z+.034,2.736,.599,.104,.031)
  for(let i=-7;i<=7;i++){
    const h=i===0?.421:i%3===0?.203:.097
    box(i===0?openLight:i%3?steel:paper,x+i*.168,y,z+.035,i===0?.119:.056,h,.051,.014)
  }
  if(fine)for(const s of sides)
    for(let j=0;j<4;j++)box(nickel,x+s*1.406,y-.21+j*.139,z+.012,.04,.069,.044)
}
