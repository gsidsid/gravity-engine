// Maintenance petitions are logged at street level. Keep the relief
// drawing, the erasable notes and the selector handle separate. There
// are no decal or font dependencies in the district drawing.
import { add, mul, X, Y, Z, type Coating, type V } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import type { Bench } from '../../market/craft.ts'
import { alloy, carbon, front, lateral, seal, shade, sides, skin, socketHead, steel, tau, vertical } from '../form.ts'
import { cast, basalt, marl, slag } from '../mineral.ts'
import { scuff, weep } from '../wear.ts'
import { louvre, boltSet, sector } from '../kiosk/fixtures.ts'
import {
  aft, amber, anchor, black, bronze, chalk, cool, down, fire,
  iron, ivory, lead, left, mark, ochre, right, slab,
} from './site.ts'

const old=metal.enamel(0x36433d)
const wax=metal.grit(0x686047)
const card=metal.grit(0xbfb49a)
const strap=metal.elastic(0x241f1f)
const wash=metal.satin(0x747c76)
const slate=metal.satin(0x333536)
const pen=metal.enamel(0x52342b)
const steelblue=metal.enamel(0x435461)
const centre:V=[0,.967,-.231]

function land(b:Bench){
  const {g}=b
  g.box(iron,add(centre,[0,0,.044]),[.513,.376,.088],.013)
  for(const s of sides){
    const p=add(centre,[s*.282,.009,.099])
    g.box(slate,p,[.221,.141,.166],.007)
    if(b.fine)for(const t of sides)socketHead(g,add(p,[.051*t,0,-.083]),aft[0],.012)
  }
}

// A folded, torn job chit pinned through one corner. Fine and street
// retain the turned-up edge and the carbon-copy shadow on the backing.
function docket(b:Bench,c:V,w:number,h:number,tilt:number,seed:number,stock=card){
  const {g,fine}=b
  const loc=(u:number,v:number,d=0):V=>{
    const curl=(1-v)**4*(.003+.022*u**5)
    const y=(v-.5)*h+Math.cos(44*u+seed)*(1-v)**24*.0014
    const z=d+curl+.0016*Math.sin(4*u+seed+v)
    return add(c,[(u-.5)*w-y*tilt,y+(u-.5)*w*tilt,z])
  }
  const rows=fine?14:5,cols=fine?15:5
  const pieces=sides.map(s=>Array.from({length:rows+1},(_,j)=>Array.from({length:cols+1},
    (_,i)=>loc(i/cols,j/rows,s*.0011))))
  for(let k=0;k<2;k++){
    skin(g,pieces[k],(j,i)=>shade(stock,.91+.114*Math.abs(Math.sin(i+5.53*j+seed))
      -(k===1&&j===rows-3?.095:0)),false,k===0)
    skin(g,pieces.map(r=>r[k*rows]),wax,false,k===0)
    skin(g,pieces.map(r=>r.map(row=>row[k*cols])),wax,false,k===1)
  }
  const pin=loc(.38,.897)
  g.band(seed%2?fire:iron,pin,-.018,.007,.012,0,.002,fine?13:6,front)
  if(!fine)return
  for(let i=0;i<6;i++){
    const y=.239+i*.091
    const left=i%2?.119:.174, right=.628+.193*Math.sin(i+seed)
    const thin=i===4?.003:.0018
    // Traces conform to the curl and are pressed into it.
    const rows=Array.from({length:10},(_,j)=>{
      const u=left+(right-left)*j/9
      return [loc(u,y-thin/h,.0018),loc(u,y+thin/h,.0018)]
    })
    skin(g,rows,i===2?pen:slate,false,true)
    g.beam(wax,loc(left,y,.0004),loc(left+.031,y,.002),.002,.003)
  }
  g.box(pen,loc(.78,.63,.002),[.021,.029,.003])
}

