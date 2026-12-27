import { type V, type Coating, type Axes, X, Y, mul } from '../../../vessel/geometry.ts'
import { metal } from '../../../port/metalwork.ts'
import { type Draw, type Stock, foundry, signs, upright, across, gasket, oil, line } from '../stock.ts'
import {
  bolt, braid, bronzePatina, clip, cubic, ferrule, iron, number, pinhead,
  scuff, side, slip, spot, stamp, tone, zinc,
} from '../precision.ts'
import { bitumen, bleed, carbon, copperOxide, patch, salt, seam, weld } from '../aging.ts'
import { membrane, hem } from '../skins.ts'
import { cradle, swivel, column, jack, trunnion } from './tracker.ts'

const blueSilver=metal.glass(0x33464d),nickel=metal.glass(0x53666b)
const clouded=metal.glass(0x484d4d),silicon=metal.glass(0x303c43)
const silver=metal.turned(0x939086),hotBlack=metal.carbon(0x282421)

/** A mirror with a dark selective coating over bright contact strips.
 * One scraped cell exposes a triangular strip of foil beneath the glass. */
function mirror(a:Stock,b:Axes,p:V,w:number,h:number,finish:Coating,bent:boolean) {
  const {g,m,fine}=a
  const at=(u:number,v:number,d=0)=>spot(p,b,w*u,h*v,d)
  stamp(a,oil,p,b,clip(w,h,.018),.099,.011)
  stamp(a,finish,at(0,0,.022),b,clip(w-.062,h-.057,.008),.029,.009)
  for(const s of signs){
    g.beam(m.trim,at(s*.484,-.492,.023),at(s*.484,.491,.023),.032,.028,fine?.006:0)
    g.beam(iron,at(-.484,s*.482,.014),at(.478,s*.482,.014),.037,.045,fine?.006:0)
  }
  if(!fine) {
    for(const u of [-.249,0,.249])g.pipe(zinc,at(u,-.466,.022),at(u,.466,.022),.006,5)
    return
  }
  const columns=6,rows=4,dy=.915/rows,dx=.941/columns
  for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
    const v=dy*(j-(rows-1)*.5),u=dx*(i-(columns-1)*.5)
    const tile=tone(finish,(i+j)%3===0?nickel:blueSilver,((i+j*3)%5)*.063)
    const du=w*dx-.006,dv=h*dy-.006
    const chip=bent&&i===5&&j===0
    const points=clip(du,dv,chip?[.005,.112,.007,.009]:.006)
    stamp(a,tile,at(u,v,.026),b,points,.009,.002,tone(tile,zinc,.217))
    if(chip) {
      stamp(a,carbon,at(u,v,.025),b,[[du*.5-.109,-dv*.5],[du*.5,-dv*.5],[du*.5,-dv*.5+.109]],.004,.001)
      const point=(x:number,y:number)=>spot(at(u,v,.026),b,x,y)
      for(const [x,y,X,Y] of [[.046,-.07,-.023,-.038],[-.023,-.038,-.077,.052],[-.018,-.034,-.047,-.061]]){
        g.pipe(scuff,point(x,y),point(X,Y),.0014,5)
      }
    }
  }
  for(let j=0;j<5;j++){
    const u=(j-2)*dx
    g.pipe(tone(slip,iron,.53),at(u,-.477,.023),at(u,.476,.023),.0025,5)
  }
  for(const s of signs){
    for(const u of [-.413,-.256,.115,.441]){
      const q=at(u,s*.477,.048)
      stamp(a,m.trim,q,b,clip(.072,.054,.006),.039,.003)
      pinhead(a,q,b,.009)
    }
    for(const v of [-.409,.041,.376]){
      const q=at(s*.483,v,.042)
      stamp(a,zinc,q,b,clip(.057,.119,.007),.026,.003)
      bolt(a,q,b,.012)
    }
    if(bent)bleed(a,at(s*.392,.451,.026),b,.057,.197,finish,carbon)
  }
}

/** Repairable hinged banks around a through shaft. The lowest left mirror
 * carries the impact and its insulator on the rear was replaced. */
