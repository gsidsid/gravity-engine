import { type V, type Axes, type Coating, X, roll, add, mul, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, coal, steel } from './craft.ts'
import { aged, blueing, bolt, brass, buff, iron, nickel, noise, scuffs } from './fabrication.ts'
import { linen, mill, oxide, pewter, power, runoff, tar } from './salvage.ts'
import { alphabet } from './signs.ts'
import { cubic, skin, strand } from './tailor.ts'
import { vellum, leather } from './editions.ts'

const green=metal.enamel(0x334942), walnut=metal.grit(0x543925), ink=metal.grit(0x253733)
const red=metal.grit(0x913525), ochre=metal.grit(0x98784b), canvas=metal.grit(0x736045)
const blue=metal.enamel(0x28465a), china=metal.ceramic(0xa2aeac), orange=metal.enamel(0xb65a31)
type Plot=(u:number,v:number,d?:number)=>V

// A slope shared by the frame, original, and the working surface of the guide.
function desk([x,y,z]:V,angle:number){
  const axes=roll(-angle),[,,normal]=axes
  const p:Plot=(u,v,d=0)=>[x+u,y+v*axes[1][1]+d*normal[1],z+v*axes[1][2]+d*normal[2]]
  return {axes,p}
}

// A one-colour transfer. Return the strokes through the substrate. This
// keeps the index readable at grazing incidence, even on the rotary reader.
function print(b:Bench,p:Plot,axis:Axes,x:number,y:number,h:number,text:string,stock:Coating){
  if(!b.fine)return
  const k=h*.125
  for(let j=0;j<text.length;j++)for(const {rim} of alphabet[text[j]]??[]){
    const a=rim.map(([u,v])=>p(x+(7.1*j+u)*k,y+v*k,.00084))
    b.g.face(a,stock,axis[2])
    b.g.face([a[0],a[1],add(a[1],mul(axis[2],-.0012)),add(a[0],mul(axis[2],-.0012))],stock,axis[1])
  }
}

// Survey contours follow one coastline. The two transit corridors meet
// at the transfer point, with a chain of stamped one-way stops on either side.
function chart(b:Bench,p:Plot,axis:Axes,width:number,height:number,seed:number,night=false){
  const {g,m,fine}=b
  const grid=night?metal.grit(0x456566):aged(ochre,1.076)
  const body=night?metal.grit(0x88acaa):ink
  const at=(x:number,y:number,z=0)=>p(x*width,y*height,z)
  const stripe=(x:number,y:number,w:number,h:number,d:number,c:Coating)=>
    g.box(c,at(x,y,d*.422-.00005),[w*width,h*height,d*1.156+.0001],0,axis)
  const edge=night?m.signal:red
  if(fine){
    for(let j=-4;j<=4;j++){
      stripe(j*.1125,0,.003,.926,.00024,grid)
      stripe(0,j*.115,.918,.0026,.00031,grid)
    }
    for(let j=0;j<6;j++){
      const coast=Array.from({length:25},(_,i)=>{
        const u=(i/24-.5)*.866
        const v=-.287+j*.095+.117*Math.cos(u*9+j*.57+seed)+.029*Math.sin(u*32+seed)+.031*noise(213*i+seed)
        return at(u,v,.00034)
      })
      strand(b,aged(grid,.697+j*.079),coast,.00067,4)
    }
    for(let j=0;j<20;j++)stripe(-.416+.019*j,-.432,.012,j%5?.009:.02,.00052,body)
  }
  const route=seed>4?
    [[-.43,.226],[-.286,.226],[-.147,.087],[.03,.087],[.218,-.159],[.421,-.159]]:
    [[-.389,-.294],[-.302,-.181],[-.097,-.181],[.03,.087],[.206,.087],[.412,.291]]
  const spur=[[.29,-.36],[.03,.087],[-.139,.319],[-.412,.319]]
  for(const [nodes,paint] of [[spur,body],[route,edge]] as const){
    strand(b,paint,nodes.map(([x,y])=>at(x,y,.00088)),fine?.00186:.00244,6)
    for(const [x,y] of nodes){
      if(nodes===spur&&x===.03)continue
      const r=x===.03?.0081:.0054
      g.pipe(body,at(x,y,-.0007),at(x,y,.00236),r,fine?11:6)
      if(fine)g.pipe(night?edge:vellum,at(x,y,.00111),at(x,y,.00281),r*.54,8)
    }
  }
  print(b,p,axis,-.384*width,.385*height,.016,night?'N 42':'A7',body)
  print(b,p,axis,.132*width,-.37*height,.012,'206',body)
}

