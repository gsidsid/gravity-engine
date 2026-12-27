// Three radically different ways of recolouring a work coat. In the
// uplands the cloth is wrung out over the vat. Under ice every drop is
// recovered. On the plateau the pigment is transferred on heated rolls.
import { type V, type Coating, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, coal, forward, sides, upright, web } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, iron, label, nickel, noise, vent } from './fabrication.ts'
import { black, cutout, extract, harness, haze, linen, mesh, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { bins, jobs, signCase, sill } from './trade.ts'
import { drape } from './domestic.ts'
import { dial, filter } from './service.ts'
import { cheek, flaps, push } from './machinery.ts'
import { denim, textile, threads } from './thread.ts'
import { register } from './orders.ts'

const top=.944
const slate=metal.grit(0x2d373f),indigo=metal.glass(0x212c3b),red=metal.grit(0x492d26)

function samples(b:Bench,[x,y,z]:V,jar:Coating,qty:number){
  const {g,m,n,fine}=b
  g.box(mill,[x,y+.017,z],[qty*.169+.041,.041,.192],.007)
  for(let i=0;i<qty;i++){
    const u=x+.169*(i-.5*(qty-1)),stock=threads[(i*3+1)%threads.length]
    const c:V=[u,y+.036,z+.009*noise(i+1)]
    const h=.151+.063*noise(i*2.69+3)
    g.turn(jar,c,[[0,0],[0,.056],[.013,.069],[h-.042,.069],[h-.023,.053],[h,.047],[h,0]],n,upright)
    g.band(stock,c,.034,h-.041,.071,.067,.001,n,upright)
    g.band(aged(m.trim,.687),c,h-.009,h+.012,.056,0,.003,n,upright)
    if(fine){
      g.box(mill,[u,y+.124,c[2]+.069],[.079,.051,.022],.003)
      label(b,[u,y+.124,c[2]+.08],.064,.031,''+(18+i),linen,tar)
      for(let j=0;j<3;j++)g.pipe(ash,[u-.039+j*.011,y+.044+h,c[2]],[u-.04+j*.011,y+.116+h+.021*j,c[2]+.061],.0045,6)
    }
  }
}

function vat(b:Bench,[x,y,z]:V){
  const {g,m,n,fine}=b
  const c:V=[x,y,z],count=fine?22:12
  g.turn(aged(m.inlay,.414),c,[[0,0],[0,.494],[.069,.542],[.812,.579],[.886,.567],[.886,.53],[.144,.477],[.127,0]],n*2,upright)
  for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count
    g.turn(aged(m.inlay,.54+.258*noise(14+i)),c,[[.044,.517],[.044,.548],[.862,.602],[.869,.559]],2,upright,a+.003,a+2*Math.PI/count-.003)
  }
  for(const [h,r] of [[.068,.578],[.532,.602],[.798,.619]]){
    g.band(aged(iron,.765),c,h,h+.049,r,r-.043,.009,n*2,upright)
    g.box(oxide,[x,y+h+.022,z+r-.003],[.168,.083,.037],.006)
    boltSet(b,[x,y+h+.023,z+r+.0155],.123,.041,.019)
  }
  g.pipe(indigo,[x,y+.731,z],[x,y+.784,z],.538,n*2)
  for(const s of sides){
    const u=x+s*.423
    g.box(iron,[u,y+.844,z],[.093,.057,.959],.008)
    g.box(ash,[u,y+1.002,z-.023],[.079,.379,.164],.017)
    for(const v of [1.039,1.194]){
      g.band(pewter,[x,y+v,z-.026],s*.427-.035,s*.427+.035,.061,0,.011,n)
    }
  }
  for(const v of [1.039,1.194]){
    g.band(aged(m.frame,.84),[x,y+v,z-.026],-.394,.396,.079,0,.014,n)
    g.pipe(iron,[x-.493,y+v,z-.026],[x+.489,y+v,z-.026],.032,n)
  }
  web(b,slate,x,.431,.009,[[.772,-.301],[1.026,-.199],[1.113,-.112],[1.117,.067],[1.051,.114],[.96,.147],[.793,.174],[.767,.239]].map(([v,p])=>[v+y,p+z]))
  if(fine){
    for(const s of sides){
      const u=x+.197*s
      g.pipe(haze,[u,y+.749,z-.182],[u,y+1.122,z-.087],.009,7)
      g.pipe(haze,[u,y+.749,z+.229],[u,y+1.112,z+.104],.009,7)
    }
    const u=x-.486
    g.beam(aged(iron,.771),[u,y+1.194,z-.022],[u,y+1.347,z+.167],.037,.033,.007)
    g.pipe(aged(m.inlay,.812),[u+.024,y+1.347,z+.167],[u-.133,y+1.347,z+.167],.029,11)
  }
}