// A cast neighbourhood plan. Terminals and services are read as
// negative space between building footprints. Breaks in the rising copper
// rail are bridged at different heights, where the older street crosses.
function estate(b:Bench,p:V){
  const {g,fine}=b
  const point=(x:number,y:number,z:number)=>add(p,[x,y,z])
  g.box(blackened,p,[1.083,.759,.043],.009)
  g.box(old,point(0,0,.02),[1.031,.712,.033],.007)
  // Plot boundaries, transfer shafts and two courtyards are intentionally
  // unequal. Their centroid marks the path of the emergency riser.
  const blocks=[
    [-.409,.223,.127,.114],[-.256,.221,.139,.113],[-.209,.124,.21,.054],
    [-.391,-.023,.091,.176],[-.256,-.033,.127,.154],[-.195,-.17,.219,.058],
    [-.362,-.224,.132,.097],[-.127,-.247,.152,.046],
    [.008,-.016,.116,.115],[.109,-.004,.043,.103],
    [.181,.252,.285,.063],[.169,.163,.209,.079],
    [.301,-.131,.171,.081],[.392,.142,.073,.157],[.413,-.011,.074,.098],
    [.288,.006,.094,.113],[.181,-.256,.359,.047],[.432,-.176,.041,.179],
  ]
  for(const [i,[x,y,w,h]] of blocks.entries()){
    const z=.039+.008*Math.cos(i*1.333)
    const m=i===4?bronze:i%4===0?wax:lead
    g.box(m,point(x,y,z),[w,h,.027],.006)
    if(fine){
      const u=point(x,y,z+.0135)
      g.box(i===4?pen:slate,u,[w*.713,h*.686,.004],.001)
      const count=Math.ceil(w/.069)
      for(let j=0;j<count;j++)g.box(shade(m,.957+.132*Math.sin(i+j)),add(u,[w*.646*((j+.5)/count-.5),0,.002]),
        [w*.526/count,.466*h,.004],.001)
    }
  }
  const path:V[]=[
    point(-.456,.078,.067),point(-.083,.078,.067),point(-.083,-.109,.067),
    point(.172,-.109,.067),point(.172,.084,.067),point(.337,.084,.067),point(.338,.277,.067),
  ]
  formedTube(g,bronze,path,.009,.034,fine?12:6)
  for(const [i,[x,y]] of [[-.323,.078],[-.083,-.019],[.046,-.109],[.172,.03],[.337,.197]].entries()){
    const pos=point(x,y,.049)
    g.band(black,pos,-.022,.017,.027,0,.003,fine?18:8,front)
    g.band(i===1?amber:wash,pos,.014,.033,.019,0,.002,fine?16:8,front)
    if(fine)g.box(i===1?fire:chalk,add(pos,[0,0,.031]),[.014,.008,.006])
  }
  if(fine){
    for(let j=0;j<3;j++)g.box(bronze,point(-.103+.035*j,.218,.042),[.014,.114,.014])
    mark(b,point(-.029,.31,.0365),'18',.04)
    boltSet(g,point(0,0,.0365),.961,.673,.006)
  }
}
const blackened=metal.satin(0x23292b)

function alpine(b:Bench){
  const {g,fine}=b
  // One post carries the heavy bound register in an oversailing cheek.
  // The narrower right end has a slot to return completed job cards.
  cast(g,slag,[-.843,.917,.031],front,.422,1.831,.201,fine,
    {lot:33,batter:[.118,.084],ties:[1,6],pitch:.087})
  g.loft(old,[
    [-.876,.66,.093,.021,-.061,-.011],[-.563,.696,.102,.033,-.061],
    [.549,.543,.109,.024,.052],[.965,.402,.084,.013,.121],
  ],[0,1.003,-.052])
  g.box(black,[.166,1.07,.062],[1.489,1.017,.113],.02)
  g.box(worn,[.163,1.089,.089],[1.359,.931,.081],.009)
  g.box(iron,[.205,1.709,-.017],[1.687,.24,.241],.028)
  const hood:V=[.127,1.791,.108]
  g.box(old,hood,[1.791,.171,.199],.019)
  g.box(lead,add(hood,[0,.076,.024]),[1.826,.046,.187],.011)
  g.box(ivory,add(hood,[0,-.083,.039]),[1.512,.011,.076],.002)
  const model:V=[.263,1.118,.113]
  estate(b,model)
  recorder(b)
  const rail:V=[-.682,.963,.087]
  g.box(black,rail,[.426,1.351,.167],.021)
  g.box(worn,add(rail,[0,.039,.083]),[.387,1.174,.037],.009)
  const box:V=[-.684,.557,.157]
  g.box(ink,box,[.483,.454,.114],.011)
  mark(b,add(box,[0,.159,.057]),'WORKS',.072)
  g.box(black,add(box,[.003,.047,.061]),[.364,.086,.018],.007)
  g.box(amber,add(box,[.023,.052,.07]),[.239,.018,.007],.002)
  for(const t of sides){
    const c=add(box,[.093*t,-.091,.051])
    g.band(edge,c,-.016,.016,.06,0,.003,fine?21:8,front)
    g.band(t===1?fire:blackened,c,.011,.02,.047,0,.005,fine?16:8,front)
  }
  // Three live claims, old and new stock. The handed-back card rests
  // face down under its clip. Date and shift folds remain visible.
  const forms:V[]=[[-.699,1.405,.194],[-.682,1.162,.193],[-.651,.933,.192]]
  for(const [i,p] of forms.entries())docket(b,p,.207,.216,i===0?-.079:i===1?.091:-.067,37+i,i===2?stained:card)
  const slot:V=[.157,.52,.044]
  g.box(iron,slot,[1.261,.241,.207],.019)
  g.box(blackened,add(slot,[0,.012,.107]),[1.197,.169,.051],.011)
  const tray=add(slot,[.239,.01,.121])
  g.box(lead,tray,[.529,.113,.051],.009)
  g.box(black,add(tray,[0,.008,.019]),[.414,.039,.044],.005)
  mark(b,add(slot,[-.31,.026,.1325]),'CLAIMS',.071)
  if(fine){
    boltSet(g,add(slot,[0,.012,.1325]),1.114,.121,.01)
    scuff(g,add(tray,[-.202,-.036,.0255]),add(tray,[.056,-.04,.0255]),Z,.007,31,steel)
    for(const sign of sides)weep(g,add(slot,[.557*sign,.0725,.1325]),[.006,-.089,0],Z,.026,sign)
  }
}
const worn=metal.satin(0x6a5e51)
const ink=metal.satin(0x36403e)
const edge=metal.turned(0x9c9584)
const stained=metal.grit(0x927e56)

