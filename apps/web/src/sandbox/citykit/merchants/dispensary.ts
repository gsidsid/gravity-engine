import { metal, formedTube } from '../../port/metalwork'
import type { Axes } from '../../vessel/geometry'
import { linen, pair, seal, soot, zinc } from '../tenants/workbench'
import type { Bay } from '../tenants/returnsJoinery'

const copper=metal.turned(0xbd7342),brass=metal.satin(0x946639)
const brassLip=metal.turned(0xcfaa6e),clay=metal.ceramic(0x9c4a2a)
const slate=metal.satin(0x414d51),green=metal.enamel(0x387262),tile=metal.ceramic(0xc4bca7)
const sheet=metal.satin(0xb9b7ae),paper=metal.grit(0xc9bc9d),gasket=metal.elastic(0x292823)
const coffee=metal.grit(0x573424),carbon=metal.carbon(0x1a292b),idle=metal.optic(0xac6e31)
const mint=metal.optic(0x6e9d7c),blue=metal.enamel(0x233444)
const vertical:Axes=[[0,1,0],[1,0,0],[0,0,-1]]

// A paper-fed transfer head behind the centre pane. The register faces
// the trolley lane, not the far service side of the wall. Keep clear
// of the pull drawer, scanner tray and the drop return above the rail.
export function mealReader(b:Bay,y:number){
  const {x,t,at,box,pan,bolt,dry,ice,lod,fine,view}=b
  const u=x+.048
  const body=dry?brass:ice?tile:green
  pan(body,u,y,.057,.576,.426,.138,.043)
  box(soot,u-.023,y+.061,.126,.422,.169,.033)
  const n=fine?18:10
  // Recessed slit with a retained, torn coupon. An undercut at the
  // bottom of the cover gives access to the feed roll.
  box(carbon,u+.021,y-.097,.108,.371,.073,.082)
  box(sheet,u+.027,y-.084,.146,.306,.029,.031)
  box(seal,u+.031,y-.101,.155,.248,.019,.021)
  if(!ice){
    box(paper,u+.076,y-.13,.166,.109,.063,.009)
    if(lod)for(let i=0;i<3;i++)box(coffee,u+.074,y-.124-i*.009,.169,.068-i*.008,.003,.005)
  }
  t.turn(slate,at(u-.12,y+.054,.121),
    [[-.008,0],[-.008,.097],[.014,.099],[.033,.083],[.033,0]],n,view)
  t.pipe(ice?slate:gasket,at(u-.12,y+.054,.149),at(u-.12,y+.054,.167),.068,n)
  if(lod){
    for(const r of [.018,.034,.051])t.turn(linen,at(u-.131,y+.053,.167),
      [[-.003,r+.003],[.004,r+.003],[.004,r-.003],[-.003,r-.003]],8,view,-.808,.808)
    t.pipe(dry?idle:mint,at(u-.137,y+.053,.164),at(u-.137,y+.053,.171),.008,8)
  }
  box(ice?blue:slate,u+.079,y+.058,.137,.158,.118,.031)
  for(const s of pair){
    const v=u+.079+s*.039
    box(s<0?mint:dry?zinc:idle,v,y+.084,.152,.053,.018,.014)
    if(lod){
      box(zinc,v,y+.038,.153,.052,.044,.021)
      box(linen,v,y+.042,.163,.024,.009,.008)
    }
    if(fine)bolt(u+s*.243,y-.155,.126,.01)
  }
}

// A removable bank of four charged pressure lines. Each feed is tied
// into the manifold, and every sight tube terminates in a ferrule.
export function boilerRail(b:Bay){
  const {x,w,top,box,t,at,lod,fine,bolt}=b
  const level=top-.193,r=top-.379
  const n=fine?14:lod?10:7
  box(carbon,x,level,.223,w-.117,.157,.039)
  t.pipe(brass,at(x-w*.434,level,.231),at(x+w*.434,level,.231),.029,n)
  for(let j=0;j<4;j++){
    const a=x+(j-1.5)*(w-.041)/4
    const v=r-.139
    const tube=j===1?brassLip:j===2?copper:zinc
    formedTube(t,tube,[at(a,r-.04,.141),at(a,r+.036,.141),at(a,r+.036,.231),
      at(a,level,.231)],.022,.031,n)
    t.pipe(slate,at(a,level-.074,.231),at(a,level-.021,.231),.035,n)
    t.pipe(tube,at(a,level-.069,.231),at(a,level-.054,.231),.039,n)
    if(!lod)continue
    for(const s of pair)box(slate,a+.059*s,v-.041,.218,.017,.126,.03)
    box(tube,a,v-.086,.224,.101,.036,.021)
    t.pipe(slate,at(a,v-.087,.229),at(a,v-.087,.246),.029,n)
    box(j===1?mint:j===3?idle:seal,a,v-.085,.246,.032,.009,.007)
    if(fine){
      bolt(a-.074,level+.061,.2425,.009)
      for(let i=0;i<5;i++){
        const y=top-.961+.083*i
        box(i===2?tube:lead,a+.049,y,.2115,.044,.017,.026)
      }
    }
  }
}
const lead=metal.satin(0x747468)

