import { type V,type Coating } from '../../../vessel/geometry'
import { type Car,sides,seal,iron,steel,alloy } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { brake,diode } from '../../../motorpool/shop'
import { end,insert,pin } from '../heavy/form'
import { press,roll } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { consulSeat } from './consulPlan'
import { cast,flint,fog,orbit,silver } from './marqueShell'
import { edge,coal,garnet,type as stamp } from './shop'

// Behind each fibre end is a short extruded light guide. Its end cap
// alone carries the emissive material. No projectors or body returns
// sit ahead of the surveyed light plane on a turning approach.
function bank(b:Car,s:number,q:number){
  const {mid,fine,t}=b
  const f=end(s),front=s>0
  const at=(x:number,y:number,z:number):V=>[q*x,y,s*z]
  const y=front?.646:.704
  const shell=front?orbit:garnet
  const bed=(m:Coating,x:number,v:number,z:number,w:number,h:number,d:number,k:number)=>
    insert(b,m,at(x,v,z),f,w,h,k,d,fine?.003:0)
  bed(coal,.661,y,2.801,.652,.212,.231,.034)
  bed(front?flint:steel,.661,y,2.821,.636,.192,.138,.027)
  bed(shell,.66,y,2.836,.615,.17,.063,.023)

  function laser(x:number,h:number,w:number,rise:number,d:number,turn=false){
    const rim=[at(x,h,2.895),at(x+w,h+rise,2.895),
      at(x+w,h+rise+d,2.895),at(x,h+d,2.895)]
    const band=turn?9:front?diode:brake
    b.rig.skin(turn?0xffaa34:front?0xd6efff:0xff3422,rim,f[0],band)
    // The guide has 7 mm of exposed optical edge. A smoked collar
    // covers the remainder, keyed into the lamp face behind it.
    const strip=(z:number,e:number)=>rim.map(([u,v],j):V=>[
      u+q*(j===1||j===2?e:-e),v+(j<2?-.523:.523)*e,s*z,
    ])
    const collar=turn?.007:.004
    const foot=strip(2.823,collar)
    const sill=mid?strip(2.878,collar):foot
    const trim=mid?strip(2.888,0):foot
    const hints:V[]=[[q*rise,-w,0],[q,0,0],[-q*rise,w,0],[-q,0,0]]
    for(let i=0;i<4;i++){
      const k=(i+1)%4
      sheet(b,turn?orbit:shell,rim[i],rim[k],trim[k],trim[i],hints[i])
      if(mid){
        sheet(b,i===2?flint:cast,trim[i],trim[k],sill[k],sill[i],hints[i])
        sheet(b,turn?orbit:shell,sill[i],sill[k],foot[k],foot[i],hints[i])
      }
    }
  }
  if(front){
    // Four recessed projection wells per headlight. The lower guide
    // turns up at the corner, just inboard of the indicator.
    laser(.395,.583,.438,.006,.018)
    laser(.854,.607,.034,.011,.075)
    if(mid){
      for(let i=0;i<4;i++){
        const x=.451+.106*i,c=at(x,.659+i*.001,2.834)
        t.turn(iron,c,[[-.023,0],[-.023,.049],[.023,.048],[.027,.041],
          [.019,.036],[.019,0]],fine?18:10,f)
        t.turn(fog,c,[[.014,0],[.014,.035],[.031,.033],[.042,.018],[.043,0]],fine?16:10,f)
        if(fine){
          t.band(silver,c,.019,.028,.046,.039,.002,18,f)
          t.beam(alloy,at(x-.031,.665+i*.001,2.864),at(x+.031,.665+i*.001,2.865),.004,.007)
        }
      }
    }else bed(fog,.608,.659,2.854,.401,.066,.039,.011)
  }else{
    // Glazed rear comb, with a single long lower stop bar and four
    // breaks in the top rail. A short reversing lens is left unlit.
    laser(.383,.642,.498,.006,.029)
    laser(.689,.722,.194,.005,.022)
    bed(fog,.521,.739,2.857,.221,.037,.034,.007)
    if(mid){
      for(let i=0;i<5;i++){
        const u=.401+i*.111
        bed(i%2?garnet:cast,u,.697,2.842,.076,.032,.014,.006)
        if(fine)bed(garnet,u,.698,2.847,.059,.019,.013,.003)
      }
    }
  }
  laser(.912,y-.061,.037,.018,.099,true)
  if(!mid)return
  edge(b,at(.638,y+.093,2.844),f,b.accent,.543,.013,.035,.003)
  if(fine)for(const v of [-1,1])pin(b,at(.972,y+.052*v,2.818),f,.006,steel)
}