export function petition(b:Bench){
  land(b)
  if(b.theme==='alpine')alpine(b)
  else if(b.theme==='ice')polar(b)
  else desert(b)
}

// The site condition is logged by sliding a selector under the key,
// pulling out a tab and punching it against the brass return roller.
function recorder(b:Bench){
  const {g,fine}=b,n=fine?20:8
  const base:V=[-.373,1.053,.143]
  const pos=(x:number,y:number,z:number)=>add(base,[x,y,z])
  g.box(ink,base,[.156,.88,.082],.013)
  g.box(black,pos(.011,-.043,.038),[.074,.607,.021],.009)
  g.band(worn,pos(.011,-.046,.05),-.318,.318,.016,0,.004,n,vertical)
  const select=pos(.011,-.111,.059)
  g.box(lead,select,[.119,.103,.019],.005)
  g.box(fire,add(select,[.011,0,.008]),[.114,.052,.031],.009)
  if(fine){
    for(const s of sides)socketHead(g,pos(0,.39*s,.041),Z,.012)
    for(let j=0;j<12;j++){
      const q=pos(-.044,.24-j*.046,.041)
      g.box(j===7?ochre:stained,q,[j%3?.021:.036,.006,.004])
    }
    mark(b,pos(.003,.331,.041),'UP',.042)
  }
  // Protected register strip with a dark, unused way at the far end.
  const rim:V=[.227,.666,.124]
  g.box(black,rim,[1.103,.103,.073],.013)
  for(let k=0;k<9;k++){
    const q=add(rim,[-.472+k*.116,.003,.041])
    g.box(k===8?ink:iron,q,[.104,.074,.018],.006)
    if(fine)mark(b,add(q,[0,.004,.009]),String(7+k),.04,k===4?amber:card)
  }
  const c:V=[.864,1.001,.134]
  g.box(ink,c,[.109,.964,.091],.011)
  g.box(blackened,add(c,[-.009,.061,.047]),[.064,.527,.041],.009)
  for(let j=0;j<8;j++){
    const q=add(c,[-.012,-.156+.064*j,.069])
    g.box(j===2?amber:j===6?bronze:wax,q,[.031,.039,.014],.004)
  }
  const fulcrum:V=[.826,.537,.098]
  g.band(iron,fulcrum,-.133,.101,.123,0,.013,n,front)
  g.band(slate,fulcrum,.087,.117,.096,0,.006,n,front)
  g.band(bronze,fulcrum,.114,.129,.041,0,.007,8,front)
  const beam=add(fulcrum,[.013,-.204,.074])
  g.beam(slate,add(fulcrum,[.028,-.026,.063]),beam,.051,.047,.007)
  g.band(worn,beam,-.148,.086,.029,0,.003,n,lateral)
  g.band(ink,beam,-.114,.059,.037,.017,.006,n,lateral)
  if(fine){
    const p=add(fulcrum,[-.041,.056,.117])
    scuff(g,p,add(p,[.082,-.006,0]),Z,.007,5,steel)
    for(const t of sides){
      const q=add(beam,[t<0?-.148:.086,0,0])
      socketHead(g,q,[t,0,0],.012)
    }
  }
  // Tool return runs back up to the office. Straps are bolted from the
  // rear to the load frame and the cable turns below the stone.
  const a:V=[-.721,.332,-.093]
  const path:V[]=[a,[-.721,.192,-.093],[.384,.192,-.093],[.384,.732,-.093]]
  formedTube(g,blackened,path,.028,.077,n)
  for(const x of [-.514,.102]){
    const c:V=[x,.192,-.093]
    g.band(iron,c,-.034,.034,.053,.026,.003,n,lateral)
    g.box(old,add(c,[0,.119,-.032]),[.063,.217,.097],.009)
    if(fine)socketHead(g,add(c,[0,.182,.0165]),Z,.011)
  }
  if(fine){
    gland(g,[-.326,.192,-.093],X,.028,13)
    const stamp:V=[-.037,1.801,.206]
    g.box(slate,stamp,[.524,.11,.024],.005)
    mark(b,add(stamp,[0,0,.012]),'SECTOR 18',.044)
    for(const t of sides)anchor(b,add(stamp,[.223*t,0,.012]),Z,.008)
  }
}

