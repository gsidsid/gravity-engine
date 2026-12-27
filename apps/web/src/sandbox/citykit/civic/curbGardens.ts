import { formedTube, metal, milled } from '../../port/metalwork'
import { type V, add, tau } from '../../vessel/geometry'
import { type Job, arc, forward, place, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, oxide, tint, zinc } from './joinery.ts'
import { fern, herb, loam, reed, scatter, shard, soil, spiral, stalk, stem, wetStone } from './botany.ts'
import { noise, stepWear } from './wear.ts'
import { outcrop } from './decay.ts'
import { sweep } from './seating.ts'
import { strainer } from './watershed.ts'
import { handwheel, spigot, tag } from './millwork.ts'
import { patina, peatStain, saltRime, stains, verdigris } from './mineral.ts'

const basalt=metal.grit(0x45423e)
const shale=metal.grit(0x665d4f)
const clay=metal.grit(0x885942)
const marl=metal.grit(0xa07a53)
const moss=metal.grit(0x50573b)
const bark=metal.grit(0x594333)
const willow=metal.grit(0x79583f)
const pith=metal.grit(0xa5825e)
const hoop=metal.satin(0x535654)
const alloy=metal.satin(0x687071)
const pond=metal.glass(0x394842)
const jacket=metal.enamel(0x3c6476)
const ceramic=metal.ceramic(0x9ba6a6)
const iron=metal.satin(0x4a4f50)
const brick=metal.enamel(0x89503a)

// Both ends terminate in flanged pipe mouths. The inlet below the crown
// serves the two halves even when the adjacent sections are isolated.
const origin:V=[0,0,-1.396]
const bank=(angle:number,r:number,y:number)=>add(origin,radial(angle,r,y))
function mouth(job:Job,a:number,r:number,y:number) {
  const end=place(job,bank(a,r,y),a+Math.sign(a)*Math.PI/2)
  end.g.box(iron,[0,0,-.061],[.244,.243,.158],.029)
  spigot(end,[0,0,.016],.094,false)
}

