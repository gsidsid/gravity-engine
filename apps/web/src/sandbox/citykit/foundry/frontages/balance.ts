import {add,Y,Z,tau,type V} from '../../../vessel/geometry'
import {front,lateral,vertical,sides,socketHead,steel,shade} from '../form.ts'
import {scuff} from '../wear.ts'
import {gum,black,bronze,iron,vernier,sector,boltSet,gland,type Bench} from '../kiosk/fixtures.ts'
import {lead,nickel,oak,pitch,bone,tag,coil,rubbedTop} from './hardware.ts'
import {brass,green,worn,silver,felt,paper,carbon,chain,gear,weightMeter,mass,ingot} from './assay.ts'

function pan(b:Bench,p:V,r:number,raised:boolean){
  const {g,n,fine}=b
  g.turn(bronze,p,[[0,0],[0,r*.626],[r*.121,r*.922],[r*.251,r],
    [r*.285,r*.977],[r*.167,r*.869],[r*.076,r*.52],[r*.076,0]],n*2,vertical)
  if(!raised)return
  for(let k=0;k<3;k++){
    const t=k*tau/3
    const a=add(p,[r*.936*Math.sin(t),r*.207,r*.936*Math.cos(t)]),e=add(p,[0,.263,0])
    g.pipe(nickel,a,e,.003,6)
    if(fine)g.band(black,a,-.007,.009,.009,0,.002,8,vertical)
  }
  g.band(black,p,.241,.278,.017,0,.002,n,vertical)
}

// Equal-arm assay. A knife edge holds the beam above a removable steel
// pillar. Reference masses sit low on the right, returns on the left.
function beam(b:Bench){
  const {g,m,n,fine}=b
  g.box(gum,[0,.018,-.012],[.666,.036,.376],.009)
  g.box(lead,[0,.051,-.013],[.718,.051,.446],.013)
  g.box(oak,[0,.088,-.011],[.672,.039,.421],.008)
  rubbedTop(b,[0,.1075,-.011],.641,.389,16)
  const c:V=[0,.107,-.056]
  g.turn(m.frame,c,[[0,0],[0,.089],[.032,.097],[.067,.061],[.084,.041],
    [.387,.032],[.44,.052],[.517,.048],[.537,.022],[.537,0]],n*2,vertical)
  for(const y of [.082,.359,.431])
    g.band(brass,c,y-.012,y+.016,y===.431?.054:.043,0,.003,n,vertical)
  const axis:V=[0,.557,-.013]
  g.loft(iron,[[-.279,.029,.031,.009],[-.184,.021,.018,.004],[0,.033,.022,.005],
    [.183,.021,.018,.004],[.279,.029,.031,.009]],axis)
  g.band(bronze,axis,-.067,.044,.049,0,.004,n*2,front)
  g.band(black,axis,.027,.054,.027,0,.004,n,front)
  sector(g,bone,axis,[[.012,.132],[.012,.174],[.024,.174],[.024,.132]],n*2,front,-2.364,-.765)
  for(const s of sides){
    const x=.241*s
    const p:V=[x,.227,-.019]
    g.band(nickel,axis,.231*s-.01,.231*s+.01,.041,0,.003,n,lateral)
    g.pipe(lead,[x,.553,-.018],[x,.486,-.018],.006,8)
    pan(b,p,.108,true)
    if(s>0)mass(b,[x,.235,-.019],.039,.085)
    else ingot(b,[x,.235,-.018],silver,.106)
    g.pipe(lead,[0,.524,-.008],[s*.085,.431,.005],.005,7)
    if(fine)socketHead(g,[x,.557,.018],Z,.01)
  }
  // Captive end weights trim the arm to the knife edge. Ribbed sleeves
  // sit against the brass shoulder and protect the adjuster from impact.
  for(const s of sides){
    const u=s*.314
    g.band(nickel,axis,u-.038,u+.04,.012,0,.002,n,lateral)
    g.band(black,axis,u-.012,u+.014,.023,0,.003,n,lateral)
    if(fine){
      coil(b,axis,lateral,.012,u-.034,u-.014,5,.0016)
      for(let j=0;j<3;j++)g.band(bronze,axis,u-.006+j*.006,u-.003+j*.006,.0237,.022,.0004,n,lateral)
      socketHead(g,[s*.279,.558,-.013],[s,0,0],.009)
    }
  }
  g.band(lead,axis,.042,.068,.028,0,.002,n,front)
  g.band(nickel,axis,.063,.074,.019,0,.002,6,front)
  g.band(black,axis,.067,.077,.013,0,.002,n,front)
  for(let i=0;i<=20;i++){
    const a=-2.296+i*.073
    const q=(r:number)=>add(axis,[r*Math.cos(a),r*Math.sin(a),.024])
    g.pipe(black,q(i%5===0?.143:.158),q(.171),.0018,5)
  }
  g.pipe(brass,[0,.553,.036],[.015,.393,.013],.006,n,.002)
  for(let i=0;i<4;i++)mass(b,[-.143+i*.091,.1075,.133],.033-.003*i,.076-.011*i)
  tag(b,[0,.051,.2105],.284,.044,'MASS  1')
  if(fine){
    for(const s of sides)socketHead(g,[s*.299,.1075,.159],Y,.006)
    scuff(g,[-.219,.1075,.073],[.262,.1075,.091],Y,.009,19,felt)
  }
}

