import {add,Y,Z,tau,type V} from '../../../vessel/geometry'
import {vertical,front,lateral,sides,steel,socketHead} from '../form.ts'
import {cast,basalt,slag} from '../mineral.ts'
import {scuff,weep} from '../wear.ts'
import {black,iron,bronze,gum,boltSet,vernier,sector,type Bench} from '../kiosk/fixtures.ts'
import {lead,nickel,pitch,wick,tag,coil,handwheel,gauge} from './hardware.ts'
import {locker,purge,sandcrete} from './yards.ts'
import {green,brass,paper,carbon,aubergine,chain,gear,weightMeter} from './assay.ts'

// Independent chronometric dial and a concentric indexed safety stop. Both
// pointers are keyed to the same spindle but have separate bearing cheeks.
export function timeDial(b:Bench,c:V,r:number){
  const {g,n,fine}=b
  g.band(iron,c,-.31*r,.113*r,r,0,.036*r,n*3,front)
  g.band(bronze,c,.089*r,.19*r,.962*r,.817*r,.025*r,n*3,front)
  g.band(black,c,.108*r,.159*r,.842*r,0,.008*r,n*3,front)
  g.band(steel,c,.144*r,.17*r,.644*r,.59*r,.004*r,n*3,front)
  const pointer=(a:number,q:number,v:number)=>add(c,[q*r*Math.cos(a),q*r*Math.sin(a),v*r])
  const count=fine?60:12
  for(let i=0;i<count;i++){
    const a=tau*i/count,major=i%(count/12)===0
    g.pipe(i===0?wick:major?paper:nickel,pointer(a,major?.636:.734,.161),pointer(a,.798,.161),r*(major?.019:.009),5)
  }
  for(const s of sides){
    const a=s<0?1.18:-2.601
    g.pipe(s===1?brass:steel,pointer(a,-.16,.182),pointer(a,s===1?.401:.673,.182),r*.049,6,.017*r)
  }
  g.band(nickel,c,.131*r,.26*r,.143*r,0,.019*r,n,front)
  if(fine){
    socketHead(g,add(c,[0,0,.26*r]),Z,.073*r)
    for(let j=0;j<6;j++)socketHead(g,pointer(tau*j/6,.894,.19),Z,.031*r)
  }
}

export function slot(b:Bench,p:V,w:number){
  const {g,fine}=b
  g.box(carbon,p,[w,.193,.151],.022)
  g.box(lead,add(p,[0,0,.078]),[w*.917,.139,.051],.013)
  g.box(pitch,add(p,[0,.014,.098]),[w*.808,.065,.039],.006)
  g.box(steel,add(p,[0,-.026,.117]),[w*.846,.027,.113],.004)
  g.box(iron,add(p,[0,.043,.124]),[w*.799,.019,.067],.003)
  if(fine){
    boltSet(g,add(p,[0,0,.0755]),w*.937,.103,.007)
    scuff(g,add(p,[-.321*w,-.0125,.104]),add(p,[.031*w,-.0125,.152]),Y,.009)
  }
}