function openAtlas(b:Bench){
  const {g,fine,n,tube}=b
  const {p,axes}=desk([0,.055,.107],.467)
  // Folding cast legs, brass stay, overhanging walnut rail.
  for(const s of sides){
    const x=s*.209
    g.box(coal,[x,.009,.094],[.081,.018,.097],.005)
    g.box(coal,[x,.009,-.142],[.077,.018,.086],.005)
    const knee=p(x,.295,-.073)
    g.beam(green,[x,.012,-.142],knee,.036,.047,.005)
    g.beam(aged(green,.811),[x,.025,-.137],[x,.026,.101],.017,.026,.004)
    g.pipe(brass,[x-.031,knee[1],knee[2]],[x+.031,knee[1],knee[2]],.022,n)
    g.box(walnut,p(x,.173,-.051),[.048,.374,.039],.008,axes)
    g.box(aged(leather,.83),p(x,.013,-.017),[.084,.044,.101],.008,axes)
    if(fine)g.pipe(brass,[x,.147,-.117],p(x,.091,-.051),.005,n)
  }
  g.box(walnut,p(0,.182,-.037),[.566,.353,.027],.006,axes)
  g.box(green,p(0,-.014,.004),[.643,.042,.121],.008,axes)
  g.box(aged(walnut,1.17),p(0,.002,.059),[.626,.041,.024],.004,axes)
  for(const s of sides){
    const x=.146*s
    g.box(leather,p(x,.202,-.021),[.291,.389,.012],.003,axes)
    // The binding arches up at the gutter. Fore edges are trimmed flush,
    // with an exposed step where a different print run has been tipped in.
    const h=.362, base=.019,t=s===1?.031:.024
    const leaf:Plot=(u,v,d=0)=>p(x+u,v+.2,t+d)
    const paper=s===1?vellum:aged(vellum,.935)
    const layers=fine?7:2
    for(let j=0;j<layers;j++){
      const delta=(t+.016)/layers
      g.box(j===layers-1?paper:aged(buff,.82+.193*noise(j+s)),p(s*.151,.2,-.016+(j+.5)*delta),
        [.237+.003*noise(j),h-.0012*noise(j),delta],0,axes)
    }
    const prep=(u:number,v:number,d:number)=>p(s*(.004+.029*u),base+h*v,t-.009*(1-u)**3+.0034*Math.sin(Math.PI*u)+d)
    const rows=[0,1].map(v=>Array.from({length:8},(_,j)=>prep(s>0?j/7:1-j/7,v,0)))
    skin(b,paper,rows,false)
    for(const v of [0,1])for(let j=0;j<7;j++){
      const a=rows[v][j],q=rows[v][j+1]
      g.face([a,q,p(q[0],base+v*h,-.016),p(a[0],base+v*h,-.016)],linen,mul(axes[1],2*v-1))
    }
    if(s<0)chart(b,(u,v,d)=>leaf(u-.005,v,d),axes,.221,.334,1.2)
    else{
      const line=(u:number,v:number,w:number,h:number,c:Coating)=>g.box(c,leaf(u,v,.00017),[w,h,.00068],0,axes)
      line(.005,.146,.203,.038,green)
      print(b,leaf,axes,-.083,.146,.021,'RIDGE  07',vellum)
      for(let j=0;j<13;j++){
        const y=.111-.021*j
        line(-.078,y,.036,.0072,j%4?ochre:red)
        line(-.051+.052*noise(j*.314),y,.104*noise(j*.314),.003,ink)
        line(.086,y,.028,.004,j%3?ink:red)
        if(fine){
          line(.003,y-.008,.207,.0011,aged(linen,1.076))
          line(-.026,y-.004,.049,.0013,aged(ink,1.76))
        }
      }
      for(let j=0;j<4;j++){
        const y=.312-.044*j
        g.box(j===1?red:aged(ochre,.842+j*.124),p(.273,y,.01777-.004*j),[.046,.027,.003],.0005,axes)
      }
    }
    // Spring clips bear on the page without obscuring the route.
    const u=s*.246
    tube(brass,[p(u,.009,.062),p(u,.048,.062),p(u,.064,t+.005),p(u,.085,t+.004)],.0036,.008)
    g.box(aged(brass,.77),p(u,.078,t+.002),[.035,.015,.006],.002,axes)
    bolt(b,p(s*.283,.002,.071),.015,axes[2])
  }
  g.box(aged(leather,.62),p(0,.203,-.002),[.012,.388,.048],.002,axes)
  g.box(red,p(-.006,.198,.024),[.011,.412,.004],.001,axes)
  if(fine){
    scuffs(b,p(-.21,.01,.071),X,axes[2],.427,.005,81,linen,12)
    g.box(brass,p(-.006,.398,.024),[.014,.018,.006],.001,axes)
  }
}