// Warm dry scale with a retractable suspension for a displacement reading.
// Desiccant and reference cylinders sit behind the heated balance well.
function enclosure(b:Bench){
  const {g,n,m,fine}=b,c:V=[-.114,0,-.069]
  g.box(pitch,[.017,.023,-.02],[.604,.046,.323],.011)
  g.loft(m.frame,[[.041,.344,.205,.031],[.076,.374,.228,.053],
    [.193,.358,.197,.031]],[0,0,.008],vertical)
  g.box(iron,[0,.207,-.006],[.693,.044,.368],.012)
  weightMeter(b,[-.049,.122,.224],.36,187)
  vernier(b,[.254,.126,.217],.059,.526)
  g.band(black,c,.229,.289,.151,0,.008,n*2,vertical)
  g.band(nickel,c,.269,.308,.161,0,.004,n*2,vertical)
  g.band(lead,c,.293,.319,.127,0,.002,n*2,vertical)
  g.band(gum,c,.315,.323,.099,0,.002,n*2,vertical)
  ingot(b,[-.114,.323,-.052],worn,.163)
  for(const s of sides){
    const x=c[0]+s*.181
    g.band(iron,[x,0,-.074],.221,.587,.027,0,.005,n,vertical)
    g.band(steel,[x,0,-.074],.279,.493,.029,0,.003,n,vertical)
    g.band(black,[x,0,-.074],.404,.461,.042,0,.003,n,vertical)
    if(fine)coil(b,[x,0,-.074],vertical,.029,.281,.416,9,.0036)
  }
  g.box(m.panel,[-.116,.591,-.057],[.461,.128,.327],.027)
  g.band(lead,c,.52,.571,.082,0,.003,n*2,vertical)
  g.band(nickel,c,.414,.544,.036,0,.003,n,vertical)
  g.band(gum,c,.401,.439,.068,0,.003,n,vertical)
  g.band(m.inlay,c,.643,.696,.118,0,.006,n*2,vertical)
  g.band(lead,c,.687,.726,.065,0,.004,n,vertical)
  g.box(m.inlay,[.201,.396,-.11],[.239,.349,.205],.022)
  g.box(lead,[.204,.566,-.103],[.267,.054,.23],.011)
  tag(b,[.206,.428,-.0075],.178,.071,'DRY')
  for(let i=0;i<2;i++)mass(b,[.158+i*.104,.229,.101],.039,.112,silver)
  for(let j=0;j<6;j++){
    const a=-.281+.061*j
    g.box(lead,[a,.66,-.073],[.023,.021,.158],.003)
  }
  gland(b,[.239,.588,-.083],Y,.017)
  g.box(iron,[.197,.377,-.225],[.193,.226,.034],.007)
  g.box(black,[.321,.382,-.136],[.043,.217,.111],.011)
  for(let j=0;j<5;j++)g.box(lead,[.339,.298+.041*j,-.139],[.026,.017,.079],.004)
  b.tube(gum,[[.238,.567,-.083],[.231,.727,-.073],[-.088,.72,-.074]],.016,.044)
  if(fine){
    boltSet(g,[.201,.397,-.0075],.191,.284,.007)
    for(let i=0;i<9;i++)g.box(lead,[-.251+.033*i,.589,.108],[.019,.046,.009],.001)
  }
}

