import { core } from '../../headhouses/section'
import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { deck, offset, plate, rail, rect, skin, type Point } from '../transfer/folds.ts'
import { both, edge, iron, nickel, seal, type Drawing } from './stock.ts'

export const level=.108, dais=.93
export function layout(d:Drawing) {
  const {pg,arc}=d
  return {
    x: pg?21.46:26.63, z: pg?25.7:21.46, corner:pg?2.9:arc?3.6:4.25,
    bay:pg?38:arc?57:66, instrumentZ:pg?1:9, loungeZ:arc?19:12,
    post:pg?27:arc?35.72:39, postR:arc?1.52:pg?1.18:1.64,
  }
}

// Each pavement has a continuous black subfloor, 84 mm below the finish.
// Recesses are the space between separate panels. Shoes and furniture
// bear on full slabs at exactly +108 mm, including at the silhouette LOD.
function floor(d:Drawing) {
  const {g,h,pg,arc,ice,sand,fine}=d
  const f=deck(g), y=h.floor
  const bed=y+.024, top=y+level
  const field=metal.satin(pg?0x374849:arc?0x43404b:0x4e463b)
  const deckSkin=metal.enamel(pg?0x21373b:arc?0x292937:0x38332c)
  const pale=metal.ceramic(pg?0x89978e:arc?0xa59f9c:0xb09c7a)
  const shade=metal.carbon(pg?0x222d30:arc?0x252630:0x2d2b29)
  const runner=ice?metal.grit(0x686f76):sand?metal.grit(0x715c4c):metal.grit(0x5d625d)
  const glow=metal.optic(pg?0x6bbbb0:arc?0xb1addf:0xe6a44e)
  const warm=metal.optic(pg?0xefdaa8:arc?0xf7e4ce:0xf3deb4)
  function patch(x0:number,x1:number,z0:number,z1:number,stock:Coating,k=0,gap=.078) {
    const a=Math.min(x0,x1)+gap, b=Math.max(x0,x1)-gap
    const c=Math.min(z0,z1)+gap, e=Math.max(z0,z1)-gap
    if (a>=b||c>=e) return
    plate(f,rect(a,b,-e,-c,k),bed-.007,top,stock,shade,fine?.037:0,edge)
  }
  // Shallow sill lights and conductor beds. Coordinates in the plan
  // are ordinary shop coordinates, with +Z at the outward curtain.
  function thread(points:Point[],w:number,m:Coating,height=level+.032,start=bed-.003) {
    rail(f,points.map(([x,z]):Point=>[x,-z]),w,start,y+height,m,seal)
  }
  function channel(points:Point[],w:number,m:Coating) {
    thread(points,w,shade,level+.019)
    // Stop the lens short of its pan. Their vertical returns must not
    // occupy the same end plane, even at the two dark stop ends.
    const lens=points.slice()
    for(const i of [0,lens.length-1]){
      const [x,z]=lens[i],[a,b]=lens[i?i-1:1]
      const k=.256*w/Math.hypot(a-x,b-z)
      lens[i]=[x+k*(a-x),z+k*(b-z)]
    }
    thread(lens,w*.42,m,level+.054,y+level+.012)
  }
  return {d,f,y,bed,top,field,deckSkin,pale,shade,runner,glow,warm,patch,thread,channel}
}
type Floor=ReturnType<typeof floor>

