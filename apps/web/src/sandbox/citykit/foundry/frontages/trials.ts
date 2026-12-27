import {metal} from '../../../port/metalwork'
import {add,Y,Z,X,tau,type V,type Axes} from '../../../vessel/geometry'
import {front,lateral,vertical,sides,steel,socketHead} from '../form.ts'
import {scuff,weep} from '../wear.ts'
import {iron,black,gum,bronze,sector,vernier,gland,type Bench} from '../kiosk/fixtures.ts'
import {lead,nickel,oak,ink,wick,vermilion,tag,coil,rubbedTop} from './hardware.ts'
import {oxide,gunblue,cloth,pearl,violet,trial,optic} from './optical.ts'

const shell=metal.grit(0x514638), red=metal.grit(0x6b3932)

// Railway case. The split gull hinges are set back from the velvet stop,
// leaving enough room for the handles of the negative rack inside the lid.
function casework(b:Bench){
  const {g,n,m,fine}=b
  g.box(black,[0,.014,.024],[.77,.028,.419],.008)
  g.box(m.frame,[0,.071,.015],[.817,.092,.453],.021)
  g.box(shell,[0,.117,.024],[.786,.039,.416],.014)
  g.box(cloth,[0,.135,.026],[.729,.036,.364],.012)
  g.box(gunblue,[0,.348,-.199],[.814,.474,.104],.023)
  g.box(oak,[0,.349,-.145],[.765,.434,.031],.009)
  g.box(cloth,[0,.353,-.131],[.699,.344,.018],.006)
  for(const s of sides){
    const x=s*.289
    g.band(black,[x,.127,-.201],-.084,.082,.043,0,.004,n,lateral)
    g.band(bronze,[x,.127,-.201],-.061,.061,.046,0,.004,n,lateral)
    b.tube(steel,[[.37*s,.183,-.179],[.375*s,.311,-.096],[.378*s,.134,.113]],.009,.035)
    g.box(iron,[s*.343,.091,.24],[.094,.118,.034],.009)
    g.box(bronze,[s*.343,.103,.258],[.054,.056,.031],.004)
    if(fine)for(const y of [.061,.14])socketHead(g,[s*.343,y,.257],Z,.008)
    g.box(iron,[s*.365,.342,-.108],[.034,.379,.061],.008)
  }
  for(let k=0;k<2;k++){
    const y=.262+k*.14
    g.box(lead,[0,y-.034,-.097],[.711,.035,.091],.003)
    for(let i=0;i<8;i++){
      const x=(i-3.5)*.086,p:V=[x,y,-.077]
      g.box(black,[x,y-.02,-.074],[.068,.018,.02],.002)
      if(i!==4||k!==1)trial(b,p,front,i+5*k)
      if(fine)g.box(i%2?oxide:pearl,[x,y-.031,-.051],[.023,.009,.006])
    }
    for(let j=0;j<6;j++){
      const x=(j-2.5)*.116,z=.018+j%2*.013+k*.126
      g.box(j%2?ink:black,[x,.152,z],[.083,.011,.083],.004)
      if(k||j!==2)trial(b,[x,.16,z],vertical,j)
    }
  }
  b.tube(iron,[[-.169,.066,.202],[-.169,.066,.293],[.169,.066,.293],[.169,.066,.202]],.012,.039)
  g.band(gum,[0,.066,.293],-.105,.105,.021,0,.003,n,lateral)
  tag(b,[0,.534,-.1295],.271,.044,'NEGATIVE')
  tag(b,[.221,.074,.2415],.139,.042,'POS')
  if(fine){
    for(let i=0;i<8;i++)for(let k=0;k<2;k++){
      const x=(i-3.5)*.086,y=.232+k*.14
      tag(b,[x,y,-.0502],.057,.019,String(i*25+25+k*200))
    }
    for(const y of [.177,.521])for(const x of [-.365,.365])socketHead(g,[x,y,-.0775],Z,.005)
    scuff(g,[-.263,.085,.2415],[-.197,.079,.2415],Z,.006)
    for(const s of sides)weep(g,[s*.344,.131,.257],[0,-.069,0],Z,.011,17)
  }
}

