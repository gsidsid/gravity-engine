import { stepWear, seep, rust } from './wear.ts'
import { type V, type Shell, type Coating, Y, X, Z, add, mul, sub } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Job, slab, signs, vertical } from './fabrication.ts'
import { blackened, bolt, fastener, oxide, rubber, stamp, tint, zinc } from './joinery.ts'

export const grade=.04
const grout=metal.grit(0x424340)
const terrazzo=metal.grit(0x938f84)
const basalt=metal.grit(0x686e6d)
const blister=metal.grit(0xb48e52)
const edge=metal.satin(0x66685e)

type Tip=[number,number]

// Cut the end of a real paving flag at the edge of the pad rather than
// extending its top into an invisible square. Shoulders sink into grout.
function trim(poly:Tip[],u:number,v:number,w:number) {
  const result:Tip[]=[]
  for(let i=0;i<poly.length;i++) {
    const a=poly[i],b=poly[(i+1)%poly.length]
    const da=u*a[0]+v*a[1]-w,db=u*b[0]+v*b[1]-w
    if(da<0)result.push(a)
    if((da<0)!==(db<0)) {
      const f=da/(da-db)
      result.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])])
    }
  }
  return result
}

function flag(g:Shell,finish:Coating,p:Tip[],top:number,base:number) {
  if(p.length<3)return
  const x=p.reduce((s,v)=>s+v[0],0)/p.length,z=p.reduce((s,v)=>s+v[1],0)/p.length
  const points=p.map(([u,v]):V=>[u,top,v])
  g.face(points,finish,Y)
  const shoulder=tint(finish,.74)
  const returns=points.map(([u,,v]):V=>[u+(u-x)*.003,base,v+(v-z)*.003])
  for(let j=0;j<points.length;j++) {
    const k=(j+1)%points.length
    const d=sub(points[k],points[j])
    g.face([points[j],points[k],returns[k],returns[j]],shoulder,[d[2],0,-d[0]])
  }
}

// Shallow, worn retainer and a run of removable grates. Bars meet solid
// ledges inside the trench. The end closest to the access hatch lifts first.
export function drain({g,m,fine}:Job, x:number,z:number,length:number,side=false) {
  const at=(s:number,y:number,t:number):V=>side?[x+t,y,z+s]:[x+s,y,z+t]
  const box=(stock:Coating,a:number,y:number,d:number,w:number,h:number,b:number)=>
    g.box(stock,at(a,y,d),side?[b,h,w]:[w,h,b])
  box(rubber,0,.032,0,length,.024,.171)
  for(const t of signs)box(edge,0,.041,t*.084,length-.009,.012,.022)
  const count=fine?Math.ceil(length/.039):Math.ceil(length/.163)
  const pitch=(length-.051)/count
  for(let i=0;i<count;i++) {
    const s=(i-(count-1)*.5)*pitch
    box(i%13===0?m.frame:zinc,s,.044,0,i%13===0?pitch*.68:pitch*.359,.008,.157)
  }
  for(const s of signs) {
    const end=s*(length/2-.014)
    box(blackened,end,.042,0,.025,.015,.153)
    if(fine)g.pipe(bolt,at(end,.047,0),at(end,.052,0),.009,6)
  }
}

// Tactile approach. Truncated bronze studs, 5 mm high, assist a cane at
// the threshold. The approach is kept flush with the curb beside them.
export function tactile({g,fine,ice}:Job,x:number,z:number,n:number) {
  for(let i=0;i<n;i++) {
    const u=x+(i-(n-1)*.5)*.31
    g.box(ice?terrazzo:blister,[u,.035,z],[.303,.017,.297])
    if(!fine) {
      for(const d of [-.086,0,.086])
        g.box(edge,[u,.043,z+d],[.253,.009,.026])
      continue
    }
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++) {
      const t:V=[u+a*.053,.043,z+b*.053]
      g.turn(a===-1?oxide:edge,t,[[0,.015],[.0055,.011],[.0055,0]],6,vertical)
    }
  }
}

function hatch({g,m,fine}:Job,x:number,z:number) {
  slab(g,rubber,[x,.033,z],.681,.022,.492,.046)
  slab(g,edge,[x,.041,z],.655,.011,.467,.042)
  slab(g,blackened,[x,.044,z],.571,.009,.413,.027)
  if(!fine)return
  const at=(u:number,v:number,y=.049):V=>[x+u,y,z+v]
  for(const a of signs) {
    for(const b of signs)fastener(g,at(.246*a,.167*b,.048),.012,true)
    g.box(rubber,at(.209*a,0),[.022,.006,.129])
    g.box(bolt,at(.209*a,.016,.052),[.021,.007,.032])
  }
  for(let j=-4;j<=4;j++)
    g.box(j===-4?m.trim:zinc,at(.033*j,-.053),[.009,.005,.167])
  stamp(g,'R13',at(0,.119,.048),.046,bolt,X,mul(Z,-1),.003)
}

/** Street course including substrate, movement breaks, patch repairs and
 * a wrapped, sloping return. Every piece carries its own contact surfaces.
 * Top of paved grade is +40 mm including the flags. */