// Underfloor return air at the long glazed sides. Rear grilles lie
// parallel to the entrance. The row of flush service covers at the
// front catches alternate reflections from the city and the stage.
function curtain(p:Floor) {
  const {d,patch,thread,runner,field,shade,glow}=p
  const {h,pg,arc,mid,fine}=d
  const n=pg?10:arc?12:14, half=h.x-h.cut-1.45
  for (const s of both) {
    const z=s*(h.z-1.946)
    for(let i=0;i<n;i++) {
      const a=half*(2*i/n-1),b=a+2*half/n
      patch(a,b,z-.796,z+.796,i%3?runner:field,.132)
      if(!mid)continue
      const count=fine?4:2
      for (let k=0;k<count;k++){
        const v=z+(k-(count-1)/2)*(fine?.291:.614)
        thread([[a+.416,v],[b-.416,v]],fine?.125:.219,shade,level+.021)
      }
    }
    const r=h.x-1.79, end=h.z-h.cut-1.37
    patch(s*(r-.681),s*(r+.681),-end,end,field,.396)
    thread([[s*r,-end+.776],[s*r,end-.776]],.261,glow)
  }
}

// The two end bays sit across from each other but their working mats
// fit the actual cutaway and the consultation group independently.
function wing(p:Floor,s:number) {
  const {d,patch,thread,channel,field,deckSkin,pale,shade,runner,glow,warm}=p
  const {h,pg,arc,mid}=d
  const {bay,x,instrumentZ,loungeZ}=layout(d)
  const inner=x+2.38, outer=h.x-2.62, half=h.z-2.867
  const z=s<0?instrumentZ:loungeZ, depth=s<0?10.12:7.18
  const rear=z-depth,front=z+depth
  const left=bay-11.98,right=bay+11.98
  const q=(a:number,b:number,c:number,e:number,m:Coating,k=0)=>patch(a*s,b*s,c,e,m,k)
  q(left,right,rear,front,s<0?deckSkin:runner,1.74)
  // A framed threshold, with an open break at the operator's approach.
  for (const t of both) {
    const u=bay+t*11.55
    channel([[s*(u-4.2*t),front-.41],[s*(u-1.83*t),front-.41],
      [s*u,front-2.24],[s*u,rear+2.24],[s*(u-t*1.83),rear+.41],
      [s*(u-t*5.82),rear+.41]],.576,s<0?glow:warm)
  }

  // The inner and outer aisles keep the long spans clear of the mats.
  // Square bays are deliberately broad enough to read through the glass.
  const n=pg?4:arc?7:5
  for(let i=0;i<n;i++){
    const a=half*(i*2/n-1),b=a+2*half/n
    q(inner,left,a,b,i%2?field:deckSkin,.247)
    const cut=i===0||i===n-1?h.cut*.49:.263
    q(right,outer,a,b,i%2?runner:field,cut)
    if(mid&&i%2===0){
      const x=s*(outer-1.608)
      thread([[x,a+1.28],[x,b-1.28]],.253,d.rim)
    }
  }
  for (const a of [false,true]) {
    const lo=a?front:-half, hi=a?half:rear
    const rows=pg?2:arc?3:2, cols=pg?2:arc?4:3
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++){
      const stock=(j+i)%3===0?(a?field:runner):deckSkin
      q(left+(right-left)*i/cols,left+(right-left)*(i+1)/cols,
        lo+(hi-lo)*j/rows,lo+(hi-lo)*(j+1)/rows,stock,.185)
    }
  }
  if(pg) {
    // Pelagos. Dark slipways flanked by long strips of brushed nickel.
    // Offsets descend toward the article like parallel soundings.
    const a=s*(inner+.795)
    channel([[a,-18.3],[a,17.03],[a+s*3.4,20.43],[s*47.6,20.43]],.58,glow)
    const c=s*(right+2.11)
    thread([[c,-14],[c,19.37],[c-s*6.43,25.8],[s*34.33,25.8]],1.082,pale,level+.046)
    if (mid) for(let j=0;j<7;j++){
      const u=s*(34.91+2.15*j)
      thread([[u,25.71],[u,j%3?26.89:28.1]],.243,j===0?warm:nickel,level+.066)
    }
  } else if(arc) {
    // Long Arc. Two independent baseline references meet the index
    // bars on the centre island. The long calibrated edge is continuous.
    for (const q of both) {
      const height=q*31.27
      channel([[s*(inner+.343),height],[s*78.66,height],[s*84.63,height-q*5.97]],.747,q>0?glow:warm)
      thread([[s*43.42,height-q*1.487],[s*78.1,height-q*1.487]],.287,pale)
      for(let j=0;j<(mid?17:6);j++) {
        const x=s*(44.67+j*(mid?1.98:6.336))
        thread([[x,height+q*.51],[x,height+q*(j%4?1.59:q<0&&x*s>67?1.87:3.91)]],j%4?.174:.348,j%4?nickel:pale)
      }
    }
    channel([[s*38.2,-23.73],[s*38.2,18.24],[s*44.163,24.203]],.436,glow)
  } else {
    // SOLSTICE. An opening fan of broad ceramic baffles over bronze.
    // The central return stays dark, in the shadow of the occulting plate.
    for(const q of both)for(let i=0;i<3;i++){
      const a=33.327+5.491*i
      const r=q>0?Math.min(15.93,52.38-a):15.93
      thread([[s*a,q*6.55],[s*(a+r),q*(6.55+r)]],i===1?2.62:1.21,i===1?pale:d.rim)
    }
    channel([[s*40.728,-.933],[s*61.2,-21.405],[s*78.7,-21.405]],.647,glow)
    channel([[s*48.87,25.74],[s*85.555,25.74],[s*95.18,16.115]],.837,glow)
    if (mid) for(let i=0;i<12;i++){
      const a=s*(61.5+1.684*i)
      thread([[a,26.563],[a,28.13+(i%3?0:1.57)]],.451,i%3?d.rim:warm)
    }
  }
}
// Outside the octagonal dock there is a sunken air path. The bright
// line follows the slope down into it, interrupted by the intake grilles.
function apron(p:Floor){
  const {d,f,bed,top,patch,thread,channel,field,runner,shade,pale,deckSkin,glow,warm}=p
  const {pg,arc,h,mid}=d
  const {x,z,corner}=layout(d)
  const a=x+2.38,b=z+2.38,half=h.z-2.867
  const q=rect(-a+.073,a-.073,-b+.073,b-.073,corner+1.32)
  const rim=offset(q,.23,true),reveal=offset(q,1.364,true),returnLip=offset(q,1.595,true)
  skin(f,q,bed-.005,q,top-.019,shade)
  skin(f,q,top-.019,rim,top,edge)
  skin(f,rim,top,reveal,top,pg?field:arc?pale:d.rim,runner)
  skin(f,reveal,top,returnLip,bed+.018,seal)
  skin(f,returnLip,bed+.018,returnLip,bed-.005,seal)
  for(const s of both){
    const rows=pg?1:arc?3:2,cols=pg?5:arc?8:6
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const end=b+j*(half-b)/rows
      patch(a*(2*i/cols-1),a*(2*(i+1)/cols-1),end*s,(end+(half-b)/rows)*s,
        (i+j)%3===2?runner:(i+j)%2?field:deckSkin,.248)
    }
    if(arc){
      channel([[-a+.246,s*31.27],[a-.246,s*31.27]],.747,s<0?warm:glow)
      thread([[-a+.545,s*29.783],[a-.545,s*29.783]],.287,pale)
      const n=mid?13:6
      for(let i=-n;i<=n;i++){
        const r=i*25.74/n
        thread([[r,s*31.78],[r,s*(i%4?32.96:35.18)]],i%4?.174:.348,i?nickel:warm)
      }
      for(const k of both){
        channel([[k*1.026,s*44.1],[k*19.2,s*44.1],[k*25.63,s*37.67]],.539,glow)
      }
    }else if(pg){
      thread([[-20.8,s*30.083],[20.8,s*30.083]],.914,d.rim)
      for(const k of both){
        channel([[k*4.439,s*29.14],[k*15.53,s*29.14],[k*17.354,s*30.964],[k*21.42,s*30.964]],.516,warm)
      }
    }else{
      for(const k of both){
        thread([[k*7.6,s*25.137],[k*13.378,s*30.915],[k*23.89,s*30.915]],1.93,pale)
        channel([[k*2.1,s*25.94],[k*9.47,s*33.31],[k*26.15,s*33.31]],.782,glow)
      }
    }
    if(mid)for(const k of both)for(let i=0;i<8;i++){
      const u=k*(x-corner-1.6-i*.852)
      thread([[u,s*(z+1.157)],[u,s*(z+1.867)]],.21,shade,level+.023)
    }
  }
}

