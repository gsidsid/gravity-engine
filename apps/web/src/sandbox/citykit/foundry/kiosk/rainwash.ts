// Low-pressure sluice for the factories below the rain viaduct. The
// laminated foils discharge dirty water onto staggered roller brushes.
// The exposed pump runs down into a backwash cell, accessible from +X.
import {
  add, cross, mul, Y, Z, type Axes, type V,
} from '../../../vessel/geometry'
import { metal, formedTube, milled } from '../../../port/metalwork'
import {
  alloy, carbon, front, lateral, seal, shade, sides, socketHead, steel,
  tau, vertical,
} from '../form.ts'
import { basalt, cast, slag } from '../mineral.ts'
import { weep, scuff, weld } from '../wear.ts'
import {
  type Bench, black, boltSet, bronze, consolePanel, cord, dim, dust, frost, gland, glass,
  gum, iron, label, louvre, oiled, ox, panel, sector, side, slate, up, wall,
} from './fixtures.ts'
import { loom } from './textile.ts'
import { scour } from './scour.ts'

const crown:V=[0,1.986,0]
const algal=metal.enamel(0x354844)
const ebon=metal.satin(0x2d3030)
const brass=metal.turned(0x8d7556)
const glasswork=metal.glass(0x313f40)
const lead=metal.satin(0x5b635f)
const scrub=metal.cord(0x483e35)

const outward=(a:number):V=>[Math.cos(a),Math.sin(a),0]
const radial=(a:number,r:number,z:number)=>add(add(crown,mul(outward(a),r)),[0,0,z])
const tangent=(a:number):Axes=>[outward(a),cross(Z,outward(a)),Z]

function frame(b:Bench){
  const {g,fine}=b
  cast(g,slag,[-1.321,1.041,.885],front,.997,2.082,1.789,fine,
    {lot:47,batter:[.151,.191],ties:[3,6]})
  cast(g,basalt,[-1.467,2.386,.781],front,.428,.924,1.489,fine,
    {lot:78,batter:[.034,.021],ties:[1,2]})
  const a:Axes=[[-1,0,0],Z,Y]
  cast(g,basalt,[-1.804,.443,-.202],a,1.739,.877,.783,fine,{lot:14,ties:[4,2],batter:[.16,.147]})
  // A canted low shoe on the outlet side leaves the pump in the open.
  g.loft(ebon,[
    [0,.577,.983,.066],[.139,.591,.914,.058],[.354,.454,.839,.036,-.037,.073],
    [.451,.323,.808,.028,-.218,.095],
  ],[1.328,0,.045],vertical)
  g.box(gum,[.978,.455,-.018],[.497,.084,1.792],.013)
  const legs=[-.662,.629]
  for(const z of legs){
    const p=add(crown,[0,0,z])
    const n=fine?56:14
    sector(g,lead,p,[
      [-.122,.937],[-.122,1.124],[-.096,1.151],[.097,1.151],[.122,1.128],[.122,.937],
    ],n,front,-.056,Math.PI+.052)
    sector(g,algal,p,[[-.098,.926],[-.098,.961],[.098,.961],[.098,.926]],
      n,front,-.021,Math.PI+.021)
    for(const s of sides){
      const post:V=[s*1.047,0,z]
      g.loft(lead,[
        [.339,.143,.151,.014],[.622,.133,.146,.012],
        [1.686,.094,.099,.012],[1.967,.12,.114,.015],
      ],post,vertical)
      g.box(black,add(post,[0,1.915,0]),[.295,.193,.277],.011)
      if(!fine)continue
      const c=add(post,[0,1.899,.139])
      boltSet(g,c,.213,.086,.012)
    }
    if(!fine)continue
    const normal=z>0?Z:wall[0],sign=z>0?1:-1
    for(let j=0;j<19;j++){
      const a=.057+(Math.PI-.114)*j/18
      const p=radial(a,1.072,z+.122*sign)
      socketHead(g,p,normal,j%3===0?.022:.015)
      if(j%4===1)weep(g,p,[.002,-.077,0],normal,.031,j+3)
    }
  }
  // Only two thirds of the roof need a solid return. The middle remains
  // a smoked inspection band, split into separate service leaves.
  for(let i=0;i<6;i++){
    const a=.096+.482*i,c=a+.47
    const r=1.071
    sector(g,i===2||i===3?glasswork:i%2?algal:panel,crown,
      [[-.607,r],[ -.607,r+.036],[.571,r+.036],[.571,r]],fine?12:4,front,a,c)
    const bearing=radial(a-.005,r+.017,-.012)
    g.loft(iron,[[-.031,.019,.62,.004],[.056,.026,.598,.003]],bearing,tangent(a-.005))
    if(fine){
      for(const s of sides){
        socketHead(g,radial(a-.005,r+.073,-.012+s*.436),outward(a-.005),.013)
      }
    }
  }
  // Grab rails remain outboard of the clear opening and tip down into
  // welded bosses to avoid a handhold across the brush cover.
  for(const s of sides){
    const x=s*.606
    const begin:V=[s*.897,1.118,-.674],end:V=[s*.91,1.132,.646]
    formedTube(g,alloy,[begin,[x,1.118,-.674],[x,1.132,.646],end],.027,.102,fine?18:7)
    for(const p of [begin,end]){
      g.band(ebon,p,-.043,.108,.082,0,.009,fine?22:7,side(s))
      if(fine)g.band(bronze,p,-.074,.05,.041,0,.004,18,side(s))
    }
  }
}