// Willow hurdles form two unequal pockets either side of a stone spillway.
// Change the weave at each stake, retaining the sag of the previous course.
function swale(job:Job) {
  const {g,fine,m}=job
  const length=fine?24:14
  sweep(g,basalt,origin,[[1.181,0],[1.863,0],[1.894,.088],[1.818,.137],[1.221,.148]],-.979,.981,length)
  arc(g,pond,add(origin,[0,.138,0]),1.53,.548,.057,-.938,.947,length)
  for(const s of signs) {
    const a=s<0?-.961:.037,b=s<0?-.221:.964
    const count=s<0?7:9
    const h=s<0?.474:.328
    const pitch=(b-a)/count
    sweep(g,soil,origin,[[1.204,.137],[1.863,.127],[1.782,h-.04],[1.689,h],[1.244,h]],a,b,count+2)
    for(let j=0;j<=count;j++) {
      const t=a+j*pitch,phase=1.314*j+.71*s
      const y=h+.046+.099*noise(phase)
      const start=bank(t,1.823,.076),end=bank(t+.013*Math.sin(j),1.8,y)
      g.pipe(tint(bark,.838+.264*noise(phase-.91)),start,end,.049,8,.041)
      g.band(pith,end,-.013,.009,.037,0,.004,8,vertical)
      if(fine)for(let i=0;i<3;i++)g.band(oxide,end,-.07+.013*i,-.06+.013*i,.048,.035,.002,8,vertical)
      if(j%3===0) {
        const shoe=place(job,bank(t,1.809,.184),t)
        shoe.g.box(iron,[0,0,.019],[.1,.207,.154],.016)
        shoe.g.pipe(oxide,[0,.031,.076],[0,.031,.119],.029,7)
        if(fine)stains(shoe,[0,.037,.096],.069,.107,phase)
      }
    }
    const courses=s<0?11:6
    for(let j=0;j<courses;j++) {
      const y=.152+j*.029
      const points:V[]=[]
      const n=fine?count*2:count
      for(let k=0;k<=n;k++) {
        const u=k*count/n
        points.push(bank(a+pitch*u,1.811+.042*Math.cos(Math.PI*(j+u)),y+.012*Math.cos(1.931*u+j)))
      }
      stem(job,points,points.map((_,i)=>.019-.005*i/n),j%3===1?bark:willow,j+.63,6)
    }
    for(let j=0;j<count;j++) {
      const t=a+(j+.49)*pitch,phase=spiral*(j+3*s)
      const r=1.49+.095*Math.sin(phase)
      const foot=bank(t,r,h-.021)
      const size=.203+.097*noise(phase)
      fern(job,foot,size,.312+.119*noise(phase+1),t+1.381*Math.cos(phase))
      if(fine||j%2===0)herb(job,foot,.128+.085*noise(t+.451),phase,11,1.42)
      if(j%3===1)stalk(job,foot,.377+.095*noise(t),phase,.064,j%2===0)
      if(fine) {
        scatter(job,bank(t,1.491,h),.071,phase,14)
        for(let k=0;k<3;k++)shard(job,bank(t+.033*k,1.685,h-.017),.061+.039*noise(t+k),phase+k,moss,.532)
      }
      if(j%2===0)outcrop(job,bank(t,1.247,h-.093),.172,1.547,phase,tint(wetStone,.835+.328*noise(t)))
    }
    mouth(job,s*.97,1.498,.19)
  }
  const chute=place(job,bank(-.092,1.559,.137),-.092)
  for(const s of signs) {
    chute.g.box(shale,[.196*s,.144,-.017],[.1,.283,.662],.024)
    chute.g.box(m.panel,[s*.182,.181,.304],[.123,.174,.117],.009)
    if(fine)fastener(chute.g,[s*.182,.179,.3625],.022)
  }
  for(let k=0;k<6;k++)chute.g.box(hoop,[.052*(k-2.5),.041,.068],[.026,.058,.716])
  chute.g.box(iron,[0,.158,-.157],[.396,.279,.09],.018)
  spigot(chute,[0,.155,-.114],.127,false)
  if(fine) {
    chute.g.box(oxide,[0,.069,.358],[.397,.036,.062])
    stains(chute,[.025,.281,-.112],.136,.089,.837,verdigris)
  }
}

