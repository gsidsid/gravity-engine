// The same threshold height is shared by the passenger galleries. Their
// structure differs. Cable-suspended alpine baffles, a sealed frost shelter
// and the deep external sun shelf of a copper-country interchange.
import type {PortTheme} from '../../berths/reserve'
import {type Works,tile} from '../../port/kit'
import {metal,milled,formedTube} from '../../port/metalwork'
import {legend,label} from '../../port/legends'
import type {V} from '../../vessel/geometry'
import {limbs,core,windows,web,skin,warm,cool,zinc,seam,brass,loom,obstruction} from '../section'
import {chart} from './survey'

const left:V=[-1,0,0]
const glass=metal.glass(0x213439)
const lobby=1.14
function stairs(g:Works,theme:PortTheme,close:boolean){
 const {dark,accent}=skin[theme]
 const [x]=chart[theme].stairs
 const t=g.g
 const start=37.553,d=.331,r=lobby/7
 for(let i=0;i<7;i++){
   const z=start+i*d,y=(i+1)*r
   t.box(loom,[x,y*.5,z+d*.5],[6.92,y,d])
   if(close){
     t.box(zinc,[x,y-.031,z-.012],[6.877,.06,.034])
     t.box(warm,[x,y-.077,z-.006],[5.53,.017,.014])
   }
 }
 const top=start+7*d
 t.box(dark,[x,lobby/2,(top+41)/2],[6.92,lobby,41-top])
 for(const s of limbs){
   const a=x+s*3.43
   web(g,accent,a,.291,[[0,37.54],[.304,37.54],[1.369,top],[lobby+.229,41],[0,41]])
   const rail:V[]=[[a,.288,37.81],[a,1.113,37.81],[a,2.167,top],[a,2.167,40.887],[a,1.34,40.887]]
   formedTube(t,zinc,rail,.059,.138,close?11:4)
   if(close){
     t.pipe(zinc,[a,1.33,top],[a,2.139,top],.04,10)
     t.beam(zinc,[a,.77,37.81],[a,1.801,top],.042,.063)
     t.beam(zinc,[a,1.801,top],[a,1.801,40.887],.042,.063)
   }
 }
}