export function rainwash(b:Bench){
  scour(b)
  frame(b)
  manifold(b)
  brushes(b)
  backwash(b)
  valveStation(b)
  service(b)
}

// The stainless ring is a manifold, not painted shelter trim. Radial
// nozzles all end inside the blind skin. Spring clips lock the two halves
// to the curved frame at the same radius as the seam caps.
function manifold(b:Bench){
  const {g,fine}=b,n=fine?16:7
  const p:V=[0,1.986,-.137]
  sector(g,brass,p,[[-.083,.891],[-.083,.973],[-.069,.988],[.071,.988],[.088,.967],[.088,.891]],
    fine?43:12,front,.019,Math.PI-.019)
  for(let i=0;i<11;i++){
    const a=.223+i*(Math.PI-.446)/10,ax=tangent(a)
    const sprayer=radial(a,.927,-.137)
    g.band(ebon,sprayer,-.084,.042,.061,0,.005,6,ax)
    g.band(alloy,sprayer,-.108,-.075,.049,0,.006,n,ax)
    g.band(seal,sprayer,-.111,-.088,.032,0,.004,n,ax)
    if(i%2===0){
      g.loft(lead,[[.025,.063,.113,.013],[.157,.045,.101,.009]],sprayer,ax)
      if(fine)socketHead(g,add(add(sprayer,mul(ax[0],.083)),[0,0,.1086]),Z,.014)
    }
    if(!fine)continue
    for(let k=0;k<5;k++){
      const t=tau*k/5
      const jet=add(add(sprayer,mul(ax[1],.02*Math.cos(t))),mul(ax[2],.02*Math.sin(t)))
      g.band(steel,jet,-.113,-.108,.0051,.0027,.0005,7,ax)
    }
  }
  for(const s of sides){
    const axis=side(-s),x=.934*s
    const p:V=[x,0,-.137]
    g.band(iron,p,.213,2.064,.068,0,.008,n,up)
    g.band(black,p,1.917,2.118,.102,0,.012,n,up)
    for(let j=0;j<4;j++){
      const anchor=add(p,[0,.399+.446*j,0])
      g.band(carbon,anchor,-.058,.056,.103,.053,.007,n,up)
      g.band(bronze,anchor,.041,.065,.11,.061,.005,n,up)
      g.band(black,anchor,.075,.149,.054,0,.008,6,axis)
      g.band(alloy,anchor,.121,.181,.038,0,.006,n,axis)
      if(fine){
        g.band(ebon,anchor,.178,.183,.033,0,.001,n,axis)
        g.band(steel,anchor,.182,.19,.024,.014,.001,n,axis)
        g.band(gum,anchor,.181,.19,.009,0,.002,7,axis)
        const pad=add(anchor,[s*.134,.001,0])
        g.box(ebon,pad,[.14,.088,.162],.008)
      }
    }
    // Two diffused task lights inside the washing arch.
    const a=s===1?1.026:2.144
    const c=radial(a,1.042,.267),ax=tangent(a)
    g.box(black,c,[.116,.196,.497],.017,ax)
    g.box(frost,add(c,mul(ax[0],-.056)),[.031,.149,.412],.006,ax)
    if(!fine)continue
    for(let i=-3;i<=3;i++)g.box(steel,add(c,add(mul(ax[0],-.069),[0,0,.057*i])),
      [.026,.191,.007],.002,ax)
  }
}