// Active lower intake, a deep black surround, and a recessed bank of
// cooling shutters. The central grille falls back below the badge.
function nose(b:Car){
  const {t,mid,fine}=b
  const f=end(1)
  insert(b,flint,[0,.611,2.791],f,.789,.392,.051,.216,.014)
  insert(b,coal,[0,.61,2.808],f,.738,.353,.042,.079,.008)
  insert(b,seal,[0,.339,2.816],f,1.285,.13,.039,.137,.012)
  if(!mid){
    insert(b,steel,[0,.554,2.821],f,.593,.159,.016,.046)
    return
  }
  for(const q of sides){
    // Each vane is a folded blade with two different reflections.
    const n=fine?10:6
    for(let j=0;j<n;j++){
      const x=q*(j+.475)*.328/n
      const y=Math.abs(x)>.191?.747:.667
      const lo=.459+.024*(x*x)
      const reach=2.839-.147*x*x
      const a:V=[x-q*.01,lo,2.794],c:V=[x,lo+.013,reach],
        e:V=[x,y-.019,reach],r:V=[x-q*.01,y,2.794],d:V=[x+q*.007,lo+.004,2.796],
        u:V=[x+q*.007,y,2.796]
      const toe=(v:V,k:number):V=>[v[0]+q*k,v[1],v[2]]
      const w=fine?.0026:.0043
      sheet(b,j%3===0?steel:flint,a,toe(c,-w),toe(e,-w),r,[-q,0,.45])
      sheet(b,silver,toe(c,-w),toe(c,w),toe(e,w),toe(e,-w),[0,0,1])
      sheet(b,cast,toe(c,w),d,u,toe(e,w),[q,0,.39])
    }
    edge(b,[q*.803,.421,2.79],f,coal,.263,.108,.115,.026)
    for(const y of [.397,.434]){
      t.beam(flint,[q*.714,y,2.794],[q*.884,y+.007,2.795],.012,.034)
    }
    if(fine)pin(b,[q*.717,.505,2.765],f,.021,iron)
  }
  for(const h of [.321,.357])t.beam(cast,[-.573,h,2.819],[.573,h,2.819],.014,.029)
  if(fine)for(const q of sides)for(const u of [.274,.521]){
    t.beam(steel,[q*u,.295,2.813],[q*u,.384,2.813],.022,.024)
  }
}

// Stock 72 in the centre is the actual numbered registration die.
// Keep its live digit pair clear of the permanent civic punches. LC is
// the licensed long-base carriage class, independent of the fleet unit.
function registration(b:Car,h:number){
  const f=end(-1),at=(u:number,y:number,d:number):V=>[-u,h+y,-d]
  insert(b,metal.enamel(0xb9b59e),at(0,0,2.848),f,.454,.177,.009,.031,.004)
  if(!b.mid)return
  const region=b.theme==='ice'?'FST':b.theme==='badlands'?'COP':'RNG'
  const district=metal.amber(b.theme==='ice'?0x294353:b.theme==='badlands'?0x643826:0x1d4038)
  const white=metal.cord(0xd1d2c8)
  for(const q of sides){
    const left=q<0
    const u=q*.152
    insert(b,iron,at(0,q*.073,2.854),f,.436,.025,.005,.026,.003)
    insert(b,flint,at(u,0,2.852),f,.127,.114,.011,.024,.004)
    insert(b,left?district:cast,at(u,0,2.856),f,.117,.101,.008,.014,.003)
    stamp(b,at(u,.006,2.856),f,left?region:'LC',.088,.036,white)
    if(b.fine){
      const span=left?.039:.026
      b.t.beam(left?silver:b.accent,at(u-span,-.026,2.857),at(u+span,-.026,2.857),.005,.005)
      for(const r of sides)pin(b,at(q*.197,r*.032,2.856),f,.0037,steel)
    }
  }
}

