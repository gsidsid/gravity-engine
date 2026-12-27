// Sole exchange and repair. One boot is being stretched on the ram.
// Scoured pairs, new heels and tied job chits remain on the shop side.
import { type V, X, Z } from '../../vessel/geometry'
import { type Bench, sides, upright, coal } from './craft.ts'
import { aged, ash, blueing, boltSet, brass, iron, label, scuffs, vent } from './fabrication.ts'
import { extract, harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, scale, tar, webbing } from './salvage.ts'
import { bins, jobs, signCase, sill } from './trade.ts'
import { boot } from './domestic.ts'
import { arch } from './architecture.ts'
import { cheek } from './machinery.ts'
import { cone, denim } from './thread.ts'
import { cubic, strand } from './tailor.ts'
import { register } from './orders.ts'
import { dial } from './service.ts'

const level=.912

function press(b:Bench,[x,y,z]:V){
  const {g,m,fine,n}=b
  g.box(m.frame,[x,y+.039,z],[.394,.083,.532],.014)
  g.box(aged(iron,.677),[x,y+.112,z],[.294,.104,.412],.013)
  g.box(aged(m.trim,.819),[x,y+.175,z],[.231,.028,.377],.011)
  boot(b,[x,y+.189,z-.024],aged(scale,.738))
  g.box(aged(m.frame,.716),[x,y+.339,z-.216],[.181,.652,.134],.017)
  g.box(aged(m.panel,.648),[x,y+.621,z-.081],[.214,.112,.399],.019)
  const c:V=[x,0,z-.051]
  g.band(aged(m.trim,.819),c,y+.488,y+.723,.061,0,.009,n,upright)
  g.band(iron,c,y+.367,y+.771,.041,0,.007,n,upright)
  g.pipe(iron,[x-.141,y+.753,z-.053],[x+.127,y+.751,z-.049],.019,9)
  g.pipe(aged(m.inlay,.774),[x+.069,y+.752,z-.053],[x+.22,y+.752,z-.048],.026,n)
  if(fine){
    g.box(mill,[x,y+.607,z+.113],[.171,.096,.04],.009)
    label(b,[x,y+.608,z+.133],.131,.057,'LAST',linen,tar,true)
    boltSet(b,[x,y+.112,z+.206],.243,.061,.015)
  }
}

function tools(b:Bench,x:number,z:number){
  const {g,m,fine,n}=b
  const y=level
  // A low leather work pad, stacked heel stock and a cross-peen hammer.
  g.box(aged(oxide,.842),[x,y+.012,z],[.59,.026,.54],.006)
  for(const s of sides)for(let i=0;i<3;i++){
    const h=y+.023+i*.024
    g.loft(i===1?webbing:i?ash:tar,[[0,.083,.056,.027],[.026,.081,.053,.032]],[x+s*.089,h,z-.122],upright)
  }
  const a:V=[x-.196,y+.039,z+.167],c:V=[x+.156,y+.068,z+.071]
  g.pipe(aged(m.inlay,.763),a,c,.021,9,.016)
  g.pipe(pewter,[c[0],c[1],c[2]-.071],[c[0],c[1],c[2]+.082],.043,n,.027)
  g.pipe(iron,[c[0],c[1],c[2]-.079],[c[0],c[1],c[2]-.043],.046,n)
  cone(b,[x-.208,y+.023,z-.149],.051,.139,linen)
  if(fine){
    const cord=cubic([x-.196,y+.071,z-.123],[x-.307,y+.047,z+.041],[x-.114,y+.012,z+.018],[x+.037,y+.027,z+.189],21)
    strand(b,tar,cord,.003,6)
    for(let j=-2;j<=2;j++)g.pipe(aged(brass,.736),[x+.216+j*.013,y+.023,z-.167],[x+.219+j*.014,y+.043,z-.133],.004,7)
    scuffs(b,[x-.244,y+.014,z+.27],X,Z,.463,.01,29,scale,9)
  }
}

function treadle(b:Bench){
  const {g,m,n,fine,tube}=b
  g.box(mill,[0,.057,-.013],[2.909,.114,1.142],.023)
  for(const s of sides){
    const x=1.137*s
    arch(b,aged(m.frame,.713),[[x+.076*s,.068],[x,.473],[x-.082*s,.861]],.217,.104,.227)
    g.box(aged(m.inlay,.647),[x,.447,-.224],[.171,.747,.256],.014)
    g.box(iron,[x,.146,.016],[.277,.111,.829],.013)
  }
  g.box(ash,[0,.527,-.124],[2.243,.104,.237],.017)
  bins(b,[.524,.143,.053],.839,.639,3,aged(m.panel,.743),2)
  g.box(mill,[.497,.123,.132],[.869,.096,.591],.011)
  sill(b,[0,level,-.019],2.875,1.079,aged(m.inlay,.821))
  press(b,[-1.113,level,.033])
  tools(b,-.491,.16)
  register(b,[.947,level,.231],'9 50')
  for(const s of sides)boot(b,[.314+.108*s,level,.167])
  jobs(b,[.314,level,-.264],.872,['52','91','94'],.617)
  tube(ash,[[-1.22,.713,-.452],[-1.212,1.947,-.461],[1.17,1.917,-.443],[1.17,.81,-.439]],.033,.094)
  g.box(aged(blueing,.813),[-.253,1.829,-.421],[1.803,.316,.103],.019)
  signCase(b,[-.253,1.831,-.319],1.674,.226,'SOLE WORK',mill,aged(linen,1.131))
  const c:V=[-.483,.431,.273]
  g.pipe(ash,[-.483,.43,-.151],[-.483,.43,.461],.053,n)
  g.band(aged(m.trim,.673),c,.033,.129,.278,.233,.012,n*2,[Z,X,[0,1,0]])
  for(let j=0;j<5;j++){
    const a=j*1.2566
    g.beam(iron,[-.483+.038*Math.sin(a),.43+.038*Math.cos(a),.334],[-.483+.242*Math.sin(a),.43+.242*Math.cos(a),.334],.031,.022,.003)
  }
  if(fine){
    g.pipe(iron,[-.882,.114,.087],[-.851,.389,.327],.016,8)
    g.box(iron,[-.889,.121,.126],[.206,.077,.314],.011)
    harness(b,[-1.213,1.87,-.455],[1.186,1.894,-.451],.272,tar,2,.011)
  }
}

