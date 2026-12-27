import { add, X, Y, Z, type Shell, type V } from '../../../vessel/geometry'
import { metal, formedTube, milled } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import { alloy, carbon, front, sides, socketHead, steel, vertical } from '../form.ts'
import { cast, basalt, marl } from '../mineral.ts'
import { weep, scuff, weld } from '../wear.ts'
import {
  amber, axle, black, boot, chevron, east, face, glass, iron, nickel, pin,
  plumb, salt, screws, tie, west,
} from './machine.ts'

const white=metal.ceramic(0xa6adae)
const naval=metal.enamel(0x314048)
const line=metal.optic(0xabcfd2)
const copper=metal.satin(0x915f48)

function wall(g:Shell,fine:boolean){
  // Scarified rubber at the contact patch and an asymmetrical footing:
  // the centre of thrust moves right as the cantilever takes wind load.
  const o:V=[-.061,0,-.029],n=fine?24:8
  g.loft(boot,[
    [0,.378,.219,.009],[.031,.389,.231,.011],[.054,.38,.224,.009],
  ],o,vertical)
  g.loft(naval,[
    [.043,.384,.227,.019],[.089,.386,.228,.023],[.122,.365,.199,.012],
  ],o,vertical)
  cast(g,marl,[-.052,.369,.156],front,.727,.538,.382,fine,{ties:[3,3],batter:[.038,.136],lot:46})
  cast(g,basalt,[-.204,.902,.106],front,.399,.63,.301,fine,{ties:[2,3],batter:[.043,.046],lot:49})
  // Plough rub strip doubles as a removable coarse air prefilter.
  const bumper:V=[-.086,.236,.16]
  g.box(black,bumper,[.665,.124,.081],.009)
  g.box(iron,add(bumper,[0,.003,.036]),[.594,.074,.029],.004)
  const count=fine?18:6
  for(let i=0;i<count;i++){
    const u=-.21+(i-(count-1)*.5)*.273/count
    g.beam(i===count-1?amber:carbon,[u,.213,.212],[u+.013,.26,.209],.01,fine?.009:.021)
  }
  // Inclined drag lug and two keep plates over the leading shoulder.
  g.loft(naval,[
    [.561,.297,.181,.009,0,0],[.638,.281,.189,.008,-.023,0],
    [.711,.216,.177,.008,-.079,0],[.827,.157,.149,.01,-.141,.008],
  ],[-.075,0,-.045],vertical)
  for(const s of sides){
    const b:V=add(pin,[s*.134,0,0])
    g.loft(naval,[
      [-.211,.038,.123,.009],[-.131,.036,.131,.008],
      [.032,.039,.137,.011],[.092,.031,.079,.006],
    ],b,vertical)
  }
  // Rear cable tray runs up the pier, with heaters plugged in from
  // below. Avoid putting a fluorocarbon seal on the louvre itself.
  const power:V=[-.111,.447,-.218]
  milled(g,iron,power,.351,.435,.111,.018,.009,fine?5:1)
  const rear:V=[-.17,.813,-.222]
  g.box(naval,rear,[.184,.564,.066],.008)
  g.box(black,add(rear,[0,.038,-.033]),[.108,.341,.031],.006)
  for(const s of sides){
    const y= .854+s*.108
    g.band(nickel,[-.171,y,-.258],-.026,.016,.046,0,.004,n,front)
    g.band(carbon,[-.171,y,-.258],-.034,-.015,.037,0,.003,n,front)
    if(fine)socketHead(g,[-.171,y,-.292],[0,0,-1],.011)
  }
  if(!fine)return
  const reverse:V=[0,0,-1]
  screws(g,[-.086,.239,.2105],.538,.048,.005)
  stamp(g,'R32',[.095,.239,.2105],.046,salt,X,Y,.0012)
  for(let i=0;i<6;i++){
    const u=-.281+.081*i
    scuff(g,[u,.19,.2005],[u+.092,.193,.2005],Z,.0025,i)
  }
  for(const u of [-.378,.179]){
    g.band(alloy,[u,.099,.169],-.017,.027,.026,0,.002,n,plumb)
    socketHead(g,[u,.126,.169],Y,.015)
  }
  for(const s of sides){
    for(const t of sides)socketHead(g,add(power,[s*.136,.178*t,-.0555]),reverse,.009)
    weep(g,add(power,[s*.136,.173,-.0555]),[.01,-.24,0],reverse,.023,34+s)
    for(let i=0;i<6;i++){
      const y=.343+i*.024
      g.beam(black,[-.176+.081*s,y,-.275],[-.106+.081*s,y,-.278],.011,.017)
    }
  }
}