function gallery(g:Works,theme:PortTheme,close:boolean){
 const [x,z,w,d,,top]=chart[theme].hall
 const [door]=chart[theme].stairs
 const {white,accent,dark}=skin[theme]
 const t=g.g
 const ice=theme==='ice',dry=theme==='badlands'
 core(g,x,z,[
   [0,w-.58,d-.28,2.9,loom],
   [.934,w-.37,d-.123,2.814,dark],
   [lobby,w-.368,d,2.598,zinc],
   [lobby+.22,w-1.661,d-1.13,1.84,seam],
   [5.07,w-1.661,d-1.13,1.84,windows(tile.glazing,tile.transit,tile.ribbon)],
   [5.348,w,d,3.496,loom],
   [5.939,w,d,3.496,ice?accent:white],
   [6.34,w-.701,d-.647,3.626,dark]
 ])
 // Bridge the reveal with a flat sill flush to the final tread.
 t.box(zinc,[door,lobby-.102,41.608],[6.46,.204,1.216])
 t.box(loom,[door,3.084,41.971],[6.388,3.888,.336])
 for(const s of limbs){
    const a=door+s*1.048
    t.box(glass,[a,2.716,41.784],[2.032,3.12,.058])
    t.box(zinc,[door+s*2.238,2.813,41.661],[.173,3.331,.292])
    t.box(ice?warm:cool,[door+s*2.353,2.954,41.673],[.068,2.607,.226])
    web(g,white,door+s*2.914,.597,[[lobby,41.399],[lobby,42.54],[5.329,42.54],[5.329,41.022],[3.689,41.022]])
    if(close){
      for(const v of limbs)t.box(zinc,[a+v*.976,2.688,41.734],[.072,3.012,.038])
      t.box(accent,[a,2.401,41.751],[2.034,.138,.015])
      t.box(zinc,[a,1.32,41.747],[2.034,.291,.03])
      milled(t,dark,[door+s*2.582,2.541,41.513],.283,.613,.233,.062,.017)
      t.box(cool,[door+s*2.582,2.641,41.389],[.15,.139,.021])
    }
 }
 t.box(loom,[door,4.766,41.538],[4.915,.954,.768])
 legend(t,ice?label.door:label.transit,[door,4.759,41.146],3.69,.875,.84,left)
 t.box(warm,[door,4.27,41.413],[3.8,.064,.283])
 g.lamp([door,4.228,41.179],0xffda95,2.47,-1)
 if(ice){
   // A high snow shoulder wraps the pressure drum, except for the
   // recessed light baffle on the far side of the platform.
   core(g,x,z,[
     [6.211,w-1,d-1,2.54,dark],[7.877,w-2,d-1.38,3.18,white],
     [8.574,w-2.866,d-1.93,3.413,seam],[9.989,w-2.866,d-1.93,3.413,windows(tile.ribbon)],
     [10.119,w-2,d-1,3.661,loom],[11.937,w-2,d-1,3.661,white],
     [13.827,w-4.579,d-3.83,3.06,white],[14.352,w-5.742,d-4.8,2.73,dark]
   ])
   for(const s of limbs)web(g,accent,x+s*13,2.956,[[6.012,41.132],[6.012,58.888],[11.529,58.888],[top,53.221],[top,46.611],[11.529,41.132]])
 }else if(dry){
   // The second waiting room is on the east half. Its blade shades
   // the transfer platform without crossing the landing boundary.
   core(g,x+6,z,[
     [6.16,17.22,7.71,2.144,loom],[7.497,15.614,6.372,2.076,accent],
     [10.629,15.614,6.372,2.076,windows(tile.offices,tile.glazing,tile.equipment)],
     [10.791,18.942,8.967,3.211,loom],[11.563,18.942,8.967,3.211,accent],
     [12.341,16.152,7.212,2.441,white]
   ])
   web(g,dark,x+11,11,[[12.017,46.31],[top,48.33],[top,54.19],[12.017,54.51]])
   for(const p of [-15,-8.5,9.5,16])web(g,accent,x+p,.843,[[.51,41.086],[.51,42.773],[5.921,42.773],[5.921,41.567]])
 }else{
   // A tapered band of clerestory glazing beneath two rising eaves.
   core(g,x,z,[
    [6.119,w-3.467,d-2.24,3.321,dark],[6.799,w-4.692,d-2.88,3.012,white],
    [9.736,w-4.692,d-2.88,3.012,windows(tile.glazing,tile.glazing,tile.offices)],
    [9.98,w-1.873,d-.572,4.448,dark],[10.688,w-1.662,d-.513,4.618,white]
   ])
   for(const s of limbs){
     web(g,white,x+s*9.547,15.93,[[10.377,41.108],[top,54.688],[11.207,56.921],[10.377,56.921]])
     for(const u of [5,13])t.pipe(zinc,[x+s*u,6.225,41.624],[x+s*u,10.473,44.056],.094,close?9:3)
   }
 }
 if(close){
   for(const s of limbs){
     const k=x+s*(w-4.322)
     t.box(loom,[k,3.141,41.798],[1.132,4.211,.78])
     for(const u of [-.297,.192])t.pipe(zinc,[k+u,1.099,41.342],[k+u,5.307,41.342],.098,11)
     for(let j=0;j<4;j++)t.box(dark,[k,1.407+j*1.16,41.289],[.832,.103,.261],.026)
     const outer=k-s*.632,inner=door+s*3.22
     const width=Math.abs(outer-inner),mid=(outer+inner)*.5
     const n=Math.ceil(width/2.767)
     for(let j=0;j<n;j++)t.box(zinc,[inner+(outer-inner)*(j+.5)/n,3.237,42.017],[.093,3.836,.222])
     t.box(zinc,[mid,1.521,41.964],[width,.133,.444])
     t.box(loom,[mid,4.974,41.601],[width,.197,.294])
     t.box(warm,[mid,4.915,41.427],[width-.12,.054,.086])
     t.box(accent,[mid,5.66,41.012],[width-.268,.139,.024])
   }
 }
 stairs(g,theme,close)
}

