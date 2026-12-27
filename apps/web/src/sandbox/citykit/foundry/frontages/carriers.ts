import {add,Y,Z,tau,type V} from '../../../vessel/geometry'
import {vertical,lateral,steel,shade,sides,socketHead} from '../form.ts'
import {weep,scuff} from '../wear.ts'
import {black,gum,iron,bronze,louvre,vernier,boltSet,type Bench} from '../kiosk/fixtures.ts'
import {lead,nickel,pitch,oak,ink,tag,handwheel,bellows,coil,rubbedTop} from './hardware.ts'
import {ring,stack,washers,chute,wire,umber,nacre,redoxide,khaki,meter} from './surge.ts'
import {hanging,indigo,sack} from './textiles.ts'

// Recessed steel wheels with both cheeks of the fork and a trailing drawpin.
// The axial key and stamped brake pedal are accessible from outside the bed.
function wheel(b:Bench,p:V,s:number,r:number){
  const {g,n,fine}=b
  g.turn(gum,p,[[-.39*r,.577*r],[-.39*r,.789*r],[-.29*r,.974*r],[-.123*r,r],
    [.21*r,r],[.348*r,.938*r],[.397*r,.79*r],[.397*r,.571*r],[-.39*r,.577*r]],n*2,lateral)
  g.band(iron,p,-.334*r,.334*r,.689*r,0,.049*r,n*2,lateral)
  g.band(black,p,-.399*r,.391*r,.429*r,0,.031*r,n,lateral)
  g.band(nickel,p,-.631*r,.632*r,.183*r,0,.027*r,n,lateral)
  for(const t of sides){
    const a=add(p,[r*.47*t,0,0])
    g.band(lead,a,-.071*r,.081*r,.28*r,0,.031*r,n,lateral)
    g.beam(lead,a,add(a,[0,r*1.071,r*.328]),.159*r,.494*r,.026*r)
  }
  g.box(black,add(p,[0,r*.989,r*.32]),[1.118*r,.201*r,1.119*r],.04*r)
  if(fine){
    socketHead(g,add(p,[s*.63*r,0,0]),[s,0,0],r*.117)
    for(let j=0;j<10;j++){
      const a=tau*j/10
      g.band(gum,add(p,[0,.536*r*Math.sin(a),.536*r*Math.cos(a)]),
        .329*s*r-.021*r,.329*s*r+.021*r,r*.047,0,.006*r,6,lateral)
    }
    g.beam(redoxide,add(p,[s*.446*r,.731*r,.379*r]),
      add(p,[s*.611*r,.893*r,1.11*r]),r*.132,r*.348,.009)
  }
}

function jack(b:Bench){
  // Deployed jack shoe locates the cart against a service pit datum.
  const {g,n}=b
  g.band(pitch,[0,0,0],0,.047,.161,0,.007,n*2,vertical)
  g.band(lead,[0,0,0],.038,.139,.087,0,.011,n,vertical)
  g.band(nickel,[0,0,0],.107,.329,.047,0,.008,n,vertical)
  if(b.fine)coil(b,[0,0,0],vertical,.047,.12,.243,8,.006)
}

