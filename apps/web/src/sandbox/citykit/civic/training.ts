import { metal } from '../../port/metalwork'
import { type V, add, mul, sub } from '../../vessel/geometry'
import { type Job, radial } from './fabrication.ts'
import { noise } from './wear.ts'
import { fruit, leaf, spiral, stem } from './botany.ts'

const bark=metal.grit(0x4c4031)
const grain=metal.grit(0x886951)
const scrub=metal.grit(0x564933)
const bough=metal.grit(0x534439)
const iron=metal.satin(0x414b4d)
const greens={
  alpine:[0x293827,0x4c5f3e,0x63733f,0x44562e,0x485834,0x778051].map(x=>metal.grit(x)),
  ice:[0x243736,0x304237,0x3d564a,0x384e4c,0x4e5f4e,0x748379].map(x=>metal.grit(x)),
  badlands:[0x423e27,0x4c5337,0x615e3d,0x717551,0x86865c,0x8e7945].map(x=>metal.grit(x)),
}
const interpolate=(a:V,b:V,t:number):V=>add(a,mul(sub(b,a),t))

// Each shoot starts at an actual bend, including in the low resolution
// mesh. Lateral spurs spring from the main stem in alternating ranks and
// trail over their tension wire. Old growth is confined to the root side.
export function vine(job:Job,path:V[],key:number,heavy=false,load=false) {
  const {g,ice,dry,fine}=job
  const c=greens[job.theme]
  stem(job,path,path.map((_,k)=>(heavy?.044:.018)*(1-.733*k/path.length)),dry?scrub:bark,key,fine?8:5,.069)
  for(let i=1;i<path.length;i++) {
    const at=path[i]
    const a=key+i*spiral
    const tip=add(at,radial(a,.069+.083*noise(a-.476),(.067+.117*noise(a))*(load&&i%2?-1:1)))
    g.pipe(bough,at,tip,heavy?.013:.009,fine?6:4,.005)
    // Keep the same internodes on the wire. The outermost blades grow at
    // its last nodes and should still break the skyline from across a street.
    const count=dry?10:ice?13:9
    for(let j=0;j<count;j++) {
      if(!fine&&ice&&j%2===1)continue
      const f=(j+.22)/count
      const q=interpolate(at,tip,f)
      const angle=a+spiral*j
      const reach=(.11+.104*noise(angle))* (ice?.62:dry?.781:1)
      const h=(f-.433)*.21+.064*Math.cos(angle*4.73)
      const end=add(q,radial(angle,reach,h))
      const w=ice?.013:dry?.032:.052
      const stock=c[Math.floor(5*noise(angle+.631))+1]
      leaf(job,q,end,w*(.83+.343*noise(angle+.951))*(fine?1:ice?1.59:1.167),stock,c[0],angle,.049,fine?5:2,.057,!fine)
    }
    if(!load||i%3!==1)continue
    if(ice)g.pipe(iron,at,add(at,[0,-.062,.027]),.014,7,.012)
    else if(dry) {
      const end=add(at,[.023,-.164,-.034])
      g.pipe(scrub,at,end,.006,fine?5:3)
      for(let k=0;k<5;k++)g.pipe(grain,interpolate(at,end,.131+.18*k),interpolate(at,end,.214+.18*k),.032-.002*k,fine?7:4,.021)
    } else fruit(job,tip,.042+.017*noise(a),a)
  }
}