function polarTable(b:Bench){
  const {g,m,n,fine}=b
  const {p,axes}=desk([0,.089,.135],.914)
  const c:V=[0,0,-.037]
  g.band(coal,c,0,.012,.143,0,.003,n*2,upright)
  g.turn(blueing,c,[[.009,.131],[.013,.154],[.026,.154],[.044,.13],[.044,.074],[.081,.067],[.087,.048]],n*2,upright)
  g.band(steel,c,.041,.058,.084,.051,.003,n*2,upright)
  g.box(blue,[0,.121,-.043],[.227,.139,.104],.022)
  g.pipe(pewter,[-.168,.163,-.061],[.168,.163,-.061],.038,n)
  g.box(blueing,p(0,.158,-.036),[.59,.371,.073],.019,axes)
  g.box(china,p(0,.16,-.014),[.629,.379,.041],.013,axes)
  g.box(coal,p(-.031,.164,.008),[.525,.341,.015],.005,axes)
  for(const s of sides){
    const u=-.031+.128*s
    g.box(aged(blue,.614),p(u,.164,.016),[.249,.321,.009],.003,axes)
    chart(b,(x,y,d=0)=>p(x+u,y+.164,d+.0205),axes,.246,.313,s===1?5.21:3.8,true)
  }
  for(const j of [.052,.147,.262])g.box(nickel,p(-.031,j,.019),[.014,.051,.011],.003,axes)
  g.box(blue,p(.267,.16,.009),[.072,.346,.029],.006,axes)
  g.box(m.glass,p(.267,.272,.023),[.049,.088,.008],.003,axes)
  print(b,(x,y,d=0)=>p(x,y,d+.027),axes,.253,.286,.019,'16',m.signal)
  for(let j=0;j<5;j++)g.box(j===2?m.glow:mill,p(.267,.081+j*.031,.025),[.043,.021,.011],.003,axes)
  g.band(coal,p(.267,.029,.023),0,.018,.025,0,.004,n,axesForDial(axes))
  g.band(nickel,p(.267,.029,.023),.016,.02,.019,0,.001,n,axesForDial(axes))
  // Cantilever inspection lamp follows the high edge, but clears both leaves.
  g.box(blue,[.211,.281,-.151],[.057,.245,.073],.013)
  g.turn(nickel,[.211,.386,-.146],[[-.04,0],[-.04,.033],[.039,.033],[.039,0]],n)
  g.box(blueing,[.212,.399,-.069],[.039,.038,.156],.008)
  g.box(china,[-.018,.401,.001],[.521,.051,.066],.014)
  g.box(blue,[-.021,.383,.001],[.491,.023,.058],.007)
  g.box(m.glow,[-.021,.372,.005],[.454,.011,.034],.003)
  b.w.lamp([-.021,.349,.004],0xffd9ab,.51,-.279)
  if(fine){
    strand(b,power,cubic([.212,.354,-.173],[.106,.316,-.21],[.142,.079,-.167],[.023,.096,-.087],15),.006,6)
    for(const s of sides){
      bolt(b,p(-.303,.154+.143*s,.0065),.012,axes[2])
      g.box(coal,p(.318,.159+s*.103,-.012),[.018,.109,.044],.006,axes)
    }
    for(let j=0;j<10;j++)g.box(blueing,[-.177+j*.031,.427,.002],[.008,.004,.039])
    scuffs(b,p(-.144,-.009,.0065),X,axes[2],.321,.007,47,pewter,11)
  }
}

