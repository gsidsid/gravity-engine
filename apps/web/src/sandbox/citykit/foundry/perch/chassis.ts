import type { PortTheme } from '../../../berths/reserve'
import { type Axes, type Coating, type Shell, type V, Y, Z, add, along, sub } from '../../../vessel/geometry'
import { formedTube, metal } from '../../../port/metalwork'
import {
  alloy, bezier, carbon, forge, front, seal, shade, sides, socketHead, steel, strand, tau, vertical,
} from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import { stamp } from '../../civic/joinery.ts'
import { middle, onSeat } from './seat.ts'

const phosphate = metal.satin(0x484e50)
const boot = metal.elastic(0x232426)
const brass = metal.turned(0x9a8056)
const black = metal.enamel(0x1e2a2b)
export const coating = (theme:PortTheme) => theme==='ice' ? metal.ceramic(0x858d8b) : metal.enamel(0x313e3c)

/** Flush pilot and a nested floor flange. The clamping load goes down
 * through six bolts, outside the elastomer isolation pad and flex seal. */
function pedestal(g:Shell, theme:PortTheme, fine:boolean) {
  const n=fine?48:12,base:V=[-.114,0,.01]
  const top=coating(theme), stone=phosphate
  g.turn(seal,base,[[0,0],[0,.269],[.003,.273],[.013,.273],[.016,.254],[.016,0]],n,vertical)
  g.turn(stone,base,[
    [.012,0],[.012,.253],[.017,.275],[.027,.274],[.038,.25],[.04,.208],[.043,.202],
    [.059,.189],[.062,.172],[.062,0],
  ],n,vertical)
  g.turn(top,base,[
    [.056,0],[.056,.178],[.065,.174],[.069,.152],[.082,.139],
    [.115,.121],[.133,.118],[.139,.111],[.139,0],
  ],n,vertical)
  g.turn(steel,base,[[.084,.136],[.087,.138],[.093,.136],[.094,.128]],n,vertical)
  if(fine){
    g.band(boot,base,.019,.022,.2752,.267,0,n,vertical)
    g.band(alloy,base,.054,.057,.196,.189,0,n,vertical)
    g.band(seal,base,.111,.123,.123,.111,.002,n,vertical)
    for(let k=0;k<6;k++){
      const a=tau*(k+.5)/6,x=Math.cos(a),z=Math.sin(a)
      const p:V=[base[0]+x*.225,.039,base[2]+z*.225]
      g.band(seal,p,-.002,.002,.019,0,.0009,18,vertical)
      socketHead(g,add(p,[0,.002,0]),Y,.012,steel)
      // Index punches for the six expansion anchors.
      g.beam(alloy,add(p,[.019*x,-.0006,.019*z]),add(p,[.026*x,-.0013,.026*z]),.0013,.003)
    }
  }
}

// The front and rear yokes attach to different rungs. Undercuts in the
// forging leave a real, daylight-visible gap at the rear of each branch.
function spring(g:Shell, stock:Coating, x:number, dir:number, fine:boolean) {
  const p:V=[x,.337,-.049]
  const link:V=onSeat(7.95,dir*.176,-.052)
  const crown:V=onSeat(4.43,dir*.176,-.049)
  const form=(a:V,b:V,t:number)=>{
    const span=Math.hypot(...sub(a,b))
    forge(g,stock,a,along(a,b),[
      [0,.016,.028],[.1*span,.022,.027],[.58*span,.013*t,.024],[.91*span,.019,.021],[span,.016,.018],
    ],fine?16:6,(j,k)=>k===4&&j<4?shade(stock,1.11):stock)
  }
  form(p,link,.92)
  form(p,crown,1.21)
  const collar=fine?20:8
  const axis:Axes = [[dir,0,0],Y,[0,0,dir]]
  g.band(carbon,p,-.036,.044,.054,0,.005,collar,axis)
  g.band(steel,p,.037,.049,.046,0,.002,collar,axis)
  if(!fine)return
  g.band(brass,p,.047,.051,.032,.025,.001,collar,axis)
  g.band(seal,p,.048,.053,.022,0,.002,collar,axis)
  socketHead(g, add(p,[.053*dir,0,0]),[dir,0,0],.014)
  for(const q of [link,crown]){
    g.pipe(phosphate,add(q,[-.032,0,0]),add(q,[.032,0,0]),.023,14)
    socketHead(g,add(q,[dir*.032,0,0]),[dir,0,0],.009)
  }
  strand(g,alloy,bezier(add(p,[dir*.025,.02,.002]),add(p,[dir*.031,.033,.046]),
    add(crown,[dir*.019,-.009,-.066]),add(crown,[dir*.017,0,0]),14),.0039,7)
}

