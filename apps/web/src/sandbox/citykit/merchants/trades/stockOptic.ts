import { aluminium, cream, marine, oxideRed, safety } from './watchTask'
import { metal } from '../../../port/metalwork'
import { type Rig, ahead, bronze, ebony, edge, flax, glass, gun, jade, milk, nickel,
  oil, pair, pearl, putty, seal, steel, up, zinc } from './kit'

const blue=metal.enamel(0x243954),white=metal.grit(0xd3caaa),oxide=metal.enamel(0xac5232)
const amethyst=metal.glass(0x445263),silk=metal.cord(0x6e3431)

// An inspection beam spans an etched offset circle and a rectangular
// transfer flat. The worm and vernier slide along parallel nickel ways.
function comparator(b:Rig,x:number){
  const {box,rod,t,at,fine,ice,plate}=b
  const a=x-.258,c=x+.342
  const n=fine?25:14
  for(const s of pair){
    const v=x+s*.526
    box(gun,v,1.068,.423,.148,.108,.337)
    rod(nickel,[x-.601,1.086,.427+s*.109],[x+.604,1.086,.427+s*.109],.028,n>>1)
    box(ice?jade:blue,x+s*.298,1.131,.428,.249,.106,.317,.013)
  }
  rod(steel,[a,1.141,.422],[a,1.42,.422],.049,10)
  box(gun,a,1.252,.438,.112,.096,.163)
  rod(bronze,[a,1.259,.512],[a,1.259,.588],.042,11)
  const z=.432,y=1.541
  t.band(ice?steel:bronze,at(a,y,z),-.064,.053,.232,.186,.008,n,ahead)
  t.band(gun,at(a,y,z),.039,.082,.198,.151,0,n,ahead)
  rod(amethyst,[a,y,z+.026],[a,y,z+.066],.163,n,.152)
  // The objective sits on dovetail ways above the vernier. Detents
  // are split between two sides so the glass can be changed in situ.
  rod(aluminium,[x-.376,1.109,.577],[x+.389,1.109,.577],.024,9)
  rod(steel,[a-.178,1.542,.427],[a-.253,1.542,.427],.033,10)
  rod(oxide,[a-.278,1.542,.427],[a-.224,1.542,.427],.049,9)
  rod(steel,[a+.178,1.542,.427],[a+.275,1.542,.427],.037,11)
  box(cream,a,1.151,.604,.253,.056,.031)
  box(marine,a-.032,1.156,.623,.149,.014,.014)
  if(fine){
    t.band(edge,at(a,y,z),.069,.088,.166,.159,0,26,ahead)
    for(let j=0;j<11;j++){
      const angle=j*.231+.332
      const u=a+.181*Math.cos(angle),v=y+.181*Math.sin(angle)
      rod(white,[u,v,z+.079],[u,v,z+.085],j%5===0?.007:.003,6)
    }
    for(const s of pair)box(white,a+s*.071,y,.497,.093,.006,.009)
    box(white,a,y,.501,.006,.237,.011)
    t.band(cream,at(a,y,.498),-.002,.009,.055,.049,0,20,ahead)
    for(let j=0;j<8;j++)box(steel,a-.097+j*.026,1.128,.619,.007,.014,.009)
  }
  plate(gun,c,1.395,.432,.314,.548,.232,.031)
  plate(putty,c,1.436,.539,.247,.378,.052,.018)
  plate(steel,c,1.46,.568,.153,.188,.042,.026)
  box(glass,c,1.452,.593,.041,.149,.024)
  box(pearl,c,1.456,.604,.014,.126,.009)
  box(oxideRed,c+.031,1.433,.603,.039,.014,.01)
  box(blue,c,1.598,.574,.162,.044,.037)
  box(cream,c+.031,1.594,.592,.044,.013,.012)
  if(fine)for(let j=-3;j<=3;j++)box(cream,c-.045,1.45+j*.018,.59,
    j%3?.018:.037,.007,.011)
  rod(ice?nickel:bronze,[c,1.617,.411],[c,1.712,.411],.063,12)
  rod(nickel,[c+.119,1.339,.415],[c+.206,1.339,.415],.033,11)
  rod(gun,[c+.179,1.339,.415],[c+.241,1.339,.415],.069,13)
  if(fine){
    box(oxide,c,1.297,.57,.102,.017,.022)
    for(const s of pair){
      b.bolt(c+s*.091,1.583,.565,.011)
      b.bolt(c+s*.091,1.303,.565,.011)
      rod(bronze,[c+s*.055,1.223,.539],[c+s*.055,1.223,.582],.034,9)
    }
  }
}