export function rackTable(a:Stock) {
  const {g,m,fine,cut}=a
  const rack=cradle([0,1.828,0],.662),{axes,at,top,tail,leading}=rack
  column(a)
  trunnion(a,rack,.504,1.896,.096)
  for(const s of signs) {
    const x=s*.504
    g.beam(m.inlay,[s*.181,1.185,.024],at(x,0,0),.215,.209,cut)
    g.beam(m.frame,[s*.264,.931,-.132],at(x,-.039,-.084),.094,.128,cut)
    g.box(iron,at(s*1.464,-.031,0),[.171,.13,2.245],cut,axes)
    for(const j of signs)g.beam(m.trim,at(s*1.454,-.056,j*.903),at(s*.346,.014,j*.021),.061,.053,cut*.39)
    g.box(m.frame,at(0,.028,s*.649),[4.407,.142,.143],cut*.57,axes)
    g.box(m.inlay,at(0,.067,s*1.197),[4.443,.088,.085],cut*.37,axes)
    for(let j=-1;j<=1;j++) {
      const u=j*1.49,v=s*.611
      const face=at(u,.162,v)
      const glass=j<0&&s>0?clouded:j>0?blueSilver:silicon
      mirror(a,top,face,1.464,1.181,glass,j<0&&s===1)
      if(!fine)continue
      const rear=at(u,.056,v)
      stamp(a,m.frame,rear,tail,clip(1.389,1.103,.032),.026,.009)
      for(const j of signs) {
        g.box(iron,at(u+.571*j,.018,v),[.048,.112,1.095],.008,axes)
        g.box(m.trim,at(u+.571*j,-.044,v),[.109,.058,.191],.008,axes)
        for(const k of signs)pinhead(a,at(u+.571*j,-.073,v+k*.057),tail,.012)
      }
      const junction=at(u-.291,-.014,v+.218)
      g.box(m.inlay,junction,[.294,.172,.203],.013,axes)
      const cover=at(u-.291,-.117,v+.218)
      stamp(a,j<0&&s>0?m.trim:carbon,cover,tail,clip(.268,.177,.016),.033,.006)
      for(const j of signs)bolt(a,spot(cover,tail,j*.106,0),tail,.016)
      const p=at(u-.168,-.053,v+.217),q=at(u+.566,-.032,v)
      braid(a,cubic(p,at(u+.014,-.239,v+.189),at(u+.34,-.258,v+.239),q),.013,bitumen)
      ferrule(a,p,X,.013)
    }
  }
  const q=at(0,-.043,-.994)
  g.box(m.trim,q,[.259,.219,.253],cut,axes)
  g.beam(iron,q,at(0,.036,-.351),.137,.136,cut)
  jack(a,[0,.786,-.338],q,.081,m.inlay)
  if(!fine)return
  for(const s of signs){
    for(const u of [-.47,.418,1.371,2.117]){
      const x=s*u
      if(x<0&&u===-.47)continue
      g.box(m.trim,at(x,.07,s*1.213),[.123,.18,.091],.013,axes)
      bolt(a,at(x,.074,s*1.2585),s>0?leading:[mul(leading[0],-1),mul(X,-1),axes[1]],.021)
    }
    const start=at(s*1.031,-.019,s*.706)
    braid(a,cubic(start,at(s*.907,-.38,s*.671),at(s*.569,-.447,s*.073),at(s*.366,-.014,0)),.023,bitumen)
  }
  seam(a,at(-.622,-.044,.682),at(-.923,-.044,.682),.008)
  const data=at(1.874,.043,1.245)
  stamp(a,iron,data,leading,clip(.35,.119,.004),.028,.006)
  number(a,'C23',data,leading,.074)
}


/** Five slats are independently pitched on a heated torque comb. The end
 * quadrants, rear return spring and shared heat manifold remain accessible
 * while the entire upper bank rotates on a second axis. */