// The lower valance is a replaceable skid and tow cassette. The boot
// latch and registration die occupy separate recesses in the rear face.
function tail(b:Car){
  const {t,mid,fine}=b
  const f=end(-1),h=.498
  insert(b,iron,[0,.667,-2.817],f,.747,.498,.036,.183,.013)
  insert(b,seal,[0,h,-2.839],f,.539,.23,.024,.127,.009)
  registration(b,h)
  insert(b,garnet,[0,.885,-2.841],f,.691,.027,.006,.094,.002)
  for(const q of sides){
    insert(b,cast,[q*.674,.343,-2.788],f,.424,.115,.029,.122,.007)
    insert(b,seal,[q*.68,.341,-2.8],f,.384,.082,.017,.058,.004)
    if(!mid)continue
    edge(b,[q*.677,.349,-2.807],f,flint,.329,.021,.022,.004)
    edge(b,[q*.144,.604,-2.856],f,iron,.077,.021,.047,.006)
    t.beam(steel,[q*.382,.467,-2.756],[q*.93,.46,-2.734],.015,.033)
    if(!fine)continue
    edge(b,[q*.144,.598,-2.857],f,alloy,.053,.008,.018,.002)
    for(const d of sides)pin(b,[q*.247,h+.062*d,-2.839],f,.009,alloy)
    pin(b,[q*.476,.486,-2.762],f,.018,coal)
    for(let i=0;i<3;i++){
      const x=q*(.103+i*.121)
      t.beam(iron,[x,.23,-2.368],[x,.247,-2.748],.059,.021,.005)
    }
  }
}