// Heated municipal islands. The riser follows the old kerb, but removable
// crescent pans project out over the pavement on separate cantilevers.
function islands(job:Job) {
  const {g,m,fine}=job
  const n=fine?24:12
  arc(g,iron,add(origin,[0,.059,0]),1.368,.312,.118,-.994,.994,n)
  sweep(g,jacket,origin,[[1.173,.093],[1.447,.081],[1.482,.19],[1.402,.431],[1.263,.446],[1.162,.242]],-.986,.985,n)
  arc(g,alloy,add(origin,[0,.431,0]),1.334,.263,.063,-.988,.992,n)
  const feed:V=[0,0,.201]
  g.band(blackened,feed,0,.278,.091,0,.021,n,vertical)
  g.band(m.inlay,feed,.213,.349,.181,0,.011,n,vertical)
  for(const s of signs)mouth(job,s*.994,1.311,.252)
  for(let j=0;j<5;j++) {
    const t=(j-2)*.409
    const h=[.281,.546,.388,.321,.543][j]
    const radius=j%2===0?1.674:1.592
    const pot=place(job,bank(t,radius,0),t)
    const q=pot.g
    const r=j%2===0?.324:.282
    const axis:V=[0,0,0]
    q.beam(m.frame,[0,.074,-.319],[0,h-.082,.074],.156,.173,.017)
    q.beam(alloy,[0,.361,-.349],[0,h-.083,-.031],.073,.087)
    q.turn(jacket,axis,[[h-.163,0],[h-.168,.13],[h-.108,r-.019],[h-.049,r],
      [h,r],[h+.034,r-.017],[h+.036,r-.053],[h,.0]],n,vertical)
    q.band(m.seam,axis,h-.054,h-.014,r+.008,r-.034,.006,n,vertical)
    q.band(ceramic,axis,h-.023,h+.047,r+.018,r-.037,.009,n,vertical)
    q.band(loam,axis,h+.004,h+.041,r-.034,0,0,n,vertical)
    for(const s of signs) {
      const x=.214*s
      q.beam(m.frame,[x*.782,h-.079,-.089],[x,h+.247,-.227],.037,.051)
      q.box(m.inlay,[x*.869,h,.188],[.064,.133,.171],.017)
      if(fine)fastener(q,[x*.869,h,.2735],.016)
    }
    // A split wind guard leaves room under its lip to remove the wet mat.
    sweep(q,blueSteel,axis,[[r-.056,h],[r+.032,h-.018],[r+.073,h+.185],[r+.059,h+.263],[r-.024,h+.239]],
      2.241,4.041,fine?10:6)
    arc(q,m.glow,[0,h+.217,0],r-.024,.021,.023,2.378,3.899,7)
    q.box(iron,[0,h-.077,r-.017],[.241,.142,.108],.022)
    if(j===2)handwheel(pot,[0,h-.077,r+.125],.112,4)
    else {
      q.box(m.glass,[0,h-.071,r+.036],[.193,.077,.017],.007)
      for(let i=0;i<4;i++)q.box(i===j?m.accent:m.signal,[-.052+i*.034,h-.071,r+.046],[.021,.037,.011])
    }
    for(let i=0;i<5;i++) {
      const a=i*spiral+j
      const p=radial(a,.116+.04*Math.cos(a),h+.035)
      const height=.241+.208*noise(i+j*3.71)
      reed(pot,p,height,a,13,.417)
      if(i===2||i===4)stalk(pot,p,height*.98,a,.048,false)
    }
    for(const s of signs) {
      const x=s*.174
      q.pipe(iron,[x,.18,-.217],[x,h-.057,.104],.029,7)
      if(fine)q.pipe(m.trim,[x,h-.147,.039],[x,h-.079,.091],.034,8)
    }
    if(!fine)continue
    scatter(pot,[0,h+.041,0],r-.084,1.317*j,46)
    patina(pot,axis,h+.025,r+.018,h-.01,r+.018,n,0,1.516,j+.111,saltRime)
    for(let i=0;i<4;i++) {
      const a=tau*(i+.35)/4
      q.pipe(alloy,radial(a,r-.086,h+.027),radial(a,r-.066,h+.096),.017,7)
    }
  }
  // A twin-jacketed collector occupies the blind side of the handwheel.
  const riser:V=[0,0,-.257]
  g.turn(m.frame,riser,[[.119,.154],[.318,.146],[.459,.119],[.795,.089],[.912,.062],[.937,0]],n,vertical)
  for(const y of [.475,.731])g.band(ceramic,riser,y,y+.089,.147,.068,.009,n,vertical)
  g.box(jacket,[0,.654,-.184],[.211,.154,.154],.019)
  tag(job,[0,.661,-.102],'B2',.186)
  for(const s of signs) {
    formedTube(g,alloy,[[s*.077,.841,-.269],[s*.192,.8,-.284],[s*.367,.421,-.231]],.026,.067,7)
    const end=place(job,bank(s*.954,1.303,0),s*.954)
    end.g.box(m.inlay,[0,.529,.02],[.15,.253,.191],.021)
    end.g.box(m.panel,[0,.664,.02],[.163,.083,.203],.02)
    end.g.box(m.glow,[0,.547,.119],[.111,.044,.023])
  }
}
const blueSteel=metal.enamel(0x657b88)


