import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import type { Coating } from '../../../vessel/geometry'
import { flightLabel } from '../../letterpress/cast'
import { slab } from '../../fabric/armour'

const steel = metal.turned(0x939b99)
const seal = metal.elastic(0x16191e)
const paper = metal.ceramic(0xd8dbcf)
const worn = metal.satin(0x966444)
const windowInk = metal.glass(0x152728)
const mapInk = metal.optic(0x6aa993)
const core = metal.optic(0xdce6df)
const service = ['BAG DROP','AIR TAXI','SERVICES']
const tasks = ['TAG','BOOK','HELP']
const notes = ['WEIGH AND TAG','LOCAL FLIGHTS','TRAVEL DESK']
const colour = [metal.optic(0xe8af65),metal.optic(0x98d9cf),metal.optic(0xe0e8d5)]
const caseWidth = [17.77, 19.16, 15.48]

// The boarding deck and the ground plane vary between ports. The graphic
// datum and the numbering direction are governed by the same flight chart.
// Positions here are in the unrotated frame of the local air terminal.
export function passengerDesk(d:Yard, x:number, y:number, z:number, type:number, hand:number) {
  const {g,t,box,mid,fine,ice,dry,alum,service:coat,lip,spine}=d
  const w=caseWidth[type], r=w*.5, tone=colour[type]
  const at=(m:Coating, u:number,v:number,s:number, a:number,b:number,h:number, bevel=0)=>
    box(m,x+u,y+v,z+s,a,b,h,fine?bevel:0)
  const stud=(u:number,v:number,s:number) => {
    t.pipe(steel,[x+u,y+v,z+s-.052],[x+u,y+v,z+s+.024],.066,10)
    t.pipe(seal,[x+u,y+v,z+s+.019],[x+u,y+v,z+s+.031],.029,6)
  }
  // Three backing structures, all 22.647 m wide. Avoid a giant decorative
  // chamfer framing every piece of text from 12 m away.
  const top=12.864
  const y0=8.262
  const ID=type*2+(hand>0?2:1)
  const number=String(ID).padStart(2,'0')
  const yRail=5.612
  const left=-r+.449
  if(ice) {
    // Sealed, internally warmed wall. The smooth glass sits between
    // insulated pressure shoes. Heat is carried up both ends of the bank.
    slab(d,[x,y+6.4,22.647,13.019,[.09,.09,.447,.447]],z-.808,z+.416,spine,.077)
    at(rib,0,y0,.435,w+.94,5.322,.376,.067)
    at(windowInk,0,y0,.604,w+.074,4.917,.201,.036)
    for (const s of sides) {
      at(alum,0,y0+2.506*s,.664,w+.32,.266,.434,.039)
      const a=s*(r+.242)
      at(coat,a,y0,.638,.353,4.87,.46,.051)
      if(!mid)continue
      at(seal,a,y0,.869,.24,4.556,.079)
      t.pipe(worn,[x+a,y+6.061,z+.901],[x+a,y+10.462,z+.901],.056,fine?12:7)
      if(fine) {
        for(let k=-2;k<=2;k++)at(paper,a,y0+k*.996,.927,.267,.094,.101,.008)
        at(lip,0,y0+s*2.345,.709,w-.326,.06,.059)
        for(const u of [-.36,-.21,.17,.41])stud(w*u,y0+s*2.519,.873)
      }
    }
  } else if(dry) {
    // Ferrous armour on standoffs. A continuous upper deflector and a
    // bank of replaceable intake cassettes keep the signal face clean.
    slab(d,[x,y+6.361,22.647,13.033,[.516,.179,.18,.16]],z-.808,z+.408,rib,.132,lip)
    at(coat,0,y0,.394,w+.728,5.473,.371,.059)
    at(ink,0,y0,.578,w+.081,4.968,.246,.018)
    at(worn,0,10.885,.65,w+1.137,.261,.646,.044)
    at(lip,0,10.755,.822,w+1.06,.071,.267)
    for(const s of sides) {
      const a=s*(r+.543)
      at(spine,a,y0,.491,.556,5.081,.345,.027)
      at(seal,a,y0,.673,.476,4.671,.112)
      if(mid)for(let j=0;j<13;j++)
        at(lip,a,6.166+.35*j,.756,.422,.129,.172)
      if(fine) {
        for(let j=0;j<4;j++) {
          const v=6.032+j*1.457
          at(coat,a,v,.843,.582,.11,.07)
          for(const k of sides) {
            at(rib,a+k*.229,v,.744,.031,.088,.193)
            stud(a+k*.193,v,.868)
          }
        }
      }
    }
  } else {
    // Open steel track, drained upper coaming and independent end stops.
    // The two dark horizontal joints turn into the end pillars.
    slab(d,[x,y+6.416,22.647,13.084,[.21,.213,.16,.16]],z-.808,z+.424,spine,.137,rib)
    at(rib,0,y0,.408,w+.72,5.03,.383,.026)
    at(ink,0,y0,.611,w,4.756,.186,.018)
    at(alum,0,10.875,.642,w+1.331,.219,.708,.046)
    at(seal,0,10.791,.96,w+.789,.111,.084)
    at(steel,0,10.793,.985,w+.659,.042,.056)
    at(steel,0,yRail+.083,.601,w+.524,.173,.427,.023)
    for(const s of sides) {
      const a=s*(r+.236)
      at(coat,a,y0,.605,.37,5.078,.361,.022)
      if(mid) {
        t.pipe(lip,[x+a,y+5.487,z+.812],[x+a,y+11.065,z+.812],.073,fine?14:7)
        for(const v of [5.864,8.307,10.49])at(zinc,a,v,.837,.331,.146,.124,.012)
      }
    }
  }
  // Keep all primary lettering registered to the same optical plane.
  // Cast backs enter even the most deeply recessed sheet.
  flightLabel(g,service[type],[x+.19,y+y0,z+.718],w-5.29,1.586,tone,true,true,.018)
  at(seal,0,6.616,.704,w-.303,.091,.028)
  at(d.light,0,6.616,.723,w-.419,.049,.021)
  for(const s of sides) {
    const a=s*10.748
    at(rib,a,6.435,.434,.775,top,.341,.073)
    at(lip,a,6.43,.581,.451,12.67,.136,.022)
    if(mid)for(const v of [.624,4.42,11.207,12.369]){
      at(alum,a,v,.672,.686,.315,.178,.021)
      if(fine)for(const k of sides)stud(a+k*.192,v,.753)
    }
  }
  if(mid) {
    // Fixed department code and the lane indicator above the terminals.
    // The public path stays clear of the desk.
    at(coat,left+.594,y0,.711,1.627,2.342,.11,.031)
    flightLabel(g,number,[x+left+.594,y+y0,z+.786],1.322,.792,core,true,true)
    flightLabel(g,notes[type],[x,y+9.895,z+.72],w*.529,.399,alum,true,true)
    const end=r-.783
    for(const s of [-1,0,1]) {
      at(lip,end,y0+s*.431,.708,.676,.267,.081)
      at(s===type-1?tone:seal,end,y0+s*.431,.752,.502,.127,.034)
    }
    for(const side of sides) {
      const a=side*(r-.814)
      at(lip,a,6.006,.571,1.313,.131,.252,.021)
      if(fine)for(const k of sides)stud(a+k*.437,6.001,.69)
    }
  }
  // The public contact plane is at z+6.26. Bring each terminal up
  // to it, flush with the walk. The printer tray ends 79 mm short.
  // Keep an uninterrupted 1.8 m turning space in front of each unit.
  for(let k=-1;k<=1;k++) {
    const q=4.778*k
    const r=ID*3+k-1
    const active=k===0?paper:steel
    at(seal,q,.035,6.52,3.112,.038,3.306,.009)
    serviceTerminal(d,x+q,y+.054,z+5.625,type,r)
    if(!mid)continue
    // Drained access covers continue back to the cable service aisle.
    at(rib,q,.037,2.906,.63,.058,4.49)
    at(lip,q,.061,2.967,.509,.019,4.216)
    for(const s of sides) {
      at(active,q+s*.977,.055,6.883,.044,.008,2.213)
      at(active,q+s*.813,.056,7.981,.299,.011,.047)
      if(fine) {
        at(steel,q+s*.16,.067,4.913,.131,.012,.056)
        at(paper,q+s*.17,.056,7.513,.115,.009,.411)
      }
    }
    if(fine)for(let j=0;j<4;j++)at(seal,q,.072,1.41+j*.997,.489,.008,.032)
  }
}

