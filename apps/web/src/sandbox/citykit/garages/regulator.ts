import { metal, formedTube } from '../../port/metalwork'
import { type Coating, X, Y, Z } from '../../vessel/geometry'
import { salesMark, fastCharge } from '../mobility/marques/registry'
import { signature } from '../merchants/lettering'
import { type Yard, seal, iron, steel, nickel, sides, openLight } from './yard'

const zinc=metal.satin(0x69746f),duct=metal.carbon(0x373e3e)
const brick=metal.grit(0x714744),blackout=metal.elastic(0x192322)
const lens=metal.glass(0x1d3438),foil=metal.turned(0xbf9b72)
const sodium=metal.optic(0xf39666),jade=metal.optic(0x5bf5c2),blue=metal.optic(0x77b0f8)

// The operating company's emblem above the public entrance. Its projecting
// face is on the short wall. Both cantilevers go back to the structural
// lintel. Keep the outline within the corner guards of the transfer shafts.
function hanging(b:Yard,x:number,y:number,z:number,w:number,h:number){
  const {t,g,box,theme,family,fine}=b
  const m=salesMark(theme,fastCharge(theme,family))
  const light=family===99?sodium:family===100?jade:blue
  const backing=metal.enamel(m.ground)
  const a=family===99?-1:1
  const r=Math.min(.44*h,.253*w)
  const n=x-a*(w*.438-r),out=z+(a===1?1.539:1.292)
  const wing=x+a*.295*w
  // The return face is deliberately unlit behind the illuminated sign.
  for(const sign of sides){
    const h1=y+sign*r*.613
    box(iron,n,h1,(z+out)*.5-.079,r*1.088,.134,out-z+.018)
    box(steel,n-a*r*.193,h1,z+.046,r*1.282,.317,.157,.028)
    if(fine){
      t.beam(zinc,[n-a*.52*r,h1,z+.105],[n+a*.392*r,h1+.054,out-.179],.092,.085)
      for(const u of sides)t.pipe(nickel,[n-a*.193*r+u*r*.541,h1,z+.109],
        [n-a*.193*r+u*r*.541,h1,z+.159],.041,7)
    }
  }
  box(duct,n,y,out-.174,2*r+.167,2*r+.193,.256,.061)
  b.lid(backing,n,y,out+.018,2*r+.063,2*r+.076,.136,.099)
  if(family===99){
    t.band(foil,[n,y,out],-.016,.054,r*.988,r*.903,0,fine?40:20,[Z,X,Y])
    t.band(light,[n,y,out],.041,.069,r*.949,r*.927,0,fine?44:20,[Z,X,Y])
  }else if(family===100){
    for(const u of sides){
      box(iron,n+u*(r+.084),y+.061,out-.159,.129,2*r+.156,.243,.023)
      box(light,n+u*(r+.088),y+u*.122,out-.038,.061,1.672*r,.052,.009)
    }
  }else{
    for(const u of sides){
      t.beam(steel,[n-r*.817,y+u*r*.972,out+.022],[n+r*.774,y+u*r*.972,out+.022],.076,.063)
      box(light,n-u*r*.704,y+u*r*.972,out+.056,.347,.04,.026)
    }
  }
  signature(g,m,[n,y,out+.097],1.48*r,1.54*r,.108,fine?2:1,'seal',Z,light,light)
  if(fine){
    const tail=n+a*r*.675
    formedTube(t,blackout,[[tail,y-.471*r,out-.27],[tail,y-.758*r,out-.491],
      [tail+.112*a,y-.901*r,z+.449],[tail+.112*a,y-.603*r,z+.032]],.041,.129,9)
    box(zinc,tail+a*.111,y-.582*r,z+.039,.207,.294,.156,.031)
    g.lamp([n,y-.804*r,out+.179],light[0],1.59)
  }
  // Heavy galvanised shutter behind the overhang. The bottom member
  // covers the draw cable, with its motor on the opposite jamb.
  box(duct,wing,y,z+.101,w*.298,h*.821,.294,.047)
  if(fine)for(let k=0;k<5;k++)
    box(k===3?steel:zinc,wing,y+(.144*k-.26)*h,z+.269,w*.265,h*.093,.111)
  box(iron,wing,y-h*.386,z+.292,w*.284,.139,.149,.019)
}