function horizontal(b:Bench){
  const {g,m,fine,n}=b,c:V=[-.764,.986,-.077]
  jack(b)
  for(const s of sides)for(const v of sides)
    wheel(b,[s*.728,.142,v*.389],s,.142)
  g.box(m.frame,[0,.307,-.029],[1.835,.101,1.04],.022)
  g.box(iron,[0,.378,-.017],[1.938,.051,1.167],.013)
  g.box(black,[0,.421,-.034],[1.84,.049,1.063],.012)
  for(const s of sides){
    const x=s*.71
    for(const z of [-.391,.287]){
      const p:V=[x,.353,z]
      g.beam(m.panel,p,[x,.974,-.063],.123,z<0?.118:.107,.008)
      if(fine)socketHead(g,[x-.103*s,.4455,z],Y,.014)
    }
    g.band(lead,[x,.986,-.077],-.089,.087,.161,0,.013,n*2,lateral)
    g.band(nickel,[x,.986,-.077],-.123,.119,.092,0,.009,n*2,lateral)
    g.band(black,[x,.986,-.077],-.131,.129,.058,0,.004,6,lateral)
    g.box(iron,[x,.47,.437],[.195,.082,.133],.011)
    b.tube(steel,[[x,.417,.391],[x,.613,.391],[x,.613,.529],[x,.417,.529]],.017,.054)
  }
  stack(b,c,lateral,.347,1.54,8,umber,true)
  for(const x of [-.503,.43]){
    ring(b,[x,.986,-.077],lateral,.337,.024,sack)
    b.tube(sack,[[x,.429,-.46],[x,.947,-.422],[x,1.141,-.38]],.017,.086)
    b.tube(sack,[[x,.429,.377],[x,.997,.266],[x,1.097,.241]],.017,.062)
    g.box(lead,[x,.507,.374],[.095,.118,.052],.005)
    g.box(nickel,[x,.508,.403],[.044,.073,.021],.003)
  }
  // Drip catch under the porcelain. The screen can be pulled forward by
  // the return on its lip. A spare glaze stack waits at the right trunnion.
  g.box(black,[-.047,.462,-.039],[.906,.042,.576],.013)
  for(let k=0;k<(fine?15:7);k++){
    const t=k/(fine?14:6)
    g.box(iron,[-.469+.839*t,.479,-.041],[fine?.032:.061,.023,.534],.002)
  }
  g.box(lead,[-.068,.479,.267],[.486,.031,.093],.006)
  g.box(nickel,[-.064,.475,.319],[.293,.042,.018],.003)
  washers(b,[.257,.4455,.372],2,khaki,.057)
  handwheel(b,[.874,.986,-.077],lateral,.199,.903,black,false)
  g.band(lead,[.854,.986,-.077],-.047,.026,.046,0,.005,n,lateral)
  b.tube(m.frame,[[-.813,.349,-.426],[-1.002,.848,-.414],[-1.022,1.024,.44],[-.836,.3,.469]],.033,.099)
  g.box(iron,[-.153,.408,.572],[.637,.137,.042],.007)
  tag(b,[-.153,.409,.593],.574,.104,'OIL BUSHING')
  if(fine){
    for(let i=0;i<4;i++){
      const x=-.728+i*.481
      g.box(lead,[x,.291,.492],[.111,.112,.037],.007)
      socketHead(g,[x,.29,.5105],Z,.014)
      weep(g,[x,.287,.5105],[.003,-.037,0],Z,.019,7+i)
    }
    scuff(g,[-.283,.383,.5665],[.072,.37,.5665],Z,.011)
  }
}

// Transported upright in a heated service cradle. An asymmetric yoke leaves
// one side free for inserting the shorter cold-end link.
function upright(b:Bench){
  const {g,m,n,fine}=b
  jack(b)
  for(const s of sides)for(const t of sides)
    wheel(b,[s*.536,.124,t*.391],s,.124)
  g.loft(m.frame,[[.21,.632,.529,.081],[.311,.687,.619,.122],
    [.52,.667,.573,.068]],[0,0,-.024],vertical)
  g.box(lead,[0,.524,-.011],[1.317,.081,1.163],.017)
  g.box(black,[.316,.376,.552],[.524,.226,.072],.019)
  meter(b,[.306,.38,.592],.448,6)
  louvre(b,[-.293,.374,.571],.434,.216,8)
  for(const s of sides){
    const x=.526*s
    b.tube(m.inlay,[[x,.477,-.481],[x,1.727,-.481],[x,1.816,.057],[x,1.166,.057],[x,.676,.344],[x,.488,.344]],.048,.088)
    for(const z of [-.481,.344]){
      g.band(iron,[x,.529,z],-.018,.134,.079,0,.006,n,vertical)
      g.band(steel,[x,.663,z],-.023,.013,.088,0,.003,n,vertical)
    }
  }
  g.box(m.inlay,[0,1.081,-.519],[1.031,1.074,.149],.033)
  g.box(gum,[0,1.162,-.426],[.904,.751,.073],.024)
  g.box(m.panel,[0,1.711,-.328],[1.186,.114,.487],.033)
  g.box(lead,[0,1.782,-.337],[1.13,.039,.458],.009)
  for(const x of [-.231,.223]){
    g.band(black,[x,0,-.187],.531,.634,.201,0,.009,n*2,vertical)
    stack(b,[x,.634,-.185],vertical,.167,.987,7,undefined,true)
    g.band(nickel,[x,0,-.186],1.599,1.691,.067,0,.008,n,vertical)
  }
  for(const x of [-.324,.009,.331]){
    stack(b,[x,.564,.253],vertical,.121,.478,4,nacre)
    ring(b,[x,.897,.253],vertical,.136,.012,wire)
    for(const s of sides)g.pipe(wire,[x,.897,.253+s*.04],[x,.897,.253+s*.137],.007,7)
  }
  b.tube(lead,[[-.537,.997,.134],[-.526,.993,.439],[.513,.993,.439],[.529,.957,.191]],.024,.057)
  g.box(iron,[.003,.999,.453],[.409,.143,.042],.009)
  tag(b,[0,.996,.474],.371,.106,'DRY COLD')
  bellows(b,[[-.482,.407,-.391],[-.714,.545,-.39],[-.761,1.238,-.392],[-.522,1.448,-.417]],.037,.089)
  for(const s of sides){
    g.box(iron,[s*.671,.389,.029],[.066,.181,.707],.016)
    for(let j=0;j<6;j++)
      g.box(black,[s*.707,.388,-.234+j*.106],[.022,.132,.052],.006)
    if(fine)for(const v of sides)
      socketHead(g,[s*.713,.388,.036+v*.294],[s,0,0],.009)
  }
  if(fine){
    boltSet(g,[0,.999,.474],.353,.104,.007)
    for(let i=0;i<10;i++)g.box(iron,[-.482+i*.107,1.801,-.343],[.079,.012,.315],.004)
  }
}

