// District call line. The handset and horn are physical transducers.
// They address the same bay, under three different kinds of shelter.
import { type V, X, Z, tau, add, unit, sub, mul, dot, cross } from '../../vessel/geometry'
import { type Bench, sides, forward, web, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, plate, scuffs } from './fabrication.ts'
import { harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, scale, tar, webbing } from './salvage.ts'
import { hood } from './shelter.ts'
import { arch } from './architecture.ts'
import { cheek, push, shoe } from './machinery.ts'
import { letters } from './signs.ts'
import { cubic, strand } from './tailor.ts'

function receiver(b:Bench,[x,y,z]:V){
  const {g,n,fine,m}=b
  g.box(aged(m.frame,.619),[x,y,z+.034],[.451,.602,.211],.037)
  plate(b,[x,y,z+.14],.408,.551,.069,aged(m.panel,.727),.047)
  g.box(blueing,[x+.034,y+.124,z+.173],[.274,.174,.057],.017)
  g.box(m.glass,[x+.035,y+.124,z+.202],[.241,.143,.019],.007)
  letters(b,'48',[x+.033,y+.127,z+.213],.092,m.signal)
  for(let i=-1;i<=1;i++)for(let j=0;j<4;j++){
    const x0=x+.035+.066*i,y0=y-.025-j*.057
    g.box(aged(iron,.782),[x0,y0,z+.181],[.057,.048,.037],.008)
    if(fine)letters(b,j===3?['X','0','E'][i+1]:String(j*3+i+2),[x0,y0,z+.201],.028,linen)
  }
  const u=x-.247
  g.box(mill,[u,y,z+.137],[.196,.561,.112],.018)
  g.box(aged(ash,.681),[u,y,z+.205],[.147,.438,.049],.019)
  g.box(aged(blueing,.768),[u,y,z+.261],[.073,.397,.071],.023)
  for(const s of sides){
    g.box(iron,[u,y+s*.133,z+.225],[.153,.067,.086],.013)
    const c:V=[u,y+s*.173,z+.226]
    g.band(aged(m.frame,.881),c,-.064,.087,.078,0,.023,n,forward)
    g.band(aged(m.trim,.724),c,.069,.101,.068,.046,.006,n,forward)
    g.band(coal,c,.081,.096,.052,0,.004,n,forward)
    if(fine)for(let i=-2;i<=2;i++)g.box(ash,[u,y+s*.173+i*.014,z+.3248],[i%2?.079:.068,.005,.006])
  }
  // The hanging lead is a helical coil around a slack cubic centreline.
  const count=fine?74:8
  const bend:V=[u-.061,y-.496,z+.515],bend2:V=[x+.105,y-.491,z+.526]
  const path=[
    ...cubic([u,y-.183,z+.26],[u-.038,y-.276,z+.344],[u-.063,y-.227,z+.538],bend,count).slice(0,-1),
    ...cubic(bend,[u-.061,y-.818,z+.488],[x+.105,y-.823,z+.447],bend2,count).slice(0,-1),
    ...cubic(bend2,[x+.108,y-.191,z+.56],[x+.091,y-.317,z+.399],[x+.096,y-.259,z+.062],count),
  ]
  let normal=X
  const cable=path.map((c,i):V=>{
    if(!fine)return c
    const tangent=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]))
    normal=unit(sub(normal,mul(tangent,dot(normal,tangent))))
    const a=i*.793
    return add(c,add(mul(normal,.0095*Math.cos(a)),mul(cross(tangent,normal),.0095*Math.sin(a))))
  })
  strand(b,webbing,cable,fine?.0036:.007,6)
  if(fine){
    boltSet(b,[x+.017,y,z+.1745],.298,.479,.017)
    scuffs(b,[x-.047,y-.223,z+.1745],X,Z,.193,.008,81)
  }
}

