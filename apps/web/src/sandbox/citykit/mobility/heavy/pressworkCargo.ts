import { type Car,seal,iron,steel,sides } from '../../../urban/fleet/schedule'
import { type V,X,Y,Z } from '../../../vessel/geometry'
import { castText } from '../../letterpress/cast'
import { formedTube } from '../../../port/metalwork'
import { amber, flank, front, grit, hydraulic, insert, oil, pin, shell } from './form'
import { airChannel } from './pressingReefer'
import { cheek, hem, obsidian, white } from '../motor/die'

// The long cold store service door is on the opposite side from the
// delivery hatch. It contains the removable glycol rail with a real
// thermal return through the outside edge of the container frame.
export function coldSpine(b:Car){
  const { t,mid,fine,theme }=b
  const face=flank(-1)
  const x=-1.142
  insert(b,iron,[-1.12,1.917,-1.365],face,1.972,1.141,.102,.061,.017)
  insert(b,b.ink,[x,1.927,-1.366],face,1.924,1.092,.093,.046,.016)
  cheek(b,-1,1.156,b.livery,[[-2.239,1.637],[-2.239,2.236],[-2.11,2.365],
    [-.836,2.365],[-.684,2.213],[-.684,1.786],[-.833,1.637]],.047,.012)
  if(!mid)return
  insert(b,hydraulic,[-1.167,1.994,-.558],face,.177,.752,.041,.063,.009)
  insert(b,oil,[-1.173,2.079,-.561],face,.103,.411,.016,.033,.004)
  t.box(amber,[-1.179,2.208,-.563],[.013,.068,.073])
  const lines:V[]=[[-1.098,1.324,-2.138],[-1.159,1.37,-2.138],
    [-1.159,1.49,-2.138],[-1.159,1.49,-.616],[-1.159,1.732,-.616]]
  formedTube(t,seal,lines,.029,.047,fine?12:8)
  t.pipe(steel,[-1.159,1.49,-1.901],[-1.159,1.49,-.917],.034,12)
  for(const z of [-1.944,-.868]){
    t.box(iron,[-1.142,1.496,z],[.104,.156,.068],.011)
    if(fine)pin(b,[-1.194,1.541,z],face,.01)
  }
  // Distinct two-colour diagonal band marks the cryogenic disconnect.
  for(const z of [-1.992,-1.874]){
    t.beam(b.accent,[-1.155,1.763,z],[-1.155,2.247,z+.222],.049,.063)
    if(fine)t.beam(iron,[-1.187,1.812,z+.02],[-1.187,2.201,z+.201],.016,.019)
  }
  castText(t,theme,'COLD',.734,.171,iron,[-1,0,0],
    (u,v,d)=>[-1.161-d,2.088+v,-1.196+u],.009,hydraulic,true)
  // Pair of capped charge ports and a nickel vapour return. Each
  // hard line lands on the same manifold below the insulated door.
  insert(b,iron,[-1.167,1.801,-1.18],face,.774,.189,.028,.046,.006)
  insert(b,oil,[-1.174,1.801,-1.181],face,.721,.142,.018,.028)
  t.pipe(steel,[-1.166,1.809,-1.443],[-1.166,1.809,-.937],.026,fine?12:8)
  t.pipe(hydraulic,[-1.164,1.804,-1.375],[-1.164,1.804,-1.013],.034,fine?14:8)
  for(const z of [-1.458,-.903]){
    t.pipe(hydraulic,[-1.144,1.49,z],[-1.144,1.781,z],.028,fine?12:8)
    t.pipe(steel,[-1.119,1.494,z],[-1.161,1.494,z],.029,8)
    t.pipe(steel,[-1.112,1.802,z],[-1.189,1.802,z],.056,fine?16:8)
    if(fine){
      t.pipe(iron,[-1.184,1.802,z],[-1.194,1.802,z],.044,10)
      t.pipe(z< -1.1?amber:hydraulic,[-1.19,1.802,z],[-1.198,1.802,z],.033,8)
    }
  }
  if(fine){
    for(const y of [1.793,1.991])
      t.pipe(steel,[-1.163,y,-.565],[-1.184,y,-.565],.027,10)
  }
}

// A ram-air duct accelerates incoming air *over* the cab. Keep the
// evaporator visible between two full-depth vanes. Water leaves by the
// outer gutter of the vane rather than draining onto the windshield.
export function airDam(b:Car){
  const {t,mid}=b
  for(const s of sides){
    if(mid){airChannel(b,s);continue}
    shell(b,b.ink,[
      [1.209,.081,2.475,2.753,.027,.043,s*.76],
      [1.517,.143,2.344,2.691,.061,.059,s*.763],
      [1.924,.156,2.276,2.538,.044,.062,s*.792],
      [2.388,.163,2.303,2.461,.032,.041,s*.819],
      [2.619,.116,2.277,2.384,.031,.021,s*.842],
    ])
    t.loft(iron,[
      [1.361,.046,.041,.021,s*.805,2.68],
      [1.622,.051,.039,.019,s*.826,2.624],
      [2.017,.054,.033,.015,s*.848,2.5],
      [2.389,.042,.031,.012,s*.872,2.431],
      [2.544,.037,.022,.013,s*.888,2.378],
    ],[0,0,0],[Z,X,Y])
  }
}