export function underframe(g:Shell,theme:PortTheme,fine:boolean) {
  pedestal(g,theme,fine)
  const stock=coating(theme),n=fine?28:8
  // Cast, tapered pedestal: the two narrow waist stations are raked back
  // to keep the floor clear. A front port covers the buried cable gland.
  forge(g,stock,[middle,0,0],vertical,[
    [.119,.083,.075,0,-.006,2.25],[.142,.089,.073,0,.003,2.36],
    [.161,.069,.07,0,.014,2.54],[.239,.055,.059,0,.055,3.12],
    [.295,.074,.056,0,.066,3.11],[.325,.094,.062,0,.057,2.68],
    [.351,.099,.055,0,.053,2.31],[.359,.086,.041,0,.049,2.06],
  ],n,(j,k)=>shade(stock,.955+.045*Math.cos(k*.69)+.023*j))
  const hub:V=[middle,.337,-.049]
  g.band(steel,hub,-.152,.152,.041,0,.002,n)
  for (const s of sides){
    spring(g,stock,middle+s*.143,s,fine)
    if(!fine) continue
    const axis:Axes=[[s,0,0],Y,[0,0,s]]
    g.band(seal,hub,.091,.11,.047,0,.003,24,axis)
    g.band(alloy,hub,.098,.106,.049,.043,.0009,24,axis)
  }
  const detail:V=[middle,.21,.026]
  g.pipe(boot,add(detail,[0,0,-.015]),add(detail,[0,0,.024]),.037,n,.032)
  g.band(steel,detail,.022,.033,.028,0,.003,n,front)
  if(fine){
    g.band(black,detail,.03,.0338,.021,0,.001,24,front)
    socketHead(g,add(detail,[0,0,.0338]),Z,.013,steel)
    // The braided charging feed leaves the shroud via a locked elbow.
    const start:V=[middle+.067,.156,-.025],stop:V=[.209,.352,-.162]
    strand(g,metal.cord(0x242628),bezier(start,[.107,.181,-.083],[.196,.246,-.196],stop,26),.0084,10)
    g.pipe(brass,add(start,[-.024,0,0]),add(start,[.016,0,0]),.016,12)
    g.pipe(seal,add(start,[.011,0,0]),add(start,[.032,.009,-.009]),.013,10,.011)
  }
}

export function back(g:Shell, theme:PortTheme,fine:boolean){
  // In cold districts a formed shroud keeps snow off the two heating
  // manifolds. Alpine has an open sling for drying belongings.
  for(const s of sides) {
    const u=s*.174
    if(theme==='ice'){
      const side=middle+s*.299
      const hood:V=[side,0,0]
      const color=metal.ceramic(0xadbbb9)
      const n=fine?24:8
      forge(g,color,hood,vertical,[
        [.808,.019,.066,-s*.03,.244,2.8],[.851,.024,.106,.003*s,.217],
        [1.04,.036,.155,.037*s,.178],[1.119,.03,.151,.031*s,.193],
        [1.169,.024,.134,.015*s,.217],[1.192,.016,.096,0,.245],
      ],n)
      forge(g,seal,[side-s*.03,0,0],vertical,[
        [.871,.011,.081,.006*s,.207],[.962,.022,.108,.022*s,.176],
        [1.068,.026,.119,.025*s,.159],[1.14,.016,.081,.011*s,.198],
      ],n)
      const backEdge:V=onSeat(14.41,u,-.052)
      const shroud:V=[side+s*.011,1.044,-.292]
      g.beam(phosphate,backEdge,shroud,.047,.038)
      if(fine){
        const p:V=[side+s*.071,1.042,-.231]
        for(let i=0;i<6;i++){
          const z=-.072-i*.024
          g.beam(steel,[p[0]-s*.009,1.012,z-.023],[p[0]-s*.003,1.073,z],.006,.012)
        }
        for(const t of [-1,1]){
          const q:V=[side+s*.064,1.061,-.192+.099*t]
          socketHead(g,q,[s,0,0],.008)
        }
        const trace=Array.from({length:24},(_,i)=>onSeat(9.82+i/23*6.71,u+.035*s,-.052))
        strand(g,metal.cord(0x7a5939),trace,.007,8)
      }
    }else if(fine){
      // A removable wool sling beneath the upper rail for a folded jacket.
      const anchor=onSeat(14.9,u,-.045)
      g.pipe(steel,add(anchor,[-.012,0,0]),add(anchor,[.012,0,0]),.031,14)
      g.box(metal.grit(0x463d35),add(anchor,[0,-.041,-.023]),[.029,.101,.021],.004)
      g.pipe(brass,[anchor[0],anchor[1],anchor[2]-.033],[anchor[0],anchor[1],anchor[2]-.025],.01,12)
    }
  }
  if(theme==='alpine')retainer(g,fine)
  if(theme==='alpine'&&fine){
    const a=onSeat(14.9,-.174,-.071),b=onSeat(14.9,.174,-.071)
    const cable=bezier(a,add(a,[.061,-.13,-.033]),add(b,[-.057,-.122,-.032]),b,24)
    strand(g,metal.cord(0x3e423e),cable,.008,9)
    for(const s of sides){
      const pivot=onSeat(6.09,s*.204,-.057)
      formedTube(g,brass,[pivot,[middle+s*.196,.347,.076],[middle+s*.147,.347,.02]],.005,.019,8)
    }
  }
}

// A field repair on just two of the staves. The squared saddle bears on
// the end grain. Two tongues on the back displace the worn original clip.
function retainer(g:Shell,fine:boolean){
  const x=middle-.192
  const center:V=[x,1.146,-.313]
  g.loft(black,[
    [-.033,.088,.033,.003],[.011,.097,.039,.004],[.028,.097,.04,.003],
  ],center,vertical)
  g.box(phosphate,[x,1.142,-.273],[.181,.047,.013],.003)
  g.box(phosphate,[x,1.092,-.347],[.157,.147,.027],.005)
  g.beam(black,[x,1.091,-.347],onSeat(15,-.174,-.049),.043,.046)
  if(!fine)return
  const m=metal.grit(0xb9ad92),back:V=[0,0,-1]
  stamp(g,'F31',[x-.024,1.143,-.2665],.022,m,[1,0,0],Y,.0006)
  for(const s of sides){
    socketHead(g,[x+s*.076,1.142,-.2665],Z,.006)
    for(const t of sides)socketHead(g,[x+s*.059,1.092+t*.053,-.3605],back,.007)
    weep(g,[x+s*.059,1.137,-.3605],[.002,-.07,0],back,.013,59+s)
  }
  weld(g,[x-.06,1.158,-.3605],[x+.038,1.158,-.3605],back,.0024)
  scuff(g,[x+.022,1.137,-.2665],[x+.059,1.16,-.2665],Z,.0019)
}
