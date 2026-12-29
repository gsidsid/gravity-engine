import { compressor, controls, handCase } from './stockRepair'
import { workLight } from './stockLight'
import { formedTube, metal } from '../../../port/metalwork'
import { type Coating, type V } from '../../../vessel/geometry'
import { type Rig, ahead, bench, bronze, edge, ember, glass, gun, jade, linen, milk,
  nickel, oxide, pair, pearl, seal, soot, steel, up, warm, zinc } from './kit'

const cast=metal.grit(0x344042), alloy=metal.turned(0x7e8787)
const ash=metal.grit(0x916947), oil=metal.enamel(0x4b5a4f)
const primer=metal.enamel(0x7b3726), ochre=metal.enamel(0xb67a33)

// A real open rim. Spokes are seated in the boss and run just into
// the inner wall. Leave room to reach the handle from the clear aisle.
function wheel(b:Rig,x:number,y:number,z:number,r:number,m:Coating,handle=false){
  const {at,t,fine,rod}=b
  t.band(m,at(x,y,z),-.016,.016,r,r*.815,fine?.004:0,fine?24:12,ahead)
  rod(alloy,[x,y,z-.076],[x,y,z+.027],r*.244,12)
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3+.13
    const c=Math.cos(a)*r,s=Math.sin(a)*r
    t.beam(m,at(x+c*.165,y+s*.165,z),at(x+c*.9,y+s*.9,z),r*.151,.018)
    if(!i&&handle)rod(seal,[x+c*.872,y+s*.872,z+.007],[x+c*.872,y+s*.872,z+.074],.014,8,.021)
  }
}

// Bourdon tube gauge with a steel ferrule, painted dial and a single
// long pointer. The stem screws into a boss on the pressure line.
function dial(b:Rig,x:number,y:number,z:number){
  const {t,at,rod,box,fine}=b
  rod(bronze,[x,y-.212,z],[x,y-.076,z],.025,8)
  rod(seal,[x,y,z-.053],[x,y,z+.032],.105,18)
  rod(linen,[x,y,z+.026],[x,y,z+.04],.088,18)
  t.beam(gun,at(x-.016,y-.018,z+.041),at(x+.037,y+.042,z+.041),.009,.006)
  if(!fine)return
  t.band(nickel,at(x,y,z),.021,.051,.103,.091,.002,20,ahead)
  for(let i=-3;i<=3;i++){
    const a=i*.646
    box(i===3?primer:steel,x+.07*Math.sin(a),y+.07*Math.cos(a),z+.041,.008,.009,.004)
  }
}

