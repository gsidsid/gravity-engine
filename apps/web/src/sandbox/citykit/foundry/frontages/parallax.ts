import {metal,milled,press} from '../../../port/metalwork'
import {add,Y,Z,tau,type V,type Axes} from '../../../vessel/geometry'
import {front,lateral,vertical,sides,steel,shade,socketHead,bezier,strand} from '../form.ts'
import {cast,basalt,slag} from '../mineral.ts'
import {weep,scuff} from '../wear.ts'
import {black,iron,gum,bronze,vernier,sector,boltSet,louvre,type Bench} from '../kiosk/fixtures.ts'
import {lead,nickel,oak,wick,arc,tag,coil,bellows} from './hardware.ts'
import {iris,optic,trial,vial,way,oxide,pearl,gunblue,violet,wash,cloth} from './optical.ts'
import {pavers,gutter,sandcrete,pendant,fascia,purge,riser,locker} from './yards.ts'
import {hanging,salt,indigo} from './textiles.ts'

const rain=metal.enamel(0x3e4e48)
const film=metal.glass(0x47676a)
const west:Axes=[[-1,0,0],Z,Y]

// The test tower is an optical transfer gauge. The objective sits over the
// prepared witness slide, away from the front desk's two clearance volumes.
function testTower(b:Bench,o:V){
  const {g,m,n,fine}=b,p=(x:number,y:number,z:number)=>add(o,[x,y,z])
  g.box(gum,p(0,.026,0),[.479,.052,.49],.017)
  g.loft(m.frame,[[.046,.234,.226,.062],[.119,.222,.196,.047],[.163,.204,.187,.031]],o,vertical)
  g.band(black,o,.162,.199,.164,0,.009,n*2,vertical)
  g.band(nickel,o,.196,.216,.139,0,.005,n*2,vertical)
  trial(b,p(0,.219,0),vertical,3)
  g.loft(iron,[[.103,.068,.076,.021],[.293,.067,.063,.018,0,.024],
    [.62,.063,.084,.022,0,.005],[.732,.066,.113,.014,0,-.016]],p(0,0,-.142),vertical)
  g.box(m.inlay,p(0,.662,-.049),[.22,.164,.331],.019)
  g.band(steel,o,.339,.611,.054,0,.006,n*2,vertical)
  g.band(lead,o,.328,.511,.08,0,.007,n*2,vertical)
  g.band(black,o,.289,.364,.066,0,.006,n,vertical)
  g.band(bronze,o,.278,.306,.043,0,.003,n,vertical)
  g.band(iron,p(0,.679,.084),-.023,.102,.14,0,.014,n*2,front)
  iris(b,p(0,.68,.167),front,.122,.416)
  vernier(b,p(0,.113,.212),.046,.642)
  for(const s of sides){
    const x=s*.149
    g.band(steel,p(x,0,-.103),.102,.639,.017,0,.002,n,vertical)
    g.band(black,p(x,0,-.103),.518,.706,.031,0,.004,n,vertical)
    g.band(lead,p(0,.612,-.103),.134*s-.036,.134*s+.036,.038,0,.004,n,lateral)
  }
  const a=p(.112,.67,-.118),e=p(.204,.116,-.128)
  strand(g,gum,bezier(a,p(.342,.753,-.116),p(.241,.38,-.162),e,fine?24:9),.011)
  if(fine){
    coil(b,p(-.149,0,-.103),vertical,.016,.223,.446,12,.004)
    for(const s of sides)socketHead(g,p(s*.172,.163,.14),Y,.01)
  }
}

function blanks(b:Bench,p:V,count:number){
  const {g,fine,n}=b
  const w=count*.112+.057
  g.box(iron,add(p,[0,.016,0]),[w,.032,.191],.009)
  g.box(gum,add(p,[0,.036,0]),[w-.018,.027,.171],.004)
  for(let k=0;k<count;k++){
    const x=(k-(count-1)*.5)*.112
    const q=add(p,[x,.055,.01])
    if(k!==1||count===3)optic(b,q,vertical,.041,.024,k===2?violet:film)
    else g.band(black,q,-.012,.004,.039,.033,.001,n,vertical)
    if(fine)tag(b,add(q,[0,-.034,.0855]),.084,.031,''+(k+3)*12)
  }
}

