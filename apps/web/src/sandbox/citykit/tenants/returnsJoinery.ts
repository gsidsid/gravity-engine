import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import type { PortTheme } from '../../berths/reserve'
import { type Bench, bench, seal, soot, zinc, linen, pair, edge } from './workbench'
import type { ReturnLight } from './returnsPlan'

export type Bay = Bench & { x:number; w:number; base:number; top:number; depth:number; trim:Coating }
const frost=metal.ceramic(0xb3bdbb)
const sand=metal.satin(0x94836c)
const wash=metal.grit(0x8c887a)
const lamp=metal.optic(0x826e4e)
const warm=metal.optic(0x94704e)
const cool=metal.optic(0x688078)

// Raised plinth with a removable kick and a continuously supported sill.
// The original solid behind the bath still screens the changing room.
// A recessed partition preserves all four front equipment anchor planes.
export function cabinet(g:Works,theme:PortTheme,lod:number,p:ReturnLight,trim:Coating) {
  const b=bench(g,theme,lod,[0,0,p.liner],[0,0,-1])
  const {ice,dry,box,pan,coat,t,at,across,wear,bolt,fine}=b
  const {wall,back,glass,liner,head,sill,span,height,bars}=p
  const d=liner-glass,a=liner-wall,r=liner-back
  const mid=(head+sill)*.5,h=head-sill
  const linerCoat=p.name==='BATHS'?metal.ceramic(0x708c80):p.name==='BROTH'?(ice?metal.ceramic(0x455965):dry?metal.grit(0x693925):linen):ice?frost:dry?sand:wash
  const width=span+.292
  // Keep the cabinet load pads between the roof post shoes. The
  // outer ends of the case clear their backs and the upper flanges.
  const toe=.026
  box(coat,0,(sill+toe)*.5,(a+r)*.5,width,sill-toe,r-a)
  box(soot,0,.03,(a+r)*.5,span-.034,.06,r-a-.037)
  // Clear the folding shade arms, then bridge the glazing stop to its rebate.
  const upper=dry&&p.name==='BROTH'?r-.132:r
  // The transom is supplied by the tenant. Leave the structural plinth
  // in municipal stock but bed cloth, enamel, salt and heat separately.
  const face=p.name==='BROTH'?(dry?metal.grit(0x7c482e):ice?frost:metal.enamel(0x2e3228)):
    p.name==='BATHS'?(dry?metal.grit(0xad7850):ice?metal.ceramic(0x92abaa):metal.ceramic(0x1f4039)):
    p.name==='STEAM PRESS'?(dry?metal.grit(0x693b2a):ice?metal.ceramic(0xc2b8a0):metal.enamel(0x362531)):
    dry?metal.grit(0x665242):ice?metal.satin(0x54626c):metal.carbon(0x283943)
  box(face,0,(height+head-toe)*.5,(a+upper)*.5,width,height-head-toe,upper-a)
  box(seal,0,height-.031,(a+upper)*.5,span-.034,.062,upper-a-.032)
  if(upper!==r)box(trim,0,head+.093,.104,width-.194,.201,.118)
  box(linerCoat,0,mid,a*.5,width,h,-a)
  for(const s of pair) {
    box(coat,s*(span*.5+.073),mid,r*.5,.146,h,r)
    box(trim,s*(span*.5+.078),mid,d-.008,.09,h+.256,.159)
    if(lod){
      box(zinc,s*(span*.5+.076),mid,d+.073,.051,h+.162,.012)
      box(seal,s*(span*.5+.074),mid,d+.081,.017,h+.119,.007)
    }
  }
  box(soot,0,.386,d-.063,span+.078,.763,.096)
  box(trim,0,sill-.036,d-.028,span+.111,.119,.208)
  box(zinc,0,sill+.009,d+.053,span+.092,.039,.054)
  box(seal,0,sill+.029,d-.004,span+.036,.016,.024)
  box(soot,0,head+.073,d-.061,span+.104,.199,.182)
  box(trim,0,head+.155,d+.016,span+.054,.17,.098)
  box(edge,0,head+.071,d+.045,span+.035,.033,.066)
  // A different section of the weather course for each installation.
  if(ice){
    box(frost,0,head+.205,d+.053,span+.066,.12,.058)
    box(b.accent,0,sill-.064,d+.078,span-.027,.036,.015)
  } else if(dry){
    // Dust lip and replaceable filter belt at the bottom of the manifold.
    box(sand,0,head+.207,d+.067,span+.014,.046,.041)
    box(seal,0,head+.031,d+.053,span-.032,.052,.054)
    if(lod)box(zinc,0,head+.014,d+.075,span-.049,.01,.018)
  } else {
    box(b.accent,0,head+.176,d+.064,span-.026,.059,.034)
    box(soot,0,sill-.054,d+.072,span-.194,.027,.014)
  }
  if(fine)wear(0,sill-.018,d+.076,span-.161,.025,Math.ceil(3*span),span)
  const out:Bay[]=[]
  for(let i=0;i<bars.length;i++){
    const x=span*(bars[i]-.5)
    const web=ice?.067:.05
    box(seal,x,mid,d-.018,web,h+.043,.111)
    box(ice?frost:trim,x,mid,d+.038,web-.011,h+.019,.027)
    if(lod){
      if(ice){
        t.pipe(b.accent,at(x-.008,sill+.063,d+.053),at(x-.008,head-.049,d+.053),.007,6)
        box(soot,x,head-.056,d+.059,.049,.075,.024)
      }else if(dry){
        for(const y of [sill+.117,head-.14])pan(zinc,x,y,d+.053,.041,.147,.027,.009)
      }else {
        box(zinc,x-.006,mid,d+.0542,.009,h-.115,.009)
        box(soot,x,sill+.079,d+.051,.032,.06,.027)
      }
      if(fine)for(const y of [sill+.124,head-.13])
        bolt(x,y,d+(dry?.0665:.0515),.0064)
    }
    if(i===0)continue
    const w=span*(bars[i]-bars[i-1])
    const u=x-w*.5
    // Narrow downward-emitting strips in opaque trays. Only the diffuser
    // contributes kind 70 triangles to the installed street light survey.
    const stock=p.name==='BATHS'?cool:p.name==='BROTH'?warm:lamp
    const rail=w-.084,light=rail*(ice?.85:.79)
    box(zinc,u,head-.018,d-.118,rail,.053,.146)
    const q=d-.073
    const y=head-.0445
    const diffuser=(k:number):[V,V]=>[at(u+k*light*.5,y+.001,q-.026),at(u+k*light*.5,y-.009,q)]
    const [ll,lr]=diffuser(-1),[rl,rr]=diffuser(1)
    t.face([ll,lr,rr,rl],stock,[0,-1,.38])
    box(trim,u,head-.041,d-.036,rail-.022,.053,.016)
    if(lod){
      const door=i%2===0?b.stain:coat
      pan(door,u,.422,d-.009,w-.046,.538,.035,.027)
      box(seal,u,.611,d+.008,w-.19,.041,.018)
      box(zinc,u,.623,d+.021,w-.252,.016,.021)
      if(i%2!==0){
        const length=(w-.224)/7
        for(let j=-3;j<=3;j++)
          box(seal,u+j*length,.284,d+.009,length*.52,.09,.009)
      }else if(fine){
        for(const s of pair)bolt(u+s*(w*.5-.072),.211,d+.0085,.011)
        wear(u,.669,d+.0085,w-.123,.011,3,u)
      }
      if(fine){
        // Tiny switch ends crimped around the tray, clear of the diffuser.
        for(const s of pair)box(soot,u+s*(rail*.5-.024),head-.032,d-.109,.039,.054,.099)
        if(!ice&&!dry)for(const s of pair)
          box(zinc,u+s*(rail*.5-.089),head+.172,d+.079,.092,.058,.012)
        if(dry){
          const vent=rail/6
          for(let j=0;j<6;j++){
            t.loft(sand,[[0,.028,.019,.006],[vent-.068,.028,.019,.006]],
              at(u-rail*.5+.034+j*vent,head+.131,d+.064),across)
          }
        }
      }
    }
    out.push({...b,x:u,w:w-.116,base:sill+.038,top:head-.098,depth:d,trim})
  }
  return out
}

// Canted lip above the shelf toe. A common order tag fits every stock rail.
export function shelf(b:Bay,y:number,x=b.x,w=b.w,deep=b.depth-.075){
  const {box,lod,fine}=b
  box(zinc,x,y-.028,deep*.5-.008,w,.056,deep+.016)
  box(seal,x,y-.023,deep+.007,w-.012,.047,.021)
  if(lod)box(b.accent,x,y-.036,deep+.018,w-.021,.014,.009)
  if(fine)box(edge,x,y-.008,deep+.014,w-.042,.005,.017)
}