function river(b:Bench){
  const {g,m,fine,tube}=b
  g.box(ash,[0,.078,-.011],[3.37,.156,1.473],.016)
  vat(b,[-1.024,.153,-.037])
  for(const s of sides){
    const u=.613+.781*s
    g.box(aged(m.inlay,.706),[u,.498,-.036],[.16,.749,.889],.023)
    g.box(mill,[u,.218,-.029],[.246,.181,1.137],.009)
  }
  sill(b,[.589,top,.017],2.017,1.182,aged(m.inlay,.911))
  g.box(tar,[.611,.523,.129],[1.688,.63,.581],.022)
  bins(b,[.614,.223,.139],1.304,.727,3,aged(m.panel,.679))
  register(b,[1.133,top,.287],'4 85')
  samples(b,[.173,top,.29],aged(m.panel,.684),5)
  jobs(b,[.023,top,-.267],.779,['62','63'],.631)
  tube(ash,[[-.241,.58,-.447],[-.241,2.164,-.487],[1.453,2.17,-.472],[1.453,.62,-.422]],.041,.116)
  g.pipe(iron,[.291,1.864,-.453],[1.486,1.864,-.453],.023,11)
  g.pipe(iron,[.325,1.857,-.453],[.325,2.167,-.451],.016,9)
  drape(b,[.793,1.864,-.453],.746,.763,denim,2.55)
  signCase(b,[.592,2.094,-.391],1.34,.243,'DYE LOT',mill,linen)
  if(fine){
    tube(aged(m.trim,.793),[[-1.122,.176,-.449],[-1.122,1.462,-.556],[-.37,1.461,-.553],[-.173,.711,-.503]],.029,.088)
    harness(b,[-.216,2.081,-.496],[1.371,2.131,-.464],.186,tar,2,.014)
  }
}

function drum(b:Bench){
  const {g,m,fine,n,tube}=b
  g.box(aged(m.frame,.82),[0,.106,.019],[3.281,.212,1.206],.047)
  const c:V=[.746,.942,.214]
  g.box(aged(m.panel,.822),[.744,1.008,-.094],[1.67,1.719,1.178],.128)
  g.band(mill,c,.219,.373,.734,0,.038,n*3,forward)
  g.band(coal,c,.345,.466,.666,.521,.029,n*3,forward)
  g.band(aged(m.trim,.813),c,.376,.479,.644,.553,.018,n*3,forward)
  g.band(aged(m.glass,.676),c,.328,.454,.563,0,.047,n*3,forward)
  g.box(ash,[.155,.962,.677],[.181,.43,.17],.027)
  for(const s of sides){
    g.box(pewter,[.162,.949+s*.151,.753],[.171,.077,.066],.009)
    bolt(b,[.169,.949+s*.151,.786],.028)
    g.box(iron,[1.32,.967+s*.164,.697],[.143,.069,.139],.014)
  }
  g.pipe(aged(m.inlay,.677),[1.333,.769,.758],[1.333,1.164,.758],.037,11)
  g.box(aged(m.frame,.734),[.77,1.868,-.214],[1.463,.428,.89],.056)
  signCase(b,[.57,1.997,.427],.92,.237,'TINT',aged(m.inlay,.689),m.glow)
  g.box(blueing,[.694,1.984,.319],[1.274,.333,.231],.031)
  dial(b,[1.252,1.995,.435],.138)
  tube(aged(nickel,.716),[[.314,2.033,-.427],[.31,2.276,-.431],[1.221,2.274,-.431],[1.214,2.052,-.438]],.061,.119)
  g.box(blueing,[-.834,.51,-.007],[1.439,.683,.947],.039)
  sill(b,[-.847,top,.054],1.573,1.132,aged(m.trim,.711))
  vent(b,[-1.083,.531,.467],.799,.423,m.inlay,9)
  cutout(b,[-.375,.522,.472],.444,.48,'D3')
  register(b,[-1.19,top,.194],'7 30')
  samples(b,[-.483,top,.314],aged(m.panel,.911),3)
  for(const i of [0,1,2]){
    const x=-1.189+.363*i
    filter(b,[x,top,-.317],.624,.141,threads[i*2+1],'P'+(i+1))
    tube(aged(m.inlay,.731),[[x,1.553,-.315],[x,1.711,-.294],[.327,1.725,-.289]],.036,.081)
  }
  if(fine){
    g.turn(aged(m.glass,.844),c,[[.453,.479],[.458,.483],[.458,.491],[.452,.498]],17,forward,.63,2.29)
    g.turn(aged(m.glass,.551),c,[[.45,.452],[.457,.456],[.457,.462],[.45,.466]],18,forward,2.81,5.977)
    g.box(tar,[.748,.487,.665],[.271,.083,.031],.006)
    label(b,[.747,.488,.6805],.228,.051,'RETURN',linen,tar,true)
    for(let j=0;j<14;j++){
      const a=j*.4488
      bolt(b,[c[0]+.608*Math.cos(a),c[1]+.608*Math.sin(a),.693],.022)
    }
    g.box(mill,[.728,.93,-.661],[1.277,1.277,.128],.056)
    patchRear(b)
    harness(b,[-1.166,.751,-.363],[.579,.623,-.657],.286,tar,3,.02)
  }
}