// Ice. A load-shedding register is read mechanically through three
// sliding columns. A printed escalation ticket drops from the low return
// drum. The pneumatic splitter keeps the control plates just above frost.
const frost=metal.ceramic(0x989f9d)
const soot=metal.glass(0x26333a)
const pale=metal.grit(0xc5bbab)
function polar(b:Bench){
  const {g,fine}=b,n=fine?21:8
  const c:V=[-.472,.944,-.024]
  const p=(x:number,y:number,z:number)=>add(c,[x,y,z])
  g.loft(steelblue,[
    [-.873,.278,.122,.047,-.096],[-.637,.386,.159,.042,-.074],
    [.191,.439,.166,.049],[.454,.411,.143,.047,.081],
    [.721,.294,.109,.029,.187],[.893,.164,.102,.019,.139],
  ],c,vertical)
  g.box(iron,[.101,1.189,-.107],[1.472,.246,.178],.031)
  g.box(blackened,[.107,.921,-.098],[1.423,.273,.137],.016)
  g.box(black,p(-.119,.043,.134),[.629,1.032,.123],.019)
  interlocks(b)
  const duct=p(-.116,-.646,.062)
  g.band(black,duct,-.377,.411,.141,0,.016,n,lateral)
  for(const t of sides){
    const stop=add(duct,[.341*t,0,0])
    const ax=t===1?right:left
    g.band(lead,stop,-.02,.089,.154,.041,.007,n,ax)
    g.band(bronze,stop,.056,.099,.094,0,.009,n,ax)
    g.band(black,stop,.068,.106,.05,0,.004,6,ax)
    if(fine)for(let j=0;j<6;j++){
      const a=tau*j/6
      socketHead(g,add(stop,[.089*t,.124*Math.sin(a),.124*Math.cos(a)]),ax[0],.012)
    }
  }
  const roll=p(-.127,-.612,.172)
  g.box(slate,roll,[.568,.167,.103],.012)
  g.box(ink,add(roll,[0,.021,.041]),[.494,.061,.034],.009)
  const slip=add(roll,[-.084,-.051,.051])
  docket(b,slip,.173,.176,-.032,21,stained)
  // Filament heaters in a vertical recess beside the carriage.
  for(const t of sides){
    const u=-.112+.20*t
    const x=p(u,.066,.174)
    g.box(iron,x,[.127,.893,.073],.011)
    g.box(soot,add(x,[.009*t,.044,.026]),[.072,.752,.051],.013)
    for(let i=0;i<7;i++){
      const pos=add(x,[.009*t,.349-.098*i,.048])
      g.box(i===4?amber:frost,pos,[.053,.036,.013],.004)
    }
    if(fine){
      for(const side of sides)socketHead(g,add(x,[0,.394*side,.0365]),Z,.01)
    }
  }
  const catchPos=p(-.12,-.014,.186)
  g.box(lead,catchPos,[.209,.346,.066],.011)
  g.box(slate,add(catchPos,[0,.016,.029]),[.147,.218,.026],.009)
  mark(b,add(catchPos,[0,.068,.042]),'06',.057,cool)
  mark(b,add(catchPos,[0,-.032,.042]),'218',.043,chalk)
  const bar=p(.066,.627,.051)
  g.box(carbon,bar,[.543,.249,.226],.029)
  g.box(steelblue,add(bar,[0,0,.102]),[.481,.196,.081],.011)
  g.box(soot,add(bar,[0,.014,.142]),[.386,.097,.032],.005)
  mark(b,add(bar,[0,.014,.158]),'INTAKE',.056,cool)
  // On the service side the meter head is pinned between pressed plates.
  const main:V=[.584,1.236,-.041]
  const w=(x:number,y:number,z:number)=>add(main,[x,y,z])
  g.loft(blackened,[
    [-.712,.172,.111,.029,-.081],[-.341,.226,.133,.033,-.03],
    [.317,.302,.146,.07],[.542,.259,.113,.031,.017],
  ],main,vertical)
  for(let j=0;j<3;j++){
    const x=-.354+.236*j
    const d=.034*j
    const h=.748+.106*j, z=.143-.031*j
    const rail=w(x,.137+d,z)
    g.box(j===1?ink:slate,rail,[.223,h,.084],.017)
    const guide=add(rail,[.017,.009,.041])
    g.box(frost,guide,[.147,h-.096,.039],.009)
    g.box(black,add(guide,[.032,.023,.018]),[.042,h-.171,.017],.005)
    const cursor=add(guide,[.022,j===0?-.162:j===1?.117:.005,.026])
    g.box(j===0?fire:steelblue,cursor,[.146,.096,.032],.009)
    g.box(j===1?amber:ivory,add(cursor,[.037,0,.014]),[.04,.023,.009],.003)
    if(fine){
      for(let k=0;k<16;k++){
        const q=add(guide,[-.032,(h-.183)*(k/16-.449),.0195])
        g.box(k===2?fire:wax,q,[k%4?.023:.051,.008,.004])
      }
      for(const t of sides)anchor(b,add(rail,[-.061,t*(h/2-.044),.042]),Z,.009)
    }
    const lower=w(x,-.309,z+.009)
    g.box(steelblue,lower,[.181,.167,.096],.013)
    mark(b,add(lower,[0,-.009,.048]),['A','C','F'][j],.081)
  }
  // Offset bulletin roller and emergency override below the raised slots.
  const head=w(-.047,-.528,.098)
  g.box(iron,head,[.586,.223,.171],.018)
  g.box(black,add(head,[0,-.017,.081]),[.473,.133,.061],.009)
  mark(b,add(head,[0,-.019,.1115]),'HEAT LOSS',.047)
  const lever=w(-.092,-.741,.079)
  g.band(iron,lever,-.111,.069,.133,0,.009,n,front)
  g.band(lead,lever,.06,.111,.091,0,.008,n,front)
  g.band(fire,lever,.091,.144,.061,0,.009,8,front)
  g.beam(fire,add(lever,[0,-.008,.141]),add(lever,[-.089,-.186,.141]),.079,.041,.008)
  // Cold-circuit return carried in a standoff bridge.
  const path:V[]=[[.607,1.587,-.091],[.937,1.587,-.091],[.937,.672,-.091],
    [.937,.269,-.016],[.604,.269,-.016],[.489,.496,-.016]]
  formedTube(g,tin,path,.044,.121,n)
  for(const y of [.724,1.284]){
    const at:V=[.937,y,-.091]
    g.band(lead,at,-.073,.073,.069,.036,.007,n,vertical)
    g.box(blackened,add(at,[-.123,0,-.012]),[.229,.083,.077],.011)
    if(fine){
      g.band(strap,at,-.047,.047,.075,.066,.003,n,vertical)
      anchor(b,add(at,[-.098,0,.0265]),Z,.014)
    }
  }
  if(fine){
    gland(g,[.937,1.084,-.091],Y,.044,17)
    boltSet(g,add(bar,[0,0,.1425]),.423,.143,.009)
    scuff(g,add(lever,[-.052,-.113,.1615]),add(lever,[-.089,-.177,.1615]),Z,.007,28,edge)
    for(const t of sides)socketHead(g,add(head,[.264*t,.027,.0855]),Z,.013)
  }
}
const tin=metal.satin(0x6c777b)

