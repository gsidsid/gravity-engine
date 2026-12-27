import { formedTube, metal, milled } from '../../port/metalwork'
import { type Coating, type V, add, cross, mul, sub, tau, unit, Y } from '../../vessel/geometry'
import { type Job, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, chalk, cord, fastener, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { noise, rust, seep, strike } from './wear.ts'

const wood=metal.grit(0x745843)
const pine=metal.grit(0x584737)
const strap=metal.cord(0x493c30)
const nylon=metal.grit(0x353d46)
const cork=metal.grit(0x81684e)
const ash=metal.grit(0x827b68)
const ochre=metal.grit(0x8a693d)
const red=metal.grit(0x6d3c32)
const ink=metal.grit(0x313834)
const green=metal.grit(0x4e5646)
const wool=metal.grit(0x665e4f)
const coal=metal.carbon(0x262b2c)
const cold=metal.enamel(0x677978)
const brass=metal.satin(0x9e7949)
const cap=metal.satin(0x6b6e6b)
const lens=metal.glass(0x1f2627)

// Cylinders alone read as a row of bottles. A folded canopy instead has
// separate gores pulled round the shaft, short alternating high edges and
// a pinched waist at the keeper band.
function fabric(job:Job,at:V,h:number,stock:Coating,seed:number) {
  const {g,fine}=job
  const sections=[[.076,.011],[.131,.023],[.286,.052],[.461,.062],[.614,.05],
    [.718,.056],[.907,.069],[.966,.064],[1,.021]]
  const shape=fine?sections:sections.filter((_,i)=>i%2===0||i===7)
  const steps=fine?10:7
  const point=(i:number,j:number,lift:number)=>{
    const [f,r]=shape[j]
    const a=(i+lift)*tau/steps+seed+.836*f*f
    const risk=lift===0?.803:1.065
    const width=r*risk*(.958+.107*noise(i+seed+.032*j))
    const fold=j===shape.length-2?.029*Math.cos(i*3.107):0
    return add(at,radial(a,width,h*f+fold))
  }
  for(let i=0;i<steps;i++) {
    const k=(i+1)%steps
    const paint=tint(stock,.899+.17*noise(i+seed))
    for(let j=0;j<shape.length-1;j++) {
      const a=point(i,j,0),b=point(i,j,.62),c=point(k,j,0)
      const d=point(i,j+1,0),e=point(i,j+1,.62),f=point(k,j+1,0)
      for(const [l,r,s,t,m] of [[a,b,d,e,paint],[b,c,e,f,tint(paint,.764)]] as [V,V,V,V,Coating][]) {
        const align=unit(cross(sub(r,l),sub(s,l)))
        const up=sub(l,at)
        const dir=align[0]*up[0]+align[2]*up[2]>0?align:mul(align,-1)
        g.face([l,r,t],m,dir)
        g.face([l,t,s],m,dir)
      }
      if(fine&&(j<4||j===5||j===6))g.pipe(i%3===1?strap:ink,b,e,.0019,5)
    }
    const u=shape.length-1
    g.face([point(i,u,0),point(i,u,.62),add(at,[0,h,0])],paint,Y)
    g.face([point(i,u,.62),point(k,u,0),add(at,[0,h,0])],paint,Y)
  }
}

export function umbrella(job:Job,at:V,h:number,id:number) {
  const {g,m,fine,dry,ice}=job
  const p=(x:number,y:number,z:number)=>add(at,[x,y,z])
  const stock=dry?[wool,ochre,nylon,red]:ice?[ink,ash,green,red]:[red,nylon,ash,green]
  const n=fine?14:8
  g.pipe(coal,p(0,.006,0),p(0,h+.107,0),.01,8)
  g.turn(rubber,at,[[0,0],[0,.018],[.029,.018],[.104,.013]],10,vertical)
  fabric(job,at,h,stock[id],.8541*id+.266)
  g.band(strap,at,h*.582,h*.636,.058,.035,.003,n,vertical)
  g.box(oxide,p(-.009,.604*h,.054),[.031,.031,.012],.004)
  g.pipe(zinc,p(-.009,.604*h,.056),p(-.009,.604*h,.065),.009,6)
  g.turn(cap,at,[[h-.024,.019],[h+.021,.021],[h+.039,.017],[h+.041,.011]],n,vertical)
  const hook=(id+Number(ice))%3
  if(hook===0) {
    const path=[p(0,h+.031,0),p(0,h+.192,0),p(.103,h+.192,0),p(.103,h+.092,0)]
    formedTube(g,wood,path,.017,.047,fine?12:7)
    g.pipe(brass,path[3],p(.103,h+.129,0),.019,9)
    g.pipe(zinc,p(0,h+.036,0),p(0,h+.067,0),.019,9)
  } else {
    const handle=hook===1?rubber:cork
    g.turn(handle,at,[[h+.034,.008],[h+.062,.029],[h+.083,.029],[h+.137,.021],
      [h+.191,.031],[h+.213,.027],[h+.224,.019],[h+.224,0]],n,vertical)
    g.band(id===1?m.panel:oxide,at,h+.189,h+.21,.033,.024,.003,n,vertical)
    if(fine) {
      for(let j=0;j<5;j++) {
        const y=h+.084+j*.018
        const r=.034-j*.002
        g.band(j===0?brass:strap,at,y,y+.007,r,r-.013,.0015,n,vertical)
      }
      const a=p(.019,h+.179,0),u=p(.078,h+.011,.042),v=p(.066,h-.01,.092),b=p(.016,h+.192,.012)
      cord(g,cable,a,u,v,b,.003,12,6)
    }
  }
  if(!fine)return
  g.band(oxide,at,h-.007,h+.013,.028,0,.004,n,vertical)
  const tag=p(.021,h-.071,.056)
  g.beam(strap,p(.016,h-.016,.009),tag,.011,.019)
  milled(g,ash,tag,.046,.079,.011,.008,.002,2)
  stamp(g,'R'+(1+id%3),add(tag,[0,.016,.005]),.014,ink)
  for(let i=-2;i<=2;i++)g.box(ink,add(tag,[i*.006,-.012,.005]),[.0032,.017,.003])
}

function feet(job:Job,at:V) {
  const {g,fine}=job
  g.band(rubber,at,-.021,.023,.068,.011,.007,fine?18:9,vertical)
  g.band(cap,at,.013,.038,.062,.032,.004,fine?16:8,vertical)
}

function coatCheck(job:Job) {
  const {g,m,fine}=job
  slab(g,blackened,[0,.032,0],1.253,.064,.501,.062)
  slab(g,lead,[0,.071,.034],1.193,.046,.361,.036)
  slab(g,rubber,[0,.094,.031],1.147,.023,.314,.063)
  for(const d of signs) {
    const x=d*.532
    g.beam(pine,[x,.051,-.053],[x,.867,-.162],.112,.139,.014)
    g.beam(oxide,[x,.289,-.06],[x,.477,.168],.057,.055)
    g.beam(m.frame,[x,.09,.181],[x,.414,-.093],.044,.061)
    g.box(d<0?oxide:lead,[x,.808,-.149],[.156,.029,.131],.009)
    if(fine) {
      for(const z of [-.191,.197])fastener(g,[x,.064,z],.014,true)
      for(const y of [.406,.683,.753])g.pipe(zinc,[x-.082,y,-.112],[x+.081,y,-.112],.019,6)
    }
  }
  for(const s of signs)g.box(m.frame,[0,.483,s*.14+.031],[1.166,.051,.063],.011)
  g.box(wood,[0,.759,-.136],[1.174,.132,.055],.013)
  g.box(blackened,[0,.768,-.111],[.279,.063,.021],.007)
  stamp(g,'R13',[0,.766,-.101],.041,chalk)
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*.273
    const p:V=[x,.102,.034]
    feet(job,p)
    g.band(oxide,p,.349,.414,.132,.099,.007,fine?20:10,vertical)
    g.band(rubber,p,.399,.419,.127,.089,.004,fine?18:9,vertical)
    if(i!==2)umbrella(job,p,[.678,.563,0,.713][i],i)
  }
  if(!fine)return
  for(let j=-13;j<=13;j++) {
    const x=.041*j
    g.box(j%3===2?oxide:cap,[x,.106,.032],[.012,.012,.259])
  }
  for(const s of signs) {
    g.box(blackened,[.389*s,.071,.218],[.176,.054,.029],.004)
    g.box(zinc,[.389*s,.074,.233],[.119,.029,.011])
    for(const x of [.344,.422])fastener(g,[s*x,.076,.239],.009)
    seep(job,[.18*s,.056,.251],.126,.034,s,rust)
  }
}