function serviceTerminal(d:Yard,x:number,y:number,z:number,type:number,index:number) {
  const {g,t,mid,fine,box,service:paint,alum}=d
  const at=(m:Coating,u:number,v:number,s:number,a:number,b:number,h:number,k=0)=>
    box(m,x+u,y+v,z+s,a,b,h,fine?k:0)
  const tag=String(index).padStart(2,'0')
  const light=colour[type]
  at(rib,0,.093,-.063,1.48,.228,.821,.032)
  at(paint,0,.506,-.071,1.311,.904,.638,.058)
  at(ink,0,1.049,.118,1.62,.879,.431,.047)
  at(windowInk,0,1.061,.334,1.435,.682,.108,.013)
  at(d.alum,0,1.516,.173,1.68,.132,.528,.029)
  at(light,0,1.471,.438,1.266,.043,.036)
  if(!mid)return
  // Contactless reader, printer mouth and rubber bag return.
  at(seal,.439,.571,.286,.29,.279,.223,.017)
  at(d.glass,.439,.571,.403,.193,.195,.033,.006)
  at(steel,-.173,.399,.286,.707,.176,.117,.009)
  at(seal,-.173,.403,.345,.623,.075,.026)
  at(light,-.189,.436,.369,.487,.01,.028)
  at(rib,-.193,.29,.383,.924,.072,.337,.016)
  at(seal,-.194,.323,.444,.798,.02,.181)
  at(steel,-.193,.334,.532,.783,.049,.047,.008)
  flightLabel(g,tag,[x-.469,y+1.081,z+.398],.289,.191,light,true,true)
  flightLabel(g,tasks[type],[x+.198,y+1.19,z+.398],.698,.138,core,true,true)
  at(mapInk,-.226,1.054,.385,.008,.402,.018)
  if(!fine)return
  for(let i=0;i<3;i++) {
    const u=[.427,.553,.308][(i+type)%3]
    at(i===type?light:mapInk,u*.5-.095,.889+.066*i,.389,u,.019,.008)
  }
  for(const s of sides) {
    at(steel,s*.766,1.029,.334,.047,.521,.088,.008)
    for(const h of [.812,1.264])
      t.pipe(seal,[x+s*.766,y+h,z+.376],[x+s*.766,y+h,z+.392],.015,8)
  }
  for(const k of [-1,0,1])at(k===type-1?light:alum,.438+k*.052,.57,.419,.019,.086,.012)
  if(type===0) {
    // Infeed rollers on the recessed scale.
    for(let i=0;i<6;i++)
      t.pipe(steel,[x-.583,y+.342,z+.385+i*.026],[x+.181,y+.342,z+.385+i*.026],.011,8)
  }else if(type===1) {
    at(paper,-.181,.387,.39,.309,.02,.091)
    at(seal,-.202,.396,.408,.169,.005,.018)
  }else {
    for(let j=0;j<5;j++)
      at(seal,-.438+j*.072,.564,.253,.041,.046,.024)
  }
}
