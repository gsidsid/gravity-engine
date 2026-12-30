import { X, Y, Z } from '../../vessel/geometry'
import { type Shop, bronze, chrome, dial, ember, frame, gasket, hands, iron, paper, pilot,
  red, safety, slate, white, zinc } from './servicesKit.ts'
import { stamp } from './servicesStamp.ts'

// Distant fittings retain the positions of the complete machinery.
// Rolled edges, straps and gauges remain separate from the host skin.
// Tiny type is reserved for the close assembly.
export function weirOutline(a:Shop){
  const {t,box}=a
  for(const x of [.082,1.126])
    t.turn(iron,[x,2.122,-.147],[[-.042,.244],[.042,.244]],9,[X,Y,Z])
  t.pipe(frame,[1.311,2.281,-.147],[1.311,2.463,-.147],.084,6)
  t.pipe(bronze,[.372,2.131,.057],[.372,2.131,.371],.045,5)
  t.pipe(bronze,[.372,1.841,.349],[.372,2.129,.349],.044,5)
  for(const s of hands)box(iron,.617,1.05+s*.459,.699,1.757,.033,.039)
  box(slate,-.752,1.222,.686,.278,.402,.041)
  const meter=stamp(a,-.752,1.222,.7065)
  meter.tab(.003,.054,.211,.148,.017,dial)
  for(let j=0;j<3;j++)meter.tab(-.069+j*.071,-.12,.039,.04,.019,j?iron:safety)
  const door=stamp(a,0,0,.672)
  door.tab(-1.122,1.531,.523,.091,.015,safety)
  door.tab(-.645,1.758,.325,.129,.015,zinc)
  door.lip(-.697,.924,.239,.046,.074,iron)
}

export function wharfOutline(a:Shop){
  const {box}=a
  const gate=stamp(a,0,0,.6165)
  for(let i=0;i<2;i++)for(let j=0;j<5;j++){
    const x=.659+(i-.5)*.797,y=1.135+(j-2)*.3606
    gate.tab(x-.112,y+.039,.158,.099,.017,paper)
    gate.lip(x+.207,y,.232,.148,.043,frame)
    gate.tab(x-.307,y-.007,.055,.232,.016,bronze)
    gate.tab(x-.013,y-.107,.516,.031,.029,zinc)
  }
  box(frame,-.554,1.404,.4075,.33,.418,.207)
  const pad=stamp(a,-.554,1.404,.511)
  pad.lip(0,.067,.251,.168,.022,dial)
  pad.tab(0,-.086,.181,.027,.021,pilot)
  box(iron,0,2.306,.82,3.285,.058,.082)
  box(white,-.869,1.958,.138,.823,.103,.147)
  const sign=stamp(a,0,0,.8075)
  sign.tab(-.073,2.132,.402,.128,.019,paper)
  const roof=stamp(a,0,0,.7605)
  roof.tab(.839,2.126,1.253,.071,.033,bronze)
  const hatch=stamp(a,-.847,.642,.4085)
  hatch.lip(0,.26,.364,.048,.074,iron)
  hatch.tab(.181,-.178,.32,.127,.017,paper)
  const cheek=stamp(a,1.5165,1.111,-.048,'right')
  for(let i=0;i<3;i++)cheek.tab(0,-.54-.092*i,.813,.052,.048,iron)
  for(const s of hands)cheek.tab(s*.416,0,.036,1.574,.033,zinc)
  box(iron,-1.497,.206,.597,.197,.132,.213)
}