// Hinged lens trays, used cleaning pads and cartridges at the station.
// Intrusive stock stays behind the protected cross-aisle.
function lab(b:Bench,x:number,z:number){
  const {g,m,fine}=b
  g.box(gunblue,[x,.489,z],[2.17,.794,.536],.029)
  for(let i=0;i<4;i++){
    const a=x+(i-1.5)*.524
    locker(b,[a,.507,z+.267],.511,.638,'P'+(37+i),i===2?m.inlay:lead,i!==1)
  }
  g.box(iron,[x,.894,z+.053],[2.311,.078,.722],.012)
  testTower(b,[x-.557,.933,z+.038])
  blanks(b,[x+.416,.933,z+.231],6)
  for(let i=0;i<4;i++)vial(b,[x+.209+i*.137,.933,z-.041],i%3===1?violet:film,1.4)
  g.box(black,[x+.404,1.765,z-.235],[1.026,1.738,.161],.032)
  for(let i=0;i<3;i++){
    const y=1.311+i*.421
    g.box(lead,[x+.404,y-.026,z+.004],[1.056,.052,.451],.011)
    if(i===0)blanks(b,[x+.402,y,z+.068],7)
    if(i===1){
      for(let j=0;j<3;j++){
        const a=x+.097+j*.318
        g.box(j===1?cloth:m.frame,[a,y+.064,z+.012],[.297,.132,.229],.017)
        g.box(iron,[a,y+.047,z+.129],[.068,.054,.014],.006)
        if(fine)tag(b,[a,y+.1,z+.127],.165,.042,'LAP '+j)
      }
    }
    if(i===2)for(let j=0;j<6;j++)vial(b,[x+.046+j*.139,y,z+.082],j%2?violet:film,1.362)
  }
  g.box(black,[x-.514,2.141,z-.311],[.724,.79,.123],.009)
  for(let i=0;i<4;i++){
    const a=x-.765+i*.162
    g.band(nickel,[a,2.187,z-.265],-.009,.093,.029,0,.003,b.n,front)
    trial(b,[a,2.181,z-.169],front,i)
    if(fine){
      g.box(iron,[a,2.051,z-.247],[.053,.19,.024],.007)
      tag(b,[a,2.425,z-.249],.109,.076,''+(i+1)*50)
    }
  }
}

