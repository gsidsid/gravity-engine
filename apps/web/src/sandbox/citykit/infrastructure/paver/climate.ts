/** Two very different machines share the feed and screed gauges. The ice
 * machine keeps its drag line warm under a pleated tunnel. The dry-site
 * machine supports an elevated air intake and offset tension awning. */
import { type V, Y, add, mul } from '../../../vessel/geometry.ts'
import { type Stock, front, signs, upright, line } from '../stock.ts'
import { bronzePatina, clip, iron, pinhead,
  scuff, side, spot, stamp, vents, zinc } from '../precision.ts'
import { basalt, carbonWeave, felt, frostGlass, hem, linen, membrane, rawhide, sailcloth } from '../skins.ts'

function heatTunnel(a:Stock) {
  const {g,m,fine}=a, count=fine?8:5
  for(const s of signs){
    const q:V=[s*1.351,.718,-.153], b=side(s)
    // The insulated wheel shroud is cantilevered over the chain, with an
    // uninterrupted lower slot for shedding crushed ice from the grousers.
    stamp(a,m.panel,q,b,[
      [-1.67,-.12],[-1.4,-.279],[1.29,-.279],[1.689,-.087],[1.558,.212],[-1.551,.212],
    ],.062,.019,m.trim)
    stamp(a,m.inlay,spot(q,b,0,.092,.028),b,clip(2.916,.14,.052),.041,.009)
    for(let j=-2;j<=2;j++) {
      const p=spot(q,b,j*.517,-.089,.031)
      stamp(a,j%2?frostGlass:m.panel,p,b,clip(.503,.264,.051),.066,.011)
      if(fine) {
        for(const k of signs)pinhead(a,spot(p,b,k*.192,.056),b,.019)
        g.box(m.accent,spot(p,b,0,-.038,.004),[.012,.026,.23])
      }
    }
    // A rear pair of ejector stacks clears the heated cavity before service.
    const x=s*1.184,z=-2.005
    g.pipe(m.frame,[x,1.064,z],[x,2.511,z],.137,12)
    g.turn(frostGlass,[x,0,z],[[1.26,.12],[1.461,.172],[2.257,.164],
      [2.443,.121],[2.661,.091],[2.697,.124],[2.767,.121],[2.761,.063],[2.492,.061]],fine?16:8,upright)
    g.band(m.accent,[x,0,z],2.491,2.582,.128,.074,.006,10,upright)
    g.beam(iron,[x,1.944,z],[x*.714,1.252,-1.605],.098,.091)
    if(fine) {
      for(let j=0;j<5;j++)
        g.band(m.trim,[x,1.61+.144*j,z],-.019,.019,.187,.159,0,14,upright)
      line(a,bronzePatina,[[x,2.149,z],[x+.213*s,2.149,z],[x+.213*s,1.436,z],[x,1.436,z]],.027,.078)
    }
  }
  const steps=fine?18:8
  for(let j=0;j<count;j++){
    // Each arch is a different cut from the same blank. The foremost ring is
    // lower to clear an operator's sight line from above the rear manifold.
    const at=(u:number,v:number):V=>{
      const t=(j+v)/count, x=2*u-1
      const crown=(.786-.19*t)*Math.cos(x*1.529)
      const ripple=.043*Math.sin(Math.PI*v)
      return [x*(.921+.096*t),1.247-.067*t+crown+ripple,.539+t*1.488]
    }
    membrane(a,at,Y,steps,2,.048,j%2?frostGlass:m.panel,felt)
    if(fine||j===count-1)hem(a,u=>at(u,1),steps,.024,j===count-1?m.accent:m.inlay)
  }
  for(const s of signs) {
    const p:V=[s*.932,1.102,.612],q:V=[s*1.019,1.063,2.018]
    g.beam(m.inlay,p,q,.324,.089,.013)
    g.pipe(m.trim,add(p,[0,.142,0]),add(q,[0,.141,0]),.034,10)
    if(fine) {
      line(a,bronzePatina,[[s*.861,1.248,.679],[s*1.081,1.248,.686],
        [s*1.125,1.209,1.917],[s*.989,1.209,1.917]],.032,.06)
      for(const t of [.16,.394,.65,.871])
        g.beam(scuff,[s*.834,1.075,.611+t*1.413],[s*1.049,1.279,.612+t*1.413],.056,.045)
    }
  }
}