// Heated window. The optical channels are fed from the ends, inside a
// hood that sheds snow sideways. The pane steps back into a replaceable
// gasket and a dull reflector. A secondary slot projects onto the ground.
function lightBank(g:Shell,fine:boolean,s:number){
  const z=s*.077
  const pos=(x:number,y:number,d:number):V=>[x,y,z+s*d]
  const axis=face(s),n=fine?28:8
  const width=.361
  const c=pos(.128,2.127,0)
  for(const t of sides){
    const u=.128+.201*t
    g.box(iron,pos(u,2.122,.041),[.048,.684,.111],.007)
    g.box(white,pos(u+t*.012,2.115,.104),[.041,.667,.045],.006)
    g.box(black,pos(u-t*.022,2.13,.089),[.013,.619,.044],.003)
  }
  g.box(boot,pos(.128,2.126,.044),[width+.016,.642,.092],.009)
  g.box(glass,pos(.128,2.114,.089),[width,.601,.018],.005)
  // Tight ribs with a physical channel between them reduce upward glare
  // in blowing snow. Deliberately widely spaced, not a dot matrix.
  const arrow=s>0?line:amber
  for(const h of [2.023,2.268]){
    g.box(carbon,pos(.128,h-.128,.111),[.352,.019,.063],.003)
    chevron(g,pos(.128,h,.096),.174,.017,arrow,s)
    if(fine){
      for(const k of [-1,1]){
        const x=.128+k*.139
        g.box(iron,pos(x,h,.101),[.027,.166,.012],.003)
        for(let j=0;j<6;j++){
          const y=h-.057+j*.023
          g.box(j===4?salt:black,pos(x,y,.106),[.018,.005,.009])
        }
      }
      for(let j=0;j<6;j++){
        const y=h-.093+j*.037
        g.beam(black,pos(-.082,y,.12),pos(.339,y,.12),.004,.009)
      }
    }
  }
  for(const t of sides){
    g.box(iron,pos(.128,2.127+t*.319,.105),[.392,.039,.118],.004)
    if(fine){
      for(const u of [-.024,.276])socketHead(g,pos(u,2.127+t*.319,.164),axis[0],.009)
    }
  }
  g.box(line,pos(.128,1.781,.096),[.259,.027,.082],.003)
  if(!fine)return
  for(const u of [-.085,.341]){
    for(const v of [1.974,2.155,2.297])socketHead(g,pos(u,v,.1265),axis[0],.0078)
    weep(g,pos(u,2.288,.1265),[.003,-.081,0],axis[0],.014,66+s)
  }
  for(let j=0;j<12;j++){
    const u=-.014+j*.026
    const y=2.417+(j%3===0?.003:0)
    g.band(j===1?amber:iron,pos(u,y,.107),-.031,.013,.005,0,.001,8,axis)
  }
  g.band(steel,add(c,[.21,.254,s*.119]),-.016,.011,.016,0,.002,n,axis)
}