function counter(b:Bench){
  const {g,fine,theme,m}=b
  if(theme==='alpine'){
    for(const x of [-2.431,-1.042,.572]){
      cast(g,basalt,[x,.548,1.541],front,.464,.891,.937,fine,{ties:[1,3],batter:[-.173,.107],lot:x*192})
      g.box(lead,[x,.879,1.573],[.441,.107,.108],.017)
      if(fine)for(const s of sides)socketHead(g,[x+s*.169,.88,1.627],Z,.014)
    }
    g.box(rain,[-.966,.928,1.172],[3.602,.148,1.053],.026)
    g.box(lead,[-.967,1.013,1.143],[3.791,.063,1.197],.018)
    for(let j=0;j<2;j++){
      const x=-1.772+j*1.574
      g.box(black,[x,.582,1.342],[1.211,.513,.272],.047)
      for(let i=0;i<4;i++){
        const q:V=[x+(i-1.5)*.267,.592,1.464]
        g.band(iron,q,-.131,.097,.106,0,.006,b.n*2,front)
        optic(b,add(q,[0,0,.084]),front,.078,.066,i%3?violet:film)
        if(fine)tag(b,add(q,[0,-.158,.014]),.175,.057,'D'+(i+2*j))
      }
    }
  }else if(theme==='ice'){
    g.loft(m.inlay,[[.091,1.536,.376,.091],[.203,1.706,.387,.143],
      [.768,1.881,.461,.159],[1.069,1.918,.542,.117]],[-.939,0,1.129],vertical)
    g.box(lead,[-1.003,.698,1.532],[3.548,.534,.266],.033)
    for(const x of [-1.942,-.183]){
      g.box(black,[x,.695,1.672],[1.622,.421,.069],.019)
      for(let k=0;k<5;k++){
        const u=x-.637+.314*k
        g.box(wash,[u,.705,1.719],[.281,.363,.042],.008)
        g.box(lead,[u,.75,1.744],[.178,.039,.034],.004)
        if(fine)tag(b,[u,.619,1.74],.138,.061,''+(51+k),iron)
      }
    }
    g.box(black,[-.949,1.011,1.148],[3.883,.112,1.196],.03)
    g.box(arc,[-.939,1.017,1.743],[3.638,.033,.021],.004)
  }else{
    cast(g,sandcrete,[-.894,.587,1.529],front,3.561,.974,.699,fine,{ties:[6,2],batter:[-.193,-.086],lot:87,pitch:.121})
    g.box(m.inlay,[-.938,.871,1.468],[3.738,.323,.359],.024)
    g.box(lead,[-.929,1.01,1.111],[3.827,.126,1.117],.013)
    for(let j=0;j<12;j++){
      const x=-2.563+j*.291
      g.box(shade(oak,.89+.11*Math.sin(3.744*j)),[x,.403,1.542],[.273,.49,.053],.007)
      if(fine)for(const s of sides)socketHead(g,[x,.397+.187*s,1.5685],Z,.009)
    }
    way(b,[-.92,.859,1.651],2.914)
  }
  g.box(theme==='alpine'?oak:theme==='ice'?wash:iron,[-.948,1.059,1.123],[3.848,.048,1.259],.008)
  // Leave both tooling pads clear. A half-loaded proof stand and polishing
  // compounds occupy only the right end and the narrow strip between pads.
  testTower(b,[.594,1.083,1.094])
  blanks(b,[.569,1.083,1.566],3)
  for(let i=0;i<4;i++)vial(b,[-1.198,1.083,.967+i*.161],i%2?film:violet,1.117)
  g.box(gum,[-1.205,1.157,1.633],[.384,.148,.117],.013)
  tag(b,[-1.205,1.159,1.6915],.317,.085,'PROOF')
}