// A spring regulator in an open travel case faces out. The second
// position carries the separate movement, crown and tapped work plate.
function movement(b:Rig,x:number){
  const {t,at,rod,box,fine}=b
  const a=x-.297
  box(ebony,a,1.09,.42,.463,.154,.358,.021)
  box(silk,a,1.319,.284,.459,.509,.07,.029)
  t.band(bronze,at(a,1.342,.333),-.04,.029,.161,.131,.005,fine?25:13,ahead)
  rod(white,[a,1.342,.31],[a,1.342,.352],.141,17)
  if(fine)for(let i=0;i<12;i++){
    const u=i*Math.PI/6
    rod(ebony,[a+.112*Math.cos(u),1.342+.112*Math.sin(u),.349],
      [a+.112*Math.cos(u),1.342+.112*Math.sin(u),.357],i%3?.005:.009,6)
  }
  t.beam(gun,at(a-.066,1.399,.358),at(a+.018,1.33,.358),.012,.012)
  t.beam(blue,at(a,1.342,.36),at(a+.071,1.422,.36),.009,.009)
  rod(bronze,[a,1.342,.348],[a,1.342,.379],.014,7)
  for(const s of pair){
    const v=a+s*.147
    box(aluminium,v,1.163,.308,.074,.061,.057)
    rod(bronze,[v-.051,1.161,.341],[v+.049,1.161,.341],.016,9)
    b.bolt(v,1.536,.319,.009)
  }
  box(steel,a,1.101,.599,.101,.087,.018)
  box(bronze,a,1.094,.607,.077,.021,.018)
  const v=x+.304
  box(flax,v,1.057,.444,.388,.071,.314)
  const center=at(v,1.112,.427)
  t.band(gun,center,-.032,.044,.131,.109,0,16,up)
  rod(steel,[v,1.085,.427],[v,1.139,.427],.117,15)
  t.band(bronze,at(v+.043,1.13,.461),-.013,.028,.051,.022,0,12,up)
  rod(steel,[v-.041,1.119,.408],[v-.041,1.17,.408],.025,10)
}

function cellTray(b:Rig,x:number){
  const {box,rod,fine,plate}=b
  plate(blue,x-.19,1.234,.427,.714,.446,.328,.036)
  box(zinc,x-.215,1.271,.58,.571,.287,.065)
  box(gun,x-.251,1.296,.614,.372,.166,.031)
  for(const s of pair){
    const a=x-.143+.177*s
    rod(s<0?oxide:seal,[a,1.404,.438],[a,1.487,.438],.044,10)
    if(fine)rod(nickel,[a,1.455,.438],[a,1.502,.438],.026,7)
  }
  box(pearl,x-.298,1.325,.627,.167,.022,.018)
  // A removable service battery held by two locking ears.
  box(safety,x+.345,1.19,.43,.248,.339,.261,.019)
  box(steel,x+.344,1.211,.565,.227,.158,.031)
  for(const s of pair){
    box(cream,x+.344+s*.079,1.214,.586,.029,.104,.027)
    b.bolt(x+.344+s*.079,1.218,.6,.009)
  }
  box(marine,x+.345,1.225,.585,.089,.088,.016)
  if(fine){
    rod(nickel,[x+.345,1.221,.59],[x+.345,1.221,.613],.023,6)
    for(let j=0;j<5;j++)box(cream,x-.405+.029*j,1.265,.629,.011,.025+.008*j,.017)
  }
  for(const u of [x-.113,x+.002])rod(oxide,[u,1.194,.598],[u,1.194,.633],.031,9)
  rod(gun,[x+.345,1.331,.43],[x+.345,1.409,.43],.071,12)
  rod(steel,[x+.345,1.376,.43],[x+.345,1.452,.43],.04,9)
}

export function benchKit(b:Rig,x:number,lab:boolean,cell:boolean){
  const {box,ice,fine}=b
  box(oil,x,.979,.412,1.319,.104,.426)
  if(lab)comparator(b,x)
  else if(cell)cellTray(b,x)
  else movement(b,x)
  // Personal task light on a cantilever that clears the optical chart.
  const a=x+(lab?.583:-.588)
  box(steel,a,1.477,.306,.045,1.034,.047)
  box(gun,a,1.987,.419,.081,.079,.283)
  box(ice?zinc:bronze,x,2.007,.542,1.297,.061,.164,.009)
  box(ice?milk:pearl,x,1.972,.543,1.166,.031,.083)
  if(fine)box(seal,x,1.009,.634,.541,.046,.034)
}
