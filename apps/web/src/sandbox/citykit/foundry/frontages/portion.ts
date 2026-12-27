import {metal} from '../../../port/metalwork'
import {add,Y,Z,X,type V,tau} from '../../../vessel/geometry'
import {vertical,lateral,front,steel,shade,forge,sides,socketHead,strand,bezier} from '../form.ts'
import {scuff,weep} from '../wear.ts'
import {bronze,gum,black,iron,sector,boltSet,gland,type Bench} from '../kiosk/fixtures.ts'
import {lead,japanned,nickel,oak,pitch,vermilion,ochre,chalk,wick,
  tag,coil,footer,handwheel,gauge,rubbedTop} from './hardware.ts'

const laurel=metal.grit(0x9a9f69), tallow=metal.grit(0xc6ad78), alkali=metal.grit(0xc6cbb9)

function cake(b:Bench,at:V,r:number,h:number,ash=tallow){
  const {g,n,fine}=b
  g.turn(ash,at,[[0,0],[0,r*.85],[h*.12,r*.989],[h*.79,r],[h*.94,r*.897],
    [h,r*.731],[h,0]],n*2,vertical)
  if(fine){
    g.band(shade(ash,.75),at,h*.92,h*1.026,r*.598,r*.54,.0006,n*2,vertical)
    for(let k=0;k<3;k++){
      const q=add(at,[0,h,(k-1)*.14*r])
      scuff(g,add(q,[-r*(.18+.08*k),0,0]),add(q,[.3*r,0,0]),Y,.0038,k,shade(ash,.77))
    }
  }
}