const lead=metal.satin(0x525a5e)
function deicer(job:Job) {
  const {g,m,fine}=job
  g.loft(cold,[[0,.246,.54,.066],[.046,.259,.551,.081],[.167,.277,.597,.093],
    [.469,.279,.607,.111],[.54,.249,.589,.111]], [0,0,-.02],vertical)
  slab(g,coal,[0,.531,-.023],1.143,.046,.447,.109)
  // Heat-sensitive rims remain dark when occupied. A bright gasket marks
  // the open return. Each stack vents through a grille near its lower edge.
  for(let j=0;j<3;j++) {
    const x=(j-1)*.339
    const p:V=[x,.549,0]
    g.band(oxide,p,-.009,.043,.151,0,.008,fine?20:9,vertical)
    g.band(rubber,p,.039,.054,.127,0,0,fine?18:9,vertical)
    g.band(j===1?m.signal:lead,p,.052,.064,.137,.108,.003,fine?16:8,vertical)
    if(j!==1)umbrella(job,p,j===0?.28:.258,j)
    g.box(blackened,[x,.243,.259],[.293,.244,.027],.021)
    g.box(casing,[x,.261,.274],[.244,.157,.011],.014)
    for(let k=0;k<(fine?7:3);k++)g.box(k===2?m.accent:rubber,[x,.205+k*(fine?.019:.046),.279],[.186,.011,.014])
    if(fine) {
      g.box(plate,[x,.426,.25],[.274,.064,.048],.009)
      g.box(j===1?m.glow:frost,[x,.432,.274],[.186,.021,.009])
      for(const d of signs)fastener(g,[x+.119*d,.139,.274],.014)
      seep(job,[x,.182,.2725],.147,.032,x)
    }
  }
  g.box(m.frame,[0,.623,-.222],[1.049,.389,.114],.047)
  g.box(m.panel,[0,.706,-.161],[.784,.223,.043],.024)
  g.box(lens,[0,.719,-.137],[.476,.139,.023],.021)
  stamp(g,'R2',[0,.723,-.126],.088,m.glow)
  if(fine) {
    for(const s of signs) {
      g.box(oxide,[s*.505,.668,-.212],[.069,.227,.135],.019)
      g.box(plate,[s*.404,.684,-.281],[.171,.249,.046],.027)
      for(let j=0;j<6;j++)g.box(zinc,[s*.409,.629+j*.025,-.302],[.124,.009,.017])
    }
    strike(job,[.068,.682,-.126],.099,.022,.713)
  }
}