// Cold starts are logged with a pushed-in brass token. Retained
// compression fittings give access to the pilots behind the sliders.
function interlocks(b:Bench){
  const {g,fine}=b,n=fine?17:8
  const bay:V=[-.108,.682,.024]
  g.loft(blackened,[
    [-.258,.072,.071,.01],[.074,.092,.094,.019],[.557,.069,.076,.009],
  ],bay,vertical)
  g.box(lead,add(bay,[.041,.308,-.012]),[.218,.659,.114],.016)
  const ref=add(bay,[.092,.401,.052])
  g.box(steelblue,ref,[.156,.338,.076],.012)
  const pin=add(ref,[.002,.064,.046])
  g.band(worn,pin,-.024,.031,.069,0,.005,n,front)
  g.band(bronze,pin,.026,.049,.057,0,.006,n,front)
  g.box(black,add(pin,[0,0,.052]),[.061,.014,.011],.003)
  g.box(black,add(ref,[0,-.079,.043]),[.083,.082,.037],.007)
  g.box(amber,add(ref,[0,-.079,.063]),[.043,.031,.009],.003)
  const outlet=add(bay,[0,-.039,.062])
  g.band(iron,outlet,-.031,.081,.122,0,.013,n,front)
  g.band(blackened,outlet,.073,.116,.093,.052,.006,n,front)
  g.band(wash,outlet,.036,.098,.073,0,.011,n,front)
  g.band(bronze,outlet,.094,.129,.051,0,.001,7,front)
  // The insulated feed branches and re-enters the ejector drum. Return
  // pressure acts on the latch before the drive can re-engage.
  for(const s of sides){
    const z=s<0?.061:-.069
    const a:V=[s<0?-.324:.186,.911,z]
    const u=s<0?-.249:.056
    const q:V[]=[a,[u,.911,z],[u,.349,z],[s<0?-.542:.362,.349,z]]
    if(s>0){
      q[3]=[.51,.349,z]
      q.push([.51,.839,z])
      const connector:V=[.512,.548,z]
      g.band(ink,connector,-.104,.128,.071,.013,.009,n,vertical)
      g.box(iron,add(connector,[0,.013,.014]),[.173,.161,.114],.017)
      if(fine)gland(g,[.51,.694,z],Y,.021,15)
    }
    formedTube(g,s<0?ink:bronze,q,.021,.058,n)
    if(fine){
      gland(g,[u,.448,z],Y,.021,n)
      const p:V=[u,.534,z]
      g.band(lead,p,-.034,.034,.033,.019,.003,n,vertical)
      g.beam(worn,p,add(outlet,[0,0,-.067]),.047,.056,.004)
    }
  }
  const panel:V=[-.14,1.419,.022]
  g.box(iron,panel,[.146,.431,.122],.013)
  const lamp=add(panel,[0,.013,.064])
  g.box(ink,lamp,[.113,.39,.069],.007)
  const rows=fine?9:5
  for(let i=0;i<rows;i++){
    const c=add(lamp,[0,.138-.273*i/(rows-1),.037])
    g.box(i===3?fire:tin,c,[.079,.021,.019],.004)
  }
  const socket:V=[-.745,.609,-.143]
  g.box(ink,socket,[.318,.433,.124],.018)
  for(const y of [-.116,.116]){
    const c=add(socket,[0,y,-.061])
    g.band(lead,c,-.031,.014,.085,0,.006,n,aft)
    g.band(slate,c,.011,.023,.053,.021,.003,n,aft)
    if(fine)for(let i=0;i<6;i++){
      const a=tau*i/6
      socketHead(g,add(c,[.069*Math.sin(a),.069*Math.cos(a),-.014]),aft[0],.008)
    }
  }
  if(fine){
    for(let k=0;k<10;k++){
      const p=add(outlet,[.081*Math.cos(k*tau/10),.081*Math.sin(k*tau/10),.116])
      g.band(iron,p,-.006,.009,.008,0,.001,7,front)
    }
    scuff(g,add(panel,[.073,-.072,.022]),add(panel,[.073,.147,.026]),X,.012,61,steel)
    // Physical return ports break up the large maintenance side.
    for(const t of sides){
      const pos:V=[.483,t*.314+1.091,-.147]
      g.box(blackened,pos,[.466,.217,.114],.011)
      g.box(wash,add(pos,[0,.019,-.058]),[.416,.116,.029],.006)
      for(const s of sides)socketHead(g,add(pos,[s*.161,.019,-.0725]),aft[0],.011)
    }
  }
}