// Porous jugs charge at night from a buried main. Raked baffles shade
// each reservoir and sift fine sand away from the sheltered agaves.
function ollas(job:Job) {
  const {g,m,fine}=job
  const n=fine?24:13
  sweep(g,shale,origin,[[1.132,0],[1.764,0],[1.833,.109],[1.812,.143],[1.344,.197],[1.181,.137]],-.963,.964,n)
  arc(g,loam,add(origin,[0,.153,0]),1.494,.524,.081,-.949,.949,n)
  for(const s of signs)mouth(job,s*.965,1.417,.184)
  for(let j=0;j<7;j++) {
    const a=.272*(j-3)
    const key=j*.996
    const c=place(job,bank(a,1.517,0),a)
    const q=c.g
    const r=.113+.056*noise(key-.5),h=.327+.136*noise(key+.77)
    const t:V=[.027,0,.212]
    const facets=fine?15:9
    if(j===2||j===5) {
      q.loft(m.inlay,[[.077,.141,.179,.043],[.199,.148,.171,.038],[.598,.102,.104,.043,-.048],[.694,.081,.094,.05,-.068]],t,vertical)
      q.box(hoop,[.027,.407,.317],[.203,.243,.117],.017)
      for(let i=0;i<4;i++)q.box(oxide,[.027,.329+i*.046,.377],[.162,.032,.043],.007)
      q.pipe(iron,[.027,.612,.164],[.027,.76,.153],.052,9)
      q.band(clay,[.027,0,.153],.738,.794,.081,.033,.004,12,vertical)
      formedTube(q,brassTube,[[.023,.696,.161],[.185,.674,.147],[.192,.331,.211],[.044,.318,.223]],.019,.062,8)
      if(fine)stains(c,[.019,.522,.3755],.125,.149,1.066*j)
    } else {
      q.turn(tint(j%4===0?marl:clay,.801+.257*noise(key)),t,[[.081,0],[.085,.089],[.183,r],[h-.07,r*.946],
        [h-.025,.083],[h+.026,.064],[h+.048,.079],[h+.083,.084],[h+.087,.051],[h-.051,.05],[h-.082,0]],facets,vertical)
      q.band(oxide,t,h+.029,h+.064,.088,.072,.004,facets,vertical)
      q.band(hoop,t,h-.131,h-.09,r+.014,r-.041,.008,facets,vertical)
      q.band(m.frame,t,h+.061,h+.096,.069,0,.007,10,vertical)
      q.pipe(brassTube,[.027,h+.012,.212],[.027,h+.152,.212],.029,8)
      q.box(j%2===0?brick:oxide,[.03,h+.148,.211],[.162,.038,.049],.008)
    }
    const p:V=[-.045,.186,-.07]
    herb(c,p,.21+.087*noise(key+.42),.631+j*spiral,21,1.519)
    if(j===2||j===5)stalk(c,p,.716,key+1,.081,false)
    if(fine) {
      if(j!==2&&j!==5)patina(c,t,h-.078,r*.948,.183,r,facets,.027,1.732,key,saltRime)
      scatter(c,[0,.1935,-.024],.171,key,29,.684)
    }
    // Windward face is split fired tile in a channel, leaning with the
    // gust. A drilled tie rod returns through the foot, below the mulch.
    const y=[.44,.678,.872,.635,.528,.943,.721][j]
    for(const d of signs) {
      const x=.084*d
      q.loft(tint(d===1?m.panel:clay,.793+.302*noise(key+d)),[[.092+.031*noise(key+.031*d),.107,.091,.023],
        [y*.544,.06,.087,.023,-.079,.022],[y-.066,.049,.078,.014,-.131,.046],
        [y+.035*d,.032,.051,.011,-.158,.07]],[x,0,-.273],vertical)
    }
    q.beam(m.inlay,[-.178,.116,-.203],[-.083,y-.121,-.398],.036,.041)
    q.beam(brassTube,[-.121,y-.122,-.363],[.231,y-.122,-.356],.031,.026)
    q.pipe(iron,[.03,.099,.053],[.03,.298,.214],.032,7)
    if(fine) {
      for(let i=0;i<6;i++)shard(c,[i*.063-.158,.174,.161+.124*Math.cos(i)],.046+.042*noise(key+i),1.599*i+key,marl)
      q.pipe(iron,[-.103,y-.129,-.391],[-.103,y-.129,-.297],.024,6)
    }
    outcrop(c,[-.147,.089,.272],.119+.053*noise(key),1.11,5.13*j,clay)
  }
  for(let j=-3;j<3;j++) {
    const a=bank(j*.272,1.748,.285),b=bank((j+1)*.272,1.742,.294)
    cord(g,cable,a,add(a,[.091,-.09,.192]),add(b,[-.111,-.073,.185]),b,.022,8)
  }
}
const brassTube=metal.satin(0x8e694b)

