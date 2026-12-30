import { metal } from '../../port/metalwork'
import { type Axes, Y } from '../../vessel/geometry'
import { edge, linen, pair, seal, soot, zinc } from './workbench'
import { type Bay, shelf } from './returnsJoinery'
import { slotHeight } from './returnsPlan'
import { mealReader } from '../merchants/dispensary'
import { exchangeDrum } from '../merchants/handoffs'

const brick=metal.enamel(0x934f3a)
const glaze=metal.ceramic(0x9ab5ac)
const paper=metal.grit(0xc6bb9d)
const jade=metal.enamel(0x37615e)
const copper=metal.turned(0x936046)
const live=metal.optic(0x739c86)
const idle=metal.optic(0x9d6133)

// The handover hatch occupies the lower half of one clear leaf. A pickup
// receipt, a pair of numbered indicators and a short grip sit at hand
// height. Side shoes tie the upper glass and lower drawer into one frame.
export function handoff(b:Bay,station:''|'CLAIM'|'LINEN'|'RETURN') {
  const {x,w,base,top,depth,box,pan,bolt,fine,trim,lod}=b
  const d=depth-.039
  const y=base+.371
  const stop=base-.038+slotHeight
  box(seal,x,(stop+base)*.5,depth-.071,w+.076,stop-base,.044)
  box(zinc,x,stop-.026,depth-.023,w+.072,.074,.126)
  box(seal,x,stop+.004,depth-.003,w+.032,.027,.025)
  for(const s of pair){
    box(trim,x+s*(w*.5+.014),y,depth-.034,.051,.827,.101)
    if(fine)box(edge,x+s*(w*.5+.011),y+.004,depth+.018,.012,.683,.011)
  }
  pan(soot,x,y,d*.5-.013,w-.016,.769,d+.026,.051)
  pan(trim,x,y,d+.016,w-.087,.688,.048,.042)
  box(seal,x,y+.067,d+.043,w-.2,.251,.031)
  box(zinc,x,y+.146,d+.063,w-.253,.053,.021)
  pan(edge,x,y+.017,d+.083,w-.243,.062,.071,.027)
  box(seal,x-.109,y-.162,d+.04,w-.503,.097,.023)
  box(linen,x-.109,y-.177,d+.057,w-.619,.044,.029)
  for(const s of pair){
    const X=x+w*.5-.192+s*.057
    box(zinc,X,y-.167,d+.047,.083,.104,.026)
    box(s>0?live:b.stain,X,y-.165,d+.066,.047,.057,.022)
  }
  if(fine){
    for(const s of pair)bolt(x+s*(w*.5-.094),y-.219,d+.04,.012)
    for(let j=0;j<4;j++)box(soot,x-.139+j*.028,y-.174,d+.072,.011,.021,.006)
  }
  const title=top-(station?.241:.364)
  if(station)exchangeDrum(b,station,title)
  const stem=x-w*.322
  const rest=stop+.013
  shelf(b,rest)
  if(!station)mealReader(b,rest+.28)
  if(!lod)return
  // A tube carries tagged slips from the till up to the drive.
  b.t.pipe(zinc,b.at(stem,rest-.017,.077),b.at(stem,title+.064,.077),.029,fine?10:6)
  for(let j=0;j<2;j++)box(b.accent,stem,rest+.213+j*.332,.074,.112,.063,.178)
  if(!station)return
  pan(b.coat,x+.053,rest+.274,.029,w*.526,.483,.102,.029)
  box(soot,x+.053,rest+.296,.086,w*.424,.208,.021)
  for(let j=-1;j<=1;j++){
    const X=x+.053+j*.125
    box(j===-1?live:j===1?idle:zinc,X,rest+.338,.099,.091,.034,.017)
    box(paper,X,rest+.256,.096,.073,.049,.013)
    if(fine)box(seal,X,rest+.256,.103,.041,.008,.006)
  }
}

// Glazed ceramic bowls with an exposed foot and returned rim. The
// shallow pass-through case is the smaller of the four standard depths.
export function broth(b:Bay){
  const {t,at,lod,base,top,x,w,fine,box}=b
  const axes:Axes=[Y,[0,0,1],[1,0,0]]
  for(let j=0;j<4;j++){
    const y=base+.083+j*(top-base)*.242
    shelf(b,y)
    const count=4+j%2
    for(let i=0;i<count;i++){
      const X=x+(i-(count-1)/2)*((w-.031)/count)
      const h=.142+(i%3)*.037
      const shape=at(X,y,.101)
      const m=j%2===1?glaze:linen
      t.turn(m,shape,[[0,0],[0,.047],[h-.019,.087],[h,.088],[h,0]],fine?12:8,axes)
      if(!lod)continue
      t.pipe(brick,at(X,y+h-.031,.101),at(X,y+h-.012,.101),.089,10)
      t.pipe(i%2?paper:b.trim,at(X,y+h-.007,.101),at(X,y+h+.009,.101),.083,10)
      if(fine){
        box(soot,X,y+h-.074,.173,.044,.051,.009)
        box(linen,X,y+h-.069,.178,.026,.019,.005)
      }
    }
  }
}

// Hemmed copper hot-water boilers behind the broth pass and taller
// mineral filters at the bath. Each has individual feed and return risers.
export function urns(b:Bay,spa=false){
  const {x,w,base,depth,lod,fine,at,box,pan,t,top}=b
  const number=spa?3:4
  const y=base+.194,h=top-.394-y
  const radius=spa?.125:.089
  const center=spa?.199:.121
  shelf(b,y)
  box(soot,x,top-.167,.099,w-.044,.27,.241)
  box(b.trim,x,top-.131,.21,w-.119,.113,.052)
  for(let j=0;j<number;j++){
    const X=x+((j+.5)/number-.5)*(w-.041)
    const coat=spa?j%2?glaze:jade:j%2?zinc:copper
    const low=y+.079,high=y+h
    const n=fine?14:lod?10:6
    t.pipe(soot,at(X,y-.006,center),at(X,low+.034,center),radius*.714,n)
    t.pipe(coat,at(X,low,center),at(X,high,center),radius,n)
    t.pipe(zinc,at(X,high-.026,center),at(X,high+.073,center),radius,n,radius*.62)
    t.pipe(copper,at(X,high+.068,center),at(X,top-.153,center),.032,n)
    const lip=center+radius
    for(const k of [.145,.795]){
      t.pipe(edge,at(X,low+k*h,center),at(X,low+k*h+.036,center),radius+.008,n)
    }
    if(!lod)continue
    const stem=low+h*.458
    pan(soot,X,stem,lip,.074,h*.409,.032,.021)
    box(j===1?idle:spa?glaze:paper,X,stem,lip+.019,.026,h*.376,.013)
    if(fine){
      for(let i=-2;i<=2;i++){
        box(linen,X+.019,stem+.068*i,lip+.028,.031,.008,.008)
      }
      t.pipe(zinc,at(X,low+.074,lip-.041),at(X,low+.074,lip+.035),.026,9)
    }
    if(depth-lip<.051)continue
    box(seal,X,high-.092,lip,.146,.077,.026)
    box(linen,X,high-.094,lip+.014,.116,.051,.007)
  }
}

export { cutOff, cells, recoil } from '../merchants/toolHire'