function axesForDial(axis:Axes):Axes{return [axis[2],axis[0],axis[1]]}

function stripMap(b:Bench){
  const {g,fine,n,tube}=b
  const {p,axes}=desk([-.021,.086,.056],.154)
  // The weatherproof strip travels from an upper delivery drum to the
  // lower ratchet. Their radii differ by the length of paper already read.
  for(const s of sides){
    const x=-.021+.239*s
    g.box(tar,[x,.014,-.018],[.077,.028,.299],.008)
    g.box(oxide,[x,.039,-.015],[.071,.031,.311],.008)
    g.beam(aged(orange,.684),[x,.041,-.131],p(.239*s,.28,-.069),.029,.032,.004)
    g.box(aged(canvas,.674),p(.239*s,.154,-.038),[.044,.399,.092],.011,axes)
    for(const y of [.084,.225])bolt(b,p(s*.239,y,.008),.017,axes[2])
  }
  g.box(oxide,p(0,.157,-.015),[.471,.312,.018],.004,axes)
  g.box(canvas,p(0,.157,-.005),[.421,.307,.009],0,axes)
  g.box(aged(buff,.932),p(0,.161,-.0007),[.395,.318,.003],0,axes)
  chart(b,(u,v,d=0)=>p(u-.055,v+.161,d+.0008),axes,.252,.291,6.34)
  g.box(aged(ochre,.676),p(.087,.157,.001),[.004,.281,.001],0,axes)
  for(let j=0;j<14;j++){
    const w=.038+.041*noise(j+.345)
    g.box(j%4?ink:red,p(.099+w*.5,.025+j*.019,.0011),[w,.004,.001],0,axes)
  }
  print(b,(x,y,d=0)=>p(x,y,d+.0008),axes,.101,.286,.019,'KM 3',ink)
  for(const s of sides){
    const upper=s>0,r=upper?.047:.039,y=upper?.324:-.007
    const c=p(0,y,-r+.003)
    g.pipe(blueing,add(c,[-.29,0,0]),add(c,[.301,0,0]),.018,n)
    g.band(aged(buff,upper?.888:.817),c,-.197,.197,r,.016,.001,n*2)
    for(const t of sides){
      g.band(aged(orange,.67),c,t*.207-.009,t*.207+.009,r+.011,.014,.003,n*2)
      g.band(pewter,c,t*.263-.016,t*.263+.016,r+.005,.016,.004,n)
      g.band(aged(brass,.718),c,t*.283-.01,t*.283+.01,.023,.013,.002,10)
    }
    if(fine){
      for(let j=0;j<10;j++){
        const a=j*tau/10
        g.box(iron,add(c,[.275,(r+.002)*Math.cos(a),(r+.002)*Math.sin(a)]),[.012,.013,.008],.001,roll(a))
      }
    }
    if(!upper){
      const end=add(c,[.302,.065,.054])
      g.beam(aged(iron,.848),add(c,[.298,0,0]),end,.026,.019,.003)
      g.pipe(walnut,end,add(end,[.055,0,0]),.013,n)
    }
  }
  // A sliding hairline sits just above the document.
  g.pipe(brass,p(-.255,.122,.017),p(.255,.122,.017),.0035,n)
  for(const s of sides)g.box(iron,p(s*.238,.122,.011),[.043,.038,.024],.006,axes)
  tube(power,[p(.253,.206,-.053),p(.306,.206,-.053),p(.306,.306,-.053),p(.251,.306,-.053)],.009,.022)
  g.box(aged(oxide,.751),p(0,.156,-.069),[.477,.192,.031],.007,axes)
  if(fine)for(const s of sides){
    runoff(b,p(.239*s,.261,.008),axes[2],.024,.079,oxide,41+s,7,mul(axes[1],-1))
    for(let j=0;j<4;j++)g.box(aged(orange,.67),p(.175*s,.181+j*.017,-.086),[.05,.009,.01],.002,axes)
  }
}

export function readerStand(b:Bench){
  if(b.theme==='alpine')openAtlas(b)
  else if(b.theme==='ice')polarTable(b)
  else stripMap(b)
}
