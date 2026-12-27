import {milled,press} from '../../../port/metalwork'
import {add,Y,Z,type V} from '../../../vessel/geometry'
import {front,vertical,lateral,shade,steel,sides,socketHead,skin,strand,bezier} from '../form.ts'
import {basalt,cast} from '../mineral.ts'
import {weep,scuff} from '../wear.ts'
import {bronze,iron,gum,black,vernier,boltSet,sector,louvre,type Bench} from '../kiosk/fixtures.ts'
import {linen,hanging,roll,indigo,flax,salt,sack,beet,cotton} from './textiles.ts'
import {lead,japanned,oak,nickel,pitch,tag,handwheel,rubbedTop,coil,wick,gauge} from './hardware.ts'

// Small interlocking pick-up tabs on the return drawer. Slots are open.
function jaw(b:Bench,c:V,w:number){
  const {g,fine}=b
  press(g,black,c,[[-.044,w,.161,.034],[-.013,w,.15,.03],[.022,w-.021,.135,.023,lead],
    [.025,w-.046,.116,.017,steel],[.018,w-.08,.086,.016],[-.041,w-.087,.079,.014]],fine?5:2)
  g.box(pitch,add(c,[0,0,-.037]),[w-.023,.129,.022],.005)
  for(let i=0;i<6;i++){
    const step=(w-.104)/6,a=(i-2.5)*step
    g.box(i%3===0?lead:iron,add(c,[a,.007,-.018]),[step*.928,.071,.026],.003)
    if(fine)socketHead(g,add(c,[a,.015,-.005]),Z,.004)
  }
}

function wringer(b:Bench){
  const {g,m,fine,n}=b
  g.box(pitch,[0,.028,-.054],[1.13,.056,.581],.019)
  cast(g,basalt,[0,.142,.342],front,1.384,.211,.711,fine,{ties:[4,1],batter:[.097,.023],lot:51})
  for(const s of sides){
    const x=s*.523
    // Sled forms the back and the carry handles as a continuous return.
    b.tube(japanned,[[x,.144,.18],[x,.58,.18],[x,.72,-.196],[x,1.613,-.196],
      [x,1.613,-.331],[x,.166,-.331]],.031,.061)
    g.box(lead,[x,.624,-.03],[.028,.519,.234],.011)
    g.loft(iron,[[.737,.063,.123,.027],[.862,.07,.152,.036],
      [1.127,.053,.111,.037,.014,.04],[1.196,.037,.068,.022,0,.04]],[x,0,.017],vertical)
    g.band(steel,[x,1.185,-.026],-.044,.034,.046,0,.003,n,vertical)
    g.band(bronze,[x,1.185,-.026],.027,.056,.035,0,.003,6,vertical)
    b.tube(black,[[x-.102,1.27,-.026],[x+.102,1.27,-.026]],.012,.034)
    g.pipe(steel,[x,1.274,-.026],[x,1.176,-.026],.016,8)
    if(fine){
      coil(b,[x,0,-.026],vertical,.0167,1.223,1.262,5,.0023)
      for(const z of [-.255,.194])socketHead(g,[x,.2475,z],Y,.013)
      for(const v of [.81,1.045])socketHead(g,[x+s*.063,v,.002],[s,0,0],.019)
    }
  }
  g.box(m.panel,[0,.493,-.045],[.972,.514,.564],.039)
  g.box(black,[0,.51,.238],[.899,.404,.05],.023)
  g.box(lead,[0,.507,.267],[.867,.379,.028],.017)
  jaw(b,[0,.564,.317],.632)
  tag(b,[0,.402,.281],.536,.087,'WET RETURNS',m.frame)
  for(const y of [.852,1.052]){
    const at:V=[0,y,.02]
    g.band(steel,at,-.613,.614,.041,0,.004,n,lateral)
    g.band(gum,at,-.458,.458,.099,0,.007,n*2,lateral)
    for(const s of sides){
      g.band(bronze,at,.459*s-.021,.459*s+.021,.076,0,.006,n,lateral)
      if(fine)for(let i=1;i<=7;i++)
        g.band(shade(gum,i%2?.892:1.113),at,i*.059*s-.003,i*.059*s+.003,.1,.096,.0005,n*2,lateral)
    }
  }
  g.box(nickel,[0,.918,.148],[.917,.026,.237],.006)
  hanging(b,[.032,.929,.263],.412,.492,.019,salt,1,1.072,.154)
  g.box(salt,[.032,.932,.118],[.411,.014,.288],.004)
  handwheel(b,[.623,.854,.02],lateral,.212,1.87,iron,false)
  g.box(lead,[0,1.42,-.21],[1.28,.046,.374],.01)
  g.box(oak,[0,1.451,-.21],[1.242,.027,.361],.006)
  rubbedTop(b,[0,1.4645,-.21],1.183,.309,12)
  for(let i=0;i<5;i++)
    roll(b,[(i-2)*.208,1.564,-.186],.101,.334,i===3?salt:flax,i)
  for(const s of sides)
    b.tube(iron,[[s*.594,1.432,-.323],[s*.594,1.711,-.323],[s*.594,1.696,-.061],[s*.594,1.429,-.061]],.012,.039)
  g.pipe(steel,[-.601,1.552,-.031],[.601,1.552,-.031],.009,8)
  if(fine){
    boltSet(g,[0,.51,.281],.771,.304,.011)
    for(const s of sides){
      weep(g,[s*.388,.665,.281],[.002,-.174,0],Z,.037,82)
      scuff(g,[s*.392,.244,.342],[s*.448,.162,.342],Z,.016,39)
    }
  }
}