// A single perimeter stamping returns from the light guide into the
// wing. The leading plane of the optics remains the lamp datum even
// though the metal now runs within 6 mm of it. The lip closes the
// guide above and below and hands the side marker round the corner.
function returnLip(b:Car,s:number,q:number){
  const {t,mid,fine}=b
  const y=s>0?.646:.704
  // Half span, depth, radial normal and clear opening at that station.
  const path=[
    [.342,2.861,0,1,.101],[.424,2.879,0,1,.099],
    [.812,2.887,0,1,.097],[.929,2.886,.066,.998,.091],
    [.965,2.881,.265,.964,.087],[.993,2.868,.584,.812,.079],
    [1.016,2.846,.817,.577,.068],[1.032,2.815,.958,.286,.057],
    [1.04,2.774,.996,.094,.052],[1.043,2.692,1,0,.046],
    [1.032,2.599,.981,-.192,.037],[1.011,2.509,.967,-.255,.012],
  ]
  const ids=fine?path.map((_,i)=>i):mid?[0,1,2,4,5,6,7,8,9,11]:[0,3,5,7,9,11]
  const p=(j:number,v:number,d:number):V=>{
    const [x,z,nx,nz]=path[j]
    // The concealed root recedes diagonally inside the tight elbow.
    // A radial pull here would cross the local radius and fold back.
    const root=Math.min(0,d+.046)
    return [q*(x+nx*(d-root)+root*.47),y+v,s*(z+nz*(d-root)+root*.53)]
  }
  const lip=(k:number)=>{
    const rows=ids.map(j=>{
      const h=path[j][4]
      const a=(u:number,d:number)=>p(j,k*(h+u),d)
      if(!mid)return [a(-.004,-.088),a(.008,0),a(.056,-.009),a(.111,-.157)]
      return [a(-.004,-.106),a(0,-.012),a(.006,0),a(.023,-.001),
        a(.043,-.006),a(.065,-.022),a(.079,-.048),a(.093,-.114),a(.071,-.204)]
    })
    if(mid){
      press(b,iron,rows,s*q*k,0,1)
      press(b,k>0?b.accent:cast,rows,s*q*k,1,2)
      press(b,b.ink,rows,s*q*k,2,8)
    }else press(b,b.ink,rows,s*q*k)
    // Fold the light bed into the opaque head and tail stampings.
    for(const a of [0,rows.length-1]){
      const j=ids[a]
      const c=p(j,k*(path[j][4]+.034),-.092)
      const hint:V=a?[0,0,-s]:[-q,0,0]
      const row=rows[a]
      for(let i=1;i<row.length;i++)t.face([c,row[i-1],row[i]],b.ink,hint)
      t.face([c,row.at(-1)!,row[0]],iron,hint)
    }
  }
  lip(1);lip(-1)
  const tail=s<0
  const ends=ids.slice(ids.findIndex(i=>i>=4))
  const section=mid?[
    [-1.084,-.068],[-.914,-.021],[-.743,-.021],[-.712,-.015],[-.534,-.015],
    [-.43,-.021],[-.311,-.014],[.291,-.014],[.38,-.019],[.909,-.023],[1.082,-.064],
  ]:[[-1.084,-.064],[.002,-.014],[1.082,-.064]]
  // The return-lens heel ends 14 mm before the closure of the lip.
  // Its back flange can then slide underneath the separate metal cap.
  const glass=(j:number,k:number,d:number)=>{
    const v=p(j,path[j][4]*k,d)
    if(j===path.length-1)v[2]+=s*.014
    return v
  }
  const bevel=ends.map(j=>section.map(([k,d])=>glass(j,k,d)))
  if(mid){
    press(b,coal,bevel,s*q,0,2)
    press(b,kick,bevel,s*q,2,4)
    press(b,orbit,bevel,s*q,4,6)
    press(b,tail?garnet:brass,bevel,s*q,6,7)
    press(b,tail?garnet:flint,bevel,s*q,7,10)
  }else press(b,tail?garnet:flint,bevel,s*q)
  for(const k of [0,ends.length-1]){
    const j=ends[k],row=bevel[k]
    const v:V=k?[0,0,-s]:[-q,0,0]
    const base=(i:number)=>glass(j,section[i][0],-.123)
    for(let i=1;i<row.length;i++)sheet(b,cast,row[i-1],row[i],base(i),base(i-1),v)
  }
}

const brass=metal.glass(0x975c28),kick=metal.satin(0x5a5d59)

function bootSeam(b:Car){
  const {t,mid,fine}=b
  const stations=[[-.979,2.693],[-.961,2.79],[-.935,2.837],[-.879,2.872],
    [-.754,2.882],[0,2.884],[.754,2.882],[.879,2.872],[.935,2.837],[.961,2.79],[.979,2.693]]
  if(!mid){
    const seam=[0,2,4,5,6,8,10].map(j=>{
      const [x,z]=stations[j]
      const p=(d:number,v:number):V=>[x,.926-.022*x*x+v,-z+d]
      return [p(.108,-.025),p(.006,-.022),p(0,.009),p(.111,.041)]
    })
    press(b,seal,seam,-1,0,1)
    press(b,silver,seam,-1,1,2)
    press(b,b.ink,seam,-1,2,3)
    return
  }
  const row=stations.map(([x,z])=>{
    const p=(d:number,v:number):V=>[x,.926-.022*x*x+v,-z+d]
    return [p(.124,-.023),p(.014,-.022),p(.009,-.006),p(.002,-.005),
      p(0,.007),p(.008,.012),p(.109,.042)]
  })
  press(b,seal,row,-1,0,2)
  press(b,silver,row,-1,2,5)
  press(b,b.ink,row,-1,5,6)
  for(const q of sides){
    const x=q*.901
    t.beam(seal,[x,.909,-2.844],[x*.978,.958,-2.602],.014,.011)
    t.beam(seal,[x*.978,.958,-2.602],[x*.928,1.046,-2.237],.012,.014)
    if(fine){
      const p:V=[q*.316,.864,-2.863]
      insert(b,seal,p,end(-1),.056,.023,.004,.069,.003)
      pin(b,[p[0],.866,-2.865],end(-1),.008,silver)
    }
  }
}

