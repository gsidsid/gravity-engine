import { type Car, alloy, iron, seal, sides, steel } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { brake, diode } from '../../../motorpool/shop'
import { end, flank, insert, pin, shell, top } from '../heavy/form'
import { press, roll } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { cast, flint, fog, orbit, paint, silver } from './marqueShell'
import { coal, garnet, scrub, type } from './shop'
import { d2Badge } from './d2Plan'

const coral=metal.glass(0xad3123),honey=metal.glass(0xca7832)
const hook=paint(0xb07138,.451),wire=metal.satin(0x676861)

// Two isolated seal beds, a deep projector at the front and a vertical
// brake repeater at the rear. The amber indicator turns the outboard
// corner. Only electrically live surfaces use a schedule channel.
function cassette(b:Car,s:number,q:number){
  const {t,mid,fine}=b
  const face=end(s),rear=s<0
  const at=(x:number,y:number,z:number):V=>[q*x,y,s*z]
  const body=rear?garnet:orbit
  const beam=(x:number,y:number,w:number,h:number,turn=false)=>{
    const pts=(z:number,d:number)=>[at(x-d,y-d,z),at(x+w+d,y-d,z),
      at(x+w+d,y+h+d,z),at(x-d,y+h+d,z)]
    const lens=pts(2.895,0),bed=pts(2.875,.008)
    b.rig.skin(turn?0xffb341:rear?0xfc4526:0xd6ecfa,lens,face[0],turn?9:rear?brake:diode)
    const edges:V[]=[[0,-1,0],[q,0,0],[0,1,0],[-q,0,0]]
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      sheet(b,turn?honey:rear?coral:steel,lens[j],lens[k],bed[k],bed[j],edges[j])
    }
  }
  const h=rear?.689:.68
  if(mid){
    insert(b,coal,at(.731,h,2.873),face,.474,.263,.042,.173,.015)
    insert(b,flint,at(.731,h,2.88),face,.423,.219,.028,.037,.007)
    insert(b,body,at(.731,h,2.884),face,.402,.201,.023,.017,.004)
  }else t.box(body,at(.731,h,2.839),[.419,.211,.09])
  if(rear){
    beam(.574,.62,.041,.141)
    beam(.647,.619,.038,.139)
    beam(.717,.619,.039,.14)
    beam(.81,.69,.093,.048,true)
    if(mid){
      insert(b,fog,at(.857,.639,2.886),face,.118,.057,.008,.018)
      t.beam(silver,at(.811,.643,2.887),at(.891,.643,2.887),.006,.009)
    }
  }else{
    beam(.584,.724,.224,.021)
    beam(.836,.647,.057,.069,true)
    if(!mid)return
    const c=at(.682,.655,2.856)
    for(const u of [-.069,.069]){
      const p:V=[c[0]+q*u,c[1],c[2]]
      t.turn(cast,p,[[.013,0],[.013,.053],[.031,.054],[.037,.048],[.033,.042],[.017,0]],fine?22:mid?14:8,face)
      if(mid){
        t.turn(fog,p,[[.022,0],[.022,.043],[.032,.041],[.036,.028],[.037,0]],fine?20:10,face)
        if(fine)t.beam(silver,[p[0]-.029,.663,c[2]+.035],[p[0]+.029,.661,c[2]+.035],.004,.004)
      }
    }
  }
  if(fine)for(const x of [.537,.926])for(const v of [-.073,.073])
    pin(b,at(x,h+v,2.88),face,.006,steel)
}

function badge(b:Car,s:number){
  const y=d2Badge(s),f=end(s)
  insert(b,cast,[0,y,s*2.848],f,.446,.153,.019,.227,b.mid?.009:0)
  insert(b,b.ink,[0,y,s*2.863],f,.389,.113,.011,.052,b.mid?.006:0)
  if(b.fine)for(const q of sides)pin(b,[q*.164,y,s*2.863],f,.01,steel)
  if(s>0)return
  insert(b,seal,[0,.502,-2.866],f,.542,.223,.021,.151,b.mid?.007:0)
  insert(b,metal.enamel(0xc4c4ba),[0,.498,-2.874],f,.466,.173,.009,.043,b.mid?.003:0)
  if(!b.mid)return
  for(const q of sides){
    b.t.box(iron,[q*.144,.604,-2.869],[.066,.026,.049],.005)
    if(b.fine){
      b.t.box(fog,[q*.144,.59,-2.881],[.046,.009,.013])
      pin(b,[q*.243,.502,-2.866],f,.01,alloy)
    }
  }
}

