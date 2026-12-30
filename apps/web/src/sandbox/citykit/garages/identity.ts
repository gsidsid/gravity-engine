import { metal } from '../../port/metalwork'
import { X, Y, Z, type V } from '../../vessel/geometry'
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
  const {field,bead,letter}=finishes(m)
  const mark=(x:number,y:number,w:number,h:number,mode:'name'|'seal'|'signature'='signature')=>
    signature(g,m,[x,y,v-.009],w,h,.066,fine?2:1,mode,Z,
      owner==='SEN'?frost:letter)
  if(owner==='HARROW'){
    // A removable field between two lifting shoes. Only the die lights
    // up; the split bearings and flat retaining straps remain dark.
    const x=-7.057,y=4.284
    box(umber,x,y,v-.203,6.39,.793,.213)
    lid(iron,x,y,v-.071,4.657,.819,.179,.021)
    lid(field,x,y,v-.041,4.536,.732,.071,.014)
    mark(x,y,3.948,.525)
    for(const s of sides){
      const u=x+s*2.815
      box(iron,u,y,v-.194,.658,.946,.214)
      box(bead,u,y+.015,v-.146,.529,.838,.142,.017)
      const c:V=[u,y,v-.117],n=fine?16:8
      t.band(steel,c,-.077,.061,.183,0,0,n,[Z,X,Y])
      t.band(carbon,c,.041,.078,.138,0,0,n,[Z,X,Y])
      t.band(nickel,c,.059,.094,.09,0,0,6,[Z,X,Y])
      if(!fine)continue
      for(const j of sides){
        box(iron,u,y+.306*j,v-.083,.451,.081,.074)
        for(const a of sides)
          t.pipe(nickel,[u+.158*a,y+.306*j,v-.068],[u+.158*a,y+.306*j,v-.032],.022,6)
      }
    }
  }else if(owner==='SEN'){
    // The through slots are grouped on the cable intake. A narrow
    // porcelain edge continues into the return folded round the jamb.
    const x=-6.243,y=4.29
    lid(steel,-6.954,y,v-.081,6.195,.952,.171,.134)
    lid(field,-6.954,y,v-.053,6.052,.89,.138,.113)
    mark(x,y,3.267,.568)
    box(iron,-9.147,y,v-.06,1.362,.724,.063)
    for(let j=-2;j<=2;j++)
      box(j===-2?bead:steel,-9.157,y+.124*j,v-.048,1.175,.051,.062)
    box(bead,-8.204,y,v-.061,.061,.824,.071)
    box(frost,-4.298,y,v-.049,.063,.639,.069)
    if(fine){
      for(const s of sides){
        box(iron,-9.147+s*.085,y+.331*s,v-.037,1.198,.043,.04)
        box(nickel,-4.497,y+.319*s,v-.056,.099,.074,.063)
      }
    }
  }else{
    // The escutcheon is on the long leg near the gate. Set the name
    // clear of the street lantern on a second, shorter brass channel.
    const y=4.508
    lid(tarnish,-9.506,y,v-.077,1.032,.933,.179,.026)
    lid(field,-9.506,y,v-.04,.916,.839,.115,.022)
    mark(-9.506,y,.668,.654,'seal')
    lid(tarnish,-6.075,y,v-.083,4.157,.876,.18,.024)
    lid(field,-6.075,y,v-.051,4.045,.803,.104,.019)
    mark(-5.908,y,3.171,.508,'name')
    for(let i=0;i<4;i++){
      const u=-8.836+.185*i
      box(bead,u,y,v-.107,.087,.751,.137)
      if(fine)box(steel,u-.017,y+.043,v-.05,.021,.618,.042)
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
  lid(seal,x-1.889,y,v-.072,1.477,.677,.078,.022)
  castText(t,b.theme,'0'+free,.843,.396,b.light,Z,(a,h,d)=>[x-1.894+a,y+h,v-.042+d],.036,steel,true)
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

// The central light is locked to the turning axis in all three houses.
// All housings live behind the rear bearing of the table.
export function locator(b:Yard){
  const {box,lid,v,fine,t}=b
  const owner=fastCharge(b.theme,b.family)
  const y=1.984,z=v-(owner==='HARROW'?11.169:11.093),x=b.ev.bay[0]
  if(owner==='ROTHE'){
    const c:V=[x,y,z],n=fine?36:18
    t.band(carbon,c,-.069,.023,.943,0,0,n,[Z,X,Y])
    t.band(tarnish,c,.013,.056,.919,.804,0,n,[Z,X,Y])
    t.band(glass,c,.017,.034,.806,0,0,n,[Z,X,Y])
    t.band(nickel,c,.031,.052,.553,.528,0,n,[Z,X,Y])
    t.band(openLight,c,.032,.066,.138,.078,0,16,[Z,X,Y])
    box(openLight,x,y,z+.057,.048,.189,.022)
    for(const s of sides){
      box(amber,x+s*.364,y,z+.047,.276,.061,.028)
      box(paper,x,y+s*.376,z+.045,.062,.261,.032)
      box(seal,x+s*1.172,.54,z,1.661,.197,.135)
    }
    if(fine)for(let j=0;j<16;j++){
      const a=j*Math.PI/8,q=Math.cos(a),r=Math.sin(a)
      t.beam(j%4?steel:paper,[x+.629*q,y+.629*r,z+.041],[x+.758*q,y+.758*r,z+.041],.028,.035)
    }
    return
  }
  if(owner==='SEN'){
    for(const s of sides){
      box(nickel,x+s*1.391,2.843,z+.014,.087,1.647,.077)
      box(steel,x+s*1.391,3.521,z-.043,.25,.241,.266)
    }
    lid(paper,x,y,z+.045,3.713,.861,.152,.279)
    lid(glass,x,y,z+.062,3.522,.745,.088,.266)
    for(let i=-6;i<=6;i++)
      lid(i===0?openLight:i%3?steel:frost,x+i*.241,y,z+.084,.127,i===0?.513:i%3?.119:.241,.039,.039)
    box(seal,x,.458,z+.018,4.107,.172,.099,.028)
    return
  }
  box(iron,x,y,z+.002,3.008,2.319,.166)
  for(const s of sides){
    const u=x+s*.977
    box(umber,u,y,z+.024,.659,2.161,.101)
    box(seal,u,y,z+.071,.477,1.772,.056)
    for(let j=0;j<4;j++){
      const a=u-.23*s,h=y-.583+.389*j
      t.beam(j===2?amber:paper,[a,h+.102,z+.101],[a+.254*s,h,z+.101],.09,.044)
      t.beam(j===2?amber:paper,[a+.254*s,h,z+.109],[a,h-.102,z+.109],.09,.044)
    }
    box(seal,u,.539,z+.068,1.451,.236,.103)
  }
  lid(carbon,x,y,z+.131,.82,1.757,.135,.072)
  for(let i=-1;i<=1;i++)lid(i?steel:openLight,x,y+i*.446,z+.15,.383,.306,.038,.044)
}
