import { metal, formedTube, milled } from '../../port/metalwork'
import { type V, add, mul, X, Z, tau } from '../../vessel/geometry'
import { type Job, arc, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, bolt, cable, chalk, cord, fastener, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { noise, rust, seep, strike } from './wear.ts'

const state=metal.satin(0x777263)
const graphite=metal.carbon(0x343636)
const smoke=metal.glass(0x1a2a2d)
const cast=metal.grit(0x5b564d)
const iron=metal.satin(0x4b5151)
const light=metal.satin(0x929592)
const copper=metal.satin(0x957051)
const brass=metal.satin(0x968561)
const bronze=metal.turned(0x716040)
const brassDark=metal.satin(0x695743)
const oxideGreen=metal.enamel(0x425d54)
const slate=metal.grit(0x56585a)
const frost=metal.enamel(0x7a8586)
const tile=metal.ceramic(0x9a9c8d)
const ochre=metal.grit(0x7b654e)
const clay=metal.grit(0x715442)


const paper=metal.ceramic(0xb5ab94)
const ink=metal.carbon(0x232729)

// Public map keys have real domed relief. Raised letters and the two
// six-dot cells are read from the pavement side. The data ends correspond
// to the four stations on the guide rail, with a larger registration dot.
function controls(job:Job,w:number) {
  const {g,m,fine}=job
  const names=['A1','A2','B1','B2']
  // Capital letters and a compact ordinal use the same repeatable cell.
  const cells=[[1,1],[1,3],[3,1],[3,3]]
  const up=mul(Z,-1)
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*w
    const p:V=[x,.814,.444]
    slab(g,graphite,p,w-.017,.039,.104,.021)
    slab(g,i===2?m.inlay:iron,add(p,[0,.021,0]),w-.039,.029,.089,.017)
    g.pipe(i===2?m.glow:m.trim,[x-w*.306,.849,.444],[x-w*.306,.858,.444],.023,8)
    stamp(g,names[i],[x-.012,.849,.445],.047,i===2?m.glow:chalk,X,up)
    if(!fine)continue
    for(let cell=0;cell<2;cell++) {
      const mask=cells[i][cell]
      for(let j=0;j<6;j++) {
        const u=x+w*.142+.034*cell+.014*Math.floor(j/3)
        const v=.432+.013*(j%3)
        if(!(mask&(1<<j)))continue
        g.turn(bolt,[u,.849,v],[[-.001,0],[-.001,.0056],[.002,.0059],[.006,.0034],[.007,0]],8,vertical)
      }
    }
  }
  // A tactile datum at stop B1 is shared by all three castings.
  const stop:V=[.207,.858,.024]
  g.band(m.inlay,stop,-.009,.013,.043,0,.004,12,vertical)
  g.band(m.signal,stop,.011,.022,.025,0,.004,12,vertical)
}

function viaduct(job:Job,pts:V[],width:number) {
  const {g,m,fine}=job
  for(let j=1;j<pts.length;j++) {
    const a=pts[j-1],b=pts[j]
    g.beam(tint(lead,.899+.074*Math.sin(j)),a,b,.014+j*.0003,width+.001*j)
    g.pipe(m.signal,add(a,[-.001,.008,0]),add(b,[.001,.008,0]),.005,6)
  }
  for(let j=0;j<pts.length;j++) {
    const p=pts[j]
    const root:V=[p[0],.853,p[2]]
    if(p[1]>.868)g.pipe(iron,root,p,.014,7)
    g.pipe(m.inlay,add(p,[0,-.004,0]),add(p,[0,.014,0]),.021,8)
    if(fine)g.pipe(m.glow,add(p,[0,.01,0]),add(p,[0,.019,0]),.013,8)
  }
}
const lead=metal.satin(0x505855)