// An inverted cone conducts heat away from two desiccated cassette decks.
// The proof axis samples the selected optic before a drawer is unlatched.
function store(b:Bench){
  const {g,n,m,fine}=b,c:V=[-.071,0,-.031]
  g.band(gum,c,0,.027,.24,0,.006,n*2,vertical)
  g.turn(m.frame,c,[[.021,0],[.023,.222],[.045,.252],[.084,.25],[.108,.201],
    [.127,.158],[.311,.089],[.468,.132],[.512,.133],[.512,0]],n*3,vertical)
  g.band(nickel,c,.044,.063,.254,.225,.002,n*2,vertical)
  for(let k=0;k<2;k++){
    const y=.154+.154*k
    g.band(black,c,y-.024,y+.009,.229,0,.007,n*3,vertical)
    g.band(m.inlay,c,y-.018,y+.004,.241,.214,.004,n*3,vertical)
    for(let j=0;j<12;j++){
      const a=j*tau/12+k*.171,s=Math.sin(a),u=Math.cos(a)
      const p:V=add(c,[s*.199,y+.036,u*.199])
      const axis:Axes=[[s,0,u],[u,0,-s],Y]
      g.box(lead,add(p,[0,-.033,0]),[.072,.081,.033],.004,axis)
      if(j!==1+k)trial(b,p,axis,j+3*k)
      if(fine){
        g.box(m.panel,add(p,[s*.043,-.042,u*.043]),[.019,.063,.013],.002,axis)
        socketHead(g,add(p,[s*.0525,-.042,u*.0525]),axis[0],.003)
      }
    }
  }
  g.band(steel,c,.459,.521,.153,0,.009,n*2,vertical)
  g.band(m.panel,c,.488,.536,.178,0,.011,n*2,vertical)
  g.band(m.inlay,c,.528,.548,.113,0,.003,n*2,vertical)
  optic(b,add(c,[0,.557,0]),vertical,.073,.034,violet)
  g.box(black,[.181,.063,.016],[.292,.049,.177],.009)
  g.loft(m.inlay,[[.059,.096,.091,.022],[.177,.086,.074,.026],
    [.329,.064,.058,.023,-.027,.016],[.424,.079,.081,.017,-.038,.024]],[.291,0,.012],vertical)
  optic(b,[.254,.358,.093],front,.058,.069)
  g.band(iron,[.25,.349,0],-.049,.046,.064,0,.006,n,lateral)
  g.band(lead,[.212,.354,-.023],-.104,.037,.04,0,.004,n,lateral)
  vernier(b,[.289,.149,.096],.049,.719)
  tag(b,[.262,.243,.072],.128,.042,'TEST')
  b.tube(gum,[[.31,.399,-.041],[.309,.441,-.1],[.231,.506,-.112],[.077,.506,-.093]],.011,.028)
  gland(b,[.295,.408,-.053],Y,.009)
  gland(b,[.087,.506,-.093],X,.011)
  g.box(lead,[-.056,.064,.212],[.162,.064,.044],.007)
  g.box(black,[-.056,.062,.238],[.128,.043,.014],.003)
  for(let i=0;i<9;i++){
    const h=.011+.012*Math.abs(Math.sin(i*.462))
    g.box(i===7?wick:iron,[-.104+i*.012,.058+.172*h,.246],[.007,h,.003],.001)
  }
  if(fine){
    coil(b,c,vertical,.121,.101,.152,6,.0032)
    for(let i=0;i<10;i++){
      const a=tau*i/10
      socketHead(g,add(c,[.137*Math.cos(a),.536,.137*Math.sin(a)]),Y,.007)
    }
  }
}