// Badlands. One inclined stone and a fan of interchangeable complaint
// slates. The broadest leaf holds a plan of the wind deflectors. Turn the
// drum on the right to transfer the outage mark to the next shift.
const oxide=metal.enamel(0x71402f)
const brass=metal.turned(0x96744f)
const dust=metal.grit(0x8f7155)
const kiln=metal.ceramic(0x634537)

function desert(b:Bench){
  const {g,fine}=b,n=fine?19:8
  const fin:V=[.719,.869,-.017]
  cast(g,basalt,[.714,.881,.061],front,.642,1.667,.224,fine,
    {lot:33,ties:[2,5],pitch:.107,batter:[-.118,.371]})
  g.loft(iron,[
    [-1.038,.063,.101,.016,.056],[-.664,.119,.133,.021],
    [.453,.191,.164,.036],[.863,.089,.123,.014],
  ],[0,.846,-.024])
  windBox(b)
  const root:V=[.016,.84,.038]
  g.band(iron,root,-.031,.098,.289,0,.027,n,front)
  g.band(blackened,root,.071,.14,.198,0,.017,n,front)
  g.band(brass,root,.122,.161,.122,.081,.009,n,front)
  g.band(lead,root,.109,.188,.066,0,.006,8,front)
  const loc=(a:number,r:number,z:number)=>add(root,[Math.cos(a)*r,Math.sin(a)*r,z])
  const spans=[[1.39,2.253,.878,0],[2.289,2.894,.987,.024],[2.962,3.643,.76,.038]]
  for(const [i,[lo,hi,r,z]] of spans.entries()){
    // Tapered hard-stops register each leaf at the base. The leaves
    // overlap at their hubs but keep an open slot under their outer rims.
    const d=.166,rim=i===1?kiln:i===0?oxide:iron
    sector(g,rim,root,[
      [-d+z,.206],[-d+z,r-.048],[-.12+z,r],[-.012+z,r-.009],
      [.026+z,r-.053],[.029+z,.263],[.013+z,.206],
    ],fine?28:8,front,lo,hi)
    sector(g,slate,root,[[z,r*.474],[z,r*.916],[z+.044,r*.895],[z+.047,r*.474]],
      fine?34:8,front,lo+.032,hi-.032)
    const tint=i===2?bronze:wash
    const divisions=i===2?5:11
    for(let j=0;j<divisions;j++){
      const t=lo+(hi-lo)*(.093+.804*(j+.5)/divisions)
      const height=(j===2||j===6?.207:.087)*r
      g.beam(j===1?ochre:tint,loc(t,.589*r,z+.047),loc(t,.589*r+height,z+.047),.018,.013,.002)
      if(fine){
        const p=loc(t,.829*r,z+.047)
        g.band(j===1?amber:wax,p,-.006,.011,.008,0,.002,9,front)
        if(j%3===2)socketHead(g,loc(t,.421*r,z+.03),Z,.01)
      }
    }
    const a=lo+.264*(hi-lo)
    const dir:V=[Math.cos(a),Math.sin(a),0]
    const base=loc(a,.84*r,.131)
    g.beam(i===1?lead:iron,loc(a,.183,.117),base,.051,.039,.007)
    g.box(i===0?fire:worn,base,[.092,.083,.045],.006,[dir,[-dir[1],dir[0],0],Z])
    g.band(bronze,base,.012,.039,.029,0,.003,n,front)
    if(fine){
      const cap=add(base,[0,0,.039])
      g.box(blackened,cap,[.032,.01,.006])
      const axis:V=[dir[0],dir[1],0]
      scuff(g,add(add(base,mul(axis,.034)),[0,0,.0225]),add(add(base,mul(axis,.021)),[0,0,.0225]),Z,.004,i+1)
    }
  }
  const post:V=[.412,1.141,.062]
  g.box(iron,post,[.211,1.151,.173],.021)
  for(const t of sides){
    const c=add(post,[.024,.506*t,.047])
    g.box(oxide,c,[.31,.183,.153],.015)
    if(fine)boltSet(g,add(c,[0,0,.0765]),.217,.122,.011)
  }
  const cap:V=[.604,1.613,.107]
  g.box(blackened,cap,[.737,.267,.172],.016)
  g.box(dust,add(cap,[0,-.019,.083]),[.691,.164,.051],.011)
  mark(b,add(cap,[.026,-.017,.1085]),'WINDWARD',.068,blackened)
  const chamber=add(fin,[-.059,.053,.074])
  const h=(x:number,y:number,z:number)=>add(chamber,[x,y,z])
  g.band(black,chamber,-.377,.431,.144,0,.011,n,vertical)
  for(const [i,y] of [-.261,-.121,.026,.171,.314].entries()){
    const p=h(0,y,0)
    g.band(i===3?ink:shade(stained,.818+.154*Math.cos(i*3.31)),p,-.051,.051,.161,.139,.008,n,vertical)
    if(fine){
      g.band(lead,p,-.063,-.046,.158,.129,.003,n,vertical)
      g.box(i===3?ink:worn,add(p,[0,0,.158]),[.107,.083,.016],.006)
      mark(b,add(p,[0,0,.166]),String(i*2+11),.047,pale)
    }
  }
  const rack:V=[.916,1.007,.082]
  g.box(slate,rack,[.123,.703,.122],.011)
  g.box(iron,add(rack,[0,0,.071]),[.082,.617,.061],.006)
  const stem=add(rack,[.011,.156,.089])
  g.box(black,stem,[.156,.093,.061],.009)
  g.box(ochre,add(stem,[0,0,.041]),[.132,.041,.031],.003)
  if(fine)for(let j=0;j<14;j++){
    const p=add(rack,[-.013,.271-.041*j,.1015])
    g.box(j%4?ink:card,p,[j%4?.021:.042,.006,.006])
  }
  const lamp:V=[0,.277,.092]
  g.box(black,lamp,[1.256,.213,.094],.018)
  g.box(oxide,add(lamp,[-.017,.022,.036]),[1.147,.147,.083],.011)
  mark(b,add(lamp,[-.012,.033,.0775]),'BAFFLE CLAIMS',.061,pale)
  for(const t of sides){
    const q=add(lamp,[.523*t,.057,.036])
    g.box(iron,q,[.066,.203,.113],.006)
    if(fine)anchor(b,add(q,[0,.018,.0565]),Z,.011)
  }
  const leg:V=[-.515,.408,-.012]
  g.box(slate,leg,[.083,.483,.133],.009)
  g.beam(oxide,add(leg,[0,.171,0]),[-.111,.793,.029],.068,.086,.008)
  const slot:V=[.713,.378,.113]
  g.box(steelblue,slot,[.409,.276,.128],.028)
  g.box(iron,add(slot,[-.012,.062,.069]),[.284,.066,.061],.008)
  g.box(black,add(slot,[-.029,.061,.094]),[.19,.029,.016],.005)
  mark(b,add(slot,[-.009,-.036,.064]),'LOCK',.047)
  // Output terminals pass through the stone to an enclosed pressure
  // unit. In an empty bay its lower surface can be seen from the street.
  const chamberBack:V=[.338,.621,-.111]
  g.box(lead,chamberBack,[.387,.824,.163],.021)
  const outboard=add(chamberBack,[0,-.107,-.07])
  g.box(slate,outboard,[.294,.493,.079],.011)
  for(let j=0;j<5;j++){
    const y=.359+.079*j
    g.beam(j===2?bronze:steel,[.232,y,-.218],[.442,y+.034,-.217],.031,.012,.003)
  }
  if(fine){
    for(const s of sides){
      const p=add(cap,[.312*s,-.019,.1085])
      socketHead(g,p,Z,.009)
      scuff(g,add(lamp,[.338*s,-.017,.0775]),add(lamp,[.467*s,-.026,.0775]),Z,.014,s,edge)
    }
    const pin=add(slot,[.151,-.048,.064])
    socketHead(g,pin,Z,.016)
    weep(g,pin,[.006,-.048,0],Z,.027,33)
    for(let j=0;j<8;j++)socketHead(g,loc(tau*j/8,.158,.14),Z,.013)
  }
}

