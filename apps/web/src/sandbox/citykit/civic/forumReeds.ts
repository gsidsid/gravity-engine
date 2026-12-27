import { metal } from '../../port/metalwork'
import { add, type V, mul, unit, Y } from '../../vessel/geometry'
import { type Job, signs, vertical } from './fabrication.ts'
import { blackened, bolt, cable, cord, fold, rubber, tint, zinc } from './joinery.ts'
import { noise, rust, scar, seep } from './wear.ts'

const salt=metal.grit(0xdbe0dd)
const sea=metal.enamel(0x23505e)
const collar=metal.enamel(0xbc5326)
const tin=metal.satin(0x909b9c)
const tongue=metal.turned(0xb9996d)
const warm=metal.optic(0xff8136)

// Paired antiphonal stops speak over the crowd from a separate wind box
// above the apron. Each pipe has an open flared rim, a tuning sleeve and
// a cut-up facing the audience. The toe and mouth datum follow the chest.
function descant(job:Job,s:number) {
  const {g,m,fine}=job
  const toe=(x:number,h=0,z=0):V=>[x*s,3.351+x*.194+h,-.383+z]
  g.beam(sea,toe(.819),toe(3.361),.191,.409)
  g.beam(zinc,toe(.799,-.073,.19),toe(3.364,-.073,.19),.033,.074)
  g.beam(blackened,toe(.889,-.077,.229),toe(3.341,-.077,.229),.088,.046)
  g.beam(m.signal,toe(1.009,-.076,.254),toe(3.204,-.076,.254),.024,.022)
  for(const u of [1.061,2.12,3.188]) {
    g.beam(m.frame,toe(u,-.011),[s*u,3.219,-.588],.096,.088)
    g.box(collar,toe(u,0,.129),[.091,.253,.271])
    if(fine)g.pipe(bolt,toe(u,.024,.251),toe(u,.024,.291),.026,6)
  }
  const n=fine?11:7
  for(let j=0;j<7;j++) {
    const x=1.047+.329*j,r=.108+.006*j,h=.497+.544*j/6+.164*((j+1)%2)
    const p=toe(x,0,-.037)
    const at=(a:number,b:number,c:number):V=>add(p,[a,b,c])
    const stock=tint(j%3===1?m.trim:tin,.935+.072*Math.cos(j*3+s))
    g.turn(stock,p,[[.044,0],[.044,r*.537],[.234,r],[h-.052,r],[h,r*1.062],
      [h,.816*r],[h-.229,.789*r],[h-.233,0]],n,vertical)
    g.band(sea,p,h-.104,h-.033,r*1.104,r*.947,0,n,vertical)
    g.box(rubber,at(0,.266,r*.924),[1.437*r,.083,r*.342])
    g.box(warm,at(0,.247,r*1.101),[1.157*r,.022,.021])
    if(!fine)continue
    g.band(blackened,p,h-.176,h-.151,r*.845,0,0,n,vertical)
    g.band(j%4===2?collar:tongue,p,.126,.187,r*.943,r*.531,0,9,vertical)
    g.beam(zinc,at(0,.368,.849*r),at(0,.313,1.29*r),.039,r*1.353)
    if(j!==0) {
      const u=.638*r*s
      g.pipe(m.frame,at(u,h-.239,r*.81),at(u,h+.064,r*.81),.012,6)
      g.pipe(tongue,at(u,h-.092,r*.81),at(u,h-.061,r*.81),.023,7)
    }
  }
  const chest=toe(3.293)
  g.beam(blackened,chest,[s*3.638,3.557,-.734],.227,.192)
  g.beam(collar,[s*3.497,3.728,-.64],[s*3.671,3.318,-.712],.182,.164)
  g.pipe(m.frame,[3.646*s,3.47,-.718],[s*3.814,.229,-.931],.128,n)
  g.pipe(m.trim,[3.811*s,.219,-.925],[s*3.673,.218,-1.221],.134,n)
  for(const y of [.479,1.224,2.847]) {
    const x=(3.814-.0517*(y-.229))*s,z=-.931+.0654*(y-.229)
    g.band(collar,[x,0,z],y-.056,y+.069,.157,.109,0,n,vertical)
    g.beam(m.frame,[x,y,z],[s*3.271,y,-.856],.104,.093)
  }
  if(fine) {
    const u=3.793*s
    g.box(sea,[u,1.866,-.778],[.362,.834,.287],.031)
    g.box(m.panel,[u,1.864,-.622],[.294,.677,.063],.021)
    g.box(blackened,[u,1.858,-.584],[.184,.519,.027])
    for(let i=0;i<12;i++)g.box(i<7?warm:tint(zinc,.643),[u,1.643+.039*i,-.568],[.126,.019,.014])
    seep(job,[u,2.201,-.59],.167,.121,u,rust)
    cord(g,cable,[u,1.512,-.761],[4.244*s,1.077,-.713],[3.992*s,.833,-1.826],[3.399*s,1.397,-1.728],.031)
    scar(job,toe(1.97,.047,.2045),unit([1,.194*s,0]),mul(Y,-1),.826,.092,1.237*s,salt)
  }
}

// Wind-packed rime lodges behind the raised stop rail. Meltwater runs
// down to the exposed centre of the insulated apron.
function drift(job:Job) {
  const {g,m,fine}=job
  const gaps=fine?12:6,pitch=6.76/gaps
  for(let i=0;i<gaps;i++) {
    if(i%4===1)continue
    const x=(i+.5)*pitch-3.38
    const point=(u:number,z:number,h:number):V=>[
      x+u,3.561+(-.41-z)*.219+.049*(x*x+(.489*pitch)**2+2*x*u)+h,z,
    ]
    const y=(z:number)=>point(pitch*.417,z,.013)
    g.beam(m.inlay,y(-1.838),y(-.443),.043,.048)
    if(!fine)continue
    const rows=Array.from({length:9},(_,k)=>{
      const f=k/8
      const z=-.867-.837*f
      const d=(.318-.289*Math.sin(Math.PI*f)*noise(k+.213*i))*pitch
      return {a:point(d,z,.024),b:point(pitch*.425,z,.041+.059*noise(k+i)),n:unit([-.097*x,1,.219])}
    })
    fold(g,tint(salt,.931+.047*Math.cos(i)),tin,rows,.063)
    const lip=point(0,-.425,-.038)
    g.box(i%3===0?collar:sea,lip,[.296,.121,.122])
    g.box(m.glow,add(lip,[0,-.016,.059]),[.17,.031,.024])
    seep(job,add(lip,[.088,.053,.061]),.097,.096,i*.896,rust)
  }
}

export function pipeGallery(job:Job) {
  for(const s of signs)descant(job,s)
  drift(job)
}