// Rain-fed optical repair shop. A salvaged projection turret shelters the
// diagnostic bench. The transfer aisle stays open on the uphill right side.
function lantern(b:Bench){
  const {g,m,n,fine}=b,c:V=[-2.633,0,-.674]
  pavers(b,-.941,.006,4.498,3.912,7,6,17)
  pavers(b,1.954,-.248,1.292,3.526,2,6,73)
  gutter(b,1.956,1.641,1.288,.252)
  pavers(b,1.954,1.993,1.292,.45,3,1,59)
  cast(g,slag,[-.43,1.435,-1.761],front,3.571,2.741,.284,fine,{ties:[4,3],lot:51,pitch:.15})
  g.turn(m.frame,c,[[.09,0],[.09,.592],[.291,.627],[.449,.611],
    [2.687,.469],[2.914,.703],[3.054,.791],[3.304,.739],[3.383,.576],[3.387,0]],n*3,vertical)
  g.band(lead,c,2.168,2.387,.553,0,.017,n*3,vertical)
  g.band(nickel,c,2.844,2.983,.723,0,.012,n*3,vertical)
  g.band(rain,c,3.187,3.486,.748,0,.033,n*3,vertical)
  const q:V=add(c,[0,3.391,.459])
  g.band(black,q,-.581,.356,.629,0,.053,n*3,front)
  g.band(iron,q,.162,.466,.579,0,.031,n*3,front)
  iris(b,add(q,[0,0,.48]),front,.503,.389)
  g.band(iron,c,3.943,4.133,.365,0,.018,n*2,vertical)
  g.band(lead,c,4.089,4.252,.422,0,.024,n*3,vertical)
  for(const s of sides)for(let k=0;k<3;k++){
    const y=1.176+k*.284
    sector(g,s<0?iron:rain,add(c,[0,y,0]),[[-.069,.466],[-.069,.611],[.086,.623],[.116,.501],[.115,.466]],
      n,vertical,s<0?Math.PI/2:-Math.PI/2,s<0?Math.PI*1.48:Math.PI*.48)
  }
  g.box(lead,[-.407,2.794,-.892],[3.531,.248,2.013],.029)
  for(const x of [-2.608,-1.631,-.707,.229,.939]){
    g.beam(iron,[x,2.863,-1.076],[x,2.629,1.923],.124,.085,.013)
    g.beam(lead,[x,2.702,-.074],[x,3.21,-1.412],.07,.072,.006)
    g.beam(black,[x,3.173,-1.408],[x,2.673,1.878],.031,.039,.004)
    g.pipe(steel,[x,2.619,1.891],[x,2.609,1.978],.051,n)
  }
  for(let k=0;k<4;k++){
    const x=-2.162+k*.919
    g.loft(shade(rain,.88+.09*Math.cos(k)),[[-1.182,.453,.067,.009,0,2.946],
      [.401,.452,.082,.009,0,2.83],[1.959,.453,.067,.009,0,2.686]],[x,0,0],front)
  }
  g.box(gunblue,[-.848,2.607,1.97],[3.996,.254,.214],.024)
  fascia(b,[-.898,2.616,2.087],3.773,.493,'PARALLAX',gunblue,wick)
  // Twin copper drains physically return to the turret footing.
  b.tube(lead,[[-2.671,2.543,1.934],[-3.177,2.592,1.918],[-3.177,.435,1.902],
    [-3.149,.292,-.641]],.074,.179)
  for(const y of [.588,1.733,2.265])g.band(bronze,[-3.177,y,1.91],-.044,.051,.091,0,.006,n,vertical)
  for(const x of [1.242,2.513]){
    g.band(m.frame,[x,0,-1.381],.086,2.568,.082,0,.01,n,vertical)
    g.band(nickel,[x,0,-1.381],.101,.329,.117,0,.008,n,vertical)
  }
  g.box(iron,[1.873,2.472,-1.381],[1.528,.223,.323],.017)
  fascia(b,[1.86,2.491,-1.171],1.216,.226,'NIGHT BAY',lead,wash)
  g.box(rain,[-.776,3.188,-1.414],[3.774,.204,.291],.039)
  g.box(lead,[-.784,3.208,-1.348],[3.698,.169,.203],.016)
  louvre(b,[-.562,3.212,-1.211],2.878,.137,3)
  for(const x of [-1.63,-.707,.228,.941]){
    g.band(black,[x,0,-1.411],2.867,3.301,.057,0,.009,n,vertical)
    g.pipe(nickel,[x,3.194,-1.291],[x,2.729,1.781],.016,7)
    g.box(iron,[x,2.864,.243],[.076,.164,.208],.011)
  }
  g.band(black,[.988,0,1.885],.086,2.721,.059,0,.007,n,vertical)
  g.band(lead,[.988,0,1.885],.061,.296,.121,0,.013,n,vertical)
  g.band(iron,[.988,0,1.885],2.279,2.484,.084,0,.009,n,vertical)
  hanging(b,[-2.514,2.361,1.953],.368,.426,.024,indigo,21,.93,.084)
  for(const x of [-2.697,-2.361])g.pipe(iron,[x,2.355,1.954],[x,2.567,1.954],.013,8)
  g.pipe(lead,[-2.75,2.356,1.95],[-2.278,2.356,1.95],.038,n)
  g.box(lead,[.945,1.469,1.934],[.327,.713,.122],.021)
  g.box(black,[.944,1.541,2.001],[.291,.346,.046],.016)
  optic(b,[.943,1.571,2.029],front,.107,.091,violet)
  tag(b,[.945,1.275,1.995],.271,.078,'PICK UP')
  g.box(lead,[-3.161,.267,1.738],[.245,.318,.376],.049)
  g.band(black,[-3.174,.269,1.936],-.076,.061,.095,0,.006,n,front)
  lab(b,-.697,-1.429)
  pendant(b,[-.878,2.242,.939],2.581,2.867)
  pendant(b,[1.871,2.338,-1.425],1.041,2.578,false)
  if(fine){
    for(let k=0;k<24;k++){
      const a=tau*k/24
      socketHead(g,add(c,[.356*Math.cos(a),4.252,.356*Math.sin(a)]),Y,.013)
    }
    for(let k=0;k<7;k++){
      const y=.494+k*.267
      g.band(iron,[-3.165,y,1.91],-.013,.013,.089,0,.004,n,vertical)
    }
  }
}