// Older repair work predates the addition of polling slates. The
// emergency cell and hard-wired bell remain independent of the register.
function windBox(b:Bench){
  const {g,fine}=b,n=fine?20:8
  const p:V=[-.677,1.117,-.071]
  cast(g,marl,[-.861,1.013,.021],front,.381,1.457,.224,fine,
    {batter:[.037,-.101],ties:[2,5],pitch:.069,lot:91})
  g.loft(ink,[
    [-.423,.111,.171,.016,0,.042],[-.147,.113,.154,.013,.074,.009],
    [.311,.098,.127,.017,.019,-.013],[.681,.093,.148,.013,.044,.033],
  ],add(p,[.053,.543,.019]),lateral)
  const cabinet:V=[-.79,1.468,.095]
  g.box(iron,cabinet,[.484,.708,.147],.019)
  const c=(x:number,y:number,z:number)=>add(cabinet,[x,y,z])
  g.box(blackened,c(.018,.01,.071),[.388,.604,.072],.009)
  const door=c(.016,-.073,.107)
  g.box(oxide,door,[.344,.411,.027],.012)
  const flap=c(.022,-.123,.119)
  g.box(blackened,flap,[.292,.191,.027],.006)
  g.box(soot,add(flap,[0,.019,.008]),[.247,.118,.014],.006)
  mark(b,add(flap,[.007,.031,.015]),'ALARM',.047)
  const lamp=c(-.061,.057,.122)
  g.box(amber,lamp,[.138,.027,.014],.001)
  for(let i=0;i<5;i++){
    const q=c(.012,.157+i*.027,.106)
    g.box(i===0?bronze:iron,q,[.309,.016,.037],.004)
  }
  const frame:Coating=metal.satin(0x625548)
  const cell:V=[-.991,.657,.087]
  g.band(slate,cell,-.451,.51,.061,0,.011,n,vertical)
  for(const y of [-.331,.287]){
    const a=add(cell,[0,y,0])
    g.band(frame,a,-.063,.067,.073,.051,.007,n,vertical)
    g.box(iron,add(a,[.107,-.006,-.023]),[.224,.097,.118],.007)
    if(fine)socketHead(g,add(a,[.156,-.006,.036]),Z,.012)
  }
  const k:V=[-.036,.218,.042]
  formedTube(g,seal,[add(cell,[0,-.441,0]),[-.991,.102,.087],[-.036,.102,.087],
    add(k,[0,.091,.045])],.022,.064,n)
  g.band(bronze,[-.694,.102,.087],-.049,.061,.038,.019,.006,n,lateral)
  const q:V=[.323,.662,.077]
  g.box(slate,q,[.272,.277,.122],.014)
  louvre(b,add(q,[0,.021,.061]),.207,.156,6,slab)
  if(fine){
    boltSet(g,add(door,[0,0,.0135]),.309,.372,.011)
    scuff(g,c(-.09,-.236,.1205),c(.117,-.222,.1205),Z,.009,77,alloy)
    for(const s of sides){
      const anchorPoint=add(cabinet,[.177*s,-.354,-.009])
      socketHead(g,anchorPoint,down[0],.014)
    }
    gland(g,[-.286,.102,.087],X,.022,14)
    const chip:V=[-.863,.629,.021]
    scuff(g,chip,add(chip,[.069,-.183,0]),Z,.014,17,slag)
  }
}