// Toe brushes are on sprung carriers. The density drops locally where
// the drain comb has stripped a tuft out of the replacement cartridge.
function brushes(b:Bench){
  const {g,fine}=b
  for(const s of sides){
    const center:V=[s*.746,.374,.334],n=fine?26:8
    g.pipe(steel,add(center,[0,-.17,0]),add(center,[0,.286,0]),.048,n)
    g.band(ebon,center,-.189,-.141,.127,0,.011,n,up)
    g.band(algal,center,.257,.327,.134,0,.008,n,up)
    const top=add(center,[0,.291,0])
    g.beam(iron,top,add(top,[s*.29,.045,.292]),.071,.084)
    g.beam(black,add(center,[0,-.169,0]),[1.007*s,.26,.458],.119,.107)
    for(let j=0;j<6;j++){
      const arm=add(center,[0,-.121+.066*j,0])
      g.turn(j%2?scrub:cord,arm,[
        [-.024,.023],[-.032,.138],[-.021,.168],[.019,.174],[.032,.141],[.023,.023],
      ],n,up)
      if(!fine)continue
      for(let k=0;k<30;k++){
        const a=tau*(k+.264*j)/30
        const ax:Axes=[[Math.sin(a),0,Math.cos(a)],[Math.cos(a),0,-Math.sin(a)],Y]
        const u=.181+.014*Math.sin(7*k+5*j)
        g.loft(shade(scrub,.79+.32*Math.sin(31*k)),[
          [.103,.017,.019,.002],[u,.015,.024,.002,.028*s,.007*Math.cos(k*7+j)],
        ],arm,ax)
      }
    }
    if(!fine)continue
    g.band(lead,top,.024,.057,.083,0,.006,22,up)
    socketHead(g,add(top,[0,.057,0]),Y,.024)
    const feed:V=[.963*s,.573,.531]
    loom(b,[top,[.801*s,.749,.206],[.871*s,.789,.369],feed],.019)
  }
}