export function verge(job:Job) {
  if(job.ice)islands(job)
  else if(job.dry)ollas(job)
  else swale(job)
}

// A failed coping is pinned back to the exposed needles of its original
// reinforcement cage. Old slab pours survive in unequal lengths. The
// weir is still accessible through the gap between the two repairs.
function breach(job:Job) {
  const {g,fine,m}=job
  g.loft(basalt,[[-1.301,.047,.237,.034],[-1.159,.083,.353,.062],
    [-.361,.067,.341,.037],[.379,.049,.361,.033],[1.277,.054,.389,.036]],[0,.084,0])
  g.band(hoop,[0,0,0],0,.163,.201,0,.019,12,vertical)
  const spans=[[-.917,.722,.417],[-.367,.362,.239],[.347,.496,.279],[.914,.648,.361]]
  for(const [i,[x,w,h]] of spans.entries()) {
    const finish=tint(shale,.813+.264*noise(i+.317))
    g.loft(finish,[[.037,.356,w*.488,.063],[h-.089,.334,w*.462,.047,-.019,.01],
      [h,.286,w*.396,.084,-.049,.033]],[x,0,0],vertical)
    slab(g,loam,[x,h-.022,-.042],w*.837,.068,.464,.061)
    const course=Math.max(2,Math.round(w/.139))
    for(let j=0;j<course;j++) {
      const t=(j+.5)/course-.5,phase=i*2.683+j*.916
      const u=x+w*.774*t
      const y=h+.003
      outcrop(job,[u,h-.071,-.22],.117+.039*noise(phase),.73+1.18*noise(i-j+.33),phase,finish)
      shard(job,[u,h-.036,.159],.135,phase,wetStone,.707+.313*noise(phase))
      const p:V=[u,y,.033*Math.cos(phase)]
      fern(job,p,.236+.041*noise(t),.221+.147*noise(phase+3),phase)
      if(fine||j%2===0)fern(job,p,.158+.077*noise(phase),.283,phase+2.737)
      if(j===0)stalk(job,p,.317+.041*i,phase,.041,false)
      for(let k=0;k<(fine?4:2);k++) {
        const a=phase+.393*k
        const foot:V=[u+.034*Math.cos(a),h-.043,.208+.023*k]
        shard(job,foot,.104-.011*k,a,tint(moss,.813+.361*noise(a)),.632)
      }
      if(fine)scatter(job,[u+.028*Math.sign(x-u),h+.012,-.036],.039,phase,13)
    }
    const length=w*.787
    g.box(iron,[x,.148,.328],[length,.093,.081],.008)
    for(const s of signs) {
      const x1=x+s*length*.377
      g.beam(oxide,[x1,.087,.335],[x1+s*.013,h+.046,.232],.034,.06,.004)
      if(fine)fastener(g,[x1,.147,.3685],.018)
    }
    if(fine)stains(job,[x,.18,.3685],length*.857,.071,.673+i,peatStain)
  }
  for(const x of [-1.029,-.849,-.421,.293,.859,1.012]) {
    const h=x<-.56?.395:x<0?.223:x<.57?.257:.342
    herb(job,[x,h,.054],.171+.036*noise(x),x*1.229,14,1.338)
    const y=x<0?.143:.106
    outcrop(job,[x-.083,y,.307],.12,1.743,x+.837,tint(shale,.791+.292*noise(x)))
    if(fine) {
      const p:V=[x,h-.061,.191]
      herb(job,p,.109,2.11*x,8,.716)
      for(let j=0;j<5;j++)shard(job,[x+.042*j-.061,h-.032,.221],.069,j*spiral+x,moss,.714)
    }
  }
  for(const y of [.177,.268]) {
    const z=y>.2?-.251:.231
    g.pipe(oxide,[-1.281,y,z],[1.237,y,z],.017,7)
    if(fine)for(let i=0;i<17;i++) {
      const x=-.611+i*.064
      g.pipe(hoop,[x,y,z],[x+.028,y,z],.022,6)
    }
  }
  // Distorted rebar on one side of the fault. Roots extend down over
  // the opposing face to reach the shallow water below it.
  for(const x of [-1.066,-.718,.306,.739]) {
    const y=x<0?.416:.295
    formedTube(g,oxide,[[x,y-.104,.132],[x+.069,y+.236,-.019],[x+.066,y+.276,-.206],[x-.073,y-.086,-.224]],.014,.063,6)
    if(fine) {
      for(let i=0;i<5;i++) {
        const u=x+.034*(i-2)
        cord(g,bark,[u,y-.028,.191],[u+.063*noise(i+x),y+.081,.387],[u-.113*noise(x-i),.286,.427],[u+.071*Math.cos(x+i),.129,.347],.007+.01*noise(i+x),8,5)
      }
    }
  }
  slab(g,m.frame,[-.046,.157,.163],.396,.129,.556,.04)
  slab(g,pond,[-.046,.218,.157],.331,.016,.491,.03)
  strainer(job,[-.041,.22,.211],.152,true)
  for(const s of signs) {
    g.box(zinc,[-.045+s*.174,.253,.199],[.043,.151,.425],.008)
    g.pipe(hoop,[-.045+s*.174,.301,.376],[-.045+s*.174,.299,.454],.026,8)
  }
  if(fine)stepWear(job,[.901,.373,.155],.111,.039,.81)
}