function bar(b:Car,s:number){
  const {t,mid,fine}=b
  // The impact beam rolls up at each end. Hard rubber caps project
  // past the two removable eyes, leaving the fairlead mouths open.
  const plane=end(s)
  shell(b,iron,[[2.481,.813,.435,.842,.114,.041],[2.672,1.011,.407,.876,.098,.06],
    [2.791,1.024,.406,.843,.109,.044],[2.838,.981,.447,.829,.088,.029]],
    [0,0,0],plane,[seal,cast,iron,cast,flint,cast,iron,cast])
  for(const q of sides){
    const p=(x:number,y:number,z:number):V=>[x*q,y,s*z]
    // Keyed corners wrap the lamp aperture back to the folded wing.
    roll(b,cast,[[s*2.388,.193,.189,.021,q*.727,.662],
      [s*2.515,.241,.211,.041,q*.746,.684],
      [s*2.748,.225,.199,.034,q*.787,.674],
      [s*2.854,.211,.155,.025,q*.773,.688]],true)
    if(mid)roll(b,coal,[[s*2.423,.143,.057,.014,q*.753,.523],
      [s*2.63,.249,.066,.023,q*.749,.488],
      [s*2.828,.247,.048,.017,q*.738,.488],
      [s*2.883,.197,.032,.013,q*.697,.493]],true)
    else t.box(coal,p(.703,.489,2.824),[.374,.063,.111])
    cassette(b,s,q)
    if(!mid)continue
    // Replaceable cheek and inboard load pin for a short recovery
    // strop. The pin shoulder bears between the two cast lugs.
    for(const u of [-.039,.039]){
      const x=.38+u
      t.beam(iron,p(x,.592,2.761),p(x,.496,2.86),.036,.049,.008)
      t.pipe(hook,p(x-.017,.497,2.856),p(x+.017,.497,2.856),.036,fine?16:8)
    }
    t.pipe(steel,p(.309,.497,2.856),p(.451,.497,2.856),.023,fine?12:8)
    if(fine){
      t.pipe(alloy,p(.447,.497,2.856),p(.459,.497,2.856),.026,6)
      t.pipe(seal,p(.304,.497,2.856),p(.317,.497,2.856),.026,8)
      pin(b,p(.373,.632,2.838),plane,.014,steel)
      scrub(b,p(.698,.486,2.883),plane,.151,.019,q*21+s)
    }
  }
}

// Folded weather lip over the wheel arch. It laps the door skin and
// bonnet before turning around the forward side marker, so the lower
// termination of the cowl cannot open a dark triangular slit.
function weatherRail(b:Car,s:number){
  const {t,fine}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const land=[
    [1.302,.947,1.067,.025],[1.355,.971,1.061,.043],[1.537,.979,1.053,.053],
    [1.939,.987,1.048,.038],[2.296,.985,1.032,.052],[2.533,.971,1.006,.071],
    [2.644,.94,.969,.061],[2.681,.914,.951,.041],
  ]
  const rows=land.map(([z,x,y,h])=>{
    const at=(w:number,k:number)=>p(x+w,y+h*k,z)
    return [at(-.117,-.626),at(-.016,-.753),at(.002,-.538),at(.008,.118),
      at(.004,.643),at(-.009,.939),at(-.033,1),at(-.122,.797)]
  })
  press(b,iron,rows,-s,0,2)
  press(b,b.ink,rows,-s,2,7)
  for(const j of [0,rows.length-1])t.face(rows[j],b.ink,[0,0,j?1:-1])
  if(!fine)return
  const face=flank(s)
  insert(b,coal,p(.998,1.016,2.402),face,.228,.069,.018,.068,.006)
  insert(b,honey,p(1.003,1.016,2.405),face,.174,.032,.01,.018,.003)
  for(const [z,x] of [[1.379,.98],[1.487,.985]])pin(b,p(x,1.065,z),face,.01,steel)
}