function arch(g:Shell,fine:boolean){
  axle(g,.178,fine)
  // A built-up folded monocoque forms a leaning, insulated neck. Through
  // the slot behind the windward cheek the stepped copper return is visible.
  const p:V=[0,0,-.035],n=fine?26:9
  g.loft(naval,[
    [1.264,.086,.081,.014,-.219],[1.386,.11,.128,.011,-.204],
    [1.61,.144,.123,.012,-.101],[1.77,.151,.134,.013,-.048],
    [1.831,.122,.127,.011,-.004],
  ],p,vertical)
  g.loft(iron,[
    [1.628,.191,.105,.011,-.029],[1.72,.314,.133,.01,.044],
    [1.867,.331,.123,.012,.055],[2.357,.294,.131,.011,.083],
    [2.501,.273,.144,.012,.103],
  ],[0,0,0],vertical)
  const flank:V=[-.238,0,-.063]
  g.loft(white,[
    [1.416,.051,.112,.009,-.036],[1.636,.076,.133,.012,-.039],
    [2.403,.051,.134,.007,.068],[2.586,.057,.149,.009,.08],
  ],flank,vertical)
  g.loft(black,[[2.45,.304,.213,.009,.081],[2.495,.31,.22,.016,.081]],p,vertical)
  // Snow apron, retaining trim and two narrow rail heaters along the eaves.
  g.loft(white,[
    [-.238,.047,.238,.009,2.501],[-.195,.061,.263,.014,2.514],
    [.125,.066,.265,.012,2.526],[.276,.059,.262,.012,2.531],[.401,.039,.241,.012,2.553],
  ],[0,0,-.013],east)
  for(const s of sides){
    const q:V=[.081,2.494,-.014+s*.237]
    g.band(iron,q,-.306,.305,.036,0,.004,n,east)
    g.band(nickel,q,.281,.337,.042,0,.009,n,east)
    g.band(boot,q,.309,.344,.027,0,.002,n,east)
    if(fine)socketHead(g,add(q,[.344,0,0]),X,.014)
  }
  const spine:V=[-.149,1.964,.086]
  g.loft(black,[
    [-.051,.078,.372,.008],[.057,.08,.34,.009],[.077,.065,.316,.007],
  ],spine,front)
  const amount=fine?14:5
  for(let i=0;i<amount;i++){
    const y=1.716+.464*i/(amount-1)
    g.loft(i%5===3?copper:iron,[
      [-.071,.013,.026,.002],[-.044,.01,.032,.003],[.078,.008,.023,.003],
    ],[-.151,y,.17],east)
  }
  formedTube(g,tie,[[-.221,1.105,-.121],[-.197,1.184,-.253],
    [-.047,1.556,-.228],[.016,1.729,-.117]],.029,.081,fine?16:6)
  const cheek:V=[.362,2.11,-.023]
  g.box(naval,cheek,[.131,.568,.26],.012)
  if(!fine)return
  const box=add(cheek,[.067,0,0])
  g.loft(iron,[[-.013,.192,.099,.009],[.006,.183,.094,.01]],box,east)
  for(const s of sides)for(const t of sides)
    socketHead(g,add(box,[.006,.161*s,.077*t]),X,.009)
  stamp(g,'T31',add(box,[.006,.092,0]),.058,salt,[0,0,-1],Y,.001)
  for(let i=0;i<6;i++){
    const y=2.011+i*.02
    g.beam(black,[.433,y,.043],[.436,y,-.089],.011,.01)
  }
  weld(g,add(box,[.006,.031,-.086]),add(box,[.006,.03,.062]),X,.0034)
  for(let j=0;j<3;j++)scuff(g,[.435,1.972+j*.006,-.086],[.435,1.975+j*.007,-.006],X,.002,9+j)
  for(const s of sides){
    const z=-.021+.069*s
    g.pipe(iron,[-.287,1.719,z],[-.355,1.719,z],.028,n)
    socketHead(g,[-.355,1.719,z],west[0],.014)
    const v:V=[-.231,1.511,z]
    g.band(iron,v,-.054,.057,.033,0,.005,18,east)
  }
  // Exposed rear heat loop. The two bellows are independent of the
  // structural pivot to accommodate thermal expansion.
  formedTube(g,copper,[[-.215,1.652,-.123],[-.207,1.785,-.187],
    [-.171,2.328,-.187],[-.154,2.424,-.108]],.019,.058,14)
  for(let i=0;i<16;i++){
    const y=1.951+i*.015
    g.band(iron,[-.196+.064*(y-1.951),y,-.187],-.004,.005,.025,.012,.001,14,plumb)
  }
}

export function snow(g:Shell,fine:boolean){
  wall(g,fine)
  arch(g,fine)
  for(const s of sides)lightBank(g,fine,s)
}