export function cartOutline(a:Shop){
  const {box}=a
  for(const s of hands){
    const x=s*.79
    const front=stamp(a,x,0,.558)
    const lip=stamp(a,x,0,.6345)
    const access=stamp(a,x,0,.594)
    box(slate,x,.63,.5495,.941,.417,.089)
    access.lip(0,.738,.396,.05,.07,zinc)
    access.tab(-.218,.602,.254,.128,.018,paper)
    box(bronze,x,1.047,.6,.868,.103,.039)
    lip.lip(0,1.245,1.02,.049,.11,zinc)
    for(const d of hands){
      front.lip(d*.573,.64,.079,.506,.046,zinc,iron,true)
      lip.tab(d*.565,1.477,.044,.332,.045,iron)
    }
    box(iron,x,.123,.618,1.344,.049,.202)
    for(let i=-2;i<=2;i++)stamp(a,x,0,.719).tab(.23*i,.125,.086,.038,.012,zinc)
  }
  box(iron,0,1.033,.501,.108,1.399,.313)
  box(bronze,0,1.063,.648,.073,.801,.044)
  box(iron,0,1.764,.708,3.361,.043,.048)
}

export function rectifierOutline(a:Shop){
  const {t,box}=a
  for(const s of hands){
    const x=.742+s*.147
    t.pipe(slate,[x,.455,.614],[x,2.417,.614],.101,8)
    const m=s<0?frame:red
    for(const y of [.605,1.967,2.216])
      t.turn(m,[x,y,.614],[[-.051,.122],[.051,.122]],8,[Y,Z,X])
    box(frame,x,.439,.544,.261,.238,.343)
    box(iron,x,1.569,.705,.124,.557,.073)
    stamp(a,x,1.569,.7415).tab(0,.004,.074,.479,.017,s>0?red:zinc)
  }
  box(zinc,.756,1.243,.681,.619,.078,.144)
  box(frame,-.198,1.537,.604,.398,.528,.077)
  const meter=stamp(a,-.198,1.537,.6425)
  meter.tab(0,.071,.322,.198,.027,dial)
  for(let i=-1;i<=1;i++)meter.tab(i*.093,-.156,.059,.074,.026,i?iron:safety)
  const door=stamp(a,-.392,1.432,.595)
  door.tab(.29,.658,.411,.128,.016,paper)
  door.tab(-.262,.358,.461,.078,.016,safety)
  door.lip(.015,-.396,1.223,.06,.124,slate)
  door.lip(.015,-.829,1.226,.057,.113,iron)
  door.lip(.025,.857,1.294,.054,.081,iron)
}

export function rollerOutline(a:Shop){
  const {box}=a
  const reader=stamp(a,-.659,1.389,.697)
  reader.lip(-.004,.167,.349,.214,.032,dial)
  for(let j=0;j<3;j++)for(let i=0;i<3;i++)
    reader.tab(-.011+.082*(i-1),-.249+.079*j,.067,.054,.021,i===2&&j===0?safety:chrome)
  box(frame,-.673,.789,.652,.435,.129,.078)
  box(zinc,.338,1.501,.616,.523,.044,.074)
  box(ember,.327,2.003,.673,.891,.024,.094)
  box(zinc,.341,.795,.636,1.239,.422,.104)
  const drawer=stamp(a,.341,.795,.688)
  drawer.lip(.002,.066,.394,.054,.094,iron)
  drawer.tab(.004,-.069,.258,.068,.022,paper)
  box(iron,.338,1.437,.554,1.087,.058,.268)
  for(const s of hands){
    const x=.338+s*.502
    box(iron,x,1.243,.573,.089,.308,.421)
    const cheek=stamp(a,x,1.243,.7835)
    cheek.tab(0,.018,.046,.223,.021,red)
    box(slate,.338+s*.566,1.536,.666,.055,.906,.107)
  }
  const rim=stamp(a,0,0,.772)
  rim.lip(-.024,2.591,1.952,.094,.042,slate)
  stamp(a,.316,2.245,.716).tab(.32,.009,.392,.128,.018,zinc)
  stamp(a,0,0,.644).lip(.173,.392,.803,.12,.042,iron)
}