function radiants(b:Bench){
  const {g,m,fine}=b
  g.box(blueing,[0,.071,-.064],[2.891,.142,1.018],.038)
  g.box(m.frame,[.311,.456,-.097],[1.921,.713,.781],.044)
  for(const x of [-.288,.608])vent(b,[x,.489,.294],.711,.439,aged(m.inlay,.839),8)
  g.box(aged(m.panel,.961),[1.174,.924,-.103],[.621,1.623,.923],.091)
  g.box(aged(m.inlay,.714),[1.166,1.266,.332],[.463,.839,.177],.044)
  dial(b,[1.156,1.457,.411],.171)
  g.box(coal,[1.161,1.11,.423],[.33,.14,.021])
  g.box(m.glow,[1.163,1.117,.432],[.242,.023,.012])
  sill(b,[.143,level,-.01],1.629,1.093,aged(m.panel,.764))
  press(b,[-.381,level,.041])
  register(b,[.482,level,.147],'8 25')
  for(const j of [-1,1])cheek(b,m.panel,-1.025+j*.359,.124,[[.122,-.424],[.146,.261],[1.884,.368],[2.127,-.236],[1.836,-.469]])
  g.box(aged(m.frame,.821),[-1.022,1.069,-.294],[.763,1.907,.229],.036)
  for(let i=0;i<3;i++){
    const y=.361+i*.477
    g.box(ash,[-1.026,y,.037],[.811,.104,.57],.017)
    g.box(m.glow,[-1.026,y,.32],[.559,.029,.021])
    if(i!==1)for(const s of sides)boot(b,[-1.031+s*.143,y+.052,.023],i?denim:haze)
    else label(b,[-1.019,y+.206,-.1795],.289,.103,'VACANT',ash,linen)
  }
  g.box(blueing,[-.987,1.924,-.009],[.861,.267,.691],.056)
  signCase(b,[-.994,1.901,.329],.711,.17,'DRY',mill,m.signal)
  if(fine){
    for(const s of sides)patch(b,[1.174+.31*s,.601,-.083],[s,0,0],.491,.381,aged(m.inlay,.766))
    g.box(iron,[1.231,1.172,-.539],[.331,.612,.126],.023)
    harness(b,[-.741,.757,-.23],[.827,.553,-.409],.231,oxide,2,.019)
  }
}

function grit(b:Bench){
  const {g,m,fine}=b
  g.box(oxide,[0,.062,-.056],[3.041,.124,1.163],.011)
  for(const x of [-1.291,-.674,.219,1.246]){
    cheek(b,aged(m.panel,.511),x,.174,[[.098,-.456],[.12,.337],[.847,.482],[.853,-.47]])
    g.box(mill,[x,.181,.04],[.259,.171,.911],.011)
  }
  sill(b,[0,level,-.037],2.986,1.031,aged(m.trim,.721))
  g.box(m.frame,[.068,.602,.231],[2.401,.29,.337],.017)
  signCase(b,[.04,.616,.403],1.431,.226,'SOLE FIT',aged(m.inlay,.611),linen)
  tools(b,.083,.078)
  press(b,[.72,level,.083])
  register(b,[-.937,level,.107],'6 50')
  g.box(aged(m.inlay,.826),[1.147,1.214,-.204],[.523,.724,.513],.031)
  extract(b,[1.166,1.272,.073],.212)
  g.box(mill,[.679,1.623,-.211],[1.419,.112,.379],.011)
  for(let j=0;j<3;j++)boot(b,[.181+.267*j,1.68,-.176],j===1?ash:aged(scale,.87))
  mesh(b,[1.443,1.371,-.076],X,.731,.917,.117,aged(m.frame,.861))
  g.box(iron,[1.394,1.384,-.361],[.152,.942,.117],.009)
  if(fine){
    for(let i=0;i<6;i++){
      const x=.096+.166*i
      g.pipe(m.trim,[x,1.63,-.137],[x,1.609,.023],.009,8)
      strand(b,i%2?oxide:webbing,cubic([x,1.621,.016],[x-.137,1.298,.094],[x+.052,1.237,.101],[x,1.612,.012],15),.005,6)
    }
    runoff(b,[-.667,.69,.4],Z,.286,.161,tar,21,16)
    g.box(ash,[-1.163,.97,-.309],[.361,.143,.213],.017)
    label(b,[-1.161,.973,-.2025],.252,.063,'GRIT',linen,tar,true)
  }
}

export function cobbler(b:Bench){
  if(b.theme==='alpine')treadle(b)
  else if(b.theme==='ice')radiants(b)
  else grit(b)
}