export function consulEnds(b:Car){
  for(const s of sides){
    const rear=s<0,lip=rear?.089:0,axis=end(s)
    roll(b,b.ink,[
      [s*2.468,1.019,.289,.073,0,.579+lip*.251],
      [s*2.592,1.024,.288,.061,0,.578+lip*.265],
      [s*2.723,.994,.261,.057,0,.579+lip*.361],
      [s*2.765,.973,.245,.049,0,.586+lip*.405],
    ],true)
    roll(b,coal,[
      [s*2.439,.903,.054,.028,0,.273],[s*2.631,.978,.062,.036,0,.265],
      [s*2.747,.938,.057,.025,0,.265],[s*2.821,.752,.031,.019,0,.263],
    ])
    // A narrow return rolls over the hidden seam between the hood
    // and the lamp bowls. The rear lid is a separate, flatter tool.
    if(rear)roll(b,b.ink,[
      [-2.551,.922,.071,.034,0,.893],[-2.68,.973,.068,.031,0,.897],
      [-2.787,.936,.062,.028,0,.897],[-2.844,.844,.041,.021,0,.899],
    ],true)
    else if(b.mid)roll(b,b.ink,[
      [2.509,.943,.078,.048,0,.814],[2.621,.984,.068,.044,0,.806],
      [2.72,.981,.065,.041,0,.807],[2.787,.951,.06,.034,0,.809],
      [2.818,.914,.054,.027,0,.808],[2.839,.871,.043,.024,0,.81],
      [2.848,.784,.032,.022,0,.818],[2.856,.516,.028,.019,0,.817],
    ],true)
    else roll(b,b.ink,[
      [2.509,.943,.078,.048,0,.814],[2.68,.981,.068,.041,0,.807],
      [2.802,.934,.057,.032,0,.808],[2.847,.784,.04,.023,0,.811],
    ],true)
    if(b.mid){
      // Removable absorber in the lower corner scoop. The polished
      // moulding wraps onto the underside instead of hanging clear.
      roll(b,iron,[
        [s*2.604,.879,.047,.017,0,.313],[s*2.744,.937,.041,.018,0,.326],
        [s*2.768,.91,.039,.015,0,.326],[s*2.782,.803,.022,.012,0,.323],
      ],true)
    }
    const y=consulSeat(s)
    insert(b,b.ink,[0,y,s*2.843],axis,.386,.128,.021,.196,.005)
    insert(b,orbit,[0,y,s*2.85],axis,.331,.104,.009,.028,.003)
    for(const q of sides){
      bank(b,s,q)
      returnLip(b,s,q)
      if(!b.mid)continue
      roll(b,b.ink,[
        [s*2.549,.063,.159,.034,q*.95,.47],[s*2.661,.066,.157,.031,q*.973,.471],
        [s*2.738,.061,.147,.026,q*.962,.478],[s*2.777,.045,.112,.024,q*.936,.461],
      ],true)
      b.t.beam(b.accent,[q*.502,.289,s*2.793],[q*.884,.297,s*2.748],.014,.037)
    }
  }
  nose(b)
  tail(b)
  bootSeam(b)
}