// Load tiles are sized from the real cradles. Four narrow Pelagos shoes
// take longitudinal rails, the offset Long Arc stabiliser takes a third
// transverse seat and SOLSTICE bears on two short central bolsters.
// Seams go around the feet. There is no flat polygon behind the joints.
function bedPlates(p:Floor) {
  const {d,f,y,deckSkin,runner,shade,field,pale,glow,warm}=p
  const {pg,arc,mid,fine}=d
  const a=pg?18.54:22.46, b=pg?21.3:17.5
  const fit=(x0:number,x1:number,z0:number,z1:number,m:Coating,k=.217)=>{
    const l=Math.min(x0,x1)+.066,r=Math.max(x0,x1)-.066
    const far=Math.min(z0,z1)+.066,near=Math.max(z0,z1)-.066
    plate(f,rect(l,r,-near,-far,k),y+.759,y+dais,m,shade,mid?.045:0,d.rim)
  }
  if(pg){
    // Wet and dry sections of the slip. Nickel caulking below narrow
    // rubber rub strips, then the lacquered inspection doors outboard.
    for(const s of both){
      fit(s*6.408,s*12.421,-13.42,10.613,shade,.781)
      for(const [low,high] of [[-b,-13.42],[10.613,b]]){
        fit(s*6.408,s*12.421,low,high,runner,.483)
      }
      fit(s*4.12,s*6.408,-b,b,d.rim)
      for(let i=0;i<5;i++){
        const z=b*(i*.4-1)
        fit(s*12.421,s*a,z,z+b*.4,i%2?field:deckSkin,.411)
      }
    }
    for(let i=0;i<6;i++){
      const z=b*(i/3-1)
      fit(-4.12,4.12,z,z+b/3,i===4?d.rim:i%2?field:shade,.561)
    }
  }else if(arc){
    // Locating squares index the two unsymmetrical masses against the
    // long asterism baseline. Keep the outrigger on a single panel.
    const zz=[-b,-12.21,-5.1,.432,6.033,10.207,b]
    const xx=[-a,-13.75,-4.51,8.157,15.304,a]
    for(let i=0;i<xx.length-1;i++)for(let j=0;j<zz.length-1;j++){
      const mount=j===3&&(i===1||i===2)||j===5&&i===2
      fit(xx[i],xx[i+1],zz[j],zz[j+1],mount?shade:j===1||j===4?d.rim:i%2?field:deckSkin,mount?.32:.594)
    }
  }else{
    for (const q of both) {
      fit(-11.21,.43,q*.003,q*6.256,shade,.596)
      fit(.43,11.21,q*.003,q*6.256,shade,.596)
      fit(q*11.21,q*a,-6.256,6.256,d.rim,1.722)
      const xx=[-a,-15.036,-8.211,8.211,15.036,a]
      for(let i=0;i<5;i++)fit(xx[i],xx[i+1],q*6.256,q*b,i===2?field:i%2?runner:deckSkin,i===2?2.061:1.129)
    }
  }

  // The flanking footlights are flush, with exposed sacrificial guards.
  // Their warm and coloured banks alternate across the transverse index.
  const height=y+dais
  function strip(points:Point[],w:number,m:Coating,top=.049){
    rail(f,points.map(([x,z]):Point=>[x,-z]),w,height-.184,height+top,m,shade)
  }
  for(const s of both){
    const at=(x:number,z:number):Point=>pg?[s*z,x]:[x,s*z]
    if(pg||arc) {
      const u=pg?15.286:15.981,v=pg?18.81:19.96
      strip([at(-v,u),at(v,u)],1.029,shade,.019)
      strip([at(-v+.371,u),at(v-.371,u)],.439,pg?glow:warm,.065)
      strip([at(-v+2.537,u-1.533),at(-v+5.79,u-1.533)],.253,pg?warm:glow)
      strip([at(v-6.818,u-1.533),at(v-2.537,u-1.533)],.253,pg?warm:glow)
      const n=mid?7:4
      for(let i=-n;i<=n;i++){
        const t=i*(v-1.47)/n
        strip([at(t,u-.677),at(t,u+.677)],.149,i?d.rim:pale,.099)
        if(fine)strip([at(t+.234,u+.881),at(t+.234,u+1.394)],.103,nickel,.052)
      }
      if(pg) {
        for(const q of both){
          strip([at(q*14.912,1.881),at(q*17.836,1.881),at(q*20.097,4.142),at(q*20.097,10.29)],.281,glow)
        }
      }else{
        strip([[-20.41,s*7.926],[-16.297,s*7.926],[-13.229,s*10.994]],.324,glow)
        strip([[19.39,s*7.926],[15.981,s*7.926],[12.913,s*10.994]],.324,glow)
      }
    }else{
      // Twin eclipse blades overlay a dark offset stop. Widely spaced
      // tips are polished at the bite, blackened at the chamber.
      strip([[-10.721,s*15.674],[10.721,s*15.674]],.663,glow)
      for(const q of both){
        strip([[q*12.3,s*15.674],[q*14.646,s*15.674],[q*20.421,s*9.899],[q*20.421,s*.42]],.628,warm)
        strip([[q*13.067,s*14.216],[q*18.842,s*8.441],[q*18.842,s*1.85]],.356,d.rim)
        if(mid) for(let j=0;j<6;j++){
          const x=q*(.557+1.164*j)
          strip([[x,s*(j%3?13.221:12.1)],[x,s*14.988]],.183,j%3?d.rim:pale)
        }
      }
    }
  }
}