// A district heating branch crosses the exposed seam. Roots draw waste
// heat through the sloped rear fins. A bypass and a bleed screw sit on
// the opposite side of the low saddle so both can be reached on foot.
function bleed(job:Job) {
  const {g,fine,m}=job
  const y=.267,n=fine?18:9
  const duct:V=[0,y,.121]
  g.turn(jacket,duct,[[-1.304,0],[-1.293,.121],[-1.17,.179],[.661,.174],[.94,.119],[1.141,.119],[1.213,0]],n)
  g.band(blackened,duct,-1.318,-1.24,.106,.064,.008,13)
  g.band(m.trim,duct,-1.316,-1.291,.094,.066,.003,12)
  g.pipe(iron,[-1.17,y,-.184],[1.139,y,-.184],.118,n)
  for(const x of [-1.023,0,.698]) {
    g.loft(m.frame,[[0,.319,.091,.041],[.085,.344,.116,.036],[.352,.227,.084,.043]],[x,0,0],vertical)
    g.band(alloy,duct,x-.106,x+.106,.211,.128,.018,n)
    for(const s of signs)g.band(m.seam,duct,x+s*.086-.015,x+s*.086+.015,.22,.173,.006,n)
    g.box(m.frame,[x,.164,.289],[.239,.129,.186],.019)
    g.box(m.inlay,[x,.177,.383],[.183,.077,.023],.009)
    if(fine) {
      for(const s of signs)fastener(g,[x+.064*s,.168,.3945],.014)
      stains(job,[x,.214,.3945],.112,.062,1.771*x,saltRime)
    }
  }
  // Lift-out radiators have a potted, moist felt edge. Slots separate
  // the plates, letting sun penetrate to the open trough below.
  g.box(m.inlay,[-.252,.388,-.118],[1.977,.146,.377],.038)
  g.box(soil,[-.249,.456,-.097],[1.904,.058,.273],.017)
  for(let i=0;i<13;i++) {
    const x=-1.136+.143*i
    const h=.682+.199*Math.sin(1.239+i*.486)
    g.loft(i%4===0?alloy:ceramic,[[.283,.116,.053,.023],[.413,.122,.052,.026,-.011,.017],
      [h-.058,.083,.044,.021,-.103,.049],[h,.066,.042,.018,-.113,.066]],[x,0,-.223],vertical)
    g.beam(jacket,[x,.394,-.147],[x+.059,h-.021,-.271],.083,.054)
    const phase=i*1.771
    reed(job,[x,.467,-.052],.25+.189*noise(phase),phase,12,.437)
    if(i%4===0)stalk(job,[x,.483,-.024],.32,phase,.041,false)
    if(!fine)continue
    scatter(job,[x,.485,-.093],.036,phase,11)
    g.pipe(zinc,[x+.061,h-.029,-.374],[x+.061,h-.029,-.246],.016,6)
    if(i%3===1)g.box(m.signal,[x+.062,h-.047,-.267],[.042,.027,.041])
  }
  const riser:V=[1.004,0,-.041]
  g.turn(jacket,riser,[[.101,0],[.128,.179],[.216,.224],[.513,.209],[.668,.131],[.824,.11],[.877,.036],[.877,0]],n,vertical)
  for(const h of [.209,.481,.692]) {
    const r=h>.62?.143:.239
    g.band(h>.46?alloy:m.seam,riser,h,h+.063,r,r-.053,.011,n,vertical)
  }
  const panel:V=[.996,.477,.168]
  g.box(m.panel,panel,[.298,.286,.152],.036)
  handwheel(job,[1.017,.47,.336],.149)
  formedTube(g,alloy,[[1.094,.738,-.047],[1.245,.721,-.091],[1.23,.243,-.154],[1.008,.247,-.197]],.033,.068,9)
  formedTube(g,oxide,[[-1.216,y,.176],[-1.183,.388,.342],[.428,.389,.346],[.513,y,.147]],.022,.068,8)
  for(let j=0;j<8;j++) {
    const x=-.889+.186*j
    g.band(j===3?m.accent:alloy,duct,x-.027,x+.027,.186,.14,.006,n)
  }
  milled(g,m.frame,[-.497,.283,.321],.536,.163,.084,.024,.009,3)
  tag(job,[-.585,.281,.365],'B03',.244)
  g.box(m.glow,[-.354,.296,.363],[.132,.031,.023])
  // Pressure reducer with two separate service tails and the heater bleed.
  g.loft(m.inlay,[[.208,.133,.092,.039],[.348,.143,.097,.053],[.574,.117,.091,.041]],[-1.108,0,.153],vertical)
  g.band(alloy,[-1.108,0,.153],.513,.593,.119,0,.013,n,vertical)
  spigot(job,[-1.108,.459,.262],.086)
  for(let i=0;i<5;i++)g.band(iron,[-1.108,0,.153],.253+.044*i,.267+.044*i,.138,.106,.004,12,vertical)
  g.box(hoop,[.639,.423,.164],[.196,.111,.218],.019)
  formedTube(g,m.frame,[[.72,.411,.248],[.827,.731,.227],[.934,.74,.054]],.026,.059,8)
  if(fine) {
    for(let i=0;i<6;i++) {
      const x=-.811+i*.253
      g.box(m.frame,[x,.397,.274],[.051,.066,.203],.009)
      fastener(g,[x,.408,.3755],.016)
    }
    stains(job,[.641,.472,.273],.141,.092,.573,saltRime)
  }
  if(fine)patina(job,riser,.463,.21,.279,.221,n,0,3.274,.71,saltRime)
}