// Wide recovery cart for chipped sheds and replacement arc chutes. One side
// is left open for inspection. The taller sling end catches loose grit.
function recovery(b:Bench){
  const {g,n,m,fine}=b
  jack(b)
  for(const s of sides){
    wheel(b,[.807*s,.17,-.316],s,.17)
    wheel(b,[.704*s,.128,.388],s,.128)
  }
  g.box(lead,[0,.337,-.012],[1.884,.164,1.133],.027)
  for(let i=0;i<6;i++){
    const x=-.772+i*.31,dye=shade(oak,.841+.137*Math.cos(i))
    g.box(dye,[x,.447,-.012],[.302,.065,1.117],.007)
    rubbedTop(b,[x,.4795,-.012],.282,.963,7,dye)
  }
  g.box(m.inlay,[0,.597,-.534],[1.873,.361,.109],.017)
  for(const s of sides){
    g.loft(m.frame,[[.362,.047,.583,.021],[.646,.042,.574,.026],
      [1.173,.029,.307,.016,.022*s,.286]],[.923*s,0,.012],vertical)
    b.tube(lead,[[s*.913,1.169,-.461],[s*.977,1.313,-.48],[s*.976,1.314,-.102],[s*.92,1.113,-.101]],.024,.041)
  }
  const a:V=[-.428,.479,-.185]
  chute(b,a,.597,.684,.468,8,khaki)
  chute(b,[.249,.479,-.153],.566,.499,.421,5)
  b.tube(black,[[-.923,1.124,-.211],[-.636,1.314,-.23],[.546,1.312,-.224],[.939,1.127,-.214]],.023,.103)
  for(let j=0;j<4;j++){
    const x=-.647+j*.424
    washers(b,[x,.479,.28],j%2?6:4,j===2?nacre:umber,.171)
    g.box(gum,[x,.509,.486],[.307,.097,.068],.011)
  }
  g.box(black,[.16,.433,.552],[.446,.137,.062],.011)
  tag(b,[.16,.432,.583],.406,.103,'RECLAIM')
  for(const s of sides){
    const u=s*.986
    b.tube(lead,[[s*.939,.504,-.431],[u,.521,-.423],[u,1.072,-.429],
      [u,.624,.368],[s*.934,.517,.389]],.018,.039)
    g.box(iron,[s*.961,.725,-.223],[.058,.303,.326],.011)
    g.box(gum,[u,.716,-.222],[.039,.214,.241],.012)
    g.band(bronze,[u,.721,-.223],-.036,.039,.093,0,.011,n*2,lateral)
    g.band(black,[u,.721,-.223],-.043,.046,.062,0,.009,n*2,lateral)
    if(fine){
      socketHead(g,[u+(s===1?.046:-.043),.721,-.223],[s,0,0],.023)
      weep(g,[u+.004*s,.754,-.359],[0,-.117,.001],[s,0,0],.029,54)
    }
  }
  hanging(b,[.746,1.273,-.218],.243,.642,.014,indigo,17,.921,.189)
  if(fine){
    for(const s of sides){
      vernier(b,[.716*s,.364,.565],.063,.429)
      g.band(bronze,[s*.941,.616,.289],-.051,.046,.037,0,.003,n,lateral)
      socketHead(g,[s*(s<0?.992:.987),.616,.289],[s,0,0],.011)
    }
    scuff(g,[-.52,.304,.5545],[.184,.386,.5545],Z,.011,81,ink)
  }
}

export function carriers(b:Bench){
  if(b.theme==='alpine')horizontal(b)
  else if(b.theme==='ice')upright(b)
  else recovery(b)
}