export function frostRack(a:Stock) {
  const {g,m,fine,cut}=a,n=fine?16:8
  const rack=cradle([0,1.872,0],1.061),{at,axes,top,tail,leading}=rack
  trunnion(a,rack,.747,1.992,.104)
  g.loft(m.frame,[[.418,.219,.483,.119],[.688,.305,.529,.073],[.818,.307,.498,.084]],[0,0,0],upright)
  for(const s of signs){
    const x=.747*s,b=side(s)
    g.beam(m.inlay,[s*.334,.511,0],at(x,.029,.012),.254,.201,cut)
    g.beam(m.panel,[s*.381,.597,-.128],at(x,-.038,-.041),.145,.159,cut)
    g.box(m.frame,at(1.806*s,.007,0),[.172,.165,2.638],cut,axes)
    g.box(m.trim,at(1.806*s,-.069,.032),[.131,.043,2.601],cut*.37,axes)
    g.box(m.frame,at(0,.019,s*1.207),[3.85,.105,.157],cut,axes)
    g.box(m.inlay,at(.463*s,.009,0),[.071,.084,2.379],cut*.54,axes)
    for(const j of signs)g.beam(m.inlay,at(1.724*s,-.042,.972*j),at(.77*s,-.051,.119*j),.127,.083,cut)
    const q=at(1.936*s,.117,0)
    stamp(a,m.panel,q,b,clip(1.339,1.47,.326),.133,.041)
    const end=rack.end(s)
    stamp(a,m.inlay,at(1.994*s,.074,-.034),end,clip(1.204,.591,.131),.197,.026)
    g.band(iron,q,.044,.127,.229,0,.019,n,b)
    g.band(m.trim,q,.078,.146,.144,0,.013,n,b)
    const pushrod=at(.463*s,-.017,-.796)
    jack(a,[.407*s,.706,-.213],pushrod,.054,m.panel)
    if(!fine)continue
    for(let i=0;i<8;i++){
      const t=Math.PI*i/4+.31
      bolt(a,spot(q,b,.191*Math.cos(t),.191*Math.sin(t),.127),b,.019)
    }
    g.band(iron,q,.117,.159,.092,.04,.006,12,b)
    g.band(gasket,q,.136,.168,.063,0,.007,12,b)
    bolt(a,spot(q,b,0,0,.168),b,.026)
    bleed(a,spot(q,b,-.43,.264),b,.135,.691,m.panel,salt)
    const p=at(.782*s,-.149,-.453)
    g.box(m.inlay,p,[.381,.316,.624],cut,axes)
    const face=spot(p,tail,0,0,.177)
    stamp(a,m.frame,face,tail,clip(.35,.52,.063),.037,.013)
    patch(a,face,tail,.211,.201,zinc)
    braid(a,cubic(p,at(.914*s,-.664,-.293),at(1.813*s,-.406,-.631),at(1.861*s,.111,-.261)),.027,gasket)
  }
  for(let j=0;j<5;j++) {
    const v=(j-2)*.492
    const row=cradle(at(0,.153,v),.722+.035*j)
    const angle=row.top
    const p=row.at(0,.047,0)
    g.band(iron,row.p,-1.996,2.009,.059,0,.008,n,across)
    stamp(a,m.trim,p,angle,clip(3.64,.442,.063),.056,.012)
    const skin=j%2===0?blueSilver:nickel
    for(const s of signs){
      const u=.905*s,face=row.at(u,.069,0)
      stamp(a,skin,face,angle,clip(1.771,.408,[.031,.016,.019,.031]),.032,.012)
      for(const k of signs){
        const y=.193*k
        g.pipe(zinc,row.at(u-.885,.069,y),row.at(u+.884,.069,y),.014,n)
      }
      g.band(m.inlay,row.p,s*1.938-.079,s*1.938+.072,.116,0,.012,n,across)
      g.band(oil,row.p,s*1.973-.037,s*1.973+.038,.126,.081,.007,n,across)
      if(!fine)continue
      for(const j of [-1,0,1]){
        const x=u+j*.561
        const strip=row.at(x,.073,0)
        stamp(a,tone(skin,clouded,j===1?.33:.131),strip,angle,clip(.549,.349,.029),.011,.006)
        for(const t of signs)g.pipe(silver,row.at(x+.241*t,.073,-.178),row.at(x+.241*t,.073,.178),.004,6)
      }
      const seat=row.at(s*2.024,.007,0)
      stamp(a,scuff,seat,side(s),clip(.143,.152,.038),.043,.008)
      bolt(a,seat,side(s),.031)
      g.box(m.frame,row.at(u,-.057,0),[.581,.063,.177],.018,row.axes)
      const q=row.at(u,-.102,0)
      stamp(a,m.inlay,q,row.tail,clip(.474,.157,.032),.038,.008)
      for(const k of signs)bolt(a,spot(q,row.tail,.179*k,0),row.tail,.014)
    }
    const edge=row.at(0,.051,.211)
    g.box(fine?zinc:m.inlay,edge,[3.606,.083,.029],cut*.34,row.axes)
    g.box(fine?m.frame:m.inlay,row.at(0,.079,0),[.06,.044,.473],cut*.21,row.axes)
  }
  for(const s of signs){
    line(a,m.inlay,[at(1.834*s,.088,1.143),at(1.969*s,.179,1.195),at(2.091*s,-.061,.983),
      at(2.091*s,-.061,-1.056),at(1.843*s,.091,-1.154)],.046,.091)
    if(!fine)continue
    for(let j=0;j<5;j++){
      const z=.493*(j-2)
      const q=at(s*2.091,-.061,z)
      g.band(iron,q,-.045,.045,.067,.04,.006,12,leading)
      g.pipe(scuff,q,at(1.991*s,.147,z),.021,8)
    }
    for(const j of [-1,0,1])g.box(zinc,at(s*1.806,-.008,j),[.221,.24,.074],.011,axes)
  }
  g.box(iron,at(0,.088,-1.259),[4.048,.265,.122],cut,axes)
  g.box(m.panel,at(0,.192,-1.279),[4.119,.102,.181],cut,axes)
  for(const s of signs){
    g.box(m.inlay,at(s*1.939,.187,-1.289),[.1,.146,.212],cut*.51,axes)
    if(fine)pinhead(a,at(s*1.939,.26,-1.289),top,.019)
  }
}