function offices(job:Job,x:number,z:number,h:number,s:number,t:number,variant:number) {
  const {g,m,fine}=job
  const phase=x+4.791*z+h
  const stock=tint(variant===0?light:variant===1?tile:brass,.779+.237*noise(phase))
  const p=(y:number,d=0):V=>[x,.857+y,z+d]
  slab(g,iron,p(.008),s+.027,.019,t+.021,.011)
  if(variant===0) {
    // A plaster block with set-back crown and a separate plant penthouse.
    slab(g,stock,p(.361*h),s,.721*h,t,.012)
    slab(g,slate,p(.711*h),s+.009,.009,t+.005,.009)
    slab(g,stock,p(.846*h),s*.847,.312*h,t*.811,.012)
    if(fine) {
      g.box(m.frame,p(h+.006,-.011),[s*.481,.016,t*.423])
      for(let i=1;i<Math.max(2,Math.ceil(h/.042));i++)
        slab(g,zinc,p(i*.629*h/Math.ceil(h/.042)),s+.006,.004,t+.003,.012)
    }
  } else if(variant===1) {
    g.loft(stock,[[.011,t*.5,s*.5,.017],[h*.341,t*.502,s*.532,.014],[h*.938,t*.327,s*.341,.01],
      [h,t*.283,s*.311,.009]],p(0),vertical)
    g.box(m.inlay,p(h*.671,t*.401),[s*.319,h*.473,.012],.003)
    if(fine)g.pipe(lead,p(h-.009),p(h+.017),.011,7)
  } else {
    g.band(ochre,p(0),.009,.58*h,.487*s,0,.009,fine?12:7,vertical)
    g.turn(stock,p(0),[[.52*h,.411*s],[.651*h,.406*s],[.883*h,.339*s],[h,.212*s],[h,0]],fine?12:7,vertical)
    if(fine)g.band(zinc,p(0),.7*h,.761*h,.427*s,.231*s,0,10,vertical)
  }
}

function alpine(job:Job) {
  const {g,m,fine}=job
  slab(g,blackened,[0,.031,-.084],1.278,.062,.698,.146)
  slab(g,iron,[0,.069,-.071],1.196,.037,.617,.129)
  // The two slotted arms keep fasteners and power behind the knee space.
  for(const s of signs) {
    const x=.444*s
    g.beam(oxideGreen,[x,.063,-.191],[.579*s,.746,-.308],.149,.123,.023)
    g.beam(iron,[x,.296,-.222],[x,.747,.219],.081,.077)
    g.beam(oxide,[x,.092,-.017],[.449*s,.313,-.241],.063,.071)
    if(fine) {
      for(const d of signs)fastener(g,[x,.088,-.078+.203*d],.021,true)
      g.pipe(zinc,[x-.097,.336,-.231],[x+.141,.336,-.231],.041,8)
      g.pipe(copper,[.473*s,.347,-.205],[.562*s,.679,-.277],.017,7)
      cord(g,cable,[x,.056,-.159],[.441*s,.211,-.467],[.571*s,.576,-.389],[.571*s,.702,-.304],.017)
    }
  }
  g.box(lead,[0,.456,-.287],[1.057,.129,.137])
  g.box(oxideGreen,[0,.468,-.219],[.918,.069,.026])
  g.box(m.accent,[-.356,.478,-.202],[.126,.031,.017])
  slab(g,m.frame,[0,.726,-.013],1.694,.122,.948,.123)
  slab(g,m.panel,[0,.761,0],1.778,.111,1.039,.126)
  slab(g,rubber,[0,.823,-.059],1.712,.036,.851,.102)
  slab(g,state,[0,.846,-.06],1.663,.023,.803,.093)
  for(const s of signs) {
    const x=.849*s
    formedTube(g,copper,[[x,.789,-.303],[x,.887,-.292],[x,.887,.206],[x,.791,.206]],.017,.04,8)
    g.box(zinc,[s*.449,.761,.517],[.271,.041,.029],.008)
    if(fine) {
      for(const d of signs)fastener(g,[s*.449+.094*d,.762,.531],.009)
      seep(job,[s*.569,.739,.5195],.17,.023,s,rust)
    }
  }
  controls(job,.344)
  // The raised line crosses a valley before climbing to the upper deck.
  for(let j=0;j<3;j++)for(let i=0;i<8;i++) {
    const x=(i-3.5)*.188,z=[-.331,-.142,.197][j]
    const h=.068+.139*noise(i*3.763+j*.881)**1.42
    if((i===4||i===5)&&j===1)continue
    offices(job,x,z,h,.106+.034*noise(i+2*j),.111+.036*Math.sin((j+i)*3.686),
      i%3===1?1:0)
  }
  viaduct(job,[[-.751,.866,.017],[-.523,.897,.022],[-.317,.937,.079],
    [-.113,.903,.047],[.081,.866,.024],[.351,.866,.024],[.624,.886,-.017],[.746,.887,-.018]],.033)
  for(const x of [.092,.288]) {
    slab(g,m.inlay,[x,.874,-.133],.139,.039,.167,.026)
    g.box(tint(m.panel,.877),[x,.909,-.126],[.112,.091,.126],.011)
    g.box(m.trim,[x,.957,-.131],[.105,.023,.081])
  }
  g.box(lead,[.194,.954,-.127],[.181,.022,.059])
}