// Resurfacing a stepped sleeve between centres. The lead screw is
// in front of the bed. The chip tray has its own rolled outer edge.
function lathe(b:Rig,x:number){
  const {box,rod,bolt,plate,at,t,ice,dry,fine}=b
  const skin=ice?zinc:dry?primer:oil
  bench(b,x,.449,2.504,.787,.641,cast)
  box(steel,x,.794,.476,2.419,.037,.602,.008)
  box(zinc,x,.822,.765,2.392,.062,.032)
  box(skin,x,.907,.412,2.167,.201,.424,.024)
  for(const s of pair){
    box(edge,x,1.02,.443+s*.132,2.094,.047,.091)
    box(steel,x+s*1.018,.929,.665,.114,.153,.165,.008)
  }
  rod(nickel,[x-1.001,.942,.7],[x+1.026,.942,.7],.022)
  plate(skin,x-.855,1.266,.428,.552,.612,.511,.067)
  plate(cast,x-.852,1.265,.689,.402,.447,.032,.016)
  for(const u of [x-.939,x-.779]){
    rod(zinc,[u,1.363,.699],[u,1.363,.736],.052,12)
    box(seal,u,1.365,.738,.023,.083,.019)
  }
  box(soot,x-.856,1.177,.705,.286,.085,.023)
  box(ember,x-.95,1.182,.719,.058,.024,.012)
  const y=1.341,z=.448
  rod(gun,[x-.621,y,z],[x-.471,y,z],.207,22)
  rod(alloy,[x-.493,y,z],[x-.366,y,z],.184,22)
  rod(bronze,[x-.411,y,z],[x+.08,y,z],.08,18)
  rod(edge,[x+.071,y,z],[x+.478,y,z],.055,16)
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3+.243
    t.beam(steel,at(x-.351,y+.069*Math.cos(a),z+.069*Math.sin(a)),
      at(x-.351,y+.161*Math.cos(a),z+.161*Math.sin(a)),.068,.079)
  }
  // Tail quill and live centre meet at the bore of the sleeve.
  rod(zinc,[x+.653,y,z],[x+.463,y,z],.071,14,.019)
  box(cast,x+.829,1.081,.44,.395,.121,.393,.014)
  plate(skin,x+.834,1.254,.45,.307,.327,.241,.043)
  rod(skin,[x+.606,y,z],[x+1.054,y,z],.124,18)
  rod(nickel,[x+.935,y,z],[x+1.153,y,z],.038,10)
  rod(seal,[x+1.137,y,z],[x+1.181,y,z],.107,18)
  box(steel,x+.143,1.076,.468,.391,.086,.436,.01)
  box(skin,x+.143,.998,.679,.369,.204,.126,.011)
  box(nickel,x+.14,1.14,.576,.271,.063,.213)
  box(cast,x+.129,1.247,.611,.169,.175,.128,.017)
  box(edge,x+.126,1.318,.553,.089,.046,.121)
  wheel(b,x+.142,.981,.75,.115,zinc,true)
  if(!fine)return
  rod(steel,[x+.128,1.322,.623],[x+.128,1.374,.623],.038,6)
  rod(gun,[x+.132,1.358,.622],[x+.351,1.399,.625],.015)
  for(const u of [x-1.019,x-.695])for(const h of [1.078,1.449])bolt(u,h,.705,.009)
  for(let j=0;j<6;j++)box(gun,x+.763+j*.031,1.216,.57,.012,.073,.016)
  for(const u of [x-.27,x-.213,x-.14])rod(zinc,[u,y,z],[u+.021,y,z],.084,18)
  formedTube(t,bronze,[at(x-.843,1.531,.289),at(x-.843,1.714,.289),
    at(x-.209,1.714,.289),at(x-.209,1.565,.465)],.018,.065,8)
  rod(gun,[x-.209,1.583,.444],[x-.209,1.543,.493],.028,9,.015)
}

// The repair press actually passes through the lower table. A stepped
// die supports a flanged bearing. The ram is parked above the work.
function press(b:Rig,x:number){
  const {box,rod,plate,bolt,t,at,fine,dry,ice}=b
  const skin=ice?jade:dry?ochre:b.field
  for(const s of pair){
    const u=x+s*.664
    box(gun,u,.075,.488,.293,.118,.643,.015)
    box(skin,u,1.164,.461,.195,2.184,.231,.012)
    for(const z of [.32,.612])box(cast,u,1.133,z,.274,2.089,.07)
    box(zinc,u,1.346,.645,.082,1.522,.019)
    for(let i=0;i<(fine?7:3);i++)
      rod(soot,[u,1.211+i*(fine?.112:.224),.651],[u,1.211+i*(fine?.112:.224),.66],.026,9)
    box(steel,u,.89,.476,.334,.189,.477,.008)
    rod(edge,[u,.87,.694],[u,.87,.761],.058,10)
  }
  box(cast,x,.968,.491,1.297,.129,.473)
  box(steel,x,1.054,.486,.927,.072,.418,.009)
  rod(alloy,[x,1.084,.481],[x,1.131,.481],.204,18)
  t.band(bronze,at(x,1.125,.481),-.009,.131,.159,.101,fine?.008:0,fine?20:12,up)
  plate(skin,x,2.153,.464,1.814,.293,.436,.033)
  box(zinc,x,2.011,.482,1.381,.048,.379)
  rod(cast,[x,1.868,.476],[x,2.422,.476],.196,18)
  rod(nickel,[x,1.526,.476],[x,1.894,.476],.075,16)
  rod(steel,[x,1.453,.476],[x,1.557,.476],.123,16)
  rod(alloy,[x,1.422,.476],[x,1.478,.476],.064,13)
  // Separate foot-operated reservoir, pump handle and lift hose.
  box(steel,x-.987,.141,.489,.324,.25,.436,.014)
  rod(skin,[x-.997,.229,.495],[x-.997,.743,.495],.16,14)
  rod(zinc,[x-.997,.711,.495],[x-.997,.827,.495],.117)
  rod(gun,[x-.984,.803,.487],[x-1.154,1.381,.534],.022)
  rod(seal,[x-1.123,1.281,.526],[x-1.178,1.476,.542],.039)
  dial(b,x-.987,.996,.489)
  formedTube(t,seal,[at(x-1.041,.628,.455),at(x-1.041,.628,.24),
    at(x-1.041,2.351,.24),at(x,2.351,.24),at(x,2.351,.398)],.025,.094,fine?10:6)
  plate(gun,x+.984,1.419,.494,.358,.513,.267,.035)
  box(zinc,x+.831,1.391,.463,.237,.184,.142)
  box(glass,x+.978,1.478,.629,.25,.183,.021)
  box(pearl,x+.951,1.521,.641,.104,.019,.011)
  rod(primer,[x+.981,1.292,.617],[x+.981,1.292,.716],.053)
  if(!fine)return
  for(const s of pair){
    for(const h of [2.078,2.222])bolt(x+s*.667,h,.682,.023)
    for(const z of [.273,.691])rod(nickel,[x+s*.721,.125,z],[x+s*.721,.159,z],.027,6)
    box(gun,x+s*.309,.982,.727,.439,.056,.018)
  }
  for(const h of [1.924,2.39])rod(alloy,[x,h-.016,.476],[x,h+.017,.476],.205,18)
  box(edge,x+.973,1.406,.644,.188,.011,.013)
}