const plate=metal.carbon(0x303439)
const frost=metal.satin(0xa6b8b5)
const casing=metal.satin(0x515759)
function cyclone(job:Job) {
  const {g,m,fine}=job
  const n=fine?24:12
  const o:V=[0,0,0]
  // Spur drive from an old dust extractor. One clear return on the near
  // side lets an attendant index a wet sunshade over the suction boot.
  g.turn(lead,o,[[0,0],[0,.268],[.034,.303],[.071,.296],[.084,.251],[.106,.171],[.121,0]],n,vertical)
  g.turn(tint(m.panel,.71),o,[[.067,.138],[.137,.136],[.237,.091],[.417,.109],
    [.503,.138],[.659,.112],[.791,.084],[.871,.099],[.914,.069],[.917,0]],n,vertical)
  g.band(blackened,o,.436,.531,.155,.097,.017,n,vertical)
  g.band(oxide,o,.467,.497,.178,.141,.006,n,vertical)
  g.band(m.frame,o,.813,.871,.143,.087,.008,n,vertical)
  for(let j=0;j<5;j++) {
    const a=tau*j/5
    const radius=.246
    const foot=radial(a,radius,.089)
    const rim=radial(a,radius,.487)
    g.pipe(zinc,radial(a,.089,.132),foot,.023,8)
    g.pipe(oxide,radial(a,.124,.483),rim,.024,7)
    g.band(lead,rim,-.017,.043,.108,.084,.006,n,vertical)
    g.band(cable,rim,.038,.057,.101,.073,.005,n,vertical)
    feet(job,foot)
    if(j!==0)umbrella(job,foot,[0,.724,.632,.573,.702][j],j-1)
    if(fine) {
      const u=radial(a,.187,.51)
      g.pipe(brass,u,add(u,[0,.043,0]),.017,6)
      g.pipe(blackened,radial(a,.091,.287),radial(a,.083,.423),.031,7)
    }
  }
  if(fine) {
    for(let i=0;i<13;i++) {
      const a=tau*i/13
      g.pipe(i===2?m.accent:cap,radial(a,.113,.654),radial(a,.096,.794),.014,6)
    }
    for(let i=0;i<8;i++) {
      const a=tau*i/8
      g.pipe(zinc,radial(a,.128,.171),radial(a,.093,.343),.017,6)
    }
    g.band(brass,o,.873,.899,.101,.082,.004,n,vertical)
    g.pipe(rubber,[0,.894,0],[0,.966,0],.039,10)
    g.pipe(lead,[0,.951,0],[.115,.948,0],.024,7)
  }
}

export function dryingStand(job:Job) {
  if(job.ice)deicer(job)
  else if(job.dry)cyclone(job)
  else coatCheck(job)
}
