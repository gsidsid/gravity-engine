// Forged links and hoist fittings. Fillets follow the curved bar rather
// than meeting in a flat-sided ring. Every second link turns 90 degrees.
import { type Coating, type V, X, Y, Z, add, mul, cross, sub, unit, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, coal, forward, sides } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, noise, scuffs } from './fabrication.ts'
import { black, haze, linen, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { skin, strand, cubic } from './tailor.ts'
import { bins, jobs, sill } from './trade.ts'
import { cheek, flaps } from './machinery.ts'
import { register } from './orders.ts'

export const forged=metal.turned(0x56514b), heating=metal.satin(0x625141), zinc=metal.satin(0x827f71), dull=metal.grit(0x3e3932)

function link(b:Bench,c:V,axis:V,stock:Coating){
  const rows:V[][]=[],ends=b.fine?6:4,n=b.fine?8:5,back=cross(Y,axis)
  for(let i=0;i<2;i++)for(let j=0;j<=ends;j++){
    const angle=(i+j/ends)*Math.PI
    const d=add(mul(axis,Math.cos(angle)),mul(Y,Math.sin(angle)))
    const o=add(add(c,mul(Y,i?-.024:.024)),mul(d,.037))
    rows.push(Array.from({length:n},(_,k)=>add(add(o,mul(d,.012*Math.cos(k*tau/n))),mul(back,.012*Math.sin(k*tau/n)))))
  }
  skin(b,stock,[...rows,rows[0]])
}

export function chain(b:Bench,[x,y,z]:V,count:number,offset=0){
  for(let j=0;j<count;j++){
    const a=((j+offset)%2)*Math.PI/2+.131
    link(b,[x,y-j*.095,z],[Math.cos(a),0,Math.sin(a)],aged(forged,.738+.357*noise(j+y)))
  }
}

// A sprung safety tongue spans the inside of the hook. The tapered point
// has room to swing under the keeper before the load takes up.
export function hook(b:Bench,c:V,r:number,stock:Coating){
  const {g,m,fine}=b
  const p=(x:number,y:number,z=0):V=>add(c,[x*r,y*r,z*r])
  const first=cubic(p(0,1.12),p(0,.59),p(-.78,.157),p(-.621,-.443),fine?13:7)
  const next=cubic(first.at(-1)!,p(-.462,-1.076),p(.681,-1.073),p(.588,.139),fine?14:8)
  const path=[...first,...next.slice(1)]
  strand(b,stock,path,path.map((_,j)=>r*(j<first.length?.219+.051*j/first.length:.266-.173*((j-first.length+1)/next.length)**2)),fine?12:7)
  g.pipe(aged(m.trim,.773),p(0,.912),p(0,1.344),.35*r,10)
  g.pipe(iron,p(0,.659,-.247),p(0,.659,.248),.132*r,9)
  g.beam(aged(nickel,.769),p(-.087,.68),p(.541,.014),.134*r,.116*r)
  if(fine)g.pipe(nickel,p(.011,.66,.213),p(.011,.66,.302),.084*r,8)
}

export function snatch(b:Bench,[x,y,z]:V,r:number,stock:Coating){
  const {g,m,fine,n}=b
  const c:V=[x,y,z]
  g.band(aged(iron,.86),c,-.51*r,.503*r,r,.369*r,.057*r,n*2,forward)
  g.band(aged(m.trim,.687),c,-.173*r,.176*r,1.053*r,.883*r,.03*r,n*2,forward)
  for(const s of sides){
    const d=s*.531*r
    g.band(stock,c,d-.101*r,d+.101*r,.85*r,0,.066*r,n*2,forward)
    g.box(aged(stock,.763),[x,y+.684*r,z+d],[.498*r,1.261*r,.211*r],.067*r)
  }
  g.pipe(ash,[x,y,z-.753*r],[x,y,z+.781*r],.271*r,10)
  g.pipe(pewter,[x,y,z+.724*r],[x,y,z+.861*r],.187*r,6)
  g.pipe(iron,[x,y+1.063*r,z-.694*r],[x,y+1.063*r,z+.706*r],.159*r,9)
  if(fine)for(let i=0;i<6;i++){
    const a=i*tau/6
    bolt(b,[x+.642*r*Math.cos(a),y+.642*r*Math.sin(a),z+.632*r],.124*r)
  }
}

export function traveller(b:Bench,c:V,nLinks:number,width:number){
  const {g,n,fine,m}=b
  const [x,y,z]=c
  for(const s of sides){
    const u=x+s*width*.39
    g.box(aged(m.frame,.681),[u,y-.118,z],[.089,.376,.296],.027)
    for(const k of sides){
      g.pipe(iron,[u-.083,y-.022,z+k*.092],[u+.077,y-.022,z+k*.092],.073,n)
      g.pipe(nickel,[u-.096,y-.022,z+k*.092],[u+.091,y-.022,z+k*.092],.039,9)
    }
  }
  g.box(aged(m.panel,.63),[x,y-.283,z],[width,.299,.357],.043)
  g.box(mill,[x,y-.308,z+.17],[width-.061,.164,.079],.014)
  label(b,[x,y-.309,z+.2095],width*.571,.091,'4 TON',linen,tar,true)
  chain(b,[x,y-.423,z],nLinks)
  const low=y-.423-(nLinks-1)*.095
  snatch(b,[x,low-.194,z],.154,aged(m.inlay,.813))
  hook(b,[x,low-.443,z],.141,aged(iron,.866))
  if(fine){
    boltSet(b,[x,y-.31,z+.2095],width-.13,.113,.023)
    g.box(ash,[x+width*.441,y-.392,z-.027],[.187,.211,.266],.014)
    runoff(b,[x-width*.308,y-.196,z+.1785],Z,.162,.081,oxide,13,8)
  }
}

export function shackle(b:Bench,c:V,r:number,stock:Coating){
  const {g,fine}=b
  const p=(x:number,y:number,z=0):V=>add(c,[x*r,y*r,z*r])
  const first=cubic(p(-.677,-.921),p(-.691,-.208),p(-1.23,.913),p(0,.946),fine?8:5)
  const next=cubic(first.at(-1)!,p(1.23,.913),p(.691,-.208),p(.677,-.921),fine?8:5)
  strand(b,stock,[...first,...next.slice(1)],.211*r,fine?9:6)
  for(const s of sides)g.pipe(stock,p(s*.48,-.921),p(s*.897,-.921),.379*r,10)
  g.pipe(iron,p(-1.051,-.921),p(1.064,-.921),.182*r,9)
  g.pipe(aged(brass,.69),p(.96,-.921),p(1.136,-.921),.253*r,6)
}

export function hangers(b:Bench,[x,y,z]:V,width:number){
  const {g,m,fine}=b
  const h=1.491
  g.box(aged(blueing,.689),[x,y,z],[width,h,.118],.029)
  for(const s of sides){
    const v=y+s*(h*.5-.047)
    g.box(aged(m.trim,.671),[x,v,z+.043],[width+.033,.059,.101],.011)
    boltSet(b,[x,v,z+.0935],width-.11,.016,.012)
  }
  for(let i=0;i<3;i++){
    const v=y+(1-i)*.419
    g.box(mill,[x,v+.139,z+.06],[width-.067,.09,.033],.006)
    for(let j=0;j<5;j++){
      const u=x+width*(j-2)*.194
      g.pipe(aged(nickel,.714),[u,v+.134,z+.031],[u,v+.134,z+.219],.014,8)
      if(i===0&&j===3)continue
      if(!i)shackle(b,[u,v+.049,z+.147],.111-.006*j,j%2?zinc:forged)
      else if(i===1){
        if(j===1)continue
        snatch(b,[u,v-.007,z+.161],.104,j%2?aged(m.panel,.819):haze)
      }else{
        g.band(aged(iron,.761),[u,v+.109,z+.139],-.027,.03,.058,.027,.007,9,forward)
        hook(b,[u,v-.022,z+.171],.096,j===1?aged(m.trim,.891):zinc)
      }
      if(fine){
        g.box(iron,[u-.094,v+.139,z+.081],[.126,.061,.023],.004)
        label(b,[u-.093,v+.139,z+.0925],.097,.046,''+(12+i*5+j),linen,black)
      }
    }
  }
}

// A compact three-strand lay. Choose a spine with a nonvertical XY
// projection so the transported section never becomes parallel to Z.
export function rope(b:Bench,a:V,c:V,d:V,e:V,r:number){
  const steps=b.fine?84:13, path=cubic(a,c,d,e,steps)
  strand(b,aged(zinc,.701),path,.834*r,b.fine?10:8)
  if(!b.fine)return
  for(let j=0;j<3;j++){
    const arc=path.map((p,i)=>{
      const t=unit(sub(path[Math.min(steps,i+1)],path[Math.max(i-1,0)]))
      const u=unit(cross(Z,t)),v=cross(t,u),phase=tau*(i/10+j/3)
      return add(add(p,mul(u,.618*r*Math.cos(phase))),mul(v,.618*r*Math.sin(phase)))
    })
    strand(b,aged(zinc,.791+.073*j),arc,.45*r,6)
  }
}

export function swageTable(b:Bench){
  const {g,m,fine,tube}=b
  const top=.942
  for(const x of [-2.018,-1.207,.491]){
    g.box(aged(m.frame,.813),[x,.468,1.237],[.177,.741,.743],.027)
    g.box(ash,[x,.186,1.221],[.237,.183,.873],.011)
  }
  g.box(blueing,[-.767,.511,1.097],[2.677,.328,.111],.019)
  g.box(iron,[-.224,.253,1.316],[1.308,.12,.66],.011)
  bins(b,[-.223,.286,1.323],1.219,.664,3,aged(m.panel,.844))
  sill(b,[-.783,top,1.217],3.014,.978,aged(m.trim,.682))
  register(b,[.204,top,1.316],'48')
  jobs(b,[-.397,top,.858],.857,['W4','W5','W9'],.716)
  // A bench swager with one length of rope still held in the jaws.
  const x=-1.67
  g.box(aged(oxide,.827),[x,1.027,1.211],[.768,.172,.711],.024)
  for(const s of sides)cheek(b,aged(m.inlay,.754),x+s*.209,.163,
    [[1.06,.978],[1.052,1.454],[1.127,1.528],[1.351,1.456],[1.402,1.091],[1.341,.986]])
  g.box(ash,[x,1.191,1.162],[.419,.177,.304],.013)
  g.box(nickel,[x,1.306,1.233],[.267,.073,.156],.009)
  g.pipe(iron,[x-.427,1.282,1.396],[x+.431,1.282,1.396],.062,b.n)
  g.pipe(aged(m.trim,.827),[x-.066,1.282,1.396],[x+.067,1.282,1.396],.119,b.n)
  g.beam(iron,[x-.368,1.272,1.396],[x-.409,1.811,1.212],.052,.066,.011)
  g.pipe(aged(m.panel,.809),[x-.409,1.736,1.24],[x-.44,1.937,1.167],.041,11)
  rope(b,[x,1.344,1.302],[-1.54,1.666,1.694],[-.929,1.293,1.61],[-.796,.962,1.529],.023)
  // The keeper is bolted to the worn face of the casting, ahead of
  // the lower jaw. Spring backs and fasteners hold the return cheeks.
  for(const s of sides){
    const u=x+s*.206
    g.box(aged(iron,.835),[u,1.209,1.49],[.139,.139,.106],.013)
    g.pipe(zinc,[u,1.225,1.523],[u,1.225,1.56],.051,11)
    g.pipe(mill,[u,1.225,1.549],[u,1.225,1.57],.029,6)
    g.band(aged(zinc,.677),[x,1.282,1.396],s*.343-.016,s*.343+.016,.086,.057,.004,10)
    g.pipe(heating,[x+s*.419,1.282,1.396],[x+s*.449,1.282,1.396],.044,7)
    if(fine){
      const p=x+s*.189
      g.box(aged(ash,.827),[p,1.39,1.149],[.097,.044,.156],.008)
      bolt(b,[p,1.412,1.108],.032,Y)
      bolt(b,[p,1.412,1.192],.032,Y)
      g.band(aged(iron,.678),[x,1.282,1.396],s*.057-.006,s*.057+.006,.122,.109,.003,17)
      g.band(aged(oxide,.625),[x,1.282,1.396],s*.023-.005,s*.023+.005,.123,.112,.003,17)
    }
  }
  // The cut end is caught in a slotted brass ferrule, still in the
  // sizing block on the tool mat.
  g.box(aged(ash,.661),[-.778,1.012,1.535],[.137,.094,.14],.013)
  g.pipe(aged(brass,.732),[-.798,1.006,1.534],[-.829,1.092,1.547],.044,11)
  g.pipe(aged(m.trim,.735),[-.817,1.059,1.541],[-.825,1.075,1.545],.049,12)
  g.box(mill,[-.646,.957,1.34],[.63,.033,.601],.008)
  for(const j of [0,1]){
    const x=-.743+j*.219
    g.band(pewter,[x,.98,1.207],-.036,.037,.084,.031,.007,10,[Y,Z,X])
    g.pipe(iron,[x,.967,1.207],[x,1.041,1.207],.018,8)
  }
  tube(ash,[[-.871,.97,1.517],[-.899,1.032,1.437],[-.796,1.112,1.36],[-.62,1.114,1.44],[-.558,.988,1.547]],.021,.063)
  g.box(aged(iron,.781),[-1.666,.55,1.496],[.743,.448,.147],.013)
  flaps(b,[-1.647,.576,1.568],.131,'0364')
  if(fine){
    g.box(ash,[x,1.028,1.566],[.271,.073,.017],.003)
    label(b,[x,1.028,1.5745],.226,.058,'25 KN',linen,tar,true)
    label(b,[-1.677,.431,1.5695],.311,.078,'SWAGE',linen,tar,true)
    scuffs(b,[-1.911,1.034,1.5665],X,Z,.554,.062,46,aged(coal,1.22),17)
    boltSet(b,[-1.669,1.029,1.5665],.667,.079,.019)
    g.box(ash,[-1.626,.568,.937],[.394,.489,.419],.021)
    for(let i=0;i<8;i++)g.box(iron,[-1.796+i*.046,.572,.73],[.021,.34,.036],.004)
    strand(b,coal,cubic([-1.676,.366,.781],[-1.758,.113,.466],[-1.974,.174,.637],[-1.981,.637,1.003],19),.017,7)
  }
}