export function pulperOutline(a:Shop){
  const x=-.319
  for(const y of [.589,1.847])
    a.t.turn(zinc,[x,y,-.099],[[-.051,.67],[-.051,.738],[.051,.738]],8,[Y,Z,X])
  const motor=stamp(a,.729,1.167,.395)
  motor.tab(0,0,.419,.129,.021,paper)
  motor.lip(0,-.687,.511,.054,.104,iron)
  a.box(pilot,.729,1.447,.483,.097,.098,.074)
  const drum=stamp(a,x,0,.682)
  drum.tab(0,1.401,.432,.071,.017,paper)
  drum.lip(0,.904,.677,.051,.035,red)
}

export function rotorOutline(a:Shop){
  // Shallow ribs rise out of the motor casting and follow its curvature.
  const {t,box}=a
  const point=(x:number,i:number,r:number):[number,number,number]=>{
    const q=.48+.571*i
    return [x,1.069+r*Math.cos(q),-.09+r*Math.sin(q)]
  }
  for(let i=0;i<5;i++){
    const x=.038+i*.234
    for(let j=0;j<4;j++)for(const s of hands)
      t.face([point(x,j,.617),point(x,j+1,.617),point(x+s*.037,j+1,.538),
        point(x+s*.037,j,.538)],s>0?bronze:iron,[s,0,0])
  }
  box(gasket,.459,1.101,.524,1.141,.254,.103)
  stamp(a,.466,1.105,.5755).tab(0,0,1.066,.099,.025,zinc)
  box(iron,.469,.304,.542,1.879,.108,.209)
  const door=stamp(a,-1.064,1.103,.571)
  door.lip(.188,.047,.229,.269,.063,frame)
  door.tab(.217,.482,.327,.128,.029,paper)
  door.tab(.083,.283,.422,.083,.017,safety)
  door.lip(.175,-.177,.228,.034,.091,zinc)
}

export function dispatchOutline(a:Shop){
  for(const s of hands){
    const x=s*.974
    const flap=stamp(a,x,1.381,.5355)
    flap.lip(0,-.038,.579,.167,.031,frame)
    flap.tab(0,.126,.354,.038,.013,s>0?pilot:ember)
    for(const q of hands)
      flap.lip(q*.326,-.028,.058,.53,.056,bronze,iron,true)
    stamp(a,x,1.641,.605).tab(0,0,.373,.101,.022,iron)
    a.box(frame,x,.795,.75,.808,.303,.078)
    const drawer=stamp(a,x,.795,.789)
    drawer.lip(0,.053,.409,.039,.077,zinc)
    drawer.tab(0,-.067,.257,.056,.019,s<0?safety:paper)
    const roll=stamp(a,x,1.032,.756)
    roll.lip(0,.014,.803,.051,.032,iron)
  }
  const pay=stamp(a,0,0,.572)
  pay.tab(0,.877,.409,.128,.013,frame)
  pay.lip(0,1.607,.363,.077,.028,iron)
  const keep=stamp(a,0,0,.6195)
  for(const k of [-1,0,1])keep.tab(.131*k,1.093,.083,.067,.022,k?paper:red)
}

export function balerOutline(a:Shop){
  const {box}=a
  for(const s of hands){
    const x=-.386+s*.618,u=-.397+s*1.103
    box(zinc,u,1.113,.661,.112,1.118,.104)
    stamp(a,x,2.569,.4375).lip(0,0,.282,.109,.046,bronze)
  }
  const hopper=stamp(a,0,0,.59)
  const pan=stamp(a,0,0,.7615)
  for(let i=0;i<7;i++){
    const x=-1.139+i*.246
    hopper.lip(x,.788,.113,.557,.097,iron,frame,true)
    pan.tab(x,1.199,.17,.068,.026,iron)
  }
  box(iron,-.414,1.512,.532,1.881,.084,.297)
  box(safety,-.398,1.478,.668,1.743,.063,.072)
  box(iron,1.245,1.61,-.285,.527,.39,.637)
  box(iron,1.235,1.109,.676,.416,.102,.069)
  const gate=stamp(a,-.393,1.725,.7165)
  gate.tab(.437,.013,.605,.092,.014,safety)
  stamp(a,1.244,1.027,.674).tab(0,-.345,.341,.128,.017,paper)
}