// Return rack. A breaker hangs from the grips, with a safety cradle
// around the bit. Keep the drive pack and the take-up spool separate.
function hire(b:Rig,x:number){
  const {at,t,box,rod,plate,fine,ice,dry,bolt}=b
  const skin=ice?zinc:dry?primer:ochre
  const a=x-.47
  plate(cast,a,1.355,.144,1.196,1.967,.094,.053)
  box(steel,a,.298,.387,1.059,.178,.562,.015)
  box(seal,a,.397,.407,.928,.069,.442)
  for(const s of pair){
    const u=a+s*.353
    box(zinc,u,1.976,.347,.091,.099,.41)
    box(gun,u,2.012,.532,.119,.156,.077,.013)
    bolt(u,2.023,.571)
  }
  rod(zinc,[a-.471,2.058,.447],[a+.471,2.058,.447],.033)
  for(const s of pair)rod(seal,[a+s*.171,2.058,.447],[a+s*.446,2.058,.447],.055,12)
  plate(skin,a,1.925,.441,.41,.309,.253,.058)
  rod(skin,[a,1.264,.446],[a,1.807,.446],.161,16,.182)
  rod(gun,[a,1.087,.446],[a,1.314,.446],.093,12,.148)
  rod(edge,[a,.567,.446],[a,1.114,.446],.044,8)
  rod(steel,[a,.44,.446],[a,.582,.446],.008,8,.046)
  box(steel,a,.776,.31,.305,.096,.308)
  rod(zinc,[a,.73,.446],[a,.825,.446],.079)
  const c=x+.663
  box(cast,c,1.633,.226,.459,.527,.246,.027)
  rod(steel,[c,1.66,.316],[c,1.66,.379],.411,24)
  rod(soot,[c,1.66,.357],[c,1.66,.575],.336,24)
  t.band(skin,at(c,1.66,.562),-.01,.039,.409,.285,fine?.011:0,fine?28:14,ahead)
  rod(alloy,[c,1.66,.542],[c,1.66,.652],.108,16)
  for(const s of pair)box(skin,c+s*.173,1.659,.583,.255,.124,.051)
  formedTube(t,seal,[at(c+.302,1.66,.469),at(c+.323,.941,.47),at(x-.118,.941,.47),
    at(x-.119,1.631,.47),at(a+.131,1.633,.47)],.028,.094,fine?9:6)
  box(cast,c,.12,.438,1.059,.208,.533,.018)
  plate(steel,c,.456,.43,.969,.506,.562,.061)
  box(skin,c-.163,.457,.713,.469,.392,.052)
  box(seal,c+.268,.462,.72,.224,.208,.041)
  if(!fine)return
  for(let i=0;i<5;i++)rod(steel,[a,1.381+i*.054,.446],[a,1.406+i*.054,.446],.18,16)
  for(let i=0;i<4;i++)box(nickel,c+.261,.396+i*.043,.742,.157,.011,.024)
  for(const s of pair){
    box(zinc,a+.491*s,1.323,.197,.028,1.689,.027)
    for(const h of [.551,2.11])bolt(a+.491*s,h,.21)
    rod(steel,[c+s*.353,.651,.511],[c+s*.353,.798,.511],.027)
  }
  rod(seal,[c-.379,.782,.511],[c+.374,.782,.511],.021)
  for(let j=0;j<3;j++)t.band(seal,at(c,1.66,.555),-.017,.026,.157+j*.043,.12+j*.043,0,23,ahead)
}

