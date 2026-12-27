import { type V, X, Y, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, coal, steel } from './craft.ts'
import { aged, ash, blueing, bolt, brass, buff, iron, label, nickel, noise, plate, scuffs } from './fabrication.ts'
import { linen, oxide, pewter, tar } from './salvage.ts'
import { skin, strand } from './tailor.ts'
import { bag, line } from './weave.ts'
import { basket, loaf } from './bakery.ts'

const wood=metal.grit(0x684331), rye=metal.grit(0x784323), crumb=metal.grit(0xbb8d55)
const toast=metal.grit(0x985a2f), straw=metal.grit(0x916738), napkin=metal.grit(0x73634e)
const navy=metal.enamel(0x324959), porcelain=metal.ceramic(0x9ba6a4), ember=metal.enamel(0x7f3826)
const paper=metal.grit(0xaf946f), dark=metal.grit(0x452e22)

// Fired batons have different tapers, stretch marks and angled ears.
// The bottom crust is flattened where it sat on the hearth.
function baton(b:Bench,c:V,seed:number){
  const {g,fine}=b
  const steps=fine?21:10
  const p=(u:number,a:number,r=0):V=>{
    const end=Math.sqrt(1-.996*u**6),h=.041*end*(1+.048*Math.sin(8*u+3*a+seed)) + r
    return [c[0]+u*.193,c[1]+Math.max(-.033,h*Math.cos(a))+.004*Math.sin(u*4+seed),c[2]+h*Math.sin(a)+.008*Math.cos(u*3+seed)]
  }
  const rows=Array.from({length:steps+1},(_,i)=>Array.from({length:fine?19:10},(_,j)=>p(i*2/steps-1,tau*j/(fine?19:10))))
  const finish=aged(toast,.872+.234*noise(seed))
  skin(b,finish,rows)
  for(const s of sides)g.face(s===1?rows[steps]:rows[0],rye,[s,0,0])
  for(let j=0;j<5;j++){
    const q=-.77+j*.329
    const scar=line(fine?10:5,t=>p(q+t*.244,.682-t*1.303,-.0018))
    strand(b,aged(crumb,1.11),scar,scar.map((_,i)=>.002+.007*Math.sin(Math.PI*i/(scar.length-1))),6)
    if(fine)strand(b,aged(rye,.878),line(10,t=>p(q+.039+t*.244,.673-t*1.303,-.0009)),.0023,5)
  }
  if(fine)for(let i=0;i<24;i++){
    const u=noise(i+seed)*1.697-.85,a=2.18*noise(74*i+seed)-1.09
    g.pipe(i%3?aged(crumb,1.28):dark,p(u,a,-.004),p(u+.022,a+.077,.001),.0015,5)
  }
}

function breadRail(b:Bench){
  const {g,n,tube,fine}=b
  basket(b,[0,.0015,0],.491,.317)
  for(const s of sides){
    const x=.209*s
    tube(aged(iron,.816),[[x,.022,-.119],[x,.19,-.119],[x,.19,.113],[x,.022,.113]],.008,.036)
    g.turn(wood,[x,.19,0],[[-.069,.008],[-.063,.013],[-.049,.017],[.053,.017],[.067,.012],[.069,.008]],n,[Z,X,Y])
    for(const z of [-.059,.059])g.band(brass,[x,.19,z],-.006,.006,.017,.01,.001,n,[Z,X,Y])
  }
  for(let j=0;j<3;j++)baton(b,[0,.066+.003*(j%2),-.089+j*.091],3.91+j*11.318)
  for(let j=0;j<2;j++)baton(b,[-.006+j*.011,.123,-.046+j*.092],11.34+j*9.714)
  g.box(aged(wood,.718),[-.071,.074,.145],[.243,.059,.018],.005)
  label(b,[-.071,.075,.154],.179,.037,'RYE  5',buff,tar,true)
  if(fine)for(const s of sides)bolt(b,[-.071+s*.105,.074,.154],.011)
}

// Cut rye slices. The crust and interior share the same clipped corners,
// while the crumb hollows land on the actual exposed cut face.
function slice(b:Bench,x:number,z:number,j:number){
  const {g,fine}=b
  const h=.127+.013*noise(j+.319),d=.171+.008*noise(j-.714)
  const y=.048+h*.5
  g.box(aged(rye,.889+.179*noise(j)),[x,y,z],[.026,h,d],.009)
  for(const s of sides){
    const u=x+.013*s
    g.box(aged(crumb,.826+.169*noise(j+8)),[u,y+.002,z],[.002,h-.013,d-.019],.0007)
    if(fine&&(j===0&&s<0||j===10&&s>0||j===4||j===5))for(let i=0;i<28;i++){
      const v=y+.098*(noise(i*19+s)-.5),a=z+.131*(noise(i*3.71+j)-.5)
      g.pipe(aged(rye,.744+.407*noise(i)),[u,v,a],[u+.0016*s,v+.001,a],.001+.0025*noise(j+i),6)
    }
  }
  if(fine)for(let k=0;k<7;k++){
    const z0=z-.061+.118*noise(j*51+k)
    g.pipe(aged(crumb,.899+noise(k)*.326),[x-.003,y+h*.5-.001,z0],[x+.003,y+h*.5+.001,z0+.003],.0016,5)
  }
}