export function apron(job:Job,width:number,depth:number,cut=.62) {
  const {g,m,ice,dry,fine}=job
  const hw=width/2, hd=depth/2
  const w=hw-.368,d=hd-.368,mitre=cut*.567
  const stock=metal.grit(ice?0x838c8d:dry?0x998675:0x88877e)
  // The exposed breaker strip and wearing course return into a taper.
  g.loft(m.tread,[[0,hd,hw,cut],[.007,hd-.008,hw-.008,cut-.004],
    [.025,d+.103,w+.103,mitre+.072]],[0,0,0],vertical)
  g.loft(grout,[[.019,d+.167,w+.167,mitre+.103],[.027,d+.005,w+.005,mitre]],[0,0,0],vertical)
  // The long dimension is broken at a consistent 600 mm service module.
  // At coarse detail retain the construction bays and larger expansion slots.
  const n=Math.ceil(2*d/(fine?.568:1.384))
  for(let j=0;j<n;j++) {
    const miter=2*d/n,v=-d+miter*j
    const pitch=ice?1.064:dry?.814:1.218
    const nx=Math.max(3,Math.floor(2*w/(fine?pitch:2.633)))
    const step=2*w/nx
    const half=(j%2)===1
    const x=(i:number)=>Math.max(-w,Math.min(w,-w+(i-(half?.5:0))*step))
    for(let i=0;i<nx+(half?1:0);i++) {
      const offset=i%4===0?.016:.0065
      const x0=x(i)+offset,x1=x(i+1)-.0065
      const z0=v+(j%3===0?.016:.007),z1=v+miter-.006
      let p:Tip[]=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]
      for(const s of signs)for(const t of signs)p=trim(p,s,t,w+d-mitre-.013)
      const variation=.988+.046*Math.sin(j*3.71+i*2.11)+.019*Math.sin(i*7.411+j)
      const replaced=fine && ((i===1&&j===n-3)||(j===2&&i===nx-1))
      if(replaced&&p.length===4) {
        // Two halves of a field repair differ in colour and cure age. Both
        // edges follow the original diamond-saw joint.
        const a=(x0+x1)/2+.047
        flag(g,tint(stock,.812),[[x0,z0],[a-.017,z0],[a-.017,z1],[x0,z1]],grade,.026)
        flag(g,tint(stock,1.147),[[a,z0],[x1,z0],[x1,z1],[a,z1]],grade,.026)
      } else {
        flag(g,tint(stock,variation),p,grade,.026)
      }
    }
  }
  // Precast edge units, each with its own coloured bed and replaceable
  // exposed nosing. None of the trim projects into the ground.
  for(const s of signs) {
    const w1=w-mitre-.011,d1=d-mitre-.011
    for(const side of [true,false]) {
      const span=(side?d1:w1)
      const count=Math.ceil(2*span/(fine?.831:2.3))
      const pitch=2*span/count
      for(let i=0;i<count;i++) {
        const u=pitch*(i+.5)-span
        const centre:V=side?[s*(w+.06),.025,u]:[u,.025,s*(d+.06)]
        const stock=tint(i%7===0?terrazzo:basalt,1+.038*Math.sin(i*3.819))
        g.box(stock,centre,side?[.118,.023,pitch-.012]:[pitch-.012,.023,.118])
        if(fine&&i%4===2) {
          const a=add(centre,side?[.052*s,.009,0]:[0,.009,.052*s])
          g.box(m.trim,a,side?[.012,.006,.269]:[.269,.006,.012])
        }
      }
    }
  }
}

export function approach(job:Job,stage:boolean) {
  apron(job,stage?11.32:8.74,stage?9.86:4.839,stage?.949:.652)
  if(stage) {
    for(const [x,z,r,d] of [[-3.113,-.263,.451,.622],[-1.337,-.271,.814,.511],[.656,-.284,.622,.491],[2.517,3.113,.718,.417],[3.826,-2.996,.267,1.264],[-4.438,-.826,.231,1.338]]) {
      stepWear(job,[x,grade,z],r,d,x+z)
    }
    for(const u of [-2.47,-.684,.871])seep(job,[u,.126,-.409],.416,.059,u,rust)
  } else {
    for(const [x,z,r,d] of [[-2.107,-.278,.517,.639],[-.677,-.565,.611,.992],[.719,-.563,.613,.619],[1.411,-.863,.419,.621],[2.497,-.671,.728,1.183],[3.239,1.341,.262,.434]]) {
      stepWear(job,[x,grade,z],r,d,x*3.2+z)
    }
  }
  if(stage) {
    drain(job,-4.574,.038,6.951,true)
    drain(job,4.511,.117,6.624,true)
    tactile(job,2.596,3.548,4)
    hatch(job,-3.819,3.56)
    hatch(job,3.927,-.867)
  } else {
    for(const s of signs)drain(job,s*2.204,1.707,2.78)
    tactile(job,0,1.707,4)
    hatch(job,-3.464,.565)
  }
}