// A wire cutter indexes a block of cured lye soap. The fork straddles the
// saw kerf and the front draw screw tensions the strand below the bow.
function wire(b:Bench){
  const {g,fine,n,m}=b
  g.box(gum,[-.031,.013,.009],[.655,.026,.416],.008)
  g.loft(japanned,[[.025,.344,.227,.036],[.031,.361,.241,.031],
    [.057,.386,.257,.022],[.065,.382,.254,.023]],[-.005,0,.006],vertical)
  g.box(lead,[-.005,.066,.006],[.761,.006,.504],.0026)
  const boards=[[ -.149,.424],[.22,.285]]
  for(const [x,w] of boards){
    for(let j=0;j<4;j++){
      const z=-.164+.112*j,wood=shade(oak,.91+.09*Math.sin(j*7+x*12))
      g.box(wood,[x,.084,z],[w,.032,.111],.0034)
      rubbedTop(b,[x,.1,z],w-.015,.096,6,wood)
      if(fine)for(const s of sides)socketHead(g,[x+s*(w/2-.014),.1,z-.026],Y,.0048)
    }
  }
  // Rear shoulder, guide shoes and handle bushings.
  for(const s of sides){
    const z=-.041+s*.074
    g.box(lead,[-.139,.11,z],[.39,.023,.016],.004)
    g.box(nickel,[-.14,.122,z],[.359,.005,.011],.001)
    if(fine)for(let j=0;j<14;j++)
      g.box(j%5===0?vermilion:black,[-.294+j*.024,.1243,z],[.0014,.001,.006+j%3*.0015])
    g.box(bronze,[.128,.114,z],[.089,.03,.013],.0031)
  }
  // Hand feed gearbox and exposed screw.
  g.loft(m.panel,[[.099,.047,.106,.015],[.143,.049,.091,.021],
    [.199,.034,.078,.026],[.213,.028,.055,.022]],[-.30,0,-.04],vertical)
  g.band(nickel,[-.301,.157,-.041],-.082,.068,.016,0,.002,n,lateral)
  g.band(black,[-.301,.157,-.041],-.061,-.017,.036,0,.005,n,lateral)
  g.band(bronze,[-.301,.157,-.041],-.078,-.059,.029,0,.003,6,lateral)
  g.box(steel,[-.22,.147,-.041],[.014,.092,.117],.0047)
  g.band(iron,[-.221,.157,-.041],-.039,-.003,.024,0,.002,n,lateral)
  g.pipe(nickel,[-.30,.157,.012],[-.30,.157,.164],.012,n)
  g.band(iron,[-.30,.157,.041],.016,.099,.024,0,.003,n,front)
  handwheel(b,[-.3,.157,.167],front,.084,1.19,black)
  if(fine){
    boltSet(g,[-.222,.15,.0175],.006,.056,.0024)
    coil(b,[-.301,.157,-.041],lateral,.0157,.046,.059,2.32,.0018)
    tag(b,[-.299,.13,.051],.072,.024,'INDEX')
    weep(g,[-.309,.065,.252],[.007,-.024,-.014],Z,.007,55)
  }
  // Mottled, torn rail-side face and the most recent cuts.
  for(const [x,w,soap,z] of [[-.075,.272,.97,-.041],[.117,.048,.993,-.041],
    [.212,.044,1,.063],[.284,.044,.926,.082],[.307,.044,.951,-.066]]){
    const ink=shade(laurel,soap),point:V=[x,.147,z]
    forge(g,ink,point,lateral,[[-w/2,.043,.058,0,0,7],[-w/2+.003,.047,.0615,.0004,0,8],
      [w/2-.003,.047,.0615,-.001,0,9],[w/2,.044,.059,-.001,0,8]],fine?24:12,
      (i,j)=>shade(ink,(i===1?1:.884)+.05*Math.sin(j*4.8)))
    if(fine){
      for(let k=1;k<6;k++){
        const u=z+(k-3)*.012
        scuff(g,[x-w*.42,.1934,u],[x+w*.429,.1934,u+.004*Math.sin(k)],Y,
          .0033,k,shade(ink,.73+.33*Math.sin(k*1.73)))
      }
      // Embedded botanical slivers and crumbly offcuts.
      for(let j=0;j<Math.round(81*w);j++){
        const u=x+w*.433*Math.sin(j*2.37+1.82), v=z+.058
        g.beam(shade(ink,.68),[u,.152,v],[u+.002,.152+.016*Math.sin(j),v+.006],.002,.0021)
      }
    }
  }
  const base:V=[.070,.141,-.169], top:V=[.070,.466,.198]
  g.box(lead,[.07,.116,-.172],[.131,.035,.079],.008)
  g.band(iron,base,-.077,.077,.029,0,.003,n,lateral)
  for(const s of sides){
    g.band(bronze,base,s<0?-.084:.061,s<0?-.061:.084,.023,0,.003,n,lateral)
    g.band(steel,base,s<0?-.092:.078,s<0?-.078:.092,.014,0,.002,6,lateral)
    const d=s*.018, a=add(base,[d,0,0]), e=add(top,[d,0,0])
    const elbow:V=[a[0],.343,-.102]
    b.tube(m.panel,[a,elbow,e],.017,.059)
    g.beam(lead,add(a,[0,.011,.004]),add(e,[0,.001,-.012]),.012,.011,.003)
    g.band(iron,top,s<0?-.126:.025,s<0?-.026:.122,.018,0,.002,n,lateral)
    g.turn(oak,add(top,[s*.08,0,0]),[[-.051,0],[-.051,.014],[-.05,.022],[-.043,.024],
      [-.018,.02],[.028,.02],[.044,.024],[.05,.021],[.051,0]],n,lateral)
    if(fine){
      socketHead(g,add(base,[s*.092,0,0]),[s,0,0],.009)
      for(let j=-6;j<=6;j++)
        g.band(shade(oak,.74+.15*Math.sin(j)),add(top,[s*.08+j*.0031,0,0]),-.0011,.0011,.0207,.0189,.0004,n,lateral)
    }
  }
  for(const s of sides){
    g.band(bronze,top,.123*s-.005,.123*s+.005,.025,.014,.0018,n,lateral)
    if(fine)socketHead(g,add(top,[s*.1295,0,0]),[s,0,0],.0075)
  }
  g.band(black,top,-.038,.036,.024,0,.002,n,lateral)
  const lug:V=[.07,.395,.119]
  g.pipe(steel,add(top,[0,.009,.009]),lug,.009,n)
  g.band(vermilion,lug,-.023,.023,.017,0,.002,n,lateral)
  g.pipe(nickel,base,lug,fine?.0016:.002,6)
  g.box(black,[-.09,.102,.143],[.238,.006,.039],.001)
  g.box(nickel,[-.092,.106,.144],[.225,.005,.032],.0012)
  for(let j=0;j<=(fine?40:8);j++){
    const pitch=fine?.005:.025
    g.box(j%5?lead:vermilion,[-.193+j*pitch,.1086,j%5?.152:.147],[.0011,.0007,j%5?.01:.019])
  }
  if(fine){
    g.band(bronze,lug,.017,.031,.009,0,.001,6,lateral)
    boltSet(g,[.07,.1335,-.172],.11,.051,.004,vertical)
    coil(b,base,lateral,.02947,-.042,.046,14,.0023)
    for(let k=0;k<18;k++){
      const q:V=[.188+.102*Math.sin(k*12.314),.1009+k*.000017,.159+.028*Math.cos(k*8.982)]
      g.box(shade(laurel,.86+.14*Math.cos(k)),q,[.0026+.0013*(k%3),.0031,.0052],.0005)
    }
  }
  tag(b,[.129,.046,.257],.154,.021,'40 G')
}