function drum(b:Bench){
  const {g,m,n,fine}=b,c:V=[-.082,1.132,.101]
  g.loft(pitch,[[0,.579,.34,.034],[.071,.584,.346,.036]],[0,0,-.063],vertical)
  g.loft(m.inlay,[[.058,.625,.375,.059],[.169,.662,.395,.073],[.558,.603,.314,.039],
    [.684,.566,.299,.051]],[0,0,-.049],vertical)
  g.box(black,[.019,.355,.311],[1.106,.417,.133],.043)
  g.box(lead,[.025,.375,.375],[1.074,.372,.041],.019)
  jaw(b,[-.174,.422,.407],.564)
  louvre(b,[.335,.356,.398],.329,.272,9)
  tag(b,[-.179,.271,.3955],.481,.092,'QUARANTINE')
  g.box(iron,[.082,1.145,-.267],[1.072,1.122,.327],.066)
  g.turn(m.panel,c,[[-.417,0],[-.417,.471],[-.363,.532],[-.131,.559],[.113,.544],
    [.197,.491],[.197,.432],[.066,.419],[-.329,.416],[-.329,0]],3*n,front)
  g.band(black,c,-.321,.181,.423,.392,.012,n*3,front)
  g.band(japanned,c,-.347,-.305,.403,0,.006,n*3,front)
  g.band(nickel,c,.159,.239,.462,.399,.013,3*n,front)
  g.band(lead,c,.207,.265,.421,.39,.008,3*n,front)
  g.band(black,c,.226,.276,.407,.384,.007,3*n,front)
  for(let i=0;i<3;i++){
    const a=2.8+i*.762
    sector(g,iron,c,[[.163,.463],[.163,.499],[.203,.499],[.215,.463]],n,front,a,a+.622)
    if(fine)for(let j=0;j<6;j++){
      const p=a+.058+j*.098
      socketHead(g,add(c,[.474*Math.cos(p),.474*Math.sin(p),.214]),Z,.008)
    }
  }
  // The chamber door is lifted and parked under the stepped hood.
  for(const s of sides){
    const p=add(c,[.346*s,.364,0])
    g.band(lead,p,.052,.258,.058,0,.004,n,front)
    if(fine)socketHead(g,add(p,[0,0,.258]),Z,.024)
  }
  sector(g,m.inlay,c,[[.193,.499],[.207,.576],[.284,.572],[.304,.527],[.284,.499]],n*2,front,.657,2.55)
  sector(g,wick,c,[[.263,.481],[.269,.506],[.28,.506],[.282,.481]],n*2,front,.879,2.23)
  for(const y of [.945,1.134,1.329]){
    const at:V=[-.082,y,.014]
    g.box(steel,at,[.701,.021,.549],.005)
    g.box(lead,add(at,[0,0,.266]),[.69,.045,.035],.005)
    for(const s of sides){
      const p=add(at,[s*.166,.01,.038])
      linen(b,p,.253,.398,2,y>1.2?salt:flax,4*s+y,.074)
    }
  }
  g.box(lead,[.503,1.119,.024],[.257,1.191,.592],.043)
  milled(g,m.inlay,[.513,1.156,.332],.248,1.031,.097,.031,.009,fine?5:2)
  gauge(b,[.514,1.484,.393],.087,.708)
  vernier(b,[.521,1.141,.391],.068,.27)
  louvre(b,[.512,.81,.388],.148,.233,8)
  tag(b,[.512,1.304,.38],.173,.051,'STEAM')
  b.tube(iron,[[.497,1.628,-.088],[.497,1.817,-.088],[.09,1.817,-.088],[.09,1.53,-.088]],.044,.112)
  for(const x of [.09,.497]){
    g.band(lead,[x,1.699,-.088],-.044,.042,.081,0,.007,n,vertical)
    g.band(bronze,[x,1.699,-.088],.038,.065,.063,0,.002,6,vertical)
  }
  if(fine){
    boltSet(g,[.513,1.158,.3805],.176,.948,.009)
    for(let j=0;j<15;j++){
      const a=.53+.111*j
      socketHead(g,add(c,[.444*Math.cos(a),.444*Math.sin(a),.239]),Z,.009)
    }
    for(const s of sides)weep(g,[.513+s*.088,1.612,.3805],[.0013,-.21,0],Z,.028,32)
    strand(g,gum,bezier([.513,1.617,.354],[.682,1.822,.194],[.745,.78,-.071],[.604,.795,-.126],24),.017)
  }
}