function awning(a:Stock) {
  const {g,m,fine}=a
  // Raised left edge catches the draft over the exhaust stacks. Torn-out
  // fabric can be released as a single bay while the tension cables stay put.
  const corners: V[]=[[-1.59,3.31,-1.847],[1.501,3.183,-1.91],
    [-1.672,3.016,.896],[1.117,3.329,.364]]
  const [a0,b0,a1,b1]=corners
  const at=(u:number,v:number):V=>{
    const p=add(mul(a0,1-u),mul(b0,u)),q=add(mul(a1,1-u),mul(b1,u))
    const n=add(mul(p,1-v),mul(q,v))
    const belly=Math.sin(u*Math.PI)*Math.sin(v*Math.PI)
    return add(n,[0,.074*belly+.055*Math.sin(u*Math.PI)-.056*Math.sin(v*Math.PI)*(1-u),0])
  }
  const steps=fine?8:4
  const seams=[0,.207,.581,.902,1]
  for(let j=0;j<seams.length-1;j++) {
    const band=(u:number,v:number)=>at(seams[j]+(seams[j+1]-seams[j])*u,v)
    membrane(a,band,Y,steps/2,steps,.019,[rawhide,sailcloth,linen,m.inlay][j],carbonWeave)
    hem(a,v=>band(0,v),steps,.016,iron)
  }
  hem(a,v=>at(1,v),steps,.021,carbonWeave)
  for(const k of [0,1])hem(a,u=>at(u,k),steps,.018,rawhide)
  const feet:V[]=[[-1.281,1.759,-1.638],[1.347,1.201,-1.888],[-1.246,1.287,.557],[.991,2.779,-.214]]
  for(let j=0;j<4;j++) {
    const p=feet[j],q=corners[j]
    g.pipe(m.frame,add(mul(p,.579),mul(q,.421)),q,.036,10)
    g.pipe(m.trim,p,add(mul(p,.43),mul(q,.57)),.054,10)
    const e=add(q,[0,-.008,0])
    g.pipe(scuff,add(e,[0,-.053,0]),add(e,[0,.049,0]),.046,10)
    if(fine) {
      g.pipe(m.accent,add(mul(p,.51),mul(q,.49)),add(mul(p,.431),mul(q,.569)),.061,10)
      g.pipe(zinc,q,[q[0]*.56,2.902,-.761+(j>1?.37:-.37)],.015,6)
    }
  }
  // The open impingement separator takes air well above the hopper mouth.
  const x=-1.472,z=.599
  g.pipe(m.inlay,[x,1.389,z],[x,2.624,z],.094,12)
  g.turn(m.panel,[x,0,z],[[1.743,.072],[2.146,.17],[2.571,.17],[2.667,.121],[2.733,.197],[2.766,.11],
    [2.766,.069],[2.442,.066]],fine?16:8,upright)
  g.beam(m.trim,[x,1.549,z],[-1.248,1.276,.486],.134,.092)
  line(a,basalt,[[x,2.316,z],[-1.387,2.316,-.051],[-1.117,1.881,-.329]],.089,.17)
  if(fine){
    for(let j=0;j<5;j++)g.band(m.trim,[x,2.229+j*.074,z],-.016,.016,.182,.152,0,16,upright)
    g.box(m.frame,[x,2.044,z+.151],[.167,.258,.066],.012)
    vents(a,[x,2.043,z+.191],front,.121,.184,6,m.trim)
  }
}

export function cladding(a:Stock) {
  if(a.dust)awning(a)
  else if(a.frost)heatTunnel(a)
}