// Desert steelyard. A sliding poise runs along the long arm, while four
// short, interlinked chains hold the parts tray under the short arm.
function poise(b:Bench){
  const {g,n,m,fine}=b
  g.box(gum,[-.015,.012,.014],[.581,.024,.316],.008)
  g.loft(carbon,[[.021,.328,.182,.041],[.079,.356,.213,.033],[.103,.348,.194,.044]],[0,0,.014],vertical)
  for(const z of [-.121,.139]){
    const q:V=[-.116,.524,.012]
    g.beam(m.inlay,[-.152,.057,z],q,.042,.063,.008)
    g.beam(lead,[.183,.058,z],[-.108,.467,.012],.026,.024,.005)
  }
  g.band(black,[-.117,.509,.003],-.09,.077,.058,0,.006,n,front)
  g.box(brass,[.042,.523,.007],[.657,.037,.031],.004)
  g.box(green,[.18,.525,.011],[.086,.093,.083],.006)
  g.band(iron,[.176,0,.011],.408,.498,.03,0,.004,n,vertical)
  g.turn(worn,[.175,.399,.012],[[-.026,0],[-.026,.037],[-.016,.051],[.048,.047],[.062,.039],[.062,0]],n,vertical)
  g.box(lead,[-.263,.487,.011],[.09,.083,.043],.007)
  const p:V=[-.248,.176,.016]
  g.box(iron,p,[.228,.024,.221],.004)
  g.box(black,add(p,[0,.016,0]),[.204,.016,.19],.002)
  for(const s of sides)for(const z of sides)
    chain(b,add(p,[s*.102,.009,z*.096]),[-.259+.031*s,.47,.012+.016*z],13)
  ingot(b,[-.229,.2,.026],silver,.135)
  g.box(felt,[.211,.116,.094],[.229,.032,.179],.009)
  mass(b,[.257,.132,.099],.048,.096)
  mass(b,[.146,.132,.089],.029,.072)
  g.band(steel,[.182,.573,.01],-.009,.032,.022,0,.003,n,vertical)
  g.band(bronze,[.182,.603,.01],-.002,.026,.03,0,.004,n,vertical)
  g.band(lead,[.182,.617,.01],-.04,.049,.008,0,.002,n,lateral)
  g.band(nickel,[.173,.421,.012],-.007,.006,.049,.044,.002,n,vertical)
  g.box(lead,[.354,.526,.005],[.047,.064,.052],.004)
  g.box(black,[.352,.534,.024],[.024,.042,.03],.003)
  if(fine){
    socketHead(g,[.352,.534,.039],Z,.006)
    for(const x of [.182,.309,-.309]){
      g.band(iron,[x,.057,.003],-.006,.057,.026,0,.002,n,vertical)
      socketHead(g,[x,.114,.003],Y,.009)
    }
  }
  gear(b,[-.115,.51,.087],front,.067,.042,17,iron)
  tag(b,[.119,.063,.218],.283,.053,'RETURN',black,paper)
  if(fine){
    for(let k=0;k<33;k++)g.box(k%5===0?inkDark:lead,[-.051+k*.012,.531,.023],[.002,k%5===0?.016:.009,.003])
    scuff(g,[-.243,.103,.046],[-.089,.103,.076],Y,.009,37,steel)
  }
}

const inkDark=shade(black,.617)
export function balance(b:Bench){
  if(b.theme==='alpine')beam(b)
  else if(b.theme==='ice')enclosure(b)
  else poise(b)
}
