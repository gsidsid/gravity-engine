import { metal } from '../../port/metalwork'
import { Y, Z, type Axes, type Coating, type V } from '../../vessel/geometry'
import { both, copper, dark, edge, iron, nickel, seal } from './stock'
import { bed, fore, gold, pewter, shell, up, type Bench } from './instrument-bench'

const ceramic = metal.ceramic(0xaaa084)
const braid = metal.satin(0x695342)
const amber = metal.glass(0x743c21)
const center = 6.812
const fold = (x:number) => 4.315-.397*x
const heights = [[1.96,2.897],[3.85,4.789],[6.524,4.789],[8.233,3.148],[9.342,1.102]]

/** One closed field and one thermally stripped field of the Solstice
 * occulting mask. The copper return manifold, backing irons and hinged
 * channels remain visible through the empty tile seats on the right. */
function wing(p: Bench, s: number) {
  const { t, mid, fine, ink, trim, glow } = p
  const frame: Axes = [[s,0,0],Y,Z]
  const at: V = [0,center,0]
  const point = (x:number,h:number,d:number): V => [s*x,center+h,fold(x)+d]
  const post = (m:Coating,x:number,h:number,w:number,d:number) =>
    t.box(m,point(x,0,-.458),[w,h*2,d],0,frame)
  if (s<0) {
    t.loft(seal,heights.map(([x,h])=>[x,h,.289,.186,0,fold(x)-.381]),at,frame)
  }
  for (let i=0;i<4;i++) {
    const [l,h] = heights[i], [r,k] = heights[i+1]
    const rise = (x:number) => h+(k-h)*(x-l)/(r-l)
    const cap = (a:number,f:number) => point(a,f*(rise(a)-.14),-.388)
    if(s>0) {
      post(iron,l,h-.09,.272,.592)
      for (const f of both) {
        t.beam(ink,cap(l,f),cap(r,f),.379,i%2?.598:.666)
        const y = f*.522
        t.beam(copper,point(l,y,-.294),point(r,y,-.294),.218,.307)
        if (mid) {
          // Foil pipes turn back on the vertical collector bar, with a
          // dark clamp at the bend to accommodate differential expansion.
          const b=point(l+.175,y,-.123), e=point(r-.094,f*(k-.411),-.129)
          t.pipe(gold,b,e,.113,fine?14:8)
          t.beam(iron,point(l+.069,f*(h-.19),-.562),point(r-.141,f*.496,-.551),.159,.146)
          t.box(edge,point(l,f*(h-.523),-.142),[.466,.502,.309],fine?.065:0,frame)
        }
        if (fine) {
          const a=l+.056
          t.pipe(nickel,point(a,f*(h-.552),-.13),point(a,f*(h-.552),.149),.159,10)
          t.pipe(seal,point(a,f*(h-.552),.12),point(a,f*(h-.552),.208),.089,7)
          t.pipe(copper,point(l+.164,f*.661,-.71),point(r-.119,f*(k-.477),-.647),.066,8)
        }
      }
    }
    // The innermost refractory leaves are removable independently.
    // A separate dark mesh crosses the insulated expansion gap.
    for(const f of both) {
      if(s>0 && !(i===0 && f===-1))continue
      const n = !mid || i===3 ? 1 : fine && i===1 ? 3 : 2
      const tile = (x:number,j:number):[number,number,number,number,number,number]=>{
        const available = rise(x)-.661
        const height=available/n-.061
        return [x,height*.5,.188,.074,f*(.47+available*(j+.5)/n),fold(x)+.028]
      }
      for(let j=0;j<n;j++){
        const m = s>0 ? braid : i===1&&f>0 ? (j?ink:trim) : i===3 ? gold : ceramic
        t.loft(m,[tile(l+.064,j),tile(r-.064,j)],at,frame)
        if(fine && i!==3) {
          const a = r-.23, y=tile(a,j)[4]
          t.box(shell,point(a,y,.211),[.266,.248,.128],.034,frame)
          t.box(nickel,point(a,y,.276),[.144,.171,.07],0,frame)
        }
      }
      if (mid) t.beam(braid,point(l+.079,f*(rise(l+.079)-.139),-.094),
        point(r-.088,f*(rise(r-.088)-.139),-.094),.118,.18)
    }
    if (mid) {
      t.beam(edge,point(l+.042,0,-.189),point(r-.057,0,-.189),.617,.507)
      t.beam(i===1?glow:gold,point(l+.109,0,.078),point(r-.112,0,.078),.212,.177)
    }
  }
  if (s>0) post(ink,9.265,1.044,.41,.812)
  for (const x of [3.865,6.538]){
    t.box(iron,point(x,0,-1.021),[.564,7.124,1.34],fine?.132:0,frame)
    if (mid) for (const f of both) {
      t.box(ink,point(x,f*2.847,-1.186),[1.29,.941,1.234],fine?.229:0,frame)
      t.pipe(nickel,point(x,f*2.847,-1.693),point(x,f*2.847,-1.981),.298,fine?16:8)
    }
  }
}