function watch(g:Works,theme:PortTheme,close:boolean){
 const [x,z,w,d,,top]=chart[theme].tower
 const {white,dark,accent}=skin[theme]
 const dry=theme==='badlands',ice=theme==='ice'
 const roof=top-(ice?4:5.1),y=roof-4.9
 core(g,x,z,[
  [0,w-1,d-1,1.906,loom],[1.689,w-.859,d-.81,2.56,dark],
  [y-2.26,w-2.74,d-2.814,1.533,ice?white:accent],
  [y,w-.54,d-.63,2.49,loom],[y+.572,w,d,2.816,white],
  [y+.931,w-1.338,d-1.493,1.981,dark],
  [roof-1.216,w-1.338,d-1.493,1.981,windows(tile.glazing,tile.glazing)],
  [roof-.956,w,d,2.989,seam],[roof-.351,w,d,2.989,dry?accent:white],
  [roof,w-1.374,d-1.383,1.78,dark]
 ])
 obstruction(g,x+1.522,z+1.654,top,top-roof,close)
 if(close){
   for(const s of limbs){
     g.g.pipe(zinc,[x+s*(w-2.898),y+.628,z-d+.941],[x+s*(w-2.898),roof-.862,z-d+.968],.122,10)
     g.g.box(ice?warm:cool,[x+s*(w-1.709),y+.28,z-d+.332],[.861,.147,.118])
     g.g.pipe(brass,[x+s*1.982,.041,z-d+.771],[x+s*1.982,y+.047,z-d+.771],.147,11)
   }
   const v=z-d+.701
   for(let h=.484;h<y;h+=1.522)g.g.box(loom,[x,h,v+.822],[4.522,.117,1.798],.05)
 }
}

// Local frame of the replenishment alcove. The positive Z side is
// always the one facing the incoming vehicle and the edge of the pad.
function rack(g:Works,theme:PortTheme,close:boolean){
 const t=g.g,{dark,white,accent}=skin[theme]
 const ice=theme==='ice'
 web(g,dark,0,15.296,[[.021,-4.612],[.021,-2.793],[3.571,-2.161],[3.571,-4.612]])
 web(g,white,0,16.6,[[3.51,-4.994],[4.814,-3.537],[4.598,2.918],[4.081,3.414],[3.51,1.474]])
 for(const s of limbs){
   web(g,accent,s*7.523,.663,[[.018,-3.342],[.018,-1.724],[3.551,1.784],[4.226,-3.342]])
   t.box(ice?warm:cool,[s*3.407,3.568,.029],[5.213,.149,.321])
 }
 if(!close)return
 milled(t,loom,[0,3.829,2.116],3.58,.622,.32,.097,.035)
 legend(t,label.baggage,[0,3.789,2.285],2.337,.56,.38)
 for(const s of limbs){
   formedTube(t,brass,[[s*5.913,.055,-2.454],[s*5.913,3.128,-2.454],[s*3.322,3.128,-2.454],[s*3.322,.055,-2.454]],.168,.34,10)
   for(const h of [.37,1.729,2.87])t.box(zinc,[s*5.906,h,-2.393],[.558,.119,.514],.041)
   for(let i=0;i<4;i++)t.box(zinc,[s*(.782+i*.487),1.713,-2.356],[.238,2.421,.21],.044)
   t.box(dark,[s*7.43,.114,1.086],[.693,.228,2.438],.087)
   t.pipe(white,[s*7.43,.147,1.942],[s*7.43,1.084,1.942],.134,10)
   t.pipe(accent,[s*7.43,.973,1.942],[s*7.43,1.107,1.942],.141,10)
   g.lamp([s*3.407,3.426,.094],0xfcd699,1.376,-1)
 }
}
export function buildings(g:Works,theme:PortTheme,close:boolean){
 gallery(g,theme,close)
 watch(g,theme,close)
}
export {rack}