function ice(job:Job) {
  const {g,m,fine}=job
  slab(g,blackened,[0,.034,-.151],1.172,.068,.657,.141)
  g.loft(frost,[[.037,.267,.506,.151],[.143,.236,.461,.149],
    [.454,.147,.316,.083,-.112],[.639,.231,.431,.113,-.071],[.737,.381,.649,.15,.066]],
    [0,0,-.147],vertical)
  g.box(lead,[0,.337,-.021],[.47,.253,.153],.044)
  g.box(ink,[0,.347,.043],[.39,.193,.066],.027)
  for(let i=0;i<6;i++)g.box(casing,[0,.291+i*.021,.079],[.288,.01,.027])
  for(const s of signs) {
    const x=s*.392
    g.pipe(oxide,[x,.216,-.187],[x,.62,-.187],.049,10)
    g.pipe(m.accent,[x,.293,-.187],[x,.382,-.187],.059,9)
    if(fine)g.pipe(casing,[x,.169,-.187],[x,.258,-.187],.063,10)
  }
  slab(g,lead,[0,.701,.011],1.648,.126,.941,.163)
  slab(g,frost,[0,.768,0],1.691,.103,1.039,.141)
  slab(g,ink,[0,.82,-.063],1.528,.051,.814,.141)
  slab(g,smoke,[0,.848,-.063],1.489,.021,.791,.161)
  for(const d of signs) {
    const x=d*.724
    g.box(m.frame,[x,.859,-.237],[.131,.211,.391],.047)
    g.pipe(lead,[x,.839,-.231],[x,1.056,-.231],.059,9)
    g.beam(frost,[x,.96,-.25],[x,1.034,.149],.057,.069)
    g.box(m.frame,[x,1.022,.101],[.103,.069,.279],.016)
    g.box(m.glow,[x,.983,.12],[.076,.021,.194])
  }
  controls(job,.318)
  for(let j=0;j<7;j++) {
    const x=(j-3)*.176
    const c=1-(Math.abs(j-3)/3)**1.5
    const z=-.092-.196*c
    offices(job,x,z,.131+.061*noise(iVal(j)),.099,.139,1)
    offices(job,x,.197-.034*Math.cos(2*j),.056+.041*noise(j),.113,.151,0)
    if(j>1&&j<5)offices(job,x,-.11,.091,.082,.089,2)
  }
  viaduct(job,[[-.481,.876,.014],[-.274,.904,.064],[-.086,.935,.056],
    [.097,.891,.014],[.336,.876,.024],[.538,.886,.076]],.039)
  if(fine) {
    milled(g,blackened,[0,.772,.52],.613,.074,.026,.018,.005,2)
    stamp(g,'LIFT',[-.087,.774,.532],.041,m.glow)
    for(let j=0;j<5;j++)g.box(j===1?m.accent:zinc,[.071+.031*j,.776,.534],[.016,.026,.011])
    for(const d of signs) {
      g.box(lead,[d*.359,.103,.073],[.174,.041,.073],.007)
      g.box(plate,[d*.369,.754,-.511],[.356,.086,.029])
      for(let i=-4;i<=4;i++)g.box(blackened,[d*.369+i*.027,.756,-.524],[.014,.062,.012])
    }
  }
}
const iVal=(n:number)=>n*.633+2.712
const casing=metal.satin(0x666e73)
const plate=metal.satin(0x484e4f)