/** The parabolic section is shared by the rolled trough, saddle ribs,
 * cleaning shoe and receiver. The focal line is always at z²/(4h). */
export function trough(a:Stock) {
  const {g,m,fine,cut}=a,n=fine?16:8
  const rack=cradle([0,1.598,0],.249),{at,top,axes}=rack
  const focal=.572,depth=1.148,rise=(z:number)=>.246+z*z/(4*focal)
  const skin=(x:number,z:number,offset=0)=>at(x,rise(z)+offset,z)
  const sampler=(u:number)=>depth*(2*u-1)
  const receiver=(x:number)=>at(x,.246+focal,0)
  trunnion(a,rack,1.302,2.106,.104)
  g.loft(m.frame,[[.458,.376,.396,.067],[.657,.341,.516,.078],[.763,.277,.609,.067]],[0,0,0],upright)
  for(const s of signs){
    const x=1.302*s
    for(const j of signs){
      g.beam(iron,[.331*s,.563,.226*j],at(x,-.087,.056*j),.141,.16,cut)
      g.beam(m.tread,[.429*s,.627,.184*j],at(x,.036,.351*j),.085,.073,cut*.44)
    }
    g.beam(m.inlay,[.567*s,.666,0],at(x,-.222,0),.224,.104,cut*.73)
    g.box(iron,at(x,-.157,0),[.236,.342,.301],cut,axes)
    g.box(zinc,at(x,-.213,0),[.251,.053,.343],cut*.33,axes)
    jack(a,[.522*s,.669,-.213],at(.709*s,.171,-.596),.069,m.trim)
  }
  const pitch=1.016
  for(let j=0;j<4;j++){
    const x=pitch*(j-1.5),coating=j===2?clouded:j===0?silicon:blueSilver
    const sheet=(u:number,v:number)=>skin(x+(u-.5)*1.007,sampler(v))
    membrane(a,sheet,top[0],1,fine?24:8,.044,coating,j===2?iron:m.inlay)
    for(const s of signs) {
      const u=.491*s
      hem(a,v=>skin(x+u,sampler(v),.003),fine?24:8,.015,iron)
      g.beam(weld,skin(x-.506,depth*s),skin(x+.506,depth*s),.044,.073,cut*.49)
      if(!fine)continue
      for(let k=0;k<4;k++){
        const z=(.206+k*.241)*s
        g.pipe(tone(silver,carbon,j===2?.46:.221),skin(x-.496,z),skin(x+.499,z),.006,6)
      }
      hem(a,v=>skin(x+.133*s,sampler(v),-.037),24,.017,bitumen)
      const shoe=at(x,.161,s*.186)
      g.box(iron,shoe,[.238,.149,.177],.011,axes)
      g.box(m.trim,spot(shoe,rack.tail,0,0,.071),[.216,.063,.191],.008,axes)
    }
  }
  for(const s of signs){
    const y=rise(depth)
    g.box(m.frame,at(0,y-.031,s*depth),[4.197,.114,.087],cut,axes)
    g.pipe(slip,at(-2.129,y+.061,s*depth),at(2.117,y+.061,s*depth),.025,n)
    for(const x of [-1.972,-.763,.579,1.956]){
      g.box(m.tread,at(x,y+.023,s*depth),[.118,.162,.119],cut*.49,axes)
      if(fine)bolt(a,at(x,y+.104,s*depth),top,.018)
    }
    const p=at(1.216*s,0,0)
    g.beam(m.frame,p,skin(1.216*s,.811,-.037),.089,.102,cut*.48)
    g.beam(m.frame,p,skin(1.216*s,-.807,-.037),.09,.097,cut*.51)
    g.box(iron,skin(0,.789*s,-.061),[4.01,.083,.075],cut*.41,axes)
  }
  // Curved stainless ribs underneath accept the linear bearing at each end.
  for(const j of [-2,-1,0,1,2]){
    const x=j*pitch
    const warp=(u:number,v:number)=>skin(x+.102*(u-.5),sampler(v)*.982,-.033)
    membrane(a,warp,top[0],1,fine?16:8,.099,m.tread,hotBlack)
    if(fine)hem(a,v=>skin(x,sampler(v),-.131),18,.019,scuff)
    if(j!==0&&Math.abs(j)!==2)continue
    const post=receiver(x)
    for(const s of signs){
      const p=skin(x,.694*s,-.046)
      g.beam(m.frame,p,post,.067,.074+s*.003,cut*.61)
      g.beam(m.trim,skin(x,.471*s,-.084),at(x,.555,s*.264),.033,.041,cut*.33)
      if(fine){
        g.box(zinc,skin(x,.692*s,-.016),[.158,.111,.146],.013,axes)
        bolt(a,skin(x,.692*s,.0395),top,.019)
      }
    }
    g.band(iron,post,-.086,.089,.123,.041,.013,n,across)
    g.band(copperOxide,post,-.039,.034,.139,.081,.006,n,across)
  }
  const center=receiver(0)
  g.band(hotBlack,center,-2.241,2.244,.081,0,.012,n,across)
  for(const s of signs){
    const p=receiver(2.083*s)
    g.band(iron,p,-.113,.121,.119,.072,.017,n,across)
    g.band(m.trim,p,-.106,.083,.131,.109,.009,n,across)
    g.band(m.inlay,p,-.021,.058,.138,.101,.007,n,across)
    const x=2.221*s
    line(a,s>0?bronzePatina:iron,[receiver(2.107*s),at(x,.818,0),at(x,.057,-.188),at(x,.002,0),at(1.993*s,0,0)],.042,.067)
    if(!fine)continue
    for(let j=0;j<5;j++){
      const x=s*(.307+j*.329)
      g.band(j===2?bronzePatina:iron,center,x-.027,x+.032,.093,.073,.005,n,across)
      g.band(bitumen,center,x-.009,x+.011,.099,.089,.003,n,across)
    }
    for(let k=0;k<10;k++){
      const t=k*Math.PI*.2
      g.pipe(weld,spot(receiver(.138*s),across,.082*Math.cos(t),.082*Math.sin(t)),
        spot(receiver(1.981*s),across,.082*Math.cos(t),.082*Math.sin(t)),.005,5)
    }
    bolt(a,receiver(s>0?2.244:2.241*s),side(s),.037)
  }
  // The cleaning carriage is parked, with its folded rubber blade still
  // touching the mirror. Its chain drive and motor sit below the lower lip.
  const x=-1.677
  const y=rise(depth)
  for(const s of signs) {
    g.box(iron,at(x,y+.086,s*depth),[.25,.167,.163],cut,axes)
    g.box(m.tread,at(x,y+.174,s*depth),[.267,.047,.189],cut*.38,axes)
    if(fine)for(const u of signs)bolt(a,at(x+.092*u,y+.1975,s*depth),top,.017)
  }
  membrane(a,(u,v)=>skin(x+(u-.5)*.096,.986*sampler(v),.124),top[0],1,fine?24:8,.089,m.trim,iron)
  hem(a,v=>skin(x,sampler(v),.036),fine?22:8,.038,carbon)
  g.band(m.inlay,at(x,y-.128,depth),-.072,.331,.116,0,.017,n,across)
  if(!fine)return
  const shaft=at(x,y-.128,depth)
  for(let j=0;j<5;j++)g.band(iron,shaft,.141+j*.031,.155+j*.031,.129,.1,.003,14,across)
  g.band(weld,shaft,.314,.353,.078,.057,.005,n,across)
  const feed=skin(x,.827,-.058)
  braid(a,cubic(feed,at(x-.181,.213,1.013),at(x+.13,.462,1.171),at(x+.077,y-.12,depth)),.021,gasket)
  ferrule(a,at(x+.072,y-.232,depth),Y,.022)
}

export const heliostat:Draw=(w,t,f)=>{
  const a=foundry(w,t,f)
  swivel(a)
  if(a.frost)frostRack(a)
  else if(a.dust)trough(a)
  else rackTable(a)
}