// Lock workshop display. The chronometer and escapement remain outside
// the sealed collar. At the end of the shift a solid cap covers them.
function escapement(b:Bench){
  const {g,n,m,fine}=b,p:V=[-.147,1.267,.059]
  cast(g,basalt,[0,.221,.41],front,1.738,.442,.992,fine,{ties:[4,1],batter:[.068,.086],lot:433})
  g.box(m.frame,[0,1.304,-.103],[1.543,1.783,.877],.047)
  g.box(green,[-.006,1.414,-.097],[1.486,1.768,.869],.036)
  g.band(black,p,-.263,.336,.646,0,.027,n*3,front)
  g.band(steel,p,.28,.401,.621,.511,.019,n*3,front)
  g.band(lead,p,.321,.374,.536,0,.023,n*3,front)
  g.band(gum,p,.372,.405,.472,0,.011,n*3,front)
  for(let i=0;i<12;i++){
    const a=tau*i/12,q=add(p,[.56*Math.cos(a),.56*Math.sin(a),.407])
    g.band(lead,q,-.029,.019,.031,0,.004,6,front)
    if(fine)socketHead(g,add(q,[0,0,.019]),Z,.019)
  }
  const main=add(p,[0,0,.427])
  gear(b,main,front,.272,.056,33,lead)
  gear(b,add(main,[-.305,.113,0]),front,.093,.039,14,brass)
  gear(b,add(main,[.196,-.238,0]),front,.069,.048,12,bronze)
  timeDial(b,add(main,[0,0,.053]),.183)
  for(const y of [.816,1.724]){
    g.box(iron,[.537,y,.342],[.381,.216,.264],.027)
    g.band(black,[.631,y,.389],-.213,.198,.091,0,.009,n,vertical)
    g.band(nickel,[.631,y,.389],-.095,.093,.096,.081,.004,n,vertical)
    if(fine)for(const s of sides)socketHead(g,[.536+s*.136,y,.474],Z,.014)
  }
  g.band(lead,[.631,0,.388],.535,1.949,.057,0,.007,n,vertical)
  g.band(nickel,[.631,0,.388],1.063,1.437,.074,0,.009,n,vertical)
  vernier(b,[.652,1.216,.438],.116,.541)
  slot(b,[.006,2.058,.345],.773)
  tag(b,[-.139,.551,.3355],.621,.132,'TIME LOCK')
  g.box(iron,[0,2.348,-.061],[1.588,.127,.944],.023)
  g.box(lead,[.006,2.437,-.071],[1.284,.088,.691],.021)
  if(fine){
    for(const x of [-.592,.579]){
      for(const z of [-.348,.218])socketHead(g,[x,2.481,z],Y,.012)
      weep(g,[x,.403,.4099],[.018,-.282,0],Z,.052,67)
    }
    boltSet(g,[0,1.301,.3355],1.43,1.487,.011)
  }
}

// A rising drawer rides the twin heated columns. Only one delivery drum
// breaks through the cold seal, under the time bar on the left column.
function lift(b:Bench){
  const {g,n,m,fine}=b
  g.box(gum,[.009,.049,-.016],[1.198,.098,.843],.026)
  g.loft(m.frame,[[.077,.698,.48,.073],[.231,.767,.547,.068],[.436,.657,.396,.042]],[0,0,-.038],vertical)
  g.box(iron,[.061,1.276,-.354],[1.079,1.801,.269],.04)
  for(const s of sides){
    const x=.511*s
    g.band(black,[x,0,-.043],.233,2.391,.137,0,.027,n*2,vertical)
    g.band(m.panel,[x,0,-.043],.32,2.321,.158,0,.019,n*2,vertical)
    for(let i=0;i<4;i++){
      const y=.447+i*.552
      g.band(m.inlay,[x,0,-.043],y,y+.129,.178,0,.011,n*2,vertical)
      if(fine)g.band(lead,[x,0,-.043],y+.024,y+.06,.181,.154,.003,n,vertical)
    }
    b.tube(lead,[[x,.263,.209],[x,.524,.198],[x,2.216,.19],[x,2.398,-.083]],.028,.107)
    for(const y of [.564,1.982])g.box(iron,[x,y,.122],[.167,.073,.191],.009)
  }
  g.box(m.inlay,[-.008,2.277,-.074],[1.448,.381,.721],.036)
  weightMeter(b,[-.017,2.287,.299],.588,732)
  g.box(lead,[.006,2.452,-.062],[1.234,.117,.614],.019)
  g.box(black,[0,1.204,-.082],[.839,1.457,.511],.039)
  for(let j=0;j<9;j++){
    const y=.633+j*.157
    g.box(j%3===2?lead:iron,[.006,y,.189],[.749,.144,.114],.016)
  }
  g.box(m.inlay,[.031,1.196,.108],[.916,.613,.568],.051)
  g.band(lead,[.011,1.183,.37],-.241,.061,.274,0,.017,n*2,front)
  g.band(nickel,[.011,1.183,.37],.019,.099,.251,.162,.009,n*2,front)
  timeDial(b,[.011,1.183,.459],.177)
  slot(b,[.021,.697,.24],.648)
  handwheel(b,[.519,1.314,.238],front,.144,1.194,iron,false)
  g.band(steel,[.519,1.314,.16],-.117,.097,.046,0,.004,n,front)
  purge(b,-.147,.248,.483,.765,.211)
  tag(b,[.027,1.687,.246],.389,.11,'LOCK')
  for(const s of sides){
      g.box(lead,[s*.481,2.545,-.084],[.324,.119,.454],.011)
      for(let i=0;i<5;i++)g.box(black,[s*.481,2.607,-.253+i*.083],[.251,.018,.057],.003)
  }
}