// Mobile exchange trough. A pinched canvas sling sits between two wheel
// guards. Stays fold back against the rack for delivery through narrow locks.
function sling(b:Bench){
  const {g,m,n,fine}=b
  g.box(lead,[0,.203,-.022],[1.255,.088,.694],.017)
  g.box(m.inlay,[-.074,.267,-.023],[1.067,.051,.673],.018)
  // A folded brake shoe shares the floor datum used by fixed installations.
  g.box(pitch,[0,.021,-.059],[.214,.042,.221],.009)
  g.band(steel,[0,0,-.067],.022,.173,.031,0,.003,n,vertical)
  g.band(black,[0,0,-.067],.047,.138,.046,0,.004,n,vertical)
  for(const s of sides)for(const z of [-.281,.224]){
    const p:V=[.557*s,.112,z]
    g.band(gum,p,-.042,.042,.112,0,.013,n*2,lateral)
    g.band(nickel,p,-.049,.049,.074,0,.006,n,lateral)
    g.band(lead,p,-.068,.068,.032,0,.003,6,lateral)
    for(const a of sides){
      const x=.557*s+a*.052
      g.beam(black,[x,.109,z],[x,.196,z+.021],.013,.044,.003)
    }
    if(fine)socketHead(g,add(p,[.068*s,0,0]),[s,0,0],.016)
  }
  for(const s of sides){
    b.tube(iron,[[s*.562,.194,-.332],[s*.627,.873,-.332],[s*.623,.911,.317],[s*.561,.227,.312]],.023,.068)
    b.tube(lead,[[s*.479,.224,-.291],[s*.647,1.146,-.37],[s*.674,1.155,.003]],.018,.077)
    g.beam(m.frame,[s*.606,.307,.318],[-.61*s,.804,.332],.022,.028,.004)
    g.box(lead,[s*.593,.801,.315],[.098,.114,.076],.011)
    g.band(bronze,[.593*s,.812,.352],-.021,.022,.027,0,.004,n,front)
    if(fine)socketHead(g,[.593*s,.812,.374],Z,.013)
  }
  g.pipe(steel,[-.632,.887,.317],[.634,.887,.317],.024,n)
  g.pipe(steel,[-.635,.873,-.329],[.632,.873,-.329],.024,n)
  const rows=Array.from({length:fine?27:10},(_,i)=>{
    const t=i/(fine?26:9)
    const k=fine?31:14
    return Array.from({length:k+1},(_,j):V=>{
      const u=j/k-.5
      return [u*(1.183-.068*Math.sin(Math.PI*t)),
        .879-.584*Math.sin(Math.PI*t)**.76+.019*Math.sin(19.38*u+21*t)*Math.sin(Math.PI*t),
        -.331+.649*t+.018*Math.sin(27*u)*Math.sin(Math.PI*t)]
    })
  })
  skin(g,rows,(i,j)=>shade(sack,.917+.091*Math.sin(i*.31+j*3.73)),false,true)
  skin(g,rows.map(r=>r.map(p=>add(p,[0,-.008,0]))),shade(sack,.86))
  for(const s of sides){
    const edge=rows.map(v=>v[s<0?0:v.length-1])
    strand(g,indigo,edge,.013,n>>1)
    linen(b,[s*.26,.306,-.097],.453,.389,7,s===1?cotton:salt,23+s,.081)
    g.pipe(black,[.67*s,1.152,-.027],[.47*s,.896,.076],.012,8)
  }
  // Folded screen and spare towel rolls.
  g.pipe(japanned,[-.68,1.149,-.017],[.683,1.149,-.017],.027,n)
  g.pipe(iron,[-.671,1.143,-.347],[.675,1.143,-.347],.023,n)
  for(let i=0;i<4;i++)
    roll(b,[(i-1.5)*.226,.958,-.111],.105,.399,i===1?beet:flax,19+i)
  hanging(b,[.144,.888,.331],.395,.472,.031,indigo,29,.926,.049)
  g.box(lead,[-.319,.788,.35],[.429,.207,.038],.006)
  tag(b,[-.319,.789,.369],.401,.133,'DRY LOAN')
  if(fine){
    boltSet(g,[-.319,.788,.369],.386,.171,.009)
    for(let j=0;j<8;j++){
      const x=(j-3.5)*.155
      for(const z of [-.327,.317])
        g.band(shade(sack,1.147),[x,.879,z],-.025,.025,.038,0,.001,n,lateral)
    }
  }
}

export function linenBank(b:Bench){
  if(b.theme==='alpine')wringer(b)
  else if(b.theme==='ice')drum(b)
  else sling(b)
}