// Returnable enamel jars and a dry-goods bag held under a pressed bar.
// Rounded vessel shoulders are actual changes of section. The paired
// wire jaws and seal ring project visibly ahead of the container.
export function mise(b:Bay){
  const {x,w,box,top,t,at,lod,fine,bolt}=b
  const y=top-.414
  box(soot,x,y,.034,w-.041,.556,.093)
  box(slate,x,y+.211,.075,w-.083,.111,.126)
  box(sheet,x,y-.205,.094,w-.09,.048,.296)
  box(lead,x,y-.18,.238,w-.099,.029,.028)
  const n=fine?16:lod?12:7
  for(let i=0;i<4;i++){
    const u=x+(i-1.5)*(w-.136)/4
    const h=i===0?.26:i===2?.213:.312
    const z=.151,v=y-.183
    if(i===2){
      t.loft(ochre,[[0,.107,.071,.014],[.041,.115,.082,.017],[.211,.098,.076,.009],
        [.294,.093,.026,.008],[.349,.093,.017,.006]],at(u,v,z),vertical)
      box(copper,u,v+.323,z+.014,.201,.037,.031)
      if(lod)box(lead,u-.04,v+.192,z+.079,.042,.117,.012)
    }else{
      t.turn(i===0?clay:i===1?green:tile,at(u,v,z),
        [[0,0],[0,.073],[.024,.103],[h-.084,.108],[h-.038,.081],[h,.076],[h,0]],n,vertical)
      t.pipe(i===1?steel:brass,at(u,v+h-.029,z),at(u,v+h+.009,z),.096,n)
      box(slate,u,v+h+.021,z,.086,.034,.053)
      box(i===3?blue:paper,u,v+.104,z+.105,.117,.105,.019)
      if(lod){
        const a=v+h-.066
        for(const s of pair){
          const q=u+.055*s
          box(steel,q,a,z+.087,.014,.109,.014)
          if(fine)bolt(q,a,z+.094,.008)
        }
        for(let j=0;j<2;j++)box(i===3?paper:coffee,u-.014+j*.009,
          v+.096+.027*j,z+.117,.066-j*.013,.011,.008)
      }
    }
  }
  // Two staggered drain rods, just above the actual bowl stack.
  if(lod){
    for(const y of [top-1.479,top-1.818]){
      for(const s of pair){
        const u=x+w*.429*s
        box(slate,u,y,.047,.071,.119,.113)
        if(fine)bolt(u,y+.03,.1035,.012)
      }
      t.pipe(zinc,at(x-w*.433,y,.074),at(x+w*.433,y,.074),.023,n)
    }
  }
}
const steel=metal.turned(0x929586),ochre=metal.grit(0xb48854)

// Signed analogue dial with a red relief sector and zero pin. The
// smaller of the two steam relay valves has its own operating pressure.
export function manometer(b:Bay,u:number,y:number,s:number){
  const {t,view,at,box,fine,bolt}=b
  const x=u-.081*s,v=y+.196
  const count=fine?22:12
  t.turn(brass,at(x,v,.251),[[0,.072],[.011,.071],[.014,.065],[.014,.061],[.003,.061]],
    count,view)
  if(fine){
    for(let j=0;j<9;j++){
      const p=Math.PI*(.026+.121*j)
      const a=x+.049*Math.cos(p),c=v+.049*Math.sin(p)
      t.pipe(j<2?clay:soot,at(a,c,.256),at(a,c,.263),j%2?.0026:.0039,6)
    }
  }
  t.pipe(soot,at(x,v,.257),at(x,v,.268),.012,10)
  t.beam(slate,at(x-s*.005,v-.002,.266),at(x+s*.035,v+.032,.266),.008,.009)
  const k=u+.092*s
  box(soot,k,y+.157,.249,.132,.042,.015)
  for(const a of pair){
    box(a===1?copper:lead,k+.034*a,y+.157,.257,.044,.028,.012)
    if(fine)bolt(u+.185*a,y+.091,.2435,.008)
  }
  // Centre latch and ceramic cap on the riser.
  t.pipe(slate,at(u,y+.761,.117),at(u,y+.824,.117),.058,count)
  t.pipe(brassLip,at(u,y+.736,.117),at(u,y+.758,.117),.064,count)
  box(iron,u,y+.676,.158,.051,.082,.045)
  bolt(u,y+.669,.1805,.013)
}
const iron=metal.carbon(0x334145)

// A pair of foil pouches with a ribbed closure, displaced fill line
// and a compressed base resting directly on the warming rack.
export function pouches(b:Bay,x:number,y:number){
  const {box,lod,t,at}=b
  for(const s of pair){
    const u=x+s*.156
    const h=s===1?.327:.349
    t.loft(s===1?tile:ochre,[[-.004,.11,.046,.018],[.051,.128,.061,.014],
      [h-.114,.112,.061,.011],[h-.051,.107,.024,.008],[h,.111,.014,.006]],
      at(u,y-.277,.187),vertical)
    box(copper,u,y+h-.302,.192,.224,.031,.037)
    box(blue,u,y-.141,.246,.145,.063,.009)
    if(lod){
      box(s===1?sheet:brassLip,u,y-.137,.25,.096,.01,.007)
      for(let j=0;j<5;j++)box(lead,u-.088+j*.044,y+h-.302,.21,.013,.018,.008)
    }
  }
}