function backwash(b:Bench){
  const {g,fine}=b,n=fine?38:11
  const p:V=[1.486,0,-.046]
  const at=(x:number,y:number,z:number)=>add(p,[x,y,z])
  // Wet oxidation along the separator foot. Sludge cartridge removes
  // downward into the detachable cell, serviced from the back.
  g.band(ebon,p,.216,.399,.353,0,.027,n,up)
  g.band(lead,p,.348,.716,.228,0,.019,n,up)
  g.band(black,p,.638,.756,.281,.179,.014,n,up)
  g.turn(algal,p,[
    [.692,.123],[.745,.222],[.862,.322],[.939,.364],[1.888,.364],
    [1.926,.346],[1.966,.291],[1.985,.223],[1.985,0],
  ],n,up)
  for(const y of [.941,1.768]){
    g.band(ebon,p,y-.056,y+.039,.377,.349,.007,n,up)
    g.band(oiled,p,y-.039,y+.028,.391,.371,.005,n,up)
    const lug=at(.041,y,.409)
    g.box(black,lug,[.227,.079,.131],.009)
    g.pipe(steel,add(lug,[-.139,0,.036]),add(lug,[.167,0,.036]),.021,b.n)
    if(fine)for(const s of sides){
      g.band(bronze,add(lug,[.124*s,0,.036]),-.012,.019,.036,0,.003,6,side(s))
    }
  }
  g.band(iron,p,1.888,1.979,.402,0,.009,n,up)
  g.band(seal,p,1.977,2.011,.382,0,.006,n,up)
  g.turn(lead,p,[
    [2.002,.026],[2.002,.394],[2.045,.393],[2.059,.382],
    [2.059,.318],[2.105,.296],[2.169,.189],[2.192,.113],[2.192,0],
  ],n,up)
  const intake:V=at(0,2.185,0)
  g.band(brass,intake,-.066,.079,.131,0,.011,n,up)
  formedTube(g,carbon,[intake,at(.004,2.524,0),[1.298,2.663,-.017],[.962,2.481,-.104],
    [.777,2.413,-.137]],.084,.17,b.n)
  const port=at(.194,1.323,.293)
  g.box(ebon,port,[.168,.471,.186],.024)
  const glassPanel=add(port,[0,0,.091])
  milled(g,glasswork,glassPanel,.106,.416,.039,.033,.004,fine?6:1)
  g.box(frost,add(glassPanel,[-.016,-.064,.019]),[.02,.223,.005],.002)
  const waste=at(.003,.732,-.433)
  g.box(black,add(waste,[0,.034,-.033]),[.388,.519,.356],.026)
  g.box(iron,add(waste,[0,.062,-.148]),[.364,.453,.148],.021)
  g.band(ox,waste,-.284,-.14,.136,0,.014,n,front)
  g.band(ebon,waste,-.321,-.277,.104,0,.009,8,front)
  formedTube(g,slate,[waste,at(.003,.328,-.418),at(-.05,.287,-.38)],.064,.125,b.n)
  // A hard guard diverts freight around the rear cartridge and gauge.
  const guard:V[]=[at(-.22,.28,-.695),at(-.217,1.16,-.671),at(.315,1.212,-.591),at(.317,.263,-.576)]
  formedTube(g,iron,guard,.035,.084,b.n)
  const start=at(.179,2.087,-.123)
  formedTube(g,cord,[start,at(.38,2.15,-.216),at(.339,1.686,-.59),at(.049,.981,-.532)],.028,.118,b.n)
  if(!fine)return
  for(let j=0;j<16;j++){
    const a=tau*j/16
    const point=at(.352*Math.cos(a),2.059,.352*Math.sin(a))
    g.band(black,point,-.188,.019,.027,0,.004,6,up)
    g.band(steel,point,-.024,.028,.014,0,.002,14,up)
  }
  for(let j=0;j<10;j++){
    const offset=(j-4.5)*.034
    g.box(j===7?dim:dust,add(glassPanel,[.017,offset,.0195]),[j%3?.02:.034,.004,.002])
  }
  for(const s of sides){
    socketHead(g,add(glassPanel,[0,.199*s,.0195]),Z,.009)
    const t=at(-.072,1.245+s*.098,.379)
    g.box(steel,t,[.279,.024,.109],.006)
    socketHead(g,add(t,[0,0,.0545]),Z,.009)
  }
  g.box(black,at(-.072,1.245,.372),[.236,.206,.136],.009)
  label(b,at(-.072,1.249,.44),'043',.072)
  for(const x of [-.283,.237]){
    const s=at(x,1.945,-.144)
    formedTube(g,alloy,[s,add(s,[0,.211,-.086]),add(s,[0,.213,.286]),add(s,[0,0,.302])],.024,.063,12)
  }
  socketHead(g,add(waste,[0,0,-.321]),wall[0],.046)
  for(let j=0;j<4;j++){
    const a=tau*j/4
    socketHead(g,add(waste,[.119*Math.cos(a),.119*Math.sin(a),-.284]),wall[0],.011)
  }
  gland(b,start,[1,.29,-.48],.026)
}

