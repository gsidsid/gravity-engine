// Common hardware for open service windows. Callers specify the actual
// frame depth and mounting faces so fittings work on more than one shell.
import { type V, type Coating, X, Z } from '../../vessel/geometry'
import { type Bench, sides, forward, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, iron, label, nickel, noise, plate, scuffs } from './fabrication.ts'
import { haze, linen, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { letters } from './signs.ts'
import { arch } from './architecture.ts'
import { strand, cubic } from './tailor.ts'

export function signCase(b:Bench,[x,y,z]:V,width:number,h:number,sign:string,finish:Coating,type:Coating){
  const {g,m,fine}=b
  const cap=Math.min(.686*h,.883*width/(.907*sign.length))
  g.box(aged(m.frame,.743),[x,y,z],[width+.08,h+.087,.193],.023)
  g.box(aged(iron,.781),[x,y,z+.092],[width+.039,h+.048,.068],.011)
  g.box(coal,[x,y,z+.125],[width+.028,h+.029,.037],.009)
  plate(b,[x,y,z+.141],width,h,.046,finish,.027)
  letters(b,sign,[x,y,z+.1661],cap,type)
  if(!fine)return
  boltSet(b,[x,y,z+.164],width-.061,h-.069,.022)
  for(const s of sides){
    g.box(nickel,[x+s*(width*.5-.084),y+.5*h+.031,z+.091],[.067,.066,.173],.012)
    bolt(b,[x+s*(width*.5-.084),y+.5*h+.031,z+.1775],.019)
    runoff(b,[x+s*(width*.5-.063),y+h*.436,z+.164],Z,.067,.516*h,aged(finish,.693),31+s,7)
  }
}

// Irregular shuttered concrete with strapped formwork, open tie holes
// and the line where a worn form met a second pour.
export function casting(b:Bench,[x,y,z]:V,w:number,h:number,d:number,stock:Coating){
  const {g,fine}=b
  const front=z+.5*d
  g.box(aged(stock,.731),[x,y+h*.5,z],[w,h,d],.027)
  const rows=fine?Math.ceil(h/.837):2,pitch=h/rows
  for(let i=0;i<rows;i++){
    const body=aged(stock,.824+.216*noise(x*31+i)),v=y+(i+.5)*pitch
    g.box(body,[x,v,front-.012],[w-.012,pitch-.009,.061],.011)
    if(!fine)continue
    for(const s of sides){
      const u=x+s*w*.291
      g.band(aged(body,.713),[u,v,front+.0185],-.003,.007,.024,.014,.001,8,forward)
      g.pipe(tar,[u,v,front+.017],[u,v,front+.021],.016,8)
      runoff(b,[u,v-.018,front+.0185],Z,.049,pitch*.368,aged(body,.597),i*5.21+s,7)
    }
    runoff(b,[x,v+pitch*.467,front+.0185],Z,w*.81,pitch*.372,aged(body,.794),31+i+x,16)
  }
}

// A hinged receipt rail mounted to the back of a bench. Individual slips,
// clipped tags and an intermittent gas spring are readable from both aisles.
export function jobs(b:Bench,[x,y,z]:V,span:number,orders:string[],height=.592){
  const {g,m,fine}=b
  const top=y+height
  for(const s of sides){
    const u=x+s*(span*.5-.027)
    g.box(aged(iron,.761),[u,y+.023,z],[.079,.066,.108],.009)
    g.pipe(mill,[u,y+.024,z],[u,top+.018,z],.016,8)
    g.pipe(pewter,[u,top-.052,z],[u,top+.049,z],.023,10)
  }
  g.box(aged(m.inlay,.691),[x,top,z],[span+.036,.066,.047],.007)
  for(const [i,id] of orders.entries()){
    const u=x+(i-(orders.length-1)*.5)*(span-.102)/orders.length+.013*noise(i+1.947)
    const h=.132+.113*noise(i*.813+span),w=Math.min(.129,(span-.171)/orders.length)
    const stock=aged(linen,i===1?.818:1.133)
    g.box(stock,[u,top-.5*h,z+.023],[w,h,.006])
    g.box(aged(iron,.75),[u,top-.019,z+.028],[w*.41,.057,.034],.006)
    g.pipe(nickel,[u-.036,top-.019,z+.043],[u+.036,top-.019,z+.043],.007,8)
    if(fine){
      letters(b,id,[u,top-.076,z+.0275],Math.min(.031,w/(id.length+1)),tar)
      for(let j=0;j<4;j++)g.box(ash,[u-.006,top-.107-.009*j,z+.026],[w*(j%3?.719:.532),.003,.0016])
      g.beam(stock,[u,top-h+.002,z+.023],[u,top-h-.022,z+.038],.002,w*.982)
    }
  }
}

// Suspended task bar, including conduit, housings and a dark recessed
// underside. End bolts stand proud of the painted cover.
export function workBar(b:Bench,[x,y,z]:V,width:number,hanger:number){
  const {g,fine,m}=b
  for(const s of sides){
    const u=x+s*width*.413
    g.pipe(iron,[u,y,z],[u,y+hanger,z],.021,8)
    g.box(ash,[u,y+hanger-.006,z],[.098,.074,.142],.011)
    g.box(aged(m.trim,.759),[u,y+.041,z],[.057,.086,.193],.006)
    bolt(b,[u,y+.047,z+.0965],.027)
  }
  g.box(aged(iron,.821),[x,y,z],[width,.117,.18],.027)
  g.box(blueing,[x,y-.041,z],[width-.058,.061,.15],.012)
  g.box(m.glow,[x,y-.074,z],[width-.133,.023,.079],.008)
  if(fine){
    for(let j=-2;j<=2;j++)g.box(ash,[x+j*width*.182,y-.067,z],[.014,.06,.129],.003)
    const u=x-width*.417
    strand(b,tar,cubic([u,y+.027,z],[u-.19,y+.122,z-.119],[u+.043,y+hanger-.117,z-.096],[u,y+hanger,z],14),.013,7)
  }
  b.w.lamp([x,y-.112,z],0xf2dfb4,1.135,-.529)
}

export function sill(b:Bench,[x,y,z]:V,w:number,d:number,finish:Coating){
  const {g,fine}=b,front=z+d*.5
  g.box(mill,[x,y-.091,z],[w-.052,.087,d-.037],.014)
  g.box(coal,[x,y-.051,z],[w-.019,.029,d-.014],.007)
  g.box(finish,[x,y-.024,z],[w,.048,d],.009)
  g.box(aged(nickel,.812),[x,y-.055,front],[w-.047,.058,.024],.005)
  if(fine){
    scuffs(b,[x-w*.443,y-.049,front+.012],X,Z,w*.891,.016,29.9+x,oxide,Math.ceil(w*8))
    for(const s of sides)bolt(b,[x+s*(w*.5-.09),y-.052,front+.012],.021)
  }
}

// A drawer cabinet in a weathered welded angle frame. Opening one drawer
// exposes folded stock and a bin label. Top and handles clear the bench lip.
export function bins(b:Bench,[x,y,z]:V,w:number,d:number,rows:number,finish:Coating,open=-1){
  const {g,fine}=b,front=z+d*.5,pitch=.197
  g.box(mill,[x,y+.5*rows*pitch,z],[w,pitch*rows,d],.014)
  for(let i=0;i<rows;i++){
    const v=y+pitch*(i+.5),lead=i===open?.234:0
    if(lead){
      g.box(iron,[x,v-.063,front+.093],[w-.071,.04,.263],.011)
      for(const s of sides)g.box(ash,[x+s*(w*.5-.043),v,front+.113],[.026,.152,.244])
      for(let j=0;j<5;j++)g.box(j%3?haze:linen,[x+(j-2)*w*.16,v,front+.113],[w*.151,.093,.178],.007)
    }
    plate(b,[x,v,front+lead+.012],w-.029,pitch-.019,.047,aged(finish,.763+.169*noise(15+i+x)),.013)
    g.box(ash,[x,v+.012,front+lead+.037],[w*.497,.082,.019],.006)
    label(b,[x,v+.018,front+lead+.0465],w*.364,.057,'R'+(i+1),linen,tar,true)
    g.box(pewter,[x,v-.046,front+lead+.061],[w*.511,.022,.067],.005)
    if(fine){
      boltSet(b,[x,v,front+lead+.0355],w-.086,.119,.011)
      runoff(b,[x,v+.067,front+lead+.0355],Z,w*.718,.097,aged(finish,.439),28+i*2,8)
    }
  }
}

export function truss(b:Bench,x:number,y:number,z:number,w:number,h:number){
  const {g,fine}=b
  for(const s of sides){
    g.box(aged(iron,.786),[x,y+s*h*.5,z],[w,.079,.171],.008)
    for(const t of sides)bolt(b,[x+t*(w*.5-.112),y+s*h*.5,z+.0855],.042)
  }
  const count=Math.ceil(w/.411)
  arch(b,ash,Array.from({length:count+1},(_,i)=>[x+(i/count-.5)*(w-.143),y+(i%2?.5:-.5)*h]),z,.049,.106)
  if(fine)for(let i=1;i<count;i++){
    const u=x+(i/count-.5)*(w-.143),v=y+(i%2?.5:-.5)*h
    g.box(blueing,[u,v,z+.031],[.113,.114,.093],.007)
    bolt(b,[u,v,z+.0775],.027)
  }
}