// Shade vaults reuse old culvert half-shells at varying heights. Feeder
// apertures run down the length of each vault. Salt crystallises where
// the lime mortar bridges an older ceramic repair.
function vaults(job:Job) {
  const {g,m,fine}=job
  const stations=[[-.952,.34,.525],[-.338,.269,.27],[.251,.304,.412],[.887,.33,.303]]
  g.loft(shale,[[-1.297,.041,.314,.023],[-1.121,.084,.347,.051],[-.349,.063,.411,.049],
    [.577,.069,.388,.053],[1.276,.041,.307,.027]],[0,.092,-.009])
  slab(g,blackened,[0,.039,0],2.467,.078,.369,.051)
  slab(g,loam,[-.047,.133,.032],2.393,.083,.642,.069)
  for(const [i,[x,r,h]] of stations.entries()) {
    const c:V=[x,h,-.101+.013*i]
    const n=fine?16:8
    const a=Math.PI
    const r0=r-.071
    g.turn(tint(clay,.773+.314*noise(i+.551)),c,[[-.293,r0],[-.293,r],[.127,r],[.127,r0]],n,forward,0,a)
    g.turn(m.panel,c,[[.127,r0-.011],[.127,r+.013],[.214,r+.013],[.214,r0-.011]],n,forward,0,a)
    for(const s of signs) {
      const u=x+s*(r-.059)
      const y=h+.017
      g.loft(brick,[[.049+.007*i,.216,.073,.044],[y-.091,.211,.057,.021],[y,.217,.063,.018]],[u,0,-.139],vertical)
      g.box(oxide,[u,h-.036,.089],[.107,.124,.113],.014)
      g.pipe(iron,[u,h-.049,.114],[u,h-.049,.173],.031,7)
      if(fine)stains(job,[u,h-.011,.1455],.083,.057,1.719*i+s,peatStain)
    }
    for(const z of [-.216,.021]) {
      g.turn(hoop,c,[[z-.023,r-.013],[z-.023,r+.021],[z+.023,r+.021],[z+.023,r-.013]],
        n,forward,.016,a-.016)
      if(fine)for(let k=0;k<5;k++) {
        const b=(k+.5)*a/5
        const stud=(u:number):V=>[x+u*Math.cos(b),h+u*Math.sin(b),c[2]+z]
        g.pipe(oxide,stud(r+.002),stud(r+.041),.018,6)
      }
    }
    for(let j=0;j<8;j++) {
      const b=j*Math.PI/8+.012
      g.turn(j===2?iron:tint(marl,.784+.316*noise(i+j+.113)),c,[[.189,r0-.019],[.189,r+.028],
        [.234,r+.028],[.234,r0-.019]],3,forward,b,b+.36,true)
    }
    g.pipe(oxide,[x,h+r-.049,-.279],[x,h+r-.049,.237],.044,9)
    g.band(iron,[x,h+r-.049,.187],.029,.066,.068,.035,.007,10,forward)
    const basin:V=[x,.146,.24]
    g.turn(tint(clay,.76+.306*noise(i)),basin,[[-.069,0],[-.056,.113],[.012,.146],[.098,.182],
      [.117,.169],[.116,.136],[.031,.094],[.018,0]],n,vertical)
    g.band(soil,basin,.058,.11,.152,0,0,n,vertical)
    herb(job,add(basin,[0,.102,0]),.186+.049*noise(i+.17),2.417*i,21,1.461)
    if(i%2===1)stalk(job,add(basin,[0,.096,0]),.547,i+.52,.081,true)
    for(const d of signs) {
      const p:V=[x+d*(r-.124),.162,.109]
      reed(job,p,.183+.084*noise(x+d),i+d,9)
      if(fine)scatter(job,[p[0]-.023,.1745,p[2]],.038,i-d,12)
    }
    g.box(hoop,[x,.154,.315],[.184,.103,.203],.014)
    g.box(oxide,[x,.166,.404],[.117,.069,.059],.007)
    for(const s of signs) {
      g.beam(iron,[x,.144,.387],[x+s*.178,h*.711,.08],.027,.033)
      if(fine)fastener(g,[x+.041*s,.166,.4335],.011)
    }
    if(i===1||i===3) {
      g.box(m.inlay,[x,h+.101,-.27],[.333,.426,.101],.026)
      for(let j=0;j<6;j++)g.box(oxide,[x,h-.038+.049*j,-.217],[.263,.021,.046],.006)
    }
    if(!fine)continue
    patina(job,basin,.088,.177,.014,.146,n,.126,1.768,i,saltRime)
    for(let j=0;j<6;j++) {
      const t=Math.PI*(j+.46)/6
      const u=x+r*Math.cos(t),v=h+r*Math.sin(t)
      g.pipe(hoop,[u,v,-.363],[u,v,-.029],.013,7)
    }
  }
  for(let j=0;j<3;j++) {
    const [x,r,h]=stations[j],[xx,rr,hh]=stations[j+1]
    cord(g,m.inlay,[x,h+r-.051,.184],[x+.129,h+r+.127,.246],[xx-.114,hh+rr+.064,.174],
      [xx,hh+rr-.047,.186],.017,10)
    if(fine)shard(job,[x+.213,.099,.231],.076,spiral*j,shale,.93)
  }
}

export function fissure(job:Job) {
  if(job.ice)bleed(job)
  else if(job.dry)vaults(job)
  else breach(job)
}
