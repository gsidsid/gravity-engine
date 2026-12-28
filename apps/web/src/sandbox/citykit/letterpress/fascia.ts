import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import { bench } from '../tenants/workbench'
import { diecut } from '../merchants/diecut'
import { tradeEnds } from './tradeEnds'
import { impression, signature, type Treatment } from '../merchants/lettering'
import { merchant } from '../merchants/shops'
import { edgeWear, finishes } from '../merchants/paint'

const rivet=metal.turned(0x98968a),tar=metal.elastic(0x181c1c)
const copper=metal.satin(0xc88448),sail=metal.grit(0xb2a88e)
const key=metal.satin(0x504944),zinc=metal.turned(0x879392)
const pair=[-1,1]

// The cabinet behind each tenant is structural. The actual lintel face
// is 42 mm behind the drip edge, leaving the whole work zone inboard.
// Maintain an independent reading basis on each side of the shop.
export function fascia(
  g: Works, theme: PortTheme, s: number, name: string, _ink: Coating,
  y: number, end: number, half: number, limit: number, lod: number,
) {
  const t=g.g, n:V=[0,0,s], m=merchant(theme,name),fine=lod===2
  let shift=0
  const at=(x:number,h:number,d:number):V=>[s*(x+shift),y+h,s*(end+d)]
  const box=(c:Coating,x:number,h:number,d:number,w:number,b:number,a:number,r=0)=>
    t.box(c,at(x,h,d),[w,b,a],fine?r:0)
  const bolt=(x:number,v:number,z:number)=>{
    if(!fine)return
    t.pipe(rivet,at(x,v,z-.006),at(x,v,z+.004),.013,8)
    t.pipe(tar,at(x,v,z+.002),at(x,v,z+.007),.005,6)
  }
  const {field,wall,bead,letter,leaf}=finishes(m)
  const charge=name==='CHARGE',wash=name==='FLEET WASH',seam=name==='STEAM PRESS'
  const hire=name==='TOOL HIRE',spa=name==='BATHS',hot=name==='BROTH'
  const reverse=s>0
  if(!reverse&&hot)return
  const cold=theme==='ice',dry=theme==='badlands'
  // A shop with its own high transom carries the trading name there.
  // No secondary message on the blind strip above the same aperture.
  if(!reverse&&(spa||seam||hire)||reverse&&charge){
    tradeEnds(g,theme,s,name,letter,y,end,.051,half-.193,lod)
    return
  }
  // Electrical and wet lanes read by their equipment and their maker's
  // stamp. There's no second wall of letters over the vehicle exit.
  const cut:Treatment=charge||reverse&&(spa||seam||wash)?'seal':
    hot||hire&&reverse?'name':'signature'
  const cap=charge?.319:seam?.307:spa?.34:wash?.318:hire?.343:.332
  const line=impression(m,limit,cap,cut)
  const halfType=line.width*.5
  const e=halfType+(hire?.313:hot?.23:seam?.177:wash?.237:spa?.14:.11)
  const panel=e*2
  // Keep the active end of each header close to the working bay,
  // allowing enough clear width for the other end's mechanical return.
  const bias=charge?(cold?-.61:dry?.33:.46):wash?(reverse?.62:-.45):
    seam?(cold?.434:-.572):hire?(dry?.63:-.681):spa?(cold?.09:.419):
      cold?-.344:dry?.271:-.164
  shift=Math.max(0,half-e-.939)*bias
  const head=bench(g,theme,lod,at(0,0,0),n)
  const opal=metal.optic(0x3c746d),carbon=metal.carbon(0x121817)
  const ochre=metal.grit(0xd2973f),bronze=metal.satin(0xd79f56)
  const z=-.006
  if(hot){
    if(cold){
      // Reverse-stencilled bottle-green opal wedged into the refrigerated
      // light channel by two porcelain lugs. The lid is black throughout.
      diecut(head,opal,key,-.021,-.055,[-e,.147,-e+.073,-.119,
        -e+.179,-.193,e-.088,-.192,e,.068,e-.056,.171,-e+.242,.202])
      box(copper,-.163,.192,-.033,Math.max(.12,panel-.485),.031,.04)
      for(const a of pair)box(zinc,a*(e-.048),.053,-.031,.064,.174,.039)
      signature(g,m,at(0,.003,z),limit,cap,.021,lod,cut,n,carbon)
    }else if(dry){
      // A torn ochre strip, laced down over the old maroon sign.
      diecut(head,ochre,wall,-.022,-.052,[-e,.187,-e+.036,-.146,
        -e+.213,-.201,e-.031,-.177,e,.093,e-.086,.201])
      for(const a of pair)for(const h of [-.092,.101]){
        const x=a*(e-.063)
        box(sail,x,h,-.034,.083,.076,.036)
        bolt(x,h,-.016)
      }
      signature(g,m,at(0,.005,z),limit,cap,.019,lod,cut,n,metal.grit(0x4e2112))
    }else{
      // Raised brass directly on the kitchen's lacquered parapet. Thin
      // old lacquer lines survive where a pair of brackets once stood.
      for(const a of pair){
        box(copper,a*(e-.086),.031,-.044,.061,.294,.042)
        box(key,a*(e-.034),-.064,-.034,.029,.228,.024)
        if(fine)bolt(a*(e-.086),.117,-.023)
      }
      signature(g,m,at(0,.001,z),limit,cap,.044,lod,cut,n,bronze)
    }
  }else if(spa){
    // A replacement fired tile at the drain or a cast mineral connection.
    if(dry){
      box(sail,0,0,-.048,panel+.038,.409,.047)
      for(const a of pair){
        box(copper,a*(e-.02),-.019,-.033,.037,.298,.04)
        if(fine)for(const h of [-.11,.09])bolt(a*(e-.02),h,-.013)
      }
      signature(g,m,at(0,0,z),limit,cap,.023,lod,cut,n,metal.grit(0x12383d))
    }else{
      const seg=fine?32:lod?18:12
      t.pipe(cold?zinc:copper,at(0,0,-.064),at(0,0,-.029),.231,seg)
      t.pipe(cold?field:tar,at(0,0,-.043),at(0,0,-.021),.199,seg)
      signature(g,m,at(0,0,z),limit,cap,.021,lod,cut,n,cold?leaf:bronze)
    }
  }else if(seam){
    // The loom stamp stays on one spool. Pass the ribbon over both
    // guides and weight it toward one edge instead of enclosing it.
    const h=.176
    t.pipe(bead,at(-e-.042,h,-.032),at(e+.04,h,-.032),.024,lod?12:6)
    for(const a of pair){
      box(key,a*(e+.016),.114,-.042,.067,.191,.05)
      if(fine)bolt(a*(e+.016),.114,-.017)
    }
    diecut(head,dry?sail:cold?leaf:field,wall,-.024,-.046,
      [-e+.062,.173,-e+.101,-.178,.049,-.218,e-.109,-.166,e-.068,.18])
    signature(g,m,at(0,.003,z),limit,cap,.023,lod,cut,n,dry?carbon:cold?field:leaf)
  }else if(hire){
    if(cold){
      // A second die from the same heater pan as the big street lens.
      diecut(head,metal.optic(0x954613),key,-.018,-.048,
        [-e+.071,.201,-e+.186,-.17,e-.103,-.19,e-.054,.142,e-.249,.198])
      for(const a of pair)box(key,a*(e-.144),.023,-.031,.072,.181,.041)
      signature(g,m,at(0,.007,z),limit,cap,.019,lod,cut,n,carbon)
    }else if(dry){
      diecut(head,ochre,zinc,-.021,-.056,
        [-e+.224,.201,-e+.039,-.186,e-.136,-.18,e-.019,.193])
      for(const a of pair)for(let i=0;i<2;i++){
        const x=a*(e-.111-i*.059)
        diecut(head,carbon,wall,-.014,-.052,
          [x-.049,-.119,x-.011,-.119,x+.044,.143,x+.003,.143])
      }
      if(fine)edgeWear(t,m,at,n,panel-.64,.184,-.021)
      signature(g,m,at(0,.007,z),limit,cap,.022,lod,cut,n,carbon)
    }else{
      box(carbon,0,.042,-.047,panel-.333,.083,.039)
      for(const side of pair){
        const x=side*(e-.132)
        box(key,x,.012,-.041,.177,.321,.045)
        box(bead,x,-.043,-.024,.133,.178,.026)
        if(fine)bolt(x,-.056,-.011)
      }
      signature(g,m,at(0,.007,z),limit,cap,.044,lod,cut,n,metal.enamel(0xeea945))
    }
  }else if(wash){
    // Water deflector bent down at the wet end. The pressure comb is
    // the only mark on the exit side. Pigment is baked into the edge.
    const face=cold?bronze:dry?sail:metal.ceramic(0x99d0c7)
    const side=cold?wall:dry?copper:zinc
    diecut(head,face,side,-.023,-.056,
      [-e,.192,-e+.127,-.048,-e+.232,-.169,e-.049,-.167,e,.094,e-.085,.194])
    box(side,-.057,.197,-.043,panel-.084,.029,.059)
    for(let j=0;j<(reverse?2:3);j++){
      const x=e-.074-j*.048
      box(j%2===1?tar:bead,x,.039,-.024,.027,.206,.029)
    }
    if(fine)edgeWear(t,m,at,n,panel-.45,.172,-.023)
    signature(g,m,at(0,.012,z),limit,cap,.023,lod,cut,n,
      dry?metal.grit(0x532016):carbon,cold?metal.enamel(0x713018):field)
  }else{
    // A double busbar with an engraved ceramic isolator. Show charging
    // state in the existing gauge, not a duplicate string of lights.
    for(const a of pair)box(bead,0,.104*a,-.049,panel+.058,.067,.032)
    t.pipe(wall,at(0,0,-.061),at(0,0,-.025),.21,lod?20:10)
    t.pipe(dry?ochre:leaf,at(0,0,-.031),at(0,0,-.017),.189,lod?20:10)
    signature(g,m,at(0,0,z),limit,cap,.016,lod,cut,n,field)
  }
  tradeEnds(g,theme,s,name,letter,y,end,e+.093,half-.193,lod,shift)
}