// The chandlery stocks isolation valves. The length of pipe here is
// the actual pressure rig, flanged to a return riser at each end.
function manifold(b:Rig,x:number){
  const {box,rod,at,t,plate,fine,ice,dry}=b
  const skin=dry?oxide:ice?edge:jade
  bench(b,x,.437,2.461,.822,.614,steel,cast)
  rod(nickel,[x-1.05,1.36,.407],[x+1.05,1.36,.407],.11,16)
  for(const s of pair){
    const u=x+s*.951
    rod(skin,[u,.804,.407],[u,1.935,.407],.128,16)
    rod(cast,[u,.813,.407],[u,.937,.407],.181,16)
    rod(steel,[u,1.905,.407],[u,1.984,.407],.171,16)
    const k=x+s*.478
    rod(skin,[k-.063,1.36,.407],[k+.068,1.36,.407],.211,20)
    rod(gun,[k-.013,1.36,.407],[k+.018,1.36,.407],.215,20)
    for(let i=0;i<(fine?8:4);i++){
      const a=i*Math.PI/(fine?4:2),y=1.36+.174*Math.cos(a),z=.407+.174*Math.sin(a)
      rod(alloy,[k-.099,y,z],[k+.091,y,z],.021,6)
    }
  }
  rod(cast,[x-.417,1.36,.407],[x+.418,1.36,.407],.165,16)
  rod(skin,[x,1.36,.241],[x,1.36,.612],.247,20,.181)
  rod(bronze,[x,1.36,.596],[x,1.36,.711],.069,14)
  wheel(b,x,1.36,.747,.265,primer)
  rod(steel,[x,1.496,.406],[x,1.894,.406],.089,12)
  dial(b,x,2.065,.421)
  if(ice){
    // Insulated jackets, retained by two stainless straps.
    for(const s of pair){
      const u=x+s*.95
      rod(linen,[u,1.547,.408],[u,1.86,.408],.153,14)
      for(const y of [1.598,1.807])rod(alloy,[u,y,.408],[u,y+.021,.408],.158,14)
    }
  }else{
    plate(steel,x,2.417,.178,2.219,.162,.152,.025)
    box(dry?warm:pearl,x,2.388,.255,1.786,.031,.016)
  }
  if(!fine)return
  for(const s of pair){
    const u=x+s*.952
    formedTube(t,bronze,[at(u,1.809,.474),at(u,1.809,.663),
      at(x+s*.438,1.809,.663),at(x+s*.438,1.809,.414),at(x,1.809,.414)],.021,.067,8)
    rod(steel,[x+s*.347,1.36,.408],[x+s*.437,1.36,.408],.191,18)
    for(const y of [.997,1.674])rod(gun,[u,y,.407],[u,y+.036,.407],.134,16)
  }
}

// Swing arm over the tool board. The pivots go through the links,
// the spun shade returns at its mouth over the recessed diffuser.
function taskLight(b:Rig,x:number,s:number,y:number){
  const {box,t,at,rod,ice,fine}=b
  const a:V=[x,y,.31],c:V=[x+s*.449,y+.312,.297],d:V=[x+s*.98,y+.056,.461]
  box(cast,x,y,.201,.152,.221,.199,.008)
  for(const [j,k] of [[a,c],[c,d]]){
    t.beam(steel,at(...j),at(...k),.05,.037)
    if(fine)rod(zinc,[j[0],j[1]-.043,j[2]],[k[0],k[1]-.043,k[2]],.009,8)
  }
  for(const [u,v,z] of [a,c,d])rod(bronze,[u,v,z-.044],[u,v,z+.059],.055)
  const u=d[0],z=d[2]
  t.turn(ice?steel:b.field,at(u,y,z),[
    [-.156,.143],[-.141,.146],[-.04,.075],[.032,.075],[.032,0],
  ],fine?18:10,up)
  rod(ice?pearl:milk,[u,y-.148,z],[u,y-.108,z],.133,16,.103)
  // The spun retaining lip grips both the shade and diffuser.
  t.band(nickel,at(u,y,z),-.163,-.133,.149,.129,0,fine?16:9,up)
}