// Dry store. A double ballast wall protects a shallow bank of progressively
// larger claim drawers. Chain links tie the sample lock to the number plate.
function drawers(b:Bench){
  const {g,m,n,fine}=b
  cast(g,sandcrete,[0,.271,.431],front,1.731,.542,1.026,fine,{ties:[3,2],batter:[-.03,.161],lot:51})
  g.box(black,[.009,1.125,-.112],[1.336,1.341,.741],.043)
  for(const s of sides){
    const x=.716*s
    cast(g,slag,[x,1.213,.242],front,.277,1.577,.793,fine,{ties:[1,3],batter:[.041,.073],lot:91})
    g.band(lead,[x,0,.261],.483,1.816,.056,0,.008,n,vertical)
    for(let j=0;j<3;j++){
      const y=.766+.403*j
      g.band(bronze,[x,0,.261],y,y+.069,.079,0,.011,n,vertical)
      g.box(iron,[x,y+.042,.217],[.18,.091,.161],.007)
    }
  }
  for(let row=0;row<3;row++){
    const columns=row+2,w=1.142/columns,y=.757+row*.372
    for(let i=0;i<columns;i++){
      const x=(i-(columns-1)*.5)*w
      locker(b,[x,y,.281],w-.013,.341,'P'+(26+i+row*columns),i%2?aubergine:m.inlay)
    }
  }
  g.loft(m.panel,[[1.785,.861,.391,.052],[1.968,.849,.424,.019],
    [2.103,.677,.329,.036]],[0,0,-.074],vertical)
  g.box(iron,[0,2.027,.328],[1.032,.243,.153],.021)
  tag(b,[.025,2.023,.4045],.911,.167,'COLLATERAL')
  const c:V=[-.251,2.128,-.078]
  g.band(iron,c,-.306,.261,.309,0,.014,n*3,front)
  g.band(black,c,.199,.311,.286,0,.012,n*2,front)
  timeDial(b,add(c,[0,0,.315]),.239)
  sector(g,lead,c,[[-.321,.298],[-.306,.369],[.393,.371],[.431,.322],[.422,.298]],n*2,front,.298,2.964)
  g.box(lead,[.377,2.139,-.083],[.391,.264,.479],.019)
  gauge(b,[.412,2.163,.179],.111,.392)
  coil(b,[.311,2.224,-.066],lateral,.081,-.179,.142,7,.014,brass)
  slot(b,[.118,.314,.444],.739)
  chain(b,[.723,1.568,.312],[.359,1.138,.366],22)
  g.box(iron,[.356,1.138,.36],[.078,.072,.066],.009)
  if(fine){
    for(const x of [-.517,.636])weep(g,[x,.487,.431],[.009,-.291,0],Z,.046,77)
    for(const s of sides)socketHead(g,[.357+s*.018,1.141,.393],Z,.007)
  }
}

export function vault(b:Bench){
  if(b.theme==='alpine')escapement(b)
  else if(b.theme==='ice')lift(b)
  else drawers(b)
}