function rainBox(b:Bench){
  const {g,m,fine}=b
  shoe(b,0,.031,1.382,1.202,.126,aged(ash,.846))
  g.box(aged(m.frame,.773),[0,1.162,-.479],[1.173,2.264,.17],.027)
  for(const s of sides){
    const x=s*.578
    for(const z of [-.456,.428]){
      g.box(iron,[x,1.177,z],[.103,2.241,.127],.014)
      g.box(aged(m.inlay,.571),[x,1.222,z+.055],[.133,1.819,.081],.012)
      g.box(blueing,[x,.231,z],[.152,.247,.243],.017)
    }
    mesh(b,[s*.594,1.45,.018],[s,0,0],.859,1.42,.131,aged(iron,.736))
    g.box(aged(m.panel,.654),[x,.437,-.022],[.129,.651,.921],.014)
    if(fine){
      g.box(aged(pewter,.787),[x,.539,.511],[.085,.451,.046],.009)
      for(const y of [.392,.698])bolt(b,[x,y,.534],.027)
      patch(b,[s*.6425,.431,-.013],[s,0,0],.687,.416,aged(m.panel,.693))
      runoff(b,[x,1.891,.5235],Z,.106,.759,oxide,s+39,11)
    }
  }
  g.box(iron,[0,1.06,-.216],[.904,.09,.445],.012)
  g.box(aged(m.inlay,.742),[0,1.117,-.213],[.943,.049,.496],.011)
  receiver(b,[.073,1.516,-.371])
  g.box(blueing,[0,2.13,.413],[1.168,.216,.153],.021)
  letters(b,'CALL 48',[0,2.13,.491],.097,linen)
  if(fine){
    g.box(mill,[0,1.59,-.568],[.863,.649,.117],.023)
    patch(b,[0,1.601,-.6265],[0,0,-1],.623,.491,haze)
    g.pipe(pewter,[.381,.133,-.564],[.381,2.217,-.576],.026,9)
  }
}

function heaters(b:Bench){
  const {g,m,fine,n}=b
  shoe(b,0,.019,1.111,1.109,.134,mill)
  g.box(aged(m.inlay,.731),[0,1.232,-.316],[1.031,2.168,.251],.052)
  for(const s of sides){
    const x=s*.532
    cheek(b,aged(m.panel,.83),x,.277,[
      [.114,-.341],[.134,-.087],[.961,.373],[1.703,.49],[2.218,.318],[2.321,-.278],[1.877,-.497],[.556,-.529],
    ])
    web(b,m.inlay,x,.192,.042,[[.155,-.081],[.962,.382],[1.692,.493],[2.227,.312]])
    g.box(blueing,[x,1.707,.493],[.142,.193,.072],.014)
    g.box(m.glow,[x,1.708,.526],[.043,.143,.021],.007)
    if(fine){
      patch(b,[.6705*s,1.22,.016],[s,0,0],.447,.714,aged(m.panel,.699))
      g.pipe(iron,[.392*s,1.771,-.048],[.391*s,.671,-.053],.043,n)
    }
  }
  g.box(m.frame,[0,1.27,-.183],[.666,1.416,.296],.081)
  plate(b,[0,1.376,-.019],.512,1.106,.118,aged(m.panel,.768),.061)
  const face:V=[0,1.547,.046]
  g.band(iron,face,-.061,.051,.216,0,.021,n*2,forward)
  g.band(ash,face,.016,.052,.173,.152,.009,n*2,forward)
  g.band(tar,face,.029,.047,.159,0,.004,n*2,forward)
  for(let i=-4;i<=4;i++){
    const y=1.547+i*.031
    const w=Math.sqrt(.166**2-(i*.031)**2)
    g.pipe(pewter,[-w,y,.095],[w,y,.095],.008,7)
  }
  push(b,[0,1.134,.04],.078,aged(m.accent,.758))
  label(b,[0,.958,.04],.251,.067,'HOLD',linen,tar,true)
  plate(b,[0,1.994,-.073],.812,.198,.328,blueing,.041)
  letters(b,'CALL 48',[0,1.993,.0925],.093,m.signal)
  if(fine){
    boltSet(b,[0,1.397,.04],.411,.903,.027)
    patch(b,[0,1.452,-.4415],[0,0,-1],.741,.637,haze)
    g.box(aged(m.inlay,.891),[0,.381,-.201],[.818,.519,.237],.023)
  }
}