// Field trial fan. Dust seals close in a rising stack. Every blade is
// offset by its own detent step, so the rims clear the next blade.
function fan(b:Bench){
  const {g,n,fine}=b,c:V=[-.093,0,.132]
  g.box(gum,[-.01,.017,-.01],[.577,.034,.433],.011)
  g.loft(shell,[[.027,.326,.236,.077],[.053,.339,.251,.062],[.066,.331,.237,.061]],
    [-.011,0,-.021],vertical)
  g.box(oak,[-.021,.066,-.021],[.503,.018,.418],.007)
  rubbedTop(b,[-.021,.075,-.021],.446,.364,14)
  g.band(lead,c,.064,.338,.033,0,.004,n,vertical)
  g.band(ink,c,.071,.088,.082,0,.003,n,vertical)
  for(let j=0;j<7;j++){
    const a=-.874+j*.443,s=Math.sin(a),v=Math.cos(a),y=.097+.03*j
    const frame:Axes=[[s,0,-v],Y,[v,0,s]],out:Axes=[Y,[v,0,s],[s,0,-v]]
    const point=(d:number,h=0):V=>add(c,[s*d,y+h,-v*d])
    g.box(j%2?lead:oxide,point(.218),[.423,.021,.09],.007,frame)
    g.box(j%3?cloth:red,point(.257,.009),[.312,.008,.076],.003,frame)
    g.band(bronze,c,y-.012,y+.012,.06,0,.003,n,vertical)
    for(let k=0;k<2;k++){
      const radius=.224+k*.129
      if(j!==1||k)trial(b,point(radius,.017),out,j+1+k)
      else g.band(gum,point(radius,.011),0,.005,.032,.028,.0005,n,out)
    }
    if(fine){
      socketHead(g,point(.129,.013),Y,.006)
      g.box(j===3?vermilion:pearl,point(.437),[.029,.014,.039],.004,frame)
    }
  }
  g.band(nickel,c,.291,.349,.057,0,.008,n*2,vertical)
  g.band(gum,c,.305,.342,.064,0,.004,n*2,vertical)
  g.band(black,c,.337,.37,.037,0,.003,6,vertical)
  // A coarse crank straddles the central collar and serves as the dust latch.
  b.tube(lead,[[-.143,.344,.132],[-.145,.416,.132],[-.041,.416,.132],[-.04,.344,.132]],.009,.022)
  if(fine){
    for(let i=0;i<23;i++){
      const a=tau*i/23
      g.pipe(iron,add(c,[.063*Math.cos(a),.319,.063*Math.sin(a)]),
        add(c,[.063*Math.cos(a),.334,.063*Math.sin(a)]),.0024,6)
    }
    sector(g,red,c,[[.085,.072],[.085,.086],[.093,.087],[.093,.072]],n*2,vertical,2.731,5.723)
  }
  // A hair brush and sprung retaining clips for scoring dust off the rim.
  g.band(oak,[.128,.103,.128],-.127,.083,.013,0,.003,n,lateral)
  g.band(nickel,[.128,.103,.128],.078,.115,.016,0,.002,n,lateral)
  g.pipe(ink,[.239,.103,.128],[.281,.103,.128],.013,n,.021)
  for(const x of [.067,.193])g.box(lead,[x,.092,.128],[.013,.038,.039],.003)
  if(fine)for(let i=0;i<14;i++){
    const t=tau*i/14
    g.pipe(shell,[.258,.103+.015*Math.cos(t),.128+.015*Math.sin(t)],
      [.289+.006*Math.sin(i*3.73),.103+.026*Math.cos(t),.128+.026*Math.sin(t)],.0019,5)
  }
  tag(b,[.082,.048,.227],.24,.027,'TRIAL  B')
}

export function trials(b:Bench){
  if(b.theme==='alpine')casework(b)
  else if(b.theme==='ice')store(b)
  else fan(b)
}