function basin(job:Job) {
  const {g,m,fine}=job
  const n=fine?40:20
  const o:V=[0,0,-.052]
  const p=(y:number,r:number,a=0)=>add(o,radial(a,r,y))
  g.turn(cast,o,[[0,0],[0,.403],[.078,.406],[.119,.309],[.167,.338],[.191,.298],
    [.269,.228],[.541,.158],[.626,.201],[.661,.249],[.724,.381],[.731,0]],n,vertical)
  g.band(oxide,o,.162,.192,.341,.286,.007,n,vertical)
  g.band(iron,o,.573,.607,.223,.169,.011,n,vertical)
  for(let j=0;j<9;j++) {
    const a=j*tau/9
    g.beam(j%3===1?m.inlay:brassDark,p(.197,.287,a),p(.535,.156,a),.027,.076)
  }
  slab(g,core,[0,.742,.262],1.136,.079,.514,.131)
  slab(g,clay,[0,.77,.294],1.171,.083,.451,.116)
  g.turn(oxide,o,[[.719,.371],[.733,.458],[.803,.478],[.823,.456],[.831,.389],[.832,0]],n,vertical)
  g.band(lead,o,.815,.854,.447,.37,.009,n,vertical)
  g.band(ochre,o,.829,.858,.396,0,.006,n,vertical)
  // The encircling tram is hand-picked from a casting. Smaller ridges
  // mark the contour of the quarry while the guide keys remain stationary.
  for(let j=0;j<13;j++) {
    const a=j*tau/13
    const c=p(.858,.322,a)
    offices(job,c[0],c[2],.038+.103*noise(a*2.51),.087,.092,2)
    const d=tau/13
    arc(g,j%3===0?m.inlay:brass,[0,.858,-.052],.249,.016,.013,a+.031,a+d-.017,4)
  }
  g.turn(m.inlay,o,[[.853,0],[.853,.139],[.879,.146],[.916,.106],[.939,.106],
    [.94,.087],[1.011,.046],[1.021,.056],[1.043,.036],[1.057,0]],n/2,vertical)
  for(const s of signs) {
    const x=s*.571
    // Two outlying freight districts can be located by touch over the
    // gap. The main drum remains unobstructed for a seated visitor.
    g.beam(core,[s*.263,.698,.087],[x,.766,.079],.126,.16)
    g.band(bronze,[x,0,.074],.761,.834,.21,0,.014,n/2,vertical)
    g.band(ochre,[x,0,.074],.829,.863,.186,0,.006,n/2,vertical)
    for(let j=0;j<5;j++) {
      const at=add([x,0,.074],radial(j*tau/5,.117))
      offices(job,at[0],at[2],.064+.049*noise(2.42*j+s),.067,.059,2)
    }
    if(fine) {
      g.pipe(cap,[x,.857,.074],[x,.984,.074],.029,10,.02)
      g.band(m.signal,[x,0,.074],.931,.966,.027,.011,.004,9,vertical)
      g.pipe(blackened,[s*.224,.766,.517],[s*.226,.766,.535],.023,8)
    }
  }
  controls(job,.274)
  if(!fine)return
  for(let i=0;i<28;i++) {
    const a=tau*i/28
    g.beam(i%7===0?chalk:oxide,p(.856,.394,a),p(.856,.434,a),.011,.009)
  }
  g.box(oxide,[0,.768,.5195],[.233,.041,.019])
  stamp(g,'B1',[0,.768,.528],.029,paper)
  strike(job,[.093,.773,.529],.038,.019,.934)
}
const core=metal.carbon(0x363535)
const cap=metal.turned(0x867b67)

export function reliefMap(job:Job) {
  if(job.dry)basin(job)
  else if(job.ice)ice(job)
  else alpine(job)
}