export function eclipse(p: Bench) {
  const { t, box, mid, fine, ink, trim, ice, sand, glow } = p
  const at: V = [0,center,0]
  const n = fine ? 32 : mid ? 18 : 12
  bed(p, 7.433, 5.398, 1.438)
  t.loft(iron,[[1.197,2.247,2.424,.864],[1.769,2.247,2.424,.864],
    [3.316,1.514,1.528,.593],[4.92,1.514,1.528,.593]],[0,0,.52],up)
  t.loft(ink,[[-2.619,1.788,1.824,.913],[-.793,2.583,2.618,1.212],
    [3.787,2.583,2.618,1.212],[4.206,2.164,2.199,1.036]],at,fore)
  t.turn(iron,at,[[4.138,0],[4.138,1.957],[4.703,1.957],[4.883,1.777],
    [4.883,1.492],[4.553,1.284],[4.553,0]],n,fore)
  t.band(amber,at,4.527,4.717,1.278,0,0,n,fore)
  t.band(gold,at,4.78,4.916,1.822,1.611,fine?.041:0,n,fore)
  for (const s of both) {
    // The articulating yoke supports both the specimen and the detached
    // witness tiles parked on the cold side of the test frame.
    const x=s*4.696
    box(ink,x,3.224,-1.924,.784,4.037,.99,.159)
    t.beam(edge,[x,1.279,-1.92],[s*1.801,5.546,-.791],.813,.872,fine?.17:0)
    t.beam(iron,[x,4.872,-1.919],[s*3.857,center,fold(3.857)-1.279],.658,.731,fine?.116:0)
    wing(p,s)
  }
  if(!mid)return
  t.band(seal,at,4.679,4.817,1.021,.741,0,n,fore)
  t.band(dark,at,4.674,4.79,.724,0,0,n,fore)
  t.band(edge,at,-2.804,-2.429,1.467,0,0,n,fore)
  t.band(shell,at,-3.011,-2.751,1.208,0,0,n,fore)
  for(let i=0;i<8;i++){
    const a=i*Math.PI*.25+.144
    const x=Math.cos(a)*1.88,y=center+Math.sin(a)*1.88
    t.pipe(i===3?glow:nickel,[x,y,4.531],[x,y,4.934],.121,fine?12:7)
    if (fine)t.pipe(iron,[x,y,4.912],[x,y,5.003],.079,7)
  }
  for (const s of both) {
    const count = ice ? 3 : sand ? 6 : 4
    box(shell,s*4.49,1.486,-2.518,3.369,.56,1.593,.096)
    for(let i=0;i<count;i++){
      const x=s*(3.246+i*2.49/(count-1)), y=ice?2.837:sand?2.227:2.456
      box(ice?pewter:i%2?iron:trim,x,y,-2.886,.237,2*(y-1.675),.807,.067)
    }
    box(iron,s*4.684,4.413,-1.863,1.318,1.03,1.378,.138)
    t.pipe(copper,[s*4.681,4.424,-2.389],[s*4.681,4.424,-2.693],.377,fine?16:9)
    if (fine) {
      t.pipe(nickel,[s*4.681,4.424,-2.629],[s*4.681,4.424,-2.861],.244,14)
      t.pipe(iron,[s*4.681,4.424,-2.843],[s*4.681,4.424,-2.944],.141,9)
      for(const f of both){
        const x=s*4.674+.422*f
        t.pipe(braid,[x,1.686,-1.917],[x,4.22,-1.917],.102,10)
        t.pipe(edge,[x,2.488,-1.917],[x,2.765,-1.917],.147,10)
      }
    }
  }
}