// Intake banks and drying racks alternate vertically with the service
// doors. Avoid a coplanar texture on the frame. The grille is open and
// shadowed between the pressed weather lips.
export function intake(b:Yard,x:number,lo:number,hi:number,z:number,w:number,
                       level:number,count:number,hand:number){
  const {box,t,fine,family}=b
  const y=(lo+hi)*.5,h=hi-lo
  box(blackout,x,y,z+.015,w,h,.087,.035)
  if(!level&&hand===-1){
    hanging(b,x,y,z,w,h)
    return
  }
  const ductWidth=.524*w
  const handed=(level+family)%2?1:-1
  const centre=x-handed*.194*w
  if(level===count-1||family===101&&level%3===1){
    // Extractor behind a folded steel hood. A bright witness stripe
    // crosses just the motor end so the panel can be matched to its bay.
    box(duct,x,hi-.063,z+.218,w+.153,.227,.634,.027)
    const blades=fine?8:4
    for(let j=0;j<blades;j++){
      const pitch=.78*h/blades,at=lo+.088*h+(j+.5)*pitch
      box(j===2&&level===1?b.frame:zinc,x,at,z+.129,w-.233,.341*pitch,.212)
    }
    for(const s of sides)box(iron,x+s*w*.288,y,z+.216,.102,.927*h,.218,.009)
    box(b.paint,x+handed*.413*w,y,z+.262,w*.055,h-.091,.236,.016)
    if(fine)box(nickel,x+handed*.413*w,hi-.317,z+.384,.051,.289,.023)
  }else{
    const cap=x+handed*.286*w
    // Two-stage insulated access hatch and adjacent register.
    box(level%2?b.frame:brick,centre,y,z+.134,ductWidth,h-.156,.236,.03)
    box(iron,centre,y,z+.239,ductWidth*.902,h-.317,.109,.019)
    const leaves=fine?5:3
    for(let k=0;k<leaves;k++)
      box(k===1?steel:zinc,centre,y+h*.703*((k+.5)/leaves-.5),z+.304,
        .873*ductWidth,h*.39/leaves,.104)
    box(b.frame,cap,y,z+.136,.384*w,h-.178,.27,.029)
    box(level%2?zinc:iron,cap,y+.037,z+.236,.339*w,h-.346,.146,.014)
    box(steel,cap+handed*.122*w,y-.106,z+.342,.072,.382,.096,.01)
    if(fine){
      const hinge=cap-handed*.163*w
      for(const s of sides)t.pipe(nickel,[hinge,y+s*.33*h-.111,z+.306],
        [hinge,y+s*.33*h+.117,z+.306],.045,8)
      box(level===0?openLight:foil,cap,hi-.299,z+.307,w*.193,.049,.025)
    }
  }
  if(fine){
    const a=x+handed*.482*w
    box(steel,a,y,z+.158,.091,h+.089,.282)
    for(const s of sides)t.pipe(iron,[a,y+s*h*.393,z+.283],[a,y+s*h*.393,z+.342],.021,6)
  }
}

// Front desk at the back of the public walk. Each bay occupies its
// normal window opening, with a tray in reach of the existing counter.
export function boothWindow(b:Yard,x:number,lo:number,hi:number,z:number,w:number,
                            active:boolean,bank:number){
  const {t,box,fine}=b
  const h=hi-lo,y=.5*(hi+lo)
  const film=bank%2?lens:metal.glass(0x24383d)
  box(seal,x,y,z+.033,w,h,.128,.018)
  box(film,x,y,z+.091,w-.081,h-.095,.068,.011)
  for(const s of sides){
    const y0=y+s*(.5*h-.044)
    box(steel,x,y0,z+.114,w+.02,.083,.119,.008)
    box(zinc,x+s*(.5*w-.048),y,z+.116,.072,h-.119,.127,.007)
  }
  const sign=bank%2?1:-1
  const a=x+sign*.201*w
  if(active){
    // Ballistic talk-through screen and overlapping return drum.
    const q=x-sign*.128*w
    box(iron,q,lo+.194,z+.171,w*.506,.338,.146,.039)
    box(seal,q,lo+.194,z+.241,w*.448,.152,.034,.017)
    box(nickel,q,lo+.106,z+.324,w*.478,.038,.23,.007)
    box(iron,q,hi-.126,z+.198,w*.58,.137,.227,.011)
    box(openLight,q,hi-.181,z+.297,w*.469,.045,.037,.007)
    t.band(steel,[a,y+.162,z+.123],-.021,.049,.162,.112,0,fine?18:9,[Z,X,Y])
    t.pipe(duct,[a,y+.162,z+.113],[a,y+.162,z+.174],.117,fine?16:8)
    if(fine)for(let j=-2;j<=2;j++)
      box(zinc,a,y+.162+j*.039,z+.171,.167-.014*Math.abs(j),.013,.015)
  }else{
    box(iron,a,y,z+.136,.132,h-.109,.077)
    for(let j=0;j<(fine?6:3);j++)
      box(j%2?b.frame:duct,x,hi-.148-j*(fine?.143:.279),z+.159,w-.186,.089,.088)
    box(steel,x,lo+.643,z+.221,w-.126,.094,.096,.016)
    if(fine){
      const m:Coating=bank%3?foil:b.paint
      box(m,x-.213*w,lo+.271,z+.146,.193,.251,.05,.012)
    }
  }
}
