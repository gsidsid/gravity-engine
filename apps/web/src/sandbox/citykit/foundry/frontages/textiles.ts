import {metal} from '../../../port/metalwork'
import {add,tau,type V,type Coating} from '../../../vessel/geometry'
import {skin,shade,forge,vertical,front,strand,sides} from '../form.ts'
import {type Bench} from '../kiosk/fixtures.ts'

export const flax=metal.grit(0xb6ac94), indigo=metal.grit(0x364047), beet=metal.grit(0x713429)
export const sack=metal.grit(0x867056), cotton=metal.grit(0x938e81), salt=metal.grit(0x798989)

// Folded linen. Two layers, one tucked selvedge and an edge stripe. Different
// stacks settle at different angles and the front fold creeps forward.
export function linen(b:Bench,[x,y,z]:V,w:number,d:number,count:number,dye:Coating=flax,seed=0,h=.065){
  const {g,fine}=b
  for(let i=0;i<count;i++){
    const a=seed+2.714*i, width=w*.5*(.978+.023*Math.sin(a)),
      depth=d*.5*(.973+.017*Math.cos(2.14*a))
    const c:V=[x+.013*Math.sin(a),y+i*h,z+.009*Math.cos(a*1.96)]
    const stock=shade(dye,.936+.118*Math.cos(a),4*Math.sin(a*9))
    for(let j=0;j<2;j++){
      const v=j*h*.48, u=j===0?.009:0, k=j===1?.008:0
      forge(g,j?stock:shade(stock,.854),c,vertical,[
        [v-(i===0&&j===0?.0002:.003),width-.018,depth-.017,u,.004,10],
        [v+h*.206,width,depth,u,k,10],
        [v+h*.367,width-.002,depth-.003,u,k,10],
        [v+h*.526,width-.014,depth-.019,u,.003,10],
      ],fine?28:12,(l,t)=>shade(stock,.886+.057*l+.045*Math.sin(1.773*t+a)))
    }
    if(!fine)continue
    const p=(s:number):V=>add(c,[(s-.5)*1.525*width,h*(.778+.029*Math.sin(s*11+a)),
      depth*.987-.005*(s-.5)**2])
    const pts=Array.from({length:13},(_,i)=>p(i/12))
    strand(g,shade(stock,.723),pts,.0025,5)
    for(const t of [.239,.732]){
      const s=p(t)
      g.box(i%4===0?beet:indigo,add(s,[0,-.002,-.008]),[.009,.019,.022],.002)
    }
  }
}

// Axial winding on the end face remains visible at shelf distance. A broad
// change in the outer layer's dye shows where the hem crosses the roll.
export function roll(b:Bench,c:V,r:number,d:number,stock=flax,seed=0){
  const {g,fine,n}=b, p=d/2
  g.turn(stock,c,[[-p,0],[-p,r*.77],[-p+.007,r*.94],[-p+.023,r],[p-.023,r],
    [p-.011,r*.98],[p,r*.901],[p,r*.16],[p-.012,r*.12],[p-.012,0]],n*2,front)
  g.band(shade(stock,.602),c,p-.013,p-.006,.14*r,0,.001,n,front)
  for(const z of [-p*.659,p*.692])
    g.band(seed%3?indigo:beet,c,z-.009,z+.009,r*1.008,.942*r,.0009,fine?25:10,front)
  if(!fine)return
  const points=Array.from({length:86},(_,i):V=>{
    const t=i/85,a=3.68*tau*t+seed,rr=r*(.161+.682*t)
    return add(c,[rr*Math.cos(a),rr*Math.sin(a),p])
  })
  strand(g,shade(stock,.705),points,r*.027,5)
}

// Weighted canvas. A shallow fan gathered along a rail opens out under
// gravity into deeper accordion folds. ID tapes terminate on the lower hem.
export function hanging(b:Bench,at:V,w:number,h:number,amplitude:number,stock=indigo,
  seed=1,low=.84,fall=.038){
  const {g,fine}=b, cols=fine?44:16,n=fine?12:5
  const point=(u:number,t:number):V=>{
    const x=w*(u-.5)*(1+(low-1)*t)+.009*Math.sin(seed+t*3.26)*t
    const y=-h*t+.023*t*t*Math.sin(seed+u*6.8)-.008*Math.sin(u*13.8)*t
    const folds=Math.sin(u*31.421+t*.851+seed)-.456*Math.cos(u*18.96+t*1.93)
    const z=fall*t+amplitude*((.18+.81*t)*folds+.292*Math.sin(5.15*t))
    return add(at,[x,y,z])
  }
  const rows=Array.from({length:n+1},(_,j)=>Array.from({length:cols+1},(_,i)=>point(i/cols,j/n)))
  const back=rows.map(row=>row.map(p=>add(p,[0,0,-.006])))
  skin(g,rows,(i,j)=>shade(stock,.898+.041*Math.cos(i*9+j*.43)+.121*Math.sin(j*3.4)),false,true)
  skin(g,back,shade(stock,.811))
  for(const s of sides){
    const j=s<0?0:n
    skin(g,[rows[j],back[j]],shade(stock,.84),false,s>0)
    const k=s<0?0:cols
    skin(g,[rows.map(r=>r[k]),back.map(r=>r[k])],shade(stock,.657),false,s<0)
  }
  if(fine){
    for(const j of [1,n-1,n])
      strand(g,shade(stock,j===n?.66:1.127),rows[j],Math.min(.004,w*.006),6)
    for(const j of [1,cols-1])
      strand(g,shade(stock,1.141),rows.map(row=>row[j]),.0034,6)
    if(w>.34)for(const j of [5,6]){
      const line=rows.map((row,i)=>row[j+(i%3===1&&j===5?1:0)])
      strand(g,j===5?beet:flax,line,.0043,5)
    }
  }
}