// Pegboard spanners hang by their closed ends. Open crescent jaws
// at the other end, a separate hammer cleat and a bench vice below.
function tools(b:Rig,x:number,w:number){
  const {at,t,box,rod,plate,bolt,dry,ice,fine,p}=b
  const first=t.pos.length/3,s=p.hand
  bench(b,x,.46,w,.895,.657,dry?steel:ash,ice?steel:b.field)
  const u=x-s*(w*.5-.249)
  plate(ice?steel:dry?cast:oil,x,1.687,.151,w-.143,.91,.107,.032)
  box(zinc,x,1.37,.206,w-.249,.048,.051)
  box(cast,x,2.065,.221,w-.218,.087,.076)
  const n=fine?5:3
  for(let i=0;i<n;i++){
    const a=u+s*(.245+i*(fine?.138:.236))
    const h=(i/n)*.183
    rod(alloy,[a,1.973,.185],[a,1.973,.307],.016,8)
    t.band(edge,at(a,1.946,.263),-.016,.016,.05,.034,0,fine?12:7,ahead)
    box(nickel,a,1.686+.5*h,.262,.035,.464-h,.023)
    if(fine){
      box(alloy,a,1.46+h,.264,.098,.041,.033)
      for(const s of pair)t.beam(alloy,at(a+s*.031,1.449+h,.267),
        at(a+s*.047,1.387+h,.267),.024,.029)
    }else box(zinc,a,1.45+h,.266,.079,.068,.028)
  }
  const v=x+s*(w*.5-.376)
  box(ash,v,1.717,.271,.056,.601,.051,.011)
  box(steel,v,1.962,.276,.309,.117,.097,.012)
  box(soot,v,1.469,.271,.071,.247,.064)
  for(const j of pair)box(b.bead,v+j*.098,1.896,.246,.041,.082,.119)
  taskLight(b,u,s,2.295)
  const a=x-s*(w*.5-.518)
  rod(cast,[a,.882,.55],[a,.947,.55],.149,14)
  box(steel,a,.991,.532,.397,.102,.197,.016)
  for(const j of pair){
    box(oil,a+j*.114,1.081,.53,.123,.156,.227,.015)
    box(nickel,a+j*.079,1.152,.529,.081,.063,.241)
  }
  rod(alloy,[a-.271,.999,.533],[a+.283,.999,.533],.036)
  rod(seal,[a-.25,.905,.535],[a-.25,1.167,.535],.017,8)
  workLight(b,first,u+s*.98,2.159,.604,1.019)
  if(!fine)return
  for(const j of pair){
    bolt(x+j*(w*.5-.134),1.302,.2045,.011)
    bolt(x+j*(w*.5-.134),2.065,.259)
  }
  box(gun,v-.083*s,.936,.424,.542,.086,.301)
  for(let i=0;i<5;i++){
    const c=v+s*(.093-i*.087)
    rod(edge,[c,.971,.413],[c,1.074+i*.017,.413],.032,8)
    rod(seal,[c,1.063+i*.017,.413],[c,1.078+i*.017,.413],.02,6)
  }
}

// The longer shops have the space for a separate extraction cupboard.
// Frost's heat exchanger has a lower return, Copper a drop-out dust bin,
// Range an open rack of oiled steel and timber stock on wedge brackets.
function stores(b:Rig,x:number,w:number){
  const {at,t,box,plate,ice,dry,fine,rod,bolt}=b
  const c=x+w*.5-.588
  if(dry||ice){
    box(cast,c,.103,.421,.854,.174,.556)
    plate(ice?zinc:oxide,c,1.101,.412,.806,1.907,.557,.041)
    if(dry){
      rod(primer,[c,.432,.694],[c,1.078,.694],.068,12,.14)
      rod(steel,[c,1.064,.693],[c,1.788,.693],.143,14)
      box(soot,c,.351,.606,.479,.232,.384)
      box(alloy,c,.445,.676,.341,.073,.256)
    }else{
      box(seal,c,1.237,.694,.668,1.216,.028)
      for(let i=0;i<(fine?11:5);i++)box(nickel,c,1.689-i*(fine?.091:.226),.721,.581,.051,.039)
      box(gun,c,.395,.715,.596,.201,.091)
      box(pearl,c+.178,.419,.761,.097,.018,.009)
    }
    formedTube(t,ice?alloy:steel,[at(c,1.979,.389),at(c,2.349,.389),
      at(c-.646,2.349,.389),at(c-.646,2.349,.102)],.113,.169,fine?13:7)
  }
  if(dry||ice)controls(b,c)
  const room=w-(dry||ice?1.188:0)
  if(room<1.062)return
  const u=x+(room-w)*.5
  for(const s of pair){
    const a=u+s*room*.342
    box(cast,a,1.245,.145,.113,2.137,.1)
    for(const y of [.753,1.592]){
      box(steel,a,y,.389,.089,.072,.478)
      t.beam(alloy,at(a,y-.344,.17),at(a,y-.006,.54),.051,.052)
      bolt(a,y,.628)
    }
  }
  box(ash,u,.841,.374,room-.126,.115,.33)
  box(oxide,u+.091,.936,.335,room-.344,.091,.243)
  for(let j=0;j<2;j++){
    const y=1.683+.003*j,z=.294+.153*j
    rod(j?bronze:zinc,[u-room*.42,y,z],[u+room*(j?.381:.454),y,z],.061,12)
  }
  if(fine)box(zinc,u,.859,.454,room-.236,.034,.189)
  compressor(b,u,room)
}

