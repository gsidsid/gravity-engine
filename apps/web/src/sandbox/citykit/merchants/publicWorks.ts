import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { Z,type Coating,type V } from '../../vessel/geometry'
import { metal,formedTube } from '../../port/metalwork'
import { inscription } from '../letterpress/cast'
import { datum } from './paint'
import { device } from './marks'

const pipe=metal.turned(0x9eacad),bronze=metal.turned(0xa37a41),belt=metal.elastic(0x182123)
const frost=metal.ceramic(0xbec9c4),tank=metal.enamel(0x194256),sea=metal.satin(0x305259)
const lead=metal.carbon(0x213239),tile=metal.ceramic(0xd4cba7),leather=metal.cord(0x592e23)
const ink=metal.satin(0x243433),stove=metal.grit(0x964c24),clay=metal.grit(0xcb9856)
const olive=metal.grit(0x49432c),cool=metal.optic(0x84c8db),warm=metal.optic(0xe8bc71)
const mint=metal.optic(0x7cdfb7)
const hands=[-1,1]

// Public services carry municipal markings only. Water is identified
// solely by a cap bearing an enamel drop over two broken water lines.
// The archive also serves a return machine. Retain the district word.
export function civicMark(g:Works,theme:PortTheme,kind:'drop'|'folio'|'archive',center:V,
                          size:number,face:Coating,key:Coating,lod:number){
  if(kind==='archive'){
    inscription(g,'ARCHIVE',center,1.922,size,face,true,true,0,theme)
    return
  }
  device(g.g,kind==='drop'?'water':'page',datum(center,Z),Z,0,size,face,key,.035,lod>0)
}

function frame(g:Works,theme:PortTheme,lod:number,c:V){
  const t=g.g,at=datum(c,Z),fine=lod===2
  const box=(p:Coating,x:number,y:number,z:number,w:number,h:number,d:number)=>
    t.box(p,at(x,y,z),[w,h,d])
  const pin=(u:number,v:number,d:number,r=.012)=>{
    if(!fine)return
    t.pipe(pipe,at(u,v,d-.007),at(u,v,d+.006),r,9)
    t.pipe(belt,at(u,v,d+.004),at(u,v,d+.008),r*.44,6)
  }
  const oval=(a:Coating,u:number,v:number,d0:number,d1:number,r:number)=>
    t.pipe(a,at(u,v,d0),at(u,v,d1),r,fine?32:lod?22:12)
  const snow=theme==='ice',dry=theme==='badlands'
  return {at,t,fine,snow,dry,pin,box,oval}
}

// The brackets return directly into the inclined archive gutter at
// z=1.041, y=3.218. The reader and the second reel intake stay clear.
export function archiveEave(g:Works,theme:PortTheme,lod:number){
  const {at,box,snow,dry,pin,oval,t}=frame(g,theme,lod,[-1.13,3.059,1.151])
  for(const s of hands){
    const x=s*1.09
    box(pipe,x,.153,-.096,.097,.113,.173)
    box(lead,x,.094,-.043,.116,.221,.121)
    pin(x,.168,.018,.013)
  }
  if(snow){
    // A pale film cartridge and a separate rotary index wheel.
    box(frost,.034,.029,-.024,2.518,.194,.084)
    box(lead,.236,.016,.024,2.091,.373,.097)
    box(frost,.247,.029,.074,2.061,.351,.052)
    for(const s of hands)box(sea,.227,.015+s*.192,.044,1.839,.038,.082)
    oval(pipe,-1.11,0,-.021,.047,.313)
    oval(tank,-1.11,0,.033,.081,.28)
    civicMark(g,theme,'folio',at(-1.11,0,.109),.389,cool,sea,lod)
    civicMark(g,theme,'archive',at(.235,.034,.117),.264,ink,tank,lod)
    if(lod)for(let j=0;j<12;j++){
      const c=j*Math.PI/6
      oval(j%3===0?frost:belt,-1.11+.248*Math.sin(c),.248*Math.cos(c),.076,.086,.013)
    }
  }else if(dry){
    // A patched bookmark strap hangs below a reclaimed blue-black case.
    box(olive,0,.136,-.023,2.719,.117,.111)
    box(clay,-.308,-.035,.013,2.137,.39,.074)
    box(ink,-.323,-.027,.055,2.04,.33,.046)
    for(const s of hands)box(bronze,-.304+s*1.029,-.014,.039,.046,.433,.058)
    civicMark(g,theme,'archive',at(-.331,-.024,.093),.235,warm,leather,lod)
    box(leather,1.027,-.061,.018,.561,.661,.096)
    box(stove,1.027,-.049,.076,.512,.572,.043)
    civicMark(g,theme,'folio',at(1.027,-.07,.116),.404,tile,leather,lod)
    t.pipe(bronze,at(.671,.219,.026),at(1.382,.219,.026),.039,lod?12:8)
    for(const s of hands){
      box(clay,1.027+s*.145,-.356,.057,.188,.092,.052)
      pin(1.027+s*.171,.199,.098)
    }
  }else{
    // A brass book spine clamped to the timber brow. The undercut
    // lettering rail is interrupted by independent blackened end stops.
    box(bronze,.081,.116,-.034,2.963,.122,.097)
    box(lead,.265,-.039,.008,2.179,.338,.108)
    box(leather,.247,-.02,.06,2.066,.292,.052)
    for(const side of hands){
      box(bronze,.251,side*.159-.039,.054,2.142,.042,.068)
      box(pipe,.277+side*1.047,-.031,.069,.039,.273,.071)
    }
    civicMark(g,theme,'archive',at(.252,-.023,.112),.22,warm,leather,lod)
    for(let i=0;i<3;i++){
      const u=-1.366+i*.111
      box(i===1?tile:olive,u,.012,.019,.108,.471-i*.061,.103)
    }
    box(sea,-1.113,.024,.061,.468,.418,.043)
    civicMark(g,theme,'folio',at(-1.113,.029,.099),.379,tile,ink,lod)
    for(const s of hands)pin(-1.114+s*.18,-.133,.0825)
  }
}

