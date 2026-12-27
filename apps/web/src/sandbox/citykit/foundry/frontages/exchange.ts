import {add,Y,Z,tau,type V} from '../../../vessel/geometry'
import {vertical,lateral,front,sides,socketHead,steel} from '../form.ts'
import {cast,basalt} from '../mineral.ts'
import {scuff,weep} from '../wear.ts'
import {black,iron,gum,sector,boltSet,vernier,louvre,type Bench} from '../kiosk/fixtures.ts'
import {lead,nickel,pitch,wick,arc,tag,handwheel,coil} from './hardware.ts'
import {fascia,sandcrete,locker} from './yards.ts'
import {washers,chute,meter,wire,nacre,khaki,umber,bakelite} from './surge.ts'
import {hanging,sack} from './textiles.ts'

// Lift drawer, its two slide channels and the return tally. The drawer
// deliberately stops short of the coaming, out of the hanging gate's path.
function drawer(b:Bench,p:V,fill:boolean){
  const {g,m,fine}=b
  g.box(lead,p,[.772,.063,.597],.016)
  g.box(gum,add(p,[0,.039,0]),[.709,.028,.551],.009)
  for(const s of sides){
    const x=p[0]+s*.366
    g.box(m.frame,[x,p[1]+.056,p[2]],[.047,.169,.601],.006)
    g.box(nickel,[x,p[1]-.057,p[2]-.096],[.063,.067,.604],.004)
    if(fine)for(const k of sides)socketHead(g,[x,p[1]+.141,p[2]+k*.232],Y,.009)
  }
  g.box(iron,add(p,[0,.035,.296]),[.741,.164,.052],.007)
  tag(b,add(p,[0,.043,.322]),.414,.088,fill?'REBUILT':'RETURN')
  if(fill){
    chute(b,add(p,[-.051,.052,-.052]),.51,.381,.382,6)
    g.box(black,add(p,[.261,.073,.069]),[.092,.087,.316],.009)
  }else{
    g.box(black,add(p,[0,.069,-.037]),[.642,.053,.307],.007)
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.15
      g.box(bakelite,add(p,[x,.097,-.041]),[.126,.033,.254],.007)
      if(i!==2)g.box(i===0?khaki:nacre,add(p,[x,.121,-.043]),[.119,.021,.213],.003)
    }
  }
  b.tube(steel,[add(p,[-.217,.002,.294]),add(p,[-.217,.002,.405]),
    add(p,[.211,.002,.405]),add(p,[.211,.002,.294])],.014,.033)
}

// The traction depot returns burnt chutes through a counterweight hatch.
// Vertical guard rods run into a separate head box under the chain shaft.
function hatch(b:Bench){
  const {g,m,n,fine}=b
  cast(g,basalt,[0,.229,.381],front,2.093,.458,1.014,fine,{ties:[4,1],batter:[.146,.111],lot:431})
  g.box(m.frame,[0,1.279,-.489],[1.812,1.874,.243],.021)
  g.box(lead,[0,.599,-.084],[1.913,.362,.88],.044)
  for(const s of sides){
    const x=.898*s
    g.box(iron,[x,1.496,-.144],[.139,2.116,.794],.027)
    g.box(gum,[x,1.485,.237],[.137,1.947,.119],.009)
    g.box(nickel,[x,1.497,.303],[.06,1.914,.041],.006)
    g.band(lead,[x,2.402,.118],-.167,.163,.135,0,.019,n*2,lateral)
    g.band(black,[x,2.402,.118],-.098,.11,.158,0,.009,n*2,lateral)
    g.band(nickel,[x,2.402,.118],-.046,.052,.169,.149,.007,n*2,lateral)
    // The mass occupies the sheltered rear guide. A loop leaves the sheave
    // on the tangent and terminates at the bottom rail.
    g.band(lead,[x,0,-.198],.497,1.136,.107,0,.018,n,vertical)
    b.tube(black,[[x,1.101,-.191],[x,2.553,-.187],[x,2.558,.358],[x,1.596,.326]],.016,.109)
  }
  for(const s of sides){
    const x=s*1.021
    g.box(black,[x,1.346,-.131],[.131,1.746,.304],.019)
    g.box(lead,[x,1.813,-.127],[.158,.68,.263],.014)
    for(const v of sides){
      g.band(nickel,[x+.062*s,0,-.132+.097*v],.523,2.213,.023,0,.004,n,vertical)
      g.band(black,[x+.062*s,0,-.132+.097*v],.837,1.184,.037,0,.006,n,vertical)
    }
    g.box(iron,[x+s*.063,1.036,-.131],[.097,.276,.241],.014)
    g.box(m.panel,[x+s*.113,1.036,-.131],[.026,.204,.183],.009)
    if(fine){
      for(const l of sides)for(const v of sides)
        socketHead(g,[x+.126*s,1.036+v*.077,-.131+.057*l],[s,0,0],.009)
      for(let j=0;j<7;j++)g.box(gum,[x+s*.087,1.733+.059*j,-.128],[.044,.028,.166],.003)
    }
  }
  g.band(iron,[0,2.402,.118],-1.067,1.064,.066,0,.006,n*2,lateral)
  g.box(m.panel,[-.009,2.227,.087],[1.687,.316,.327],.024)
  fascia(b,[0,2.244,.278],1.632,.268,'GRID  RETURN',m.frame,wick)
  for(let j=0;j<15;j++){
    const x=(j-7)*.103
    g.pipe(iron,[x,1.698,.312],[x,2.149,.312],.016,8)
  }
  g.box(lead,[0,1.729,.319],[1.881,.107,.122],.014)
  g.box(gum,[0,1.656,.316],[1.764,.052,.111],.009)
  g.box(black,[0,.798,-.151],[1.752,.081,.69],.009)
  g.box(lead,[0,1.384,-.167],[1.694,.067,.611],.009)
  drawer(b,[.43,.915,.024],true)
  drawer(b,[-.412,.915,.302],false)
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.382
    g.box(lead,[x,1.513,-.124],[.347,.194,.413],.014)
    g.box(iron,[x,1.529,.082],[.339,.142,.047],.009)
    tag(b,[x,1.523,.1055],.207,.083,'S '+(31+j))
  }
  meter(b,[.223,.606,.349],.514,9)
  vernier(b,[-.442,.581,.368],.094,.56)
  if(fine){
    for(const s of sides){
      boltSet(g,[s*.899,1.824,.2965],.091,.491,.009)
      weep(g,[s*.899,1.929,.3235],[.006,-.531,0],Z,.043)
      for(let j=0;j<9;j++){
        const y=1.708+j*.033
        g.band(lead,[s*.104,0,.312],y,y+.012,.019,0,.002,8,vertical)
      }
    }
  }
}