function counter(b:Rig,x:number,w:number){
  const {box,rod,plate,bolt,p,fine,ice,dry}=b
  const z=p.depth-.46
  const hire=p.m.business==='lease',metal=p.m.business==='metal'
  bench(b,x,z,w,.951,.492,ice?zinc:dry?steel:ash,b.field)
  // Slide-out chest keyed behind the rim. Its top carries either an
  // inspected drill, a bare reduction shaft or a dispatch hard case.
  box(cast,x,.513,z,w-.405,.653,.391,.018)
  for(const y of [.687,.483,.279]){
    box(b.field,x,y,z+.189,w-.463,.186,.049)
    box(nickel,x,y+.046,z+.222,w-.635,.025,.029)
  }
  const u=x+p.hand*.304
  if(hire){
    box(steel,u,1.003,z,.411,.116,.252,.015)
    plate(seal,u,1.167,z,.151,.306,.117,.017)
    plate(ochre,u-.034,1.336,z,.428,.176,.191,.041)
    rod(cast,[u+.154,1.327,z],[u+.295,1.327,z],.092,12,.046)
    rod(edge,[u+.284,1.327,z],[u+.424,1.327,z],.017,8)
    if(fine)for(let i=0;i<4;i++)box(cast,u-.195+.026*i,1.332,z+.096,.013,.083,.008)
  }else if(metal){
    for(const s of pair)plate(gun,u+s*.281,1.031,z,.096,.174,.236,.027)
    rod(edge,[u-.463,1.155,z],[u+.417,1.155,z],.067,14)
    rod(alloy,[u-.127,1.155,z],[u+.076,1.155,z],.174,18)
    rod(bronze,[u+.157,1.155,z],[u+.208,1.155,z],.108,16)
    if(fine)for(let i=0;i<12;i++){
      const a=i*Math.PI/6,y=1.155+.171*Math.cos(a),v=z+.171*Math.sin(a)
      rod(steel,[u-.121,y,v],[u+.081,y,v],.018,6)
    }
  }else{
    plate(steel,u,1.096,z,.859,.304,.372,.027)
    box(seal,u,1.189,z,.837,.065,.383)
    for(const s of pair){
      box(bronze,u+s*.257,1.158,z+.199,.063,.144,.046)
      bolt(u+s*.257,1.135,z+.222,.011)
    }
    handCase(b,u,z)
  }
  const a=x-p.hand*(w*.5-.293)
  box(gun,a,.991,z,.294,.091,.255,.013)
  plate(steel,a,1.142,z,.264,.243,.112,.037)
  box(glass,a,1.156,z+.062,.199,.144,.035)
  box(warm,a+.039,1.175,z+.082,.074,.015,.009)
  if(!fine)return
  for(const s of pair)bolt(a+s*.098,1.052,z+.056,.008)
  box(linen,a,1.046,z+.085,.142,.021,.117)
}

export function repair(b:Rig){
  const {p,span}=b
  const entry=p.hand===1?p.left:p.right
  const near=(d:number)=>entry+p.hand*d
  const far=near(span-1.536),business=p.m.business
  switch(business){
    case 'metal':lathe(b,far);break
    case 'lease':hire(b,far);break
    case 'shop':press(b,far);break
    default:manifold(b,far)
  }
  const slot=span-3.326
  const w=slot<3.774?slot:2.393
  tools(b,near(.259+w*.5),w)
  if(slot>w)stores(b,near(.259+.5*(w+slot)),slot-w-.033)
  const desk=Math.min(span*.34,2.154)
  counter(b,near(.311+desk*.5),desk)
}
