import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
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
  const {field,wall,bead,letter,leaf,rim}=finishes(m)
  const charge=name==='CHARGE',wash=name==='FLEET WASH',seam=name==='STEAM PRESS'
  const hire=name==='TOOL HIRE',spa=name==='BATHS',hot=name==='BROTH'
  const reverse=s>0
  if(!reverse&&hot&&theme!=='alpine')return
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
    hot&&reverse||hire&&reverse?'name':'signature'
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
  const rear=theme==='ice'?zinc:theme==='badlands'?copper:bead
  const z=-.006
  if(hot){
    // Lacquer on a carcase of narrow timber battens. A pair of keeper
    // irons and a copper canopy turn down over the ends of the pass.
    box(wall,0,.048,-.052,panel+.064,.312,.046)
    box(field,0,0,-.036,panel,.388,.032)
    box(copper,0,.203,-.028,panel+.087,.019,.046)
    box(key,0,-.194,-.032,panel+.058,.016,.043)
    for(const a of pair){
      const x=a*(e-.084)
      box(tar,x,0,-.027,.082,.412,.032)
      box(rear,x,.015,-.016,.058,.34,.017)
      for(const v of pair)bolt(x,.129*v,-.009)
    }
    if(fine)edgeWear(t,m,at,n,panel-.442,-.18,-.02)
    signature(g,m,at(0,0,z),limit,cap,.018,lod,cut,n,letter,leaf)
  }else if(spa){
    // Flush ceramic tiles behind a shallow illuminated relief. The
    // horizontal shadow reveal continues through to two end tiles.
    box(tar,0,0,-.057,panel+.238,.424,.06)
    box(field,0,0,-.031,panel,.393,.019)
    for(const a of pair){
      box(rear,a*(e+.06),0,-.026,.096,.394,.024)
      box(wall,a*(e+.088),-.002,-.019,.009,.373,.018)
    }
    signature(g,m,at(0,0,z),limit,cap,.022,lod,cut,n)
  }else if(seam){
    // A brass-framed cloth roll. The strip is held by round return
    // pins instead of the steel caps used on the adjoining machinery.
    box(wall,0,0,-.051,panel,.338,.044)
    box(field,0,0,-.029,panel-.038,.352,.015)
    for(const a of pair){
      const v=.189*a
      t.pipe(bead,at(-e-.041,v,-.032),at(e+.041,v,-.032),.019,lod?12:6)
      box(key,a*(e+.027),0,-.042,.083,.429,.05)
      for(const side of pair)bolt(a*(e+.024),side*.151,-.015)
      if(fine)box(sail,0,a*.162,-.022,panel-.094,.008,.009)
    }
    signature(g,m,at(0,0,z),limit,cap,.021,lod,cut,n,letter,leaf)
  }else if(hire){
    // Drop-in die on a channel. The wedge blocks are replaceable,
    // through-bolted in pairs to the head over the powered tool rack.
    box(wall,0,.019,-.06,panel+.026,.314,.065)
    box(field,0,.007,-.039,panel-.285,.391,.031)
    for(const side of pair){
      const x=side*(e-.123)
      box(key,x,.012,-.041,.199,.376,.045)
      box(bead,x,-.059,-.024,.162,.246,.026)
      box(tar,x,.095,-.021,.128,.05,.017)
      bolt(x,-.099,-.011)
      if(fine)box(zinc,x,.101,-.012,.058,.011,.007)
    }
    signature(g,m,at(0,.007,z),limit,cap,.023,lod,cut,n)
  }else if(wash){
    // A folded, drainable valance. The flank comb on the outlet
    // doubles as the maker's emblem, with no label over that lane.
    box(field,0,.012,-.043,panel,.398,.041)
    box(wall,0,.209,-.043,panel+.099,.021,.066)
    for(const a of pair){
      for(let i=0;i<3;i++){
        const x=a*(e-.035-.057*i)
        box(tar,x,.014,-.025,.037,.31,.014)
        box(i===1?rear:bead,x,.023,-.016,.026,.265,.014)
      }
    }
    if(fine)edgeWear(t,m,at,n,panel-.456,-.169,-.0225)
    signature(g,m,at(0,.012,z),limit,cap,.022,lod,cut,n)
  }else{
    // Small porcelain insulator centred on the paired busbars. There
    // is no secondary nameplate where the induction shoe is visible.
    box(tar,0,.018,-.051,panel,.377,.052)
    box(field,0,.011,-.033,panel-.054,.356,.024)
    signature(g,m,at(0,.011,z),limit,cap,.021,lod,cut,n,rim)
  }
  tradeEnds(g,theme,s,name,letter,y,end,e+.093,half-.193,lod,shift)
}