// A desiccated rotary vault. Only one cassette reaches the heated pass-through
// at a time. The unused sectors stay behind the insulated shroud.
function magazine(b:Bench){
  const {g,m,n,fine}=b,c:V=[-.174,0,-.023]
  g.band(pitch,c,0,.079,.542,0,.016,n*2,vertical)
  g.turn(m.frame,c,[[.044,0],[.044,.467],[.141,.582],[.378,.511],
    [.49,.432],[.507,.424],[.508,0]],n*3,vertical)
  g.band(lead,c,.364,.497,.586,0,.009,n*2,vertical)
  g.band(nickel,c,.386,.428,.59,.549,.005,n*3,vertical)
  g.band(black,c,.487,2.197,.129,0,.007,n*2,vertical)
  sector(g,m.panel,c,[[.437,.571],[.471,.641],[2.158,.649],[2.209,.573],[2.204,.571]],n*3,vertical,-.557,3.729)
  for(let j=0;j<3;j++){
    const y=.536+j*.539
    g.band(lead,c,y-.069,y,.582,0,.013,n*2,vertical)
    g.band(black,c,y-.066,y-.031,.587,.524,.004,n*2,vertical)
    for(let i=0;i<4;i++){
      const a=tau*i/4+.017*j
      const p=add(c,[.348*Math.sin(a),y,.348*Math.cos(a)])
      if(i===0&&j===1)washers(b,p,3,khaki,.103)
      else if(i===0||i===1)chute(b,p,.341,.39,.301,5,j===2?khaki:nacre)
      else washers(b,p,5,umber,.113)
    }
    sector(g,m.inlay,c,[[y+.379,.521],[y+.403,.577],[y+.482,.581],[y+.494,.521]],n*2,vertical,3.702,5.758)
    g.box(arc,[c[0],y+.441,.556],[.313,.022,.013],.002)
  }
  for(const a of [-.422,.186,.774,1.493,2.157,2.854]){
    const x=c[0]+.638*Math.cos(a),z=c[2]-.638*Math.sin(a)
    g.band(lead,[x,0,z],.416,2.253,.046,0,.007,n,vertical)
    for(const y of [.613,1.341,1.992])g.band(iron,[x,y,z],-.037,.036,.066,0,.004,n,vertical)
  }
  g.band(iron,c,2.061,2.254,.623,0,.033,n*3,vertical)
  g.band(m.inlay,c,2.177,2.285,.633,0,.018,n*3,vertical)
  g.band(m.panel,c,2.239,2.359,.49,0,.019,n*3,vertical)
  g.band(black,c,2.273,2.423,.267,0,.011,n*2,vertical)
  for(const s of sides){
    const x=c[0]+s*.497
    g.band(iron,[x,0,.351],.406,2.266,.063,0,.006,n,vertical)
    g.band(black,[x,0,.351],.866,1.912,.067,0,.008,n,vertical)
  }
  g.box(iron,[.527,1.206,-.151],[.474,1.876,.519],.051)
  g.box(m.inlay,[.626,1.272,.106],[.431,1.774,.33],.026)
  louvre(b,[.622,.821,.291],.361,.622,11)
  handwheel(b,[.622,1.37,.301],front,.166,.517,iron)
  meter(b,[.618,1.696,.299],.364,5)
  tag(b,[.619,1.929,.271],.318,.111,'ARC  3')
  b.tube(iron,[[.652,2.084,-.115],[.649,2.506,-.131],[.023,2.511,-.128],[.023,2.201,-.126]],.069,.154)
  if(fine){
    for(let k=0;k<18;k++){
      const a=k*tau/18
      socketHead(g,add(c,[.404*Math.sin(a),2.359,.404*Math.cos(a)]),Y,.011)
    }
    coil(b,[.65,0,-.129],vertical,.071,2.211,2.331,4,.011)
  }
}