function valveStation(b:Bench){
  const {g,fine}=b,n=fine?23:8
  const cabinet:V=[-1.297,1.217,.989]
  const at=(x:number,y:number,z:number)=>add(cabinet,[x,y,z])
  g.loft(black,[
    [-.183,.34,.623,.033],[-.014,.311,.559,.024],[.069,.287,.511,.02],
    [.193,.254,.442,.014],
  ],cabinet,front)
  milled(g,algal,at(0,0,.184),.521,.893,.056,.03,.011,fine?5:1)
  consolePanel(b,at(0,.163,.22),'PURGE',false)
  louvre(b,at(.003,-.202,.222),.372,.198,9)
  const lip:V=at(-.021,.558,.153)
  g.loft(iron,[
    [-.397,.043,.283,.009],[.257,.061,.26,.009],[.418,.036,.226,.008,.01,-.028],
  ],lip,lateral)
  g.box(black,add(lip,[0,-.039,.169]),[.664,.046,.117],.006)
  g.box(dim,add(lip,[0,-.064,.172]),[.574,.015,.064],.002)
  const gully:V=[-1.292,.376,.934]
  g.box(ebon,gully,[.414,.304,.254],.014)
  for(const s of sides){
    const p=at(.167*s,-.414,.162)
    const q=add(gully,[.122*s,.111,.062])
    formedTube(g,s===1?cord:brass,[p,add(p,[0,-.087,.067]),add(q,[0,.102,.163]),q],.026,.044,n)
    gland(b,q,[0,.53,1],.029)
  }
  const room:V=[-1.46,2.396,.836]
  g.box(ebon,room,[.481,.67,.196],.016)
  g.loft(algal,[
    [-.327,.233,.057,.01],[.262,.221,.062,.009],[.386,.17,.041,.006,-.019,.002],
  ],add(room,[0,0,.114]),vertical)
  const lower=add(room,[0,-.132,.174])
  milled(g,black,lower,.392,.289,.052,.014,.005,fine?6:1)
  label(b,add(lower,[0,0,.026]),'WASH',.081)
  const light=add(room,[0,.156,.178])
  g.box(ebon,light,[.32,.163,.074],.008)
  for(let i=0;i<5;i++){
    const p=add(light,[-.101+.05*i,0,.035])
    g.box(i<3?frost:glass,p,[.031,.103,.024],.004)
  }
  // Feed from the pump enclosure to the manifold at the outer radius.
  const route:V[]=[[-1.219,1.943,.834],[-1.184,2.133,1.033],
    [-1.071,2.224,1.032],[-.923,2.364,.867],[-.887,2.339,.689]]
  formedTube(g,steel,route,.048,.116,n)
  // Outer pressure taps, arranged below a small access cowl and carried
  // by a cast spreader rather than the bolted controller door.
  const panel:V=[-1.702,1.321,-.09]
  g.box(lead,panel,[.245,.89,.88],.017)
  g.box(ebon,add(panel,[-.129,.032,.014]),[.031,.836,.819],.011)
  for(const s of sides){
    const jack=add(panel,[-.144,.176,.191*s])
    g.band(brass,jack,-.104,.048,.154,0,.012,n,side(-1))
    g.band(black,jack,.044,.063,.129,0,.009,n,side(-1))
    g.band(lead,jack,.061,.077,.084,0,.005,8,side(-1))
    const p=add(panel,[-.126,-.176,.196*s])
    formedTube(g,cord,[p,[-1.926,.996,p[2]],[-1.908,.819,p[2]-.107],[-1.72,.792,p[2]-.108]],.025,.062,n)
    if(fine)socketHead(g,add(jack,[-.077,0,0]),[-1,0,0],.029)
  }
  if(!fine)return
  boltSet(g,at(0,0,.212),.462,.812,.011)
  boltSet(g,add(gully,[0,0,.127]),.318,.2,.013)
  boltSet(g,add(light,[0,0,.037]),.286,.111,.007)
  label(b,at(.005,-.368,.212),'CLEARED',.033)
  for(const s of sides){
    const anchor=at(.224*s,.404,.212)
    weep(g,anchor,[.001,-.18,0],Z,.038,s+18)
    scuff(g,at(s*.249,-.172,.212),at(s*.246,.341,.212),Z,.007,s+8)
  }
  const u:V=[-1.558,.11,.885]
  g.box(brass,u,[.288,.096,.033],.004)
  label(b,add(u,[0,0,.0165]),'WATER',.036,black)
  g.pipe(lead,[-1.09,.898,-.876],[-1.11,2.044,-.873],.061,n)
  const mark:V=[1.023,1.978,.774]
  g.box(ox,mark,[.164,.107,.031],.011)
  label(b,add(mark,[0,0,.0155]),'03',.059)
  weld(g,[.975,1.824,.768],[1.122,1.824,.768],Z,.005)
}