function ovenBox(b:Bench){
  const {g,n,fine}=b
  g.box(coal,[0,.009,-.003],[.416,.018,.252],.007)
  g.box(blueing,[0,.031,0],[.487,.034,.326],.011)
  g.box(navy,[0,.149,-.134],[.481,.239,.054],.012)
  g.box(blueing,[0,.163,-.11],[.423,.18,.019],.004)
  for(let i=0;i<8;i++)g.pipe(i===6?b.m.glow:aged(nickel,.824),[-.192,.117+i*.016,-.098],[.193,.117+i*.016,-.098],.004,7)
  for(const s of sides){
    const x=.223*s
    g.box(porcelain,[x,.121,-.01],[.043,.194,.289],.013)
    g.box(aged(navy,.843),[x,.126,.129],[.047,.166,.049],.009)
    g.pipe(steel,[x-.024,.207,-.099],[x+.024,.207,-.099],.021,n)
    for(const y of [.088,.178])bolt(b,[x,y,.1535],.016)
    g.box(blueing,[x+s*.021,.132,.012],[.009,.084,.139],.003)
    for(let k=0;k<6;k++)g.box(aged(nickel,.724),[x+s*.024,.102+.012*k,.016],[.009,.005,.109],.001)
  }
  // Hood folded back against the ceramic stops.
  g.box(aged(porcelain,.851),[0,.252,-.087],[.495,.041,.169],.013)
  g.box(navy,[0,.274,-.079],[.377,.014,.108],.006)
  for(let j=0;j<11;j++)slice(b,-.171+j*.03+(j>=5?.039:0),.017+.005*Math.sin(4*j),j)
  g.box(aged(navy,.788),[0,.074,.136],[.429,.066,.029],.006)
  plate(b,[-.081,.076,.154],.169,.051,.017,porcelain,.009)
  label(b,[-.081,.076,.1625],.108,.029,'D 8',ash,linen)
  g.box(ember,[.163,.078,.151],[.037,.023,.013],.003)
  if(fine)scuffs(b,[-.203,.029,.163],X,Z,.34,.004,38,pewter,17)
}

function flatbreads(b:Bench){
  const {g,fine}=b
  // Plaited basket. The change in interlace phase between courses puts
  // alternate uprights over the weft. The paper liner curls above the lip.
  const tray=bag(b,aged(straw,.686),[[0,.111,.181],[.021,.12,.202],[.051,.142,.218],[.092,.156,.227]],3.8,
    (a,y)=>[.003*Math.cos(9*a+y*11),y>.061?.006*Math.sin(8*a):0],fine?80:32,true)
  for(let j=0;j<7;j++){
    const y=.009+.013*j
    const count=fine?72:34
    const rows=Array.from({length:6},(_,k)=>Array.from({length:count},(_,i)=>{
      const a=tau*i/count,v=(k-2.5)*tau/5
      return tray(a,y+.006*Math.sin(v),.005+.003*Math.sin(15*a+Math.PI*j)+.006*Math.cos(v))
    }))
    skin(b,aged(straw,.742+.238*noise(j)),rows)
  }
  if(fine)for(let j=0;j<30;j++){
    const a=tau*(j+.5)/30
    strand(b,aged(straw,.844+.187*noise(j)),line(10,t=>tray(a,.006+t*.081,.003-.004*Math.sin(6.23*t*3+Math.PI*j))),.0048,5)
  }
  g.box(napkin,[0,.011,.002],[.331,.021,.212],.007)
  for(let j=0;j<2;j++){
    loaf(b,[-.086+j*.17,.021,.001],.095,11.71+17*j)
    loaf(b,[-.083+j*.158,.079,-.004],.096,26.49+j*3.1)
  }
  loaf(b,[.003,.136,.009],.133,9.023)
  const flap=(u:number,t:number):V=>{
    const drape=Math.sin(t*Math.PI*.73)
    return [u*(.188-.032*t),.033+.142*drape+.036*t+.009*Math.sin(u*9+t),-.125-.009*Math.cos(8*u+t)+.08*t**4]
  }
  const rows=Array.from({length:9},(_,j)=>line(24,t=>flap(t*2-1,j/8)))
  skin(b,paper,rows,false)
  skin(b,aged(paper,.741),rows.map(r=>[...r].reverse()),false)
  strand(b,aged(oxide,.712),rows[8],.003,5)
  g.box(aged(iron,.842),[-.067,.062,.145],[.101,.059,.02],.005)
  label(b,[-.067,.062,.155],.078,.037,'6',buff,tar,true)
  for(const s of sides)bolt(b,[-.067+s*.044,.062,.155],.008)
}

export function loafBasket(b:Bench){
  if(b.theme==='alpine')breadRail(b)
  else if(b.theme==='ice')ovenBox(b)
  else flatbreads(b)
}