function horn(b:Bench,c:V){
  const {g,fine,n}=b
  g.turn(aged(scale,.821),c,[[-.077,.056],[.061,.076],[.139,.108],[.21,.214],[.241,.272],[.263,.27],[.263,.236],[.239,.231],[.165,.106],[.089,.059],[.051,.022],[.051,0]],n*2,forward)
  g.band(iron,c,.243,.268,.279,.242,.008,n*2,forward)
  g.band(aged(ash,.77),c,.047,.188,.064,0,.009,n,forward)
  if(fine)for(let i=0;i<6;i++){
    const a=i*tau/6
    const at=(r:number,d:number):V=>[c[0]+r*Math.sin(a),c[1]+r*Math.cos(a),c[2]+d]
    g.pipe(pewter,at(.049,.138),at(.229,.248),.008,7)
    bolt(b,at(.259,.268),.017)
  }
}

function hornLine(b:Bench){
  const {g,m,fine,n,tube}=b
  shoe(b,0,-.124,1.319,.913,.176,oxide)
  for(const s of sides){
    const x=.487*s
    g.pipe(iron,[x,.145,-.399],[x,2.343,-.383],.052,n)
    g.pipe(aged(m.trim,.636),[x,.154,.161],[x,2.252,-.381],.047,n)
    g.box(aged(m.panel,.569),[x,.293,-.119],[.171,.281,.679],.029)
    tube(pewter,[[x,1.563,-.279],[x,2.142,.393],[x,2.292,.438]],.027,.073)
    if(fine)patch(b,[x,.304,.2205],Z,.127,.173,ash)
  }
  g.box(blueing,[0,.967,-.099],[1.097,.231,.392],.026)
  g.box(aged(m.inlay,.761),[.017,1.564,-.241],[.852,1.167,.246],.031)
  g.box(iron,[0,2.131,-.195],[1.116,.186,.483],.017)
  g.pipe(pewter,[-.421,1.769,-.278],[.439,1.769,-.278],.091,n)
  horn(b,[-.058,1.733,-.112])
  g.box(aged(m.panel,.633),[-.054,1.291,-.031],[.601,.244,.247],.029)
  push(b,[-.219,1.286,.0925],.059,aged(brass,.741))
  label(b,[.049,1.316,.0925],.296,.059,'LINE',linen,tar,true)
  g.box(ash,[.056,1.247,.091],[.261,.047,.017],.005)
  g.box(m.signal,[.051,1.244,.099],[.174,.013,.008])
  const path:[number,number][]=[[-.434,2.077],[-.359,2.22],[.328,2.22],[.441,2.121]]
  arch(b,aged(m.trim,.758),path,.028,.079,.597)
  g.box(aged(m.frame,.713),[0,2.126,.248],[.69,.174,.169],.017)
  letters(b,'CALL 48',[0,2.126,.334],.083,linen)
  harness(b,[.269,.918,-.18],[-.449,1.156,-.329],.459,webbing,3,.019)
  if(fine){
    mesh(b,[0,.626,-.382],Z,1.021,.679,.113,mill)
    g.box(ash,[0,.976,.089],[.919,.161,.092],.014)
    scuffs(b,[-.351,.971,.135],X,Z,.734,.017,61,nickel,11)
    patch(b,[.036,1.527,-.364],[0,0,-1],.611,.387,mill)
    harness(b,[-.32,1.164,-.317],[.391,1.81,-.351],.126,tar,2,.014)
  }
}

export function line(b:Bench){
  hood(b,1.549,2.291,-.017,1.291)
  if(b.theme==='alpine')rainBox(b)
  else if(b.theme==='ice')heaters(b)
  else hornLine(b)
}