function patchRear(b:Bench){
  const {g,m}=b
  for(const s of sides)for(let j=0;j<5;j++)g.box(aged(m.inlay,.769),[.742+s*.386,.592+j*.141,-.732],[.333,.049,.039],.009)
}

function transfer(b:Bench){
  const {g,m,fine,n}=b
  g.box(aged(oxide,.841),[0,.072,-.01],[3.36,.144,1.339],.021)
  for(const x of [-1.396,-.935,.539,1.334]){
    cheek(b,aged(m.panel,.637),x,.247,[[.132,-.451],[.144,.436],[.899,.26],[.868,-.317]])
    g.box(aged(m.frame,.717),[x,.212,-.019],[.313,.199,1.106],.014)
  }
  g.box(mill,[.041,.55,-.123],[2.908,.291,.34],.029)
  g.box(aged(iron,.787),[-.266,.517,.063],[1.357,.612,.762],.023)
  signCase(b,[-.26,.594,.431],1.149,.227,'COLOUR',aged(m.inlay,.742),linen)
  runoff(b,[-.331,.381,.444],Z,.995,.134,oxide,41,19)
  sill(b,[0,top,.017],3.237,1.033,aged(m.trim,.758))
  register(b,[1.192,top,.142],'3 70')
  samples(b,[.326,top,.282],black,4)
  jobs(b,[.796,top,-.329],.901,['7','8','9'],.722)
  for(const s of sides){
    const x=-.813+s*.599
    cheek(b,mill,x,.091,[[top-.008,-.381],[top-.006,.429],[top+.419,.426],[top+.931,-.138],[top+.922,-.371]])
    g.box(aged(m.trim,.688),[x,1.028,.038],[.136,.174,.776],.017)
    for(const v of [1.377,1.721]){
      const p=v>1.5?-.242:.236
      g.pipe(pewter,[x-.092,v,p],[x+.086,v,p],.069,n)
      if(fine)bolt(b,[x+s*.086,v,p],.047,[s,0,0])
    }
  }
  const rear:V=[-.813,1.721,-.242],front:V=[-.813,1.377,.236]
  textile(b,rear,1.082,.138,red)
  g.band(aged(m.trim,.697),front,-.551,.552,.129,0,.011,n*2)
  g.pipe(iron,[-1.446,1.377,.236],[-.177,1.377,.236],.044,n)
  web(b,red,-.813,.866,.013,[[1.831,-.179],[1.836,-.143],[1.819,-.069],[1.779,-.012],[1.439,.356],[1.382,.37],[1.321,.358],[1.217,.28],[1.016,.134],[.949,.091]])
  g.box(ash,[-.814,1.493,-.198],[1.218,.122,.34],.019)
  g.box(iron,[-.812,1.173,-.261],[1.124,.433,.228],.019)
  g.box(mill,[-.879,1.04,.342],[1.114,.157,.297],.014)
  flaps(b,[-.926,1.043,.488],.087,'0678')
  push(b,[-.464,1.052,.491],.047,m.accent)
  if(fine){
    mesh(b,[-1.476,1.463,.011],[-1,0,0],.763,.782,.089)
    g.box(ash,[-1.441,1.445,-.29],[.117,.851,.133],.011)
    g.box(mill,[.794,1.209,-.332],[.461,.537,.327],.031)
    extract(b,[.808,1.199,-.168],.172)
    harness(b,[-1.391,1.781,-.274],[-.261,1.861,-.256],.147,aged(m.accent,.581),2,.009)
  }
}

export function dye(b:Bench){
  if(b.theme==='alpine')river(b)
  else if(b.theme==='ice')drum(b)
  else transfer(b)
}