function service(b:Bench){
  const {g,fine}=b,n=fine?19:7
  // Duplex silt trap in the low foot. Removing the front comb exposes
  // the wedge clearance needed to tip the tray out toward the street.
  const comb:V=[1.34,.209,.913]
  g.loft(black,[[-.232,.403,.163,.014],[.006,.38,.154,.014],[.081,.346,.102,.012]],comb,front)
  g.box(lead,add(comb,[0,0,.079]),[.677,.194,.07],.011)
  louvre(b,add(comb,[-.117,0,.111]),.35,.173,6,steel)
  const yoke=add(comb,[.196,0,.111])
  g.band(ebon,yoke,-.014,.027,.084,0,.009,n,front)
  g.band(ox,yoke,.024,.055,.063,0,.009,8,front)
  g.pipe(steel,add(yoke,[-.076,-.023,.059]),add(yoke,[.061,.031,.059]),.016,n)
  const spool:V=[1.662,.462,.523]
  g.band(iron,spool,-.213,.032,.112,0,.009,n,up)
  g.band(black,spool,.017,.083,.083,0,.011,n,up)
  const p:V=[1.704,.763,.118]
  formedTube(g,ebon,[p,[1.721,.777,.499],[1.674,.709,.59],add(spool,[0,.053,0])],.043,.078,n)
  const z:V=[1.864,.164,-.142]
  g.box(algal,z,[.117,.169,.87],.013)
  for(const s of sides){
    const stud=add(z,[.052,0,s*.287])
    g.band(carbon,stud,-.061,.009,.069,0,.011,n,side(1))
    if(fine)socketHead(g,add(stud,[.009,0,0]),[1,0,0],.034)
  }
  const c:V=[-1.424,1.285,-.964]
  // Rear dosing pump, pipes and a threaded cartridge puller. The
  // installation keeps the hose bend above the lift-out basket.
  g.box(ebon,c,[.498,1.194,.224],.015)
  g.box(lead,add(c,[0,-.012,-.104]),[.459,1.131,.093],.017)
  const tank=add(c,[.03,0,-.279])
  g.band(black,tank,-.421,.453,.157,0,.014,n,up)
  g.band(algal,tank,-.259,.362,.179,0,.019,n,up)
  for(const s of sides){
    const at=add(tank,[0,.343*s,0])
    g.band(s<0?brass:lead,at,-.033,.039,.197,0,.006,n,up)
    g.box(iron,add(at,[-.068,0,.099]),[.297,.123,.249],.013)
    if(!fine)continue
    for(let i=0;i<7;i++){
      const a=.199+i*.442
      const dir:V=[Math.cos(a),0,-Math.sin(a)]
      socketHead(g,add(at,mul(dir,.197)),dir,.014)
    }
  }
  g.band(bronze,tank,.442,.509,.112,0,.012,6,up)
  g.band(eflex,tank,.507,.599,.058,0,.008,n,up)
  const line:V=[-1.409,2.149,-.557]
  formedTube(g,brass,[line,[-1.387,2.17,-1.223],add(tank,[0,.564,0])],.042,.133,n)
  const toe:V=[-1.143,.312,-.953]
  g.box(lead,toe,[.248,.409,.24],.024)
  formedTube(g,cord,[add(tank,[0,-.362,0]),[-1.42,.603,-1.257],[-1.147,.421,-1.266],toe],
    .039,.092,n)
  const hose:V[]=[[-1.634,1.453,-.987],[-1.762,1.471,-1.159],[-1.826,.362,-1.082],[-1.454,.325,-.828]]
  loom(b,hose,.034)
  const boot:V=[-1.619,2.476,.14]
  g.box(lead,boot,[.14,.327,1.051],.016)
  for(let j=0;j<4;j++){
    const f=add(boot,[-.063,0,.292-.148*j])
    g.box(ebon,f,[.039,.243,.094],.006)
    for(let k=0;k<4;k++)g.box(iron,add(f,[-.021,(k-1.5)*.053,0]),[.041,.019,.071])
  }
  // Isolation lever only on the forward tap. Its locking hole is above
  // the loose hoses at full stroke.
  const jack:V=[-1.917,1.529,.101]
  g.loft(ox,[[-.071,.038,.019,.002],[.212,.029,.016,.003,-.126,-.002]],jack,up)
  g.band(ebon,add(jack,[0,.21,-.121]),-.019,.018,.047,.019,.004,n,side(-1))
  if(!fine)return
  boltSet(g,add(c,[0,-.012,-.1505]),.393,1.046,.013,wall)
  g.band(brass,tank,-.034,.057,.183,.13,.006,19,up)
  const latch=add(tank,[0,.012,-.177])
  g.box(ebon,latch,[.14,.079,.031],.008)
  socketHead(g,add(latch,[0,0,-.0155]),wall[0],.019)
  socketHead(g,add(yoke,[0,0,.075]),Z,.016)
  boltSet(g,add(comb,[0,0,.114]),.624,.127,.009)
  const down:V=[-1.847,1.311,-.202]
  for(let i=0;i<4;i++)weep(g,add(down,[0,.045,.132*i]),[0,-.247,.022],[-1,0,0],.027,6+i)
  scuff(g,add(comb,[-.312,-.084,.114]),add(comb,[.156,-.081,.114]),Z,.009,6)
}
const eflex=metal.elastic(0x282626)