// The face of the still is supplied from the post side of the roof
// tray. Keep the solid and both clamp feet inside the 1.51 m drip edge.
// In the desert a real spent filter housing hangs beside a cloth seal.
export function waterEave(g:Works,theme:PortTheme,lod:number){
  const {at,t,box,pin,oval,snow,dry}=frame(g,theme,lod,[.712,3.497,1.354])
  const n=lod===2?16:lod?12:7
  for(const s of hands){
    const x=s*.934
    box(sea,x,-.089,-.066,.138,.101,.182)
    box(pipe,x,-.062,.022,.147,.152,.063)
    pin(x+(snow?s*.048:0),-.041,.053,.014)
  }
  if(snow){
    // Sealed ceramic cartridge, heat recovery fins and frost bypass.
    box(lead,0,-.049,.004,2.166,.141,.077)
    for(let i=0;i<9;i++){
      const x=(i-4)*.217,h=.134+.057*(4-Math.abs(i-4))
      box(i===2?sea:frost,x,h*.5-.073,.024,.148,h,.074)
      box(pipe,x,h-.096,.054,.153,.032,.044)
    }
    box(tank,-.057,.057,.073,.724,.707,.059)
    for(const s of hands){
      box(frost,-.057+s*.303,.042,.099,.043,.629,.052)
      for(const a of hands)pin(-.057+s*.303,.035+a*.239,.125)
    }
    civicMark(g,theme,'drop',at(-.057,.048,.13),.56,cool,sea,lod)
    if(lod)t.pipe(bronze,at(-.88,-.055,.077),at(.891,-.055,.077),.021,n)
  }else if(dry){
    box(olive,0,-.062,-.021,2.183,.129,.102)
    box(steel,.243,.111,.018,1.341,.271,.086)
    for(let i=0;i<5;i++){
      const u=-.217+.218*i
      const lower=i===2?-.213:-.09
      t.pipe(i===2?clay:bronze,at(u,lower,.068),at(u,.347,.068),.079,n)
      t.pipe(lead,at(u,.268,.068),at(u,.309,.068),.085,n)
    }
    box(stove,-.721,.012,.029,.593,.718,.085)
    box(leather,-.724,-.004,.066,.537,.623,.056)
    t.pipe(bronze,at(-1.075,.311,.053),at(-.378,.311,.053),.044,n)
    if(lod)for(const s of hands){
      box(clay,-.723+s*.232,.014,.097,.026,.43,.031)
      pin(-.723+s*.212,-.256,.094)
    }
    civicMark(g,theme,'drop',at(-.724,-.028,.116),.464,mint,leather,lod)
    box(belt,.943,.038,.034,.157,.197,.113)
    box(clay,.947,.093,.091,.106,.036,.043)
  }else{
    // Separate green pressure-gauge surround and exposed return bends.
    t.pipe(ink,at(-1.136,-.08,.004),at(1.074,-.08,.004),.063,n)
    formedTube(t,bronze,[at(-.936,-.088,.032),at(-.936,.186,.032),
      at(.926,.186,.032),at(.926,-.09,.032)],.04,.084,n)
    oval(pipe,0,.041,-.093,.048,.409)
    oval(sea,0,.041,.034,.081,.387)
    oval(ink,0,.041,.059,.097,.331)
    civicMark(g,theme,'drop',at(0,.035,.123),.53,mint,ink,lod)
    for(const s of hands){
      box(tank,s*.683,.033,.036,.238,.212,.104)
      for(let j=0;j<3;j++)
        box(j===1?mint:pipe,s*.685,j*.055-.027,.083,.201-j*.038,.019,.046)
      for(const a of hands)pin(s*.257,.041+a*.249,.081)
    }
  }
}
const steel=metal.satin(0x584435)