// Vertical, trace-heated extrusion cylinder. The removable puck tray is
// forked into the roller under the die. Thermocouple runs inside the rear mast.
function heated(b:Bench) {
  const {g,m,fine,n}=b,c:V=[-.131,0,-.043]
  g.box(pitch,[0,.012,-.038],[.512,.024,.248],.007)
  for(const x of [-.32,.25])for(const z of [-.193,.174])
    footer(b,x,z,.029,.036)
  g.loft(lead,[[.022,.338,.19,.022],[.033,.347,.207,.039],[.071,.379,.236,.057],
    [.097,.344,.207,.045]],[0,0,-.016],vertical)
  g.loft(m.inlay,[[.084,.36,.217,.046],[.113,.344,.204,.053],[.117,.337,.197,.055]],[0,0,-.016],vertical)
  g.loft(steel,[[.113,.316,.169,.047],[.13,.312,.168,.036]],[0,0,-.011],vertical)
  g.box(iron,[-.136,.342,-.186],[.226,.549,.101],.019)
  for(const s of sides){
    const x=-.131+s*.167
    g.loft(m.frame,[[.089,.063,.099,.022],[.151,.041,.074,.024,.014*s,-.023],
      [.275,.029,.043,.018,0,.002],[.479,.047,.061,.026,-.028*s,.054]],
      [x,0,-.079],vertical)
    g.pipe(nickel,[x,.151,-.027],[x-.026*s,.449,-.082],.013,n)
    g.band(black,[x,.15,-.027],-.04,.038,.021,0,.003,n,vertical)
    if(fine){
      g.band(steel,[x,.153,-.027],.018,.034,.023,0,.0016,6,vertical)
      for(let k=0;k<2;k++)socketHead(g,[x-.026*s,.479,-.114-.032*k],Y,.005)
    }
  }
  // Insulated carriage, die and heated jaw.
  g.turn(iron,c,[[.184,0],[.184,.046],[.247,.052],[.27,.103],[.302,.106],[.33,.137],[.408,.135],[.41,0]],n*2,vertical)
  g.band(nickel,c,.175,.21,.067,0,.003,n*2,vertical)
  g.band(black,c,.208,.221,.062,0,.002,n*2,vertical)
  g.band(vermilion,c,.222,.25,.073,.047,.004,n*2,vertical)
  g.turn(m.panel,c,[[.281,.073],[.294,.121],[.333,.139],[.529,.14],
    [.578,.157],[.608,.158],[.618,.14],[.618,0]],n*2,vertical)
  for(const y of [.328,.527]){
    g.band(lead,c,y-.012,y+.017,.151,.131,.003,n*2,vertical)
    g.band(nickel,c,y-.008,y+.002,.153,.14,.001,n*2,vertical)
    g.box(black,[c[0],y,c[2]+.152],[.054,.023,.022],.004)
    if(fine)for(const s of sides)socketHead(g,[c[0]+s*.016,y,c[2]+.163],Z,.005)
  }
  coil(b,c,vertical,.144,.351,.503,6.5,.0084,bronze,-Math.PI/2)
  g.band(black,c,.611,.631,.153,0,.004,n*2,vertical)
  g.turn(m.inlay,c,[[.624,0],[.625,.139],[.631,.148],[.651,.127],[.658,.081],[.658,0]],n*2,vertical)
  b.tube(steel,[[-.206,.65,c[2]],[-.206,.699,c[2]],[-.056,.699,c[2]],[-.056,.65,c[2]]],.009,.018)
  g.box(gum,[c[0],.699,c[2]],[.098,.026,.032],.009)
  g.loft(m.frame,[[.118,.097,.068,.016],[.168,.072,.055,.022],
    [.363,.063,.078,.016,-.033,-.031],[.43,.08,.101,.028,-.022,-.048]],[.136,0,-.149],vertical)
  g.box(lead,[.134,.367,.006],[.197,.232,.097],.023)
  g.box(m.panel,[.134,.373,.059],[.188,.204,.027],.011)
  gauge(b,[.134,.387,.081],.066,.681)
  g.box(black,[.119,.298,.073],[.126,.025,.018],.004)
  g.box(wick,[.097,.3,.083],[.052,.007,.006],.0012)
  for(let j=0;j<3;j++)g.box(j===2?vermilion:steel,[.138+j*.016,.299,.083],[.01,.012,.007],.002)
  // Drive bundle runs to the steam jacket without entering the pickup space.
  const a:V=[.135,.48,-.01],e:V=[.008,.576,-.051]
  strand(g,gum,bezier(a,[.135,.652,-.008],[.09,.576,-.063],e,fine?26:12),.011,10)
  gland(b,a,Y,.011)
  gland(b,[.025,.576,-.051],X,.0095)
  g.box(black,[.081,.144,.051],[.58,.031,.177],.011)
  g.box(nickel,[.085,.161,.051],[.571,.011,.173],.0039)
  g.box(steel,[.075,.17,.132],[.552,.017,.009],.0027)
  cake(b,[-.131,.166,-.016],.055,.031,alkali)
  cake(b,[.008,.166,.042],.055,.031,alkali)
  cake(b,[.152,.166,.052],.055,.031,alkali)
  cake(b,[.288,.166,.039],.055,.031,alkali)
  cake(b,[.293,.197,.047],.055,.031,alkali)
  g.box(lead,[-.017,.076,.207],[.284,.059,.043],.007)
  tag(b,[-.017,.076,.2285],.247,.032,'CROSSFLOW 31')
  if(fine){
    boltSet(g,[.134,.373,.0725],.153,.173,.005)
    for(let k=0;k<10;k++){
      const a=tau*k/10
      socketHead(g,add(c,[.109*Math.sin(a),.654,.109*Math.cos(a)]),Y,.006)
    }
    for(let j=0;j<7;j++)g.box(iron,[.348,.066-.002*Math.sin(j),-.088+j*.02],[.121,.014,.009],.002)
    for(const s of sides)for(let k=0;k<8;k++){
      const row=.138+.003*Math.sin(k*.91)
      scuff(g,[-.116+k*.039,.1665,.102+s*.012],[ -.072+k*.039,.1665,row-.018+s*.014],Y,.0022,k,chalk)
    }
  }
}

