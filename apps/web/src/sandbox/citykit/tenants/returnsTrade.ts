import { metal } from '../../port/metalwork'
import { type Axes, Y } from '../../vessel/geometry'
import { edge, linen, pair, seal, soot, zinc } from './workbench'
import { type Bay, shelf } from './returnsJoinery'
import { slotHeight } from './returnsPlan'

const brick=metal.enamel(0x934f3a)
const glaze=metal.ceramic(0x9ab5ac)
const paper=metal.grit(0xc6bb9d)
const rubber=metal.elastic(0x2b3030)
const belt=metal.enamel(0xba7836)
const jade=metal.enamel(0x37615e)
const copper=metal.turned(0x936046)
const live=metal.optic(0x739c86)
const idle=metal.optic(0x9d6133)

// The handover hatch occupies the lower half of one clear leaf. A pickup
// receipt, a pair of numbered indicators and a short grip sit at hand
// height. Side shoes tie the upper glass and lower drawer into one frame.
export function handoff(b:Bay,text:string) {
  const {x,w,base,top,depth,box,pan,bolt,stamp,fine,trim,lod}=b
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
  const title=top-(text?.241:.364)
  if(text){
    pan(trim,x,title,.049,w-.042,.359,.131,.057)
    box(seal,x,title,.119,w-.13,.199,.034)
    if(lod)stamp(text,linen,x,title,.136,Math.min(.115,(w-.173)/(text.length*.888)))
    else box(linen,x,title,.136,w*.549,.066,.014)
  }
  const stem=x-w*.322
  const rest=stop+.013
  shelf(b,rest)
  if(!lod)return
  // A tube carries tagged slips from the till up to the drive.
  b.t.pipe(zinc,b.at(stem,rest-.017,.077),b.at(stem,title+.064,.077),.029,fine?10:6)
  for(let j=0;j<2;j++)box(b.accent,stem,rest+.213+j*.332,.074,.112,.063,.178)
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

// Cut-off saws are stored on forked tool shoes. The steel guard is
// rolled around its upper half; the lower tooth line remains visible.
export function cutOff(b:Bay){
  const {x,w,base,top,at,box,pan,view,t,lod,fine}=b
  const y=base+.116
  shelf(b,y)
  const turns=fine?30:lod?16:10
  for(const s of pair){
    const X=x+w*.246*s,h=y+(s<0?.596:.763)
    const seat=at(X,h,0)
    box(b.coat,X,y+(h-y)*.5,.049,.239,h-y+.017,.171)
    pan(soot,X,h,.071,.659,.572,.206,.127)
    t.band(zinc,seat,.144,.201,.371,.084,0,turns,view)
    t.band(seal,seat,.188,.231,.127,0,0,turns,view)
    t.band(b.accent,seat,.224,.256,.078,0,0,turns,view)
    // turn caps both ends of a partial arc. Leave the repeated endpoint
    // out of the profile, and close only the back of its annulus here.
    t.turn(belt,seat,[[.084,.443],[.227,.443],[.251,.422],[.251,.313],[.084,.313]],
      turns,view,0,Math.PI)
    const rim=(i:number,r:number)=>at(X+r*Math.cos(i*Math.PI/turns),h+r*Math.sin(i*Math.PI/turns),.084)
    for(let i=0;i<turns;i++)t.face([rim(i,.443),rim(i+1,.443),rim(i+1,.313),rim(i,.313)],belt,[0,0,1])
    if(!lod)continue
    for(const k of pair)box(rubber,X+k*.214,h+.452,.133,.065,.163,.071)
    box(soot,X,h+.524,.134,.487,.084,.103)
    if(fine)for(let j=0;j<12;j++){
      const phase=Math.PI*(1+(j+.5)/12)
      const u=Math.cos(phase),v=Math.sin(phase)
      t.beam(edge,at(X+.342*u,h+.342*v,.178),at(X+.379*u,h+.379*v,.178),.034,.053)
    }
  }
  box(zinc,x,top-.19,.054,w-.073,.174,.13)
  box(soot,x,top-.177,.123,w-.167,.079,.031)
}

export function cells(b:Bay,start:number){
  const {x,w,base,top,lod,fine,depth,box,pan}=b
  const rows=start===0?3:4
  const columns=w>1.5?4:3
  const pitch=(w-.045)/columns
  const d=depth-.126
  for(let j=0;j<rows;j++){
    const step=(top-base)/rows
    const y=base+.068+j*step
    shelf(b,y)
    for(let i=0;i<columns;i++){
      const id=start+3*j+i*7
      const X=x+(i-(columns-1)*.5)*pitch
      const body=(id%3===1?b.coat:id%3===2?belt:b.stain),size=pitch-.046
      box(soot,X,y+.049,d*.5,size,.098,d+.003)
      if(id%7===4)continue
      const h=step*.614
      pan(body,X,y+.082+h*.5,d*.5,size-.03,h,d-.034,.033)
      if(!lod)continue
      pan(seal,X,y+.061+h*.812,d-.013,size-.111,.066,.022,.018)
      box(id%3===1?live:id%3===2?idle:zinc,X,y+.04,d,.095,.017,.019)
      if(fine){
        box(paper,X,y+.157,d-.012,.162,.049,.018)
        for(let k=-2;k<=2;k++)box(soot,X+k*.019,y+.156,d-.003,.012,.036,.012)
      }
    }
  }
}

export function recoil(b:Bay){
  const {x,w,base,at,t,box,view,lod,fine}=b
  for(let j=0;j<2;j++){
    const y=base+.58+j*.991,r=j?.39:.476
    const center=at(x,y,0)
    const n=fine?24:lod?14:10
    box(soot,x,y,.048,w-.061,.179,.157)
    t.band(zinc,center,.084,.264,.13,0,0,n,view)
    t.band(b.trim,center,.218,.259,r,r*.701,0,n,view)
    t.band(rubber,center,.126,.247,r*.919,.117,0,n,view)
    if(!lod)continue
    t.band(edge,center,.239,.282,.084,0,0,n,view)
    const loops=fine?4:2
    for(let k=0;k<loops;k++){
      const d=r*.666-.043*k
      t.band(k?seal:copper,center,.239,.268-.004*k,d,d-.03,0,n,view)
    }
    const X=x+r*.844
    t.pipe(rubber,at(X,y,.174),at(X+.04,y-.442,.173),.027,8)
    t.pipe(belt,at(X+.039,y-.436,.175),at(X+.04,y-.519,.173),.044,8)
  }
}