// A separate bonnet, cab seal, intake surround and removable winch
// cradle. The lower cooling grille can be lifted out with the drum
// fitted. The brow has a milled fastening strip rather than a lens.
function bonnet(b:Car){
  const {t,mid,fine}=b
  shell(b,coal,[[1.237,.452,.471,1.133,.061,.049],[1.502,.394,.486,1.124,.049,.05],
    [2.419,.384,.497,1.127,.041,.049],[2.705,.772,.569,1.116,.107,.042]])
  roll(b,b.ink,[[1.288,.913,.081,.031,0,1.132],[1.529,.936,.091,.034,0,1.146],
    [1.713,.966,.116,.053,0,1.154],[1.991,.968,.131,.057,0,1.138],
    [2.276,.963,.149,.051,0,1.117],[2.567,.947,.201,.079,0,1.04],
    [2.707,.899,.193,.076,0,1.033],[2.779,.801,.152,.052,0,1.014]],true)
  roll(b,b.ink,[[1.695,.623,.043,.013,0,1.259],[1.826,.688,.052,.019,0,1.284],
    [2.425,.68,.046,.022,0,1.255],[2.686,.649,.041,.013,0,1.216],
    [2.76,.57,.032,.019,0,1.179]],true)
  const f=end(1)
  insert(b,coal,[0,.974,2.814],f,1.433,.376,.031,.168,mid?.019:0)
  if(mid)insert(b,seal,[0,.953,2.819],f,1.35,.306,.014,.127)
  for(const q of sides){
    const p=(x:number,y:number,z:number):V=>[q*x,y,z]
    if(mid)t.beam(cast,p(.704,1.166,1.754),p(.717,1.187,2.474),.096,.117,mid?.014:0)
    if(mid)t.beam(iron,p(.717,1.187,2.44),p(.712,1.145,2.707),.071,.083,mid?.011:0)
    if(mid)t.beam(iron,p(.459,.794,2.808),p(.475,1.112,2.803),.061,.069,mid?.009:0)
    if(!mid)continue
    weatherRail(b,q)
    for(const [z,y] of [[1.905,1.295],[2.508,1.242]]){
      insert(b,cast,p(.769,y,z),top,.139,.118,.013,.092,.005)
      t.beam(flint,p(.738,y+.004,z),p(.793,y+.009,z),.016,.028,.003)
      if(fine)pin(b,p(.817,y,z),top,.008,steel)
    }
    t.beam(flint,p(.84,1.203,1.856),p(.856,1.159,2.392),.041,.032)
    t.beam(honey,p(.829,1.178,2.643),p(.847,1.188,2.541),.021,.033)
    if(fine){
      for(const z of [1.861,1.951,2.039,2.127]){
        const y=1.284+.068*(2.59-z)
        t.beam(iron,p(.379,y,z),p(.608,y-.006,z-.006),.047,.044)
        t.beam(flint,p(.41,y+.018,z),p(.588,y+.014,z-.007),.019,.018)
      }
    }
  }
  if(!mid)return
  for(let j=0;j<6;j++){
    const h=.866+j*.046
    t.beam(j===5?flint:cast,[-.653,h-.01,2.836],[.653,h-.01,2.836],.046,.02)
    if(fine)t.beam(iron,[-.642,h-.004,2.8475],[.642,h-.004,2.8475],.011,.008)
  }
  // Split brass fairlead and a visible run of steel cable.
  insert(b,seal,[0,.671,2.849],f,.572,.198,.034,.123,.01)
  for(const q of sides){
    t.pipe(steel,[-.197,.67+q*.052,2.867],[.197,.67+q*.052,2.867],.022,fine?14:8)
    t.pipe(flint,[.232*q,.593,2.865],[.232*q,.748,2.865],.028,fine?14:8)
    if(fine)pin(b,[.266*q,.736,2.849],f,.012,alloy)
  }
  if(fine){
    t.pipe(wire,[-.166,.67,2.818],[.159,.67,2.876],.012,10)
    t.pipe(hook,[.069,.67,2.859],[.175,.67,2.875],.02,10)
  }
}

function stern(b:Car){
  const {t,mid,fine}=b
  shell(b,cast,[[-2.774,.873,.699,1.113,.059,.026],[-2.681,.931,.683,1.117,.026,.021],
    [-2.379,.921,.713,1.114,.079,.019]])
  const a=end(-1)
  if(mid){
    insert(b,coal,[0,.708,-2.852],a,.573,.105,.012,.09,.006)
    type(b,[0,.708,-2.852],a,'HARROW',.416,.064,silver)
    for(const q of sides){
      t.box(iron,[q*.677,.952,-2.779],[.413,.139,.044],.009)
      for(let j=0;j<3;j++)t.beam(flint,[q*.512,.91+.04*j,-2.797],[q*.828,.91+.04*j,-2.797],.019,.016)
    }
  }
  if(fine){
    t.turn(iron,[0,.985,-2.761],[[-.022,0],[.058,.041],[.074,.033],[.074,0]],18,a)
    t.pipe(fog,[0,.985,-2.829],[0,.985,-2.843],.025,16)
  }
}

export function d2Ends(b:Car){
  bonnet(b)
  stern(b)
  for(const s of sides){
    bar(b,s)
    badge(b,s)
  }
}