function dock(p:Floor){
  const {d,f,y,shade,glow,deckSkin}=p
  const {g,rim,pg,arc}=d
  const {x,z,corner}=layout(d)
  core(g,0,0,[
    [y+.01,x-.328,z-.328,corner-.192,seal],[y+.277,x-.328,z-.328,corner-.192,iron],
    [y+.405,x-.328,z-.328,corner-.192,glow],[y+.527,x-.206,z-.206,corner-.121,seal],
    [y+.679,x-.206,z-.206,corner-.121,rim],[y+.772,x,z,corner,seal],
  ])
  // Pressed capping section with a glazed rebate. The inset lens below
  // the top edge retains depth in the close view along the docking face.
  const q=rect(-x,x,-z,z,corner)
  let a=q,b=y+.772
  function land(r:number,v:number,m:Coating){
    const c=offset(q,r,true),e=y+v
    skin(f,a,b,c,e,m)
    a=c;b=e
  }
  land(.151,.923,nickel)
  land(.437,.923,pg?deckSkin:arc?rim:shade)
  land(.52,.84,seal)
  land(.868,.84,glow)
  land(.951,.923,rim)
  land(1.45,.923,pg?rim:arc?deckSkin:rim)
  land(1.611,.762,iron)
  bedPlates(p)
}

export function paving(d:Drawing){
  const p=floor(d),{h,g}=d
  core(g,0,0,[
    [h.floor-.2,h.x-.17,h.z-.17,h.cut,iron],
    [p.bed,h.x-.17,h.z-.17,h.cut,seal],
  ])
  curtain(p)
  for(const s of both)wing(p,s)
  apron(p)
  dock(p)
}