// Offset tractor. A full-height replaceable radiator side bridge has
// its own guard and two accessible tensioners. The lower rack holds
// independent couplings clear of the kingpin entry path from -Z.
export function tractorRack(b:Car){
  const {t,mid,fine}=b
  shell(b,hydraulic,[
    [.541,.139,.928,1.559,.048,.067,.749],
    [.722,.201,1.013,1.867,.084,.109,.768],
    [.809,.196,1.178,1.948,.061,.076,.763],
    [.936,.191,1.354,1.927,.047,.044,.709],
    [1.011,.161,1.542,1.817,.062,.044,.695],
  ])
  const f=flank(1)
  insert(b,grit,[.958,1.573,.815],f,.264,.467,.043,.097,.01)
  t.loft(b.ink,[
    [.607,.189,.033,.016,.714,1.643],
    [.777,.266,.067,.032,.749,1.937],
    [.946,.233,.068,.034,.709,1.968],
    [1.037,.199,.031,.018,.664,1.881],
  ],[0,0,0],[Z,X,Y])
  for(const s of sides){
    // Fleets can approach the lock from either side, with a removable
    // wear strip and heat-shield fins following the fender crown.
    const x=s*.875
    shell(b,iron,[
      [-2.719,.089,.917,1.024,.033,.021,x],[-2.438,.157,1.013,1.139,.026,.061,x],
      [-1.873,.138,1.056,1.174,.031,.032,x],[-1.041,.126,1.032,1.16,.051,.037,x],
      [-.82,.086,1.006,1.099,.021,.027,x],
    ])
    if(!mid)continue
    t.loft(grit,[
      [-2.522,.073,.025,.011,x,1.096],[-2.388,.115,.04,.021,x,1.121],
      [-1.106,.115,.04,.022,x,1.151],[-.976,.068,.019,.011,x,1.108],
    ],[0,0,0],[Z,X,Y])
    for(const z of [-2.272,-1.117])t.box(steel,[x,1.153+(z+2.27)*.025,z],[.267,.041,.051],.007)
    if(fine)for(let j=0;j<5;j++)
      t.beam(hydraulic,[x+s*.086,1.17+j*.004,-2.173+j*.19],
        [x-s*.087,1.16+j*.004,-2.118+j*.19],.037,.047,.006)
  }
  if(!mid)return
  for(const y of [1.492,1.673]){
    insert(b,oil,[.97,y,.828],f,.224,.114,.024,.032,.006)
    for(const q of sides)t.box(steel,[.969,y+.028*q,.818],[.028,.014,.166])
  }
  // Intake louvres and its high handhold clear the offset driver's mirror.
  hem(b,grit,[[.985,1.507,2.143],[1.033,1.579,2.214],
    [1.033,1.544,2.547],[.95,1.463,2.702]],.049,.061)
  insert(b,obsidian,[.712,1.939,1.039],front,.276,.053,.014,.138,.005)
  insert(b,amber,[.712,1.939,1.044],front,.213,.031,.009,.03)
  if(fine)for(const y of [1.38,1.847])pin(b,[y<1.5?.964:.946,y,.763],f,.021)
}

// Clamshell compression toggles. Their linkage bears on the folded
// lower edge of the dump door and the upper pin stays on the hopper.
export function tailgate(b:Car){
  const {t,mid,fine}=b
  for(const s of sides){
    const pt=(x:number,y:number,z:number):V=>[x*s,y,z]
    shell(b,iron,[
      [-2.027,.064,1.047,1.313,.019,.026,s*.51],
      [-1.962,.111,.977,1.391,.034,.052,s*.507],
      [-1.802,.084,.969,1.352,.033,.028,s*.53],
    ])
    t.beam(hydraulic,pt(.512,1.083,-2.011),pt(.573,1.594,-1.973),.064,.074,.011)
    t.pipe(steel,pt(.464,1.567,-1.979),pt(.666,1.567,-1.979),.051,mid?12:8)
    t.pipe(amber,pt(.461,1.17,-2.026),pt(.579,1.17,-2.026),.042,mid?12:8)
    if(!mid)continue
    const line:V[]=[pt(.721,1.148,-1.712),pt(.853,1.258,-1.585),
      pt(.853,1.837,-1.585),pt(.638,2.052,-1.524),pt(.453,2.052,-1.53)]
    formedTube(t,seal,line,.046,.072,fine?12:8)
    for(const y of [1.386,1.709]){
      t.box(hydraulic,pt(.819,y,-1.584),[.183,.062,.128],.013)
      if(fine)pin(b,pt(.91,y,-1.584),flank(s),.017)
    }
    if(fine){
      t.pipe(oil,pt(.612,1.567,-1.979),pt(.679,1.567,-1.979),.031,12)
      pin(b,pt(.679,1.567,-1.979),flank(s),.017)
    }
  }
  if(!mid)return
  t.box(oil,[0,1.194,-1.986],[.627,.129,.056],.012)
  castText(t,b.theme,'VACUUM',.481,.073,white,[0,0,-1],
    (u,v,d)=>[-u,v+1.194,-2.019-d],.009,iron,true)
}