// Coarse, replaceable dust screens over a raked, stepped stock rack. The
// smallest spare shoes stay in drawers and clean arcs ride the upper shelf.
function screens(b:Bench){
  const {g,m,n,fine}=b
  cast(g,sandcrete,[0,.194,.643],front,2.08,.388,1.291,fine,{ties:[5,1],batter:[-.041,.167],lot:184})
  g.loft(lead,[[.348,1.013,.597,.026],[.857,1.014,.454,.021,0,.149],
    [1.396,.983,.281,.024,0,.34],[1.621,.956,.226,.036,0,.373]],[0,0,-.014],vertical)
  g.box(iron,[0,.581,.493],[1.931,.419,.164],.011)
  for(let k=0;k<3;k++){
    const x=(k-1)*.621
    locker(b,[x,.596,.602],.599,.373,'SHOE '+(k+1),k===1?lead:m.inlay,k===0)
    const v=k%2===0?.394:.411
    g.box(iron,[x,.842,.259],[.614,.083,.785],.008)
    chute(b,[x,.883,.376],.461,v,.387,5,k===1?umber:khaki)
  }
  g.box(m.frame,[0,1.329,-.095],[2.058,.093,.558],.014)
  for(let i=0;i<6;i++){
    const x=-.779+i*.318
    washers(b,[x,1.375,-.083],i===1?4:7,i%3?umber:nacre,.128)
  }
  for(const s of sides){
    g.beam(m.inlay,[s*.981,.341,-.402],[s*.966,2.119,-.459],.119,.102,.014)
    g.beam(iron,[s*.978,.429,.559],[s*.959,2.184,-.409],.081,.076,.009)
    g.band(lead,[s*.962,2.043,-.432],-.097,.097,.106,0,.008,n,lateral)
  }
  g.box(black,[.008,2.117,-.397],[2.121,.143,.491],.017)
  for(let j=0;j<2;j++){
    const x=j===0?-.496:.511
    g.loft(j===0?sack:m.panel,[[-.471,.489,.059,.016,0,2.183],
      [.174,.497,.041,.014,0,2.064],[.586,.496,.037,.011,0,1.861]],[x,0,0],front)
    if(!j)hanging(b,[x,1.873,.571],.901,.327,.041,sack,43,.932,.039)
    else{
      g.box(iron,[x,1.802,.573],[.846,.233,.087],.009)
      tag(b,[x,1.802,.6165],.792,.194,'ARC BINS')
    }
  }
  for(const s of sides){
    b.tube(lead,[[.981*s,.473,-.298],[1.072*s,.528,-.31],
      [1.072*s,1.594,-.286],[.974*s,1.853,-.263]],.027,.068)
    g.box(lead,[.963*s,1.812,-.193],[.106,.289,.586],.013)
    if(fine){
      for(let j=0;j<5;j++)g.box(gum,[1.015*s,1.706+.047*j,-.197],[.021,.019,.269],.002)
      g.band(nickel,[1.073*s,.849,-.303],-.078,.074,.042,0,.008,n,vertical)
    }
  }
  if(fine){
    for(let j=0;j<12;j++){
      const x=-.918+.166*j
      g.pipe(j%2?wire:lead,[x,2.224,-.401],[x,2.095,.179],.012,7)
    }
    scuff(g,[-.691,.177,.643],[-.156,.258,.643],Z,.023)
  }
}

export function exchange(b:Bench){
  if(b.theme==='alpine')hatch(b)
  else if(b.theme==='ice')magazine(b)
  else screens(b)
}