// Pressure-ready reconditioning room. Insulated shutters lift off a fold-out
// preparation bench, and the clean room return runs through the high header.
function cleanroom(b:Bench){
  const {g,m,n,fine}=b
  pavers(b,.03,-.021,6.712,4.631,8,8,78)
  g.box(lead,[0,1.798,-2.141],[6.461,3.499,.381],.051)
  for(const s of sides){
    const x=s*3.029
    g.loft(m.frame,[[.069,.314,2.071,.083],[.739,.318,2.131,.063],
      [2.611,.306,2.11,.061],[3.218,.291,1.716,.073]],[x,0,.003],vertical)
    for(let i=0;i<4;i++){
      const z=-1.469+i*.982
      g.box(m.panel,[s*3.327,1.757,z],[.116,2.646,.941],.033)
      g.box(black,[s*3.382,1.725,z],[.081,2.209,.611],.028)
      for(const d of sides){
        g.box(iron,[s*3.416,1.739,z+d*.241],[.061,2.238,.122],.016)
        g.box(blued,[s*3.451,1.741,z+d*.241],[.012,2.011,.061],.005)
      }
      if(fine){
        for(const t of sides)for(const k of sides)
          socketHead(g,[s*3.4225,1.732+.886*t,z+.151*k],[s,0,0],.023)
      }
    }
  }
  g.loft(m.panel,[[-3.303,.382,1.742,.141,3.221,-.023],[-2.886,.572,1.929,.214,3.236,-.031],
    [.738,.568,1.891,.216,3.249,-.024],[2.415,.432,1.779,.141,3.197,-.024],
    [3.231,.384,1.743,.129,3.179,-.021]])
  g.box(black,[-1.071,3.573,-.123],[2.992,.613,2.713],.073)
  g.band(m.inlay,[-1.149,0,-.309],3.797,4.383,1.029,0,.064,n*3,vertical)
  g.band(steel,[-1.149,0,-.309],4.08,4.221,1.101,.971,.024,n*3,vertical)
  g.band(lead,[-1.149,0,-.309],4.356,4.531,.972,0,.031,n*3,vertical)
  g.band(black,[-1.149,0,-.309],4.513,4.559,.848,0,.014,n*3,vertical)
  for(let i=0;i<9;i++){
    const z=(i-4)*.183-.309,dx=Math.sqrt(.874**2-(z+.309)**2)
    g.box(shade(lead,.843+.156*Math.sin(i*2.84)),[-1.149,4.576,z],[2*dx,.071,.157],.009)
  }
  for(const z of [-1.126,.497]){
    b.tube(iron,[[-.872,4.009,z],[1.979,4.009,z],[2.443,3.102,z]],.137,.281)
    for(let i=0;i<3;i++)g.band(m.inlay,[.231+.642*i,4.009,z],-.081,.084,.178,0,.011,n,lateral)
  }
  cast(g,slag,[1.057,1.429,1.878],front,.432,2.738,1.303,fine,
    {ties:[1,3],batter:[.036,-.136],lot:578,pitch:.102})
  g.box(m.inlay,[1.107,1.518,1.918],[.401,2.396,.149],.027)
  g.box(black,[1.107,1.666,2.018],[.372,.671,.077],.012)
  optic(b,[1.107,1.743,2.063],front,.126,.107)
  tag(b,[1.107,1.497,2.0565],.266,.089,'OP 38')
  for(const x of [-2.88,1.043]){
    g.box(lead,[x,1.519,1.851],[.222,2.509,.264],.037)
    g.box(steel,[x,1.703,1.992],[.136,1.925,.067],.017)
    g.box(black,[x,1.608,2.029],[.083,1.463,.033],.007)
    g.box(arc,[x,1.753,2.044],[.031,.926,.017],.005)
    if(fine)for(let j=0;j<5;j++)socketHead(g,[x,1.356+.162*j,2.0525],Z,.012)
  }
  g.box(m.inlay,[-.961,2.834,1.828],[4.113,.639,.529],.061)
  for(let k=0;k<3;k++){
    const y=2.361+k*.088
    g.box(k===0?lead:steel,[-1.049,y,1.789],[3.641,.082,.172],.013)
  }
  fascia(b,[-1.081,2.917,2.14],2.497,.443,'OPTICS',m.inlay,arc)
  for(const x of [-2.663,.489]){
    purge(b,x,2.916,2.087,.439,.316)
    if(fine)for(const s of sides)weep(g,[x+s*.193,2.902,2.1565],[.002,-.106,0],Z,.017)
  }
  for(const s of sides){
    const x=3.029*s
    g.box(lead,[x,1.364,2.115],[.492,2.353,.164],.029)
    g.box(black,[x,1.789,2.209],[.391,.908,.079],.024)
    g.box(m.inlay,[x,1.774,2.251],[.334,.832,.038],.013)
    g.box(arc,[x,1.852,2.276],[.081,.518,.021],.007)
    louvre(b,[x,.706,2.214],.342,.717,12)
    tag(b,[x,1.473,2.27],.267,.106,s===1?'OUT':'IN')
    if(fine){
      boltSet(g,[x,1.779,2.27],.282,.713,.013)
      weep(g,[x+.141,2.119,2.27],[.006,-.238,0],Z,.032)
    }
  }
  g.box(m.frame,[1.327,3.848,.953],[1.726,.313,.453],.042)
  purge(b,1.302,3.826,1.199,1.284,.267)
  g.box(lead,[1.29,3.547,1.101],[1.417,.544,.193],.021)
  for(let i=0;i<3;i++){
    const x=.697+.54*i
    g.band(m.panel,[x,3.896,.861],-.116,.093,.151,0,.008,n*2,vertical)
    g.band(black,[x,3.953,.861],.027,.11,.141,0,.009,n*2,vertical)
    g.band(steel,[x,3.953,.861],.076,.122,.133,.112,.005,n*2,vertical)
  }
  // Right-hand return. Independent sliding pressure door and bypass grille.
  g.box(iron,[2.027,1.539,-1.825],[1.611,2.889,.341],.059)
  milled(g,black,[2.033,1.471,-1.662],1.492,2.59,.187,.196,.028,fine?7:2)
  milled(g,m.panel,[2.029,1.465,-1.55],1.329,2.444,.096,.168,.017,fine?7:2)
  press(g,lead,[2.011,1.749,-1.494],[[-.071,.648,.82,.137],[.014,.627,.799,.145],
    [.038,.579,.765,.124,nickel],[.041,.491,.683,.108],[.008,.476,.671,.094]],fine?8:2)
  milled(g,film,[2.011,1.748,-1.489],.511,.729,.045,.113,.011,fine?7:2)
  g.box(black,[2.512,1.404,-1.491],[.059,.617,.067],.008)
  purge(b,2.014,.687,-1.457,.903,.339)
  g.box(m.inlay,[2.103,2.925,1.779],[1.628,.527,.266],.046)
  tag(b,[2.103,2.921,1.912],1.31,.289,'FITTING')
  g.box(lead,[-1.877,1.259,-1.887],[1.701,2.377,.31],.013)
  lab(b,-.803,-1.452)
  riser(b,.816,-1.521,.117,3.143,.101,-1.986)
  for(let i=0;i<4;i++){
    const y=.509+.478*i
    g.box(lead,[-2.301,y,-1.626],[.648,.426,.463],.021)
    locker(b,[-2.301,y,-1.391],.59,.397,'C'+(41+i),i===2?m.panel:m.inlay)
  }
  pendant(b,[-.987,2.342,.394],2.467,2.892,false)
  pendant(b,[2.012,2.512,.156],1.291,2.975,true)
}