// The desert shops press a round mineral bar. A low enclosed belt drive
// turns the slicing disc. A brass ring keeps the abrasive cakes off the guard.
function shear(b:Bench){
  const {g,m,n,fine}=b
  g.loft(pitch,[[0,.368,.229,.062],[.031,.381,.237,.058]],[0,0,-.017],vertical)
  g.loft(m.tread,[[.025,.411,.25,.053],[.079,.417,.261,.048],
    [.089,.401,.244,.036]],[0,0,-.014],vertical)
  g.box(iron,[.143,.102,-.035],[.467,.036,.417],.009)
  g.loft(lead,[[.112,.14,.113,.016],[.196,.124,.085,.025],
    [.341,.087,.053,.021,-.051,.012],[.369,.069,.043,.021,-.052,.022]],[.185,0,-.073],vertical)
  const axis:V=[.135,.326,.094]
  g.turn(m.inlay,axis,[[-.357,0],[-.357,.057],[-.348,.084],[-.301,.095],
    [-.185,.094],[-.156,.067],[-.149,0]],n*2,front)
  g.band(iron,axis,-.291,-.283,.102,.079,.001,n*2,front)
  g.band(black,axis,-.214,-.19,.1,.083,.003,n*2,front)
  g.band(nickel,axis,-.185,-.008,.031,0,.003,n,front)
  g.band(black,axis,-.063,-.022,.065,0,.004,n*2,front)
  g.turn(steel,axis,[[-.013,0],[-.013,.151],[-.003,.192],[-.001,.194],[.001,.194],
    [.004,.147],[.004,0]],3*n,front)
  g.band(nickel,axis,-.002,.008,.123,0,.003,n*2,front)
  g.band(lead,axis,.007,.029,.051,0,.004,n,front)
  g.band(bronze,axis,.027,.048,.028,0,.002,6,front)
  sector(g,m.panel,axis,[[-.047,.19],[-.047,.208],[-.033,.222],[.019,.225],[.031,.207],[.031,.19]],n*2,front,-1.54,2.729)
  sector(g,lead,axis,[[.024,.156],[.024,.193],[.038,.193],[.043,.158],[.042,.156]],n*2,front,-1.491,2.706)
  sector(g,bronze,axis,[[.042,.165],[.042,.178],[.046,.178],[.046,.165]],n*2,front,-1.37,2.612)
  for(const t of [0,1.47,2.46]){
    const p=add(axis,[.2*Math.cos(t),.2*Math.sin(t),-.039])
    g.beam(iron,add(axis,[0,0,-.07]),p,.021,.026,.004)
    if(fine)socketHead(g,add(p,[0,0,.068]),Z,.0075)
  }
  // The carriage can traverse 240 mm without lifting the stock.
  g.box(black,[-.111,.094,-.083],[.486,.028,.309],.008)
  for(const z of [-.213,.029]){
    g.band(nickel,[0,.123,z],-.354,.128,.012,0,.002,n,lateral)
    for(const x of [-.352,.108])g.box(iron,[x,.114,z],[.022,.061,.048],.0037)
    g.band(bronze,[0,.123,z],-.327,-.061,.017,0,.003,n,lateral)
    if(fine)socketHead(g,[-.352,.1445,z],Y,.0056)
  }
  b.tube(black,[[-.307,.137,-.198],[-.392,.179,-.198],[-.392,.179,.031],[-.311,.135,.031]],.009,.023)
  g.band(oak,[-.392,.179,0],-.151,-.015,.016,0,.003,n,front)
  // Feed tube has an open top window and an adjustable strap.
  const c:V=[-.197,.214,-.026]
  g.box(black,[-.193,.119,-.067],[.29,.037,.319],.008)
  sector(g,lead,c,[[-.231,.086],[-.231,.106],[.107,.106],[.107,.086]],n*2,front,2.71,6.58)
  g.band(tallow,c,-.198,.123,.092,0,.006,n*2,front)
  g.band(black,c,-.216,-.187,.105,0,.002,n*2,front)
  g.band(steel,c,-.239,-.206,.014,0,.002,n,front)
  handwheel(b,add(c,[0,0,-.24]),front,.058,.482,vermilion,false)
  for(const z of [-.128,.048]){
    sector(g,bronze,c,[[z-.014,.089],[z-.014,.107],[z+.014,.107],[z+.014,.089]],n*2,front,.2,3.1)
    g.box(m.inlay,[-.197,.313,c[2]+z],[.068,.026,.044],.004)
    if(fine)for(const s of sides)socketHead(g,[-.197+s*.023,.326,c[2]+z],Y,.005)
  }
  g.box(steel,[-.169,.103,.192],[.418,.031,.158],.012)
  g.box(gum,[-.163,.12,.193],[.371,.009,.154],.0034)
  cake(b,[-.27,.1245,.192],.067,.034)
  cake(b,[-.259,.1585,.184],.067,.034)
  cake(b,[-.105,.1245,.199],.067,.034)
  g.box(black,[.213,.066,.237],[.217,.053,.031],.007)
  tag(b,[.216,.065,.2525],.169,.042,'47 GRIT',black,ochre)
  if(fine){
    for(let k=0;k<10;k++){
      const a=tau*k/10,r=k%2?.047:.077
      if(k%2)socketHead(g,add(axis,[r*Math.cos(a),r*Math.sin(a),.029]),Z,.0056)
      else g.band(black,add(axis,[r*Math.cos(a),r*Math.sin(a),.008]),-.001,.002,.008,0,.0006,10,front)
    }
    for(let k=0;k<5;k++){
      const r=.079+k*.006
      g.band(shade(steel,.83+k*.034),axis,.0079,.00842,r,r-.001,.00013,n*2,front)
    }
    for(let k=0;k<20;k++){
      const a=tau*k/20,p=add(axis,[.093*Math.cos(a),.093*Math.sin(a),-.245])
      g.pipe(lead,add(p,[0,0,-.029]),add(p,[0,0,.029]),.005,6)
    }
    for(let j=0;j<11;j++){
      const a=-1.23+j*.35
      if(j%3===0)socketHead(g,add(axis,[.172*Math.cos(a),.172*Math.sin(a),.046]),Z,.0047)
      else g.band(shade(iron,.51),add(axis,[.172*Math.cos(a),.172*Math.sin(a),.046]),-.001,.001,.003,0,.0003,6,front)
    }
    for(let j=0;j<31;j++){
      const u=(.5+Math.sin(j*9.31)*.5),z=.138+.126*(Math.sin(j*2.61)+1)*.5
      g.box(shade(tallow,.938+.093*Math.sin(j*5)),[-.036+u*.05,.1245+j*.000027,z],
        [.0032,.0025+u*.0016,.004+.002*u],.0007)
    }
    g.box(black,[.29,.144,.049],[.089,.083,.092],.008)
    g.box(vermilion,[.29,.158,.095],[.059,.027,.013],.004)
    for(let j=0;j<5;j++)scuff(g,[-.064+j*.029,.089,.22],[-.026+j*.031,.089,.213],Y,.004,j,tallow)
  }
}

export function portion(b:Bench){
  if(b.theme==='alpine')wire(b)
  else if(b.theme==='ice')heated(b)
  else shear(b)
}