const blued=metal.satin(0x3c4651)

// A field dispensary occupying the lee of a faceted light trap. The black
// lining screens daylight from the comparison table. Only the service wing
// carries a roof, while the walk runs beneath a separate calibration stack.
function fieldshop(b:Bench){
  const {g,m,n,fine}=b
  pavers(b,-1.099,-.099,4.09,4.164,6,7,49)
  pavers(b,1.841,-.113,1.791,3.466,3,6,17)
  pavers(b,2.994,-.435,.511,2.755,1,6,18)
  cast(g,sandcrete,[-1.103,1.31,-1.859],front,4.106,2.498,.349,fine,{ties:[4,3],lot:482,pitch:.124})
  cast(g,basalt,[-2.923,1.485,1.093],front,.487,2.771,3.132,fine,{ties:[1,4],lot:721,pitch:.114})
  g.box(iron,[-1.061,2.591,-.437],[4.124,.281,3.259],.029)
  for(let i=0;i<4;i++){
    const x=-2.624+i*1.02
    g.loft(m.frame,[[-1.909,.456,.139,.074,0,2.81],
      [-1.331,.437,.486,.063,0,2.922],[.324,.487,.158,.054,0,2.724]],
      [x,0,0],front)
    g.box(black,[x,2.88,-1.345],[.626,.392,1.001],.054)
  }
  for(let i=0;i<4;i++){
    const x=-2.624+i*1.02
    for(const s of sides)g.beam(iron,[x+s*.367,3.392,-1.239],[x+s*.367,2.918,.278],.061,.052,.009)
    for(let k=0;k<7;k++){
      const v=k/6,y=3.347-.394*v,z=-1.069+1.289*v
      g.box(k===2?m.inlay:lead,[x,y,z],[.764,.066,.097],.008)
      if(fine)for(const s of sides)socketHead(g,[x+s*.336,y+.032,z],Y,.014)
    }
    g.box(black,[x,2.868,.332],[.869,.106,.129],.019)
  }
  // Two triangular brackets under a pitch-black occulting blade.
  for(const x of [-2.949,.922]){
    g.beam(lead,[x,1.974,.871],[x,2.374,2.212],.117,.156,.016)
    g.beam(m.frame,[x,2.627,.573],[x,2.407,2.193],.109,.143,.013)
    g.band(nickel,[x,2.408,2.092],-.103,.108,.089,0,.006,n,lateral)
    g.box(lead,[x,1.793,.808],[.188,1.491,.349],.019)
    g.box(black,[x,1.723,.986],[.093,.884,.037],.011)
    g.box(oxide,[x,1.51,1.002],[.059,.316,.019],.005)
  }
  g.loft(gunblue,[[.57,2.021,.129,.048,0,2.656],[1.349,2.122,.121,.047,0,2.633],
    [2.329,2.19,.078,.029,0,2.469]],[-.981,0,0],front)
  for(let j=0;j<12;j++){
    const x=-2.893+j*.341
    g.beam(iron,[x,2.763,.641],[x,2.523,2.303],.045,.052,.008)
  }
  fascia(b,[-.482,2.449,2.356],2.191,.366,'LENS LAB',oxide,pearl)
  g.box(black,[-2.318,2.311,2.311],[1.126,.279,.097],.017)
  tag(b,[-2.318,2.313,2.3595],.96,.177,'OPTICS')
  for(let i=0;i<3;i++){
    const x=-2.668+i*.632
    hanging(b,[x,2.624,1.98],.609,.439,.023,i===1?salt:indigo,i+21,1.021,.083)
  }
  // Tonal wedges in the transfer stack shield three reference standards.
  const axis:V=[2.914,0,-.911]
  g.loft(lead,[[.094,.342,.461,.072],[.379,.392,.483,.074],[.731,.317,.397,.066],
    [3.261,.286,.291,.024],[3.814,.358,.339,.057]],axis,vertical)
  for(let j=0;j<3;j++){
    const y=1.186+j*.87,q:V=add(axis,[0,y,.238])
    g.band(black,q,-.216,.33,.381,0,.039,n*2,front)
    g.band(j===1?m.panel:iron,q,.183,.411,.347,0,.028,n*2,front)
    optic(b,add(q,[0,0,.376]),front,.236,.221,j===1?violet:film)
    sector(g,lead,q,[[.241,.311],[.241,.377],[.621,.399],[.671,.321],[.636,.311]],n*2,front,.492,2.77)
    g.box(iron,add(q,[0,-.344,.061]),[.621,.102,.543],.017)
    tag(b,add(q,[0,-.344,.3325]),.382,.081,'STD '+(j+1))
  }
  g.box(iron,[2.819,3.844,-.912],[1.109,.236,1.022],.031)
  g.band(black,[2.827,3.906,-.942],-.009,.287,.367,0,.016,n*2,vertical)
  g.band(m.panel,[2.827,4.133,-.942],-.051,.188,.286,0,.022,n*2,vertical)
  for(const s of sides){
    g.band(iron,[2.914+s*.314,0,-.689],.218,3.851,.069,0,.004,n,vertical)
    for(let i=0;i<3;i++){
      const y=.647+i*.94
      g.band(nickel,[2.914+s*.314,y,-.689],-.037,.047,.082,0,.006,n,vertical)
    }
  }
  g.box(gunblue,[2.907,.489,-.461],[.741,.437,.185],.027)
  purge(b,2.907,.493,-.331,.551,.321)
  g.band(iron,[2.827,4.31,-.942],-.024,.287,.093,0,.012,n,vertical)
  g.band(nickel,[2.827,4.529,-.942],-.026,.085,.126,0,.011,n,vertical)
  g.band(lead,[2.827,4.597,-.942],-.059,.131,.05,0,.007,n,vertical)
  g.box(m.inlay,[2.624,4.613,-.942],[.391,.139,.021],.006)
  for(let j=0;j<3;j++){
    const x=2.067+j*.123
    b.tube(j===0?iron:bronze,[[x-.237,2.529+.084*j,-1.839],[x+.397,2.529+.084*j,-1.839],
      [x+.397,3.786+.081*j,-1.473],[x+.816,3.79+.081*j,-.977]],.043,.119)
  }
  g.box(m.frame,[1.711,2.627,-1.754],[1.713,.186,.324],.032)
  purge(b,1.61,2.626,-1.595,.734,.149)
  lab(b,-.935,-1.614)
  for(let j=0;j<4;j++){
    const z=-1.418+j*.684
    cast(g,sandcrete,[-3.221,1.384,z],west,.657,2.342,.164,fine,{ties:[1,3],lot:265+j,pitch:.103})
  }
  b.tube(black,[[-3.136,.832,-1.561],[-3.323,.832,-1.561],[-3.323,.783,.666],[-3.133,.783,.666]],.053,.124)
  bellows(b,[[-3.111,2.38,.447],[-3.327,2.052,.447],[-3.326,2.132,-1.485],[-3.126,2.137,-1.693]],.045,.111)
  pendant(b,[-.846,2.211,.631],2.742,2.646,false)
  pendant(b,[1.779,2.413,-1.741],1.162,2.668)
  if(fine){
    for(const y of [1.186,2.056,2.926]){
      for(let k=0;k<9;k++){
        const a=tau*k/9
        socketHead(g,[2.914+.293*Math.cos(a),y+.293*Math.sin(a),-.262],Z,.008)
      }
    }
    scuff(g,[.844,1.412,.9825],[.923,1.49,.9825],Z,.018)
  }
}

export function parallax(b:Bench){
  if(b.theme==='alpine')lantern(b)
  else if(b.theme==='ice')cleanroom(b)
  else fieldshop(b)
  counter(b)
}
