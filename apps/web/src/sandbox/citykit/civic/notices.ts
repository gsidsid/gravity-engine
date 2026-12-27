// Lease, stoppage and work notices at the shift gates.
import { metal } from '../../port/metalwork'
import { type V,type Axes,add,mul,tau } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { type Yard,nose,pair,yard } from '../mobility/coachwork.ts'
import { at,back,cast,charcoal,clock,dark,die,gun,meter,nickel,
  rect,rivet,screw,shade,side,steel,top } from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { rand,chip,bleed,fretting,rust } from '../mobility/yardwear.ts'
import { skin } from '../mobility/sectors.ts'
import { cord } from './joinery.ts'
import { notice } from './newsprint.ts'

const press=metal.enamel(0x3b4945),iron=metal.satin(0x424643),chalk=metal.grit(0xb5af97)
const damp=metal.grit(0x4d4c43),plaster=metal.grit(0x756d5a),foundation=metal.grit(0x56554e)
const frost=metal.ceramic(0x849599),reed=metal.enamel(0x354c59),pale=metal.glass(0x24383f)
const dirt=metal.grit(0x715844),red=metal.enamel(0x713e2f),brown=metal.satin(0x674b38)
const iceLamp=metal.optic(0xa6bdbd),lamp=metal.optic(0xd9b685)
const zero:V=[0,0,0]

const turn=(t:number):Axes=>[[Math.sin(t),0,Math.cos(t)],[Math.cos(t),0,-Math.sin(t)],[0,1,0]]

export function noticeDrum(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)cold(a)
  else if(a.dust)arid(a)
  else wet(a)
}

// Rain district. A cast storm-water cistern, rented to the print union.
// The board is papered over previous bills. Some lift at a crease above
// a soaked lower edge; private notices run on transverse bands.
function wet(a:Yard) {
  const {g,n,fine,w,tube}=a,k=fine?4:1
  g.band(foundation,zero,0,.138,.635,0,.024,n*2,top)
  g.turn(damp,zero,[[.102,.314],[.106,.579],[.148,.594],[.16,.593],[.183,.557],
    [.259,.531],[.326,.52],[.422,.469],[.501,.42],[.511,0]],n*2,top)
  g.band(gun,zero,.324,.449,.563,0,.017,n*2,top)
  g.band(press,zero,.405,.487,.542,0,.009,n*2,top)
  g.band(plaster,zero,.471,1.982,.514,0,.01,fine?96:56,top)
  for(let j=0;j<6;j++){
    const t=j*tau/6-.239,b=turn(t),roll=rand(j*1641+321)
    const work=(angle:number,y:number,w:number,h:number,id:number)=>{
      const s=(roll()-.5)*.16,f=roll()*7,z=.51655
      notice(a,u=>{
        const v=(u-.5)*w
        const norm=turn(angle+v/z)[0]
        const cut=.0028*Math.sin(6.28*u+f)*Math.sin(3.14*u)+.00078*Math.sin(11.3*u)
        const peel=(j+id)%3===1?.014*Math.max(0,9*u-8)**2:0
        const radius=z+Math.max(-.00054,cut)+peel
        const point=add(mul(norm,radius),[0,y+s*v,0])
        return {point,normal:norm}
      },w,h,987*id+123,id)
    }
    const tall=[.71,.59,.83,.656,.746,.791][j]
    work(t+.015,1.919-.5*tall,.459,tall,j)
    work(t-.018,.569+.5*(1.272-tall),.418,1.272-tall,j+6)
    if(fine){
      // Compressed fragments of old bills surviving between the courses.
      // The broad paper sits on the tank. A few fibres lift into the rain.
      const y=1.889-tall
      for(let i=0;i<4;i++){
        const origin=t-.31+i*.188,wear=.38+roll()*.1
        const r=roll(),v0=(i%3===1)?.524:y
        const curve=(u:number,v:number):V=>{
          const d=turn(origin+.136*u)
          const tail=.0057*Math.sin(Math.PI*u)*Math.sin(Math.PI*(1-v))
          const height=v0+wear*(v-.5)*.077+.011*Math.cos(18*u+2*r)*v+.014*(u-.5)
          return at(zero,d,0,height,.5156+tail)
        }
        skin(a,i===1?damp:j%2?foundation:plaster,damp,curve,10,3,.0032)
      }
    }
    // Raised strap over a joint in the tank, worn lettering and old pins.
    const edge=turn(t+tau/12)
    g.pipe(j===2?steel:iron,at(zero,edge,0,.397,.506),at(zero,edge,0,2.066,.506),.023,8)
    die(a,iron,at(zero,b,0,.246,.565),b,rect(.256,.13),.064,.014,k)
    die(a,dark,at(zero,b,0,.246,.572),b,rect(.198,.086),.033,.013,k)
    for(let i=-2;i<=2;i++)g.box(press,at(zero,b,.033*i,.246,.58),[.033,.017,.078],.004,b)
    if(fine){
      for(let i=0;i<6;i++){
        const v=turn(t+.482)
        g.band(steel,at(zero,v,0,.575+i*.246,.514),-.019,.011,.01,0,.003,8,v)
      }
      for(const s of pair)screw(a,at(zero,b,s*.11,.246,.565),b,.017)
      chip(a,at(zero,b,-.041,.138,.601),clock(top,-t),.061,.011,j+634)
      g.band(steel,at(zero,edge,0,0,.506),.457,.556,.034,.016,.003,n,top)
    }
  }
  g.band(iron,zero,1.941,2.052,.548,0,.014,n*2,top)
  g.turn(press,zero,[[2.012,.493],[2.038,.624],[2.072,.673],[2.101,.684],[2.161,.477],
    [2.192,.264],[2.215,.243],[2.224,0]],n*3,top)
  g.band(cast,zero,2.087,2.128,.689,.651,.007,n*3,top)
  g.band(iron,zero,2.179,2.258,.185,0,.008,n,top)
  g.band(steel,zero,2.239,2.277,.167,0,.004,n,top)
  for(let i=0;i<3;i++){
    const b=turn(i*tau/3-.083)
    const q=(u:number,v:number,r:number)=>at(zero,b,u,v,r)
    die(a,gun,q(0,2.026,.573),b,rect(.322,.146),.094,.017,k)
    die(a,press,q(0,2.027,.584),b,rect(.301,.129),.037,.013,k)
    g.box(lamp,q(0,1.969,.585),[.045,.204,.012],.002,b)
    tube(steel,[q(.119,2.031,.555),q(.189,2.018,.633),q(.173,2.037,.66)],.012,.024)
    if(!i)w.lamp(q(0,1.944,.593),lamp[0],.443,-.579)
    if(!fine)continue
    stamp(a,q(0,2.033,.584),b,['GATE','PAY','UNION'][i],.048,chalk)
    for(const s of pair)screw(a,q(.136*s,2.027,.584),b,.015)
    bleed(a,q(-.091,2.009,.584),b,.035,.031,742+i)
    fretting(a,q(.008,1.984,.584),b,.138,.014,8,621+i)
  }
  if(fine)for(let i=0;i<12;i++) {
    const q=clock(top,i*tau/12)
    g.beam(iron,at(zero,q,.171,0,2.202),at(zero,q,.667,0,2.102),.032,.026,.004)
    rivet(a,at(zero,q,.128,0,2.277),top,.011)
  }
}
// Motor-driven shutters retained by two split end cheeks. Each bank
// runs on its own drum. The forward side is the route list and the
// back carries service interruptions. Numbers share the same index.
function cassette(a:Yard,b:Axes,outer:boolean) {
  const {g,fine}=a,k=fine?3:1
  const c:V=[0,1.236,0]
  const q=(u:number,v:number,d:number)=>at(c,b,u,v,d)
  const body=outer?reed:iron
  die(a,body,q(0,0,.274),b,rect(1.141,1.171),.267,.077,k)
  die(a,dark,q(0,.049,.295),b,rect(1.038,.942),.074,.049,k)
  die(a,meter,q(0,.445,.314),b,rect(.931,.106),.043,.014,k)
  const list=outer?['CUT 10','SPUR 4','FERRY','PORT','SHAFT','CANAL']:['FLOOD','CLOSED','LIFT 3','HALT','VAULT','WIND']
  const times=outer?['0541','0610','0612','0640','0718','0911']:['D6','A9','B4','F1','E2','S7']
  for(const [j,label] of list.entries()){
    const h=.31-j*.119
    // Leave a slot between successive moving shutters and their hub.
    g.pipe(steel,q(-.521,h,.312),q(.52,h,.312),.019,8)
    for(const t of pair) {
      const x=t<0?-.157:.279
      const w=t<0?.519:.324
      const dye=j===2&&t>0?press:t<0?shade:pale
      die(a,dye,q(x,h,.345),b,rect(w,.112),.06,.009,k)
      if(fine) {
        const name=t<0?label:times[j]
        stamp(a,q(x,h,.345),b,name,t<0?.068:.06,t>0&&j===2?lamp:t<0?chalk:iceLamp)
        for(const s of pair)rivet(a,q(x+s*(w*.5-.011),h,.345),b,.0064)
      }else {
        g.box(t<0?chalk:iceLamp,q(x,h,.344),[.008,w*(j%2?.54:.71),.022],0,b)
      }
    }
    for(const t of pair){
      const x=t*.477
      die(a,j===4?iron:nickel,q(x,h,.352),b,rect(.045,.092),.071,.011,k)
      if(fine){
        screw(a,q(x,h,.352),b,.023)
        g.box(gun,q(x,h-.021,.352),[.01,.026,.01],.001,b)
      }
    }
  }
  // Spent tickets remain folded in the return trough.
  g.box(iron,q(0,-.451,.338),[.135,1.003,.052],.009,b)
  g.box(steel,q(0,-.425,.394),[.032,1.009,.076],.006,b)
  if(fine){
    for(let j=0;j<(outer?3:1);j++) {
      const d=clock(b,j===1?.177:-.186)
      die(a,j===0?frost:chalk,q(-.29+.079*j,-.409,.366+j*.007),d,rect(.102,.112),.007,.004,2)
      stamp(a,q(-.29+.079*j,-.372,.366+j*.007),d,String(j+9),.029,iron)
    }
    stamp(a,q(0,.447,.314),b,outer?'NORTH LINES':'HOLD ORDERS',.069,iceLamp)
    stamp(a,q(.178,-.529,.274),b,outer?'WALK  4':'READ  2',.033,chalk)
    chip(a,q(-.281,-.526,.274),b,.142,.033,463)
    fretting(a,q(-.046,-.437,.41),b,.796,.028,23,outer?219:162)
    bleed(a,q(.451,.393,.295),b,.072,.022,686)
  }
}

function cold(a:Yard){
  const {w,g,n,fine,tube}=a,k=fine?4:1
  die(a,foundation,[0,.156,-.009],top,[[-.614,-.266],[-.303,-.481],[.268,-.458],
    [.572,-.297],[.553,.286],[.319,.464],[-.279,.472],[-.637,.296]],.156,.064,k)
  die(a,cast,[-.047,.174,0],top,rect(.871,.581),.071,.062,k)
  g.band(gun,zero,.164,.251,.26,0,.017,n*2,top)
  g.band(nickel,zero,.232,.278,.193,0,.013,n*2,top)
  // Indexer and offset load-bearing column on the leeward side.
  g.loft(reed,[[.257,.136,.129,.041],[.437,.134,.122,.044,-.153],
    [.765,.111,.19,.031,-.484],[1.043,.097,.199,.041,-.576],
    [1.878,.106,.194,.024,-.599],[2.155,.074,.134,.014,-.579]],zero,top)
  g.beam(iron,[.034,.369,.013],[.594,.789,.023],.156,.191,.027)
  g.beam(steel,[.484,.682,.028],[.609,1.774,.017],.133,.258,.022)
  for(const s of pair) {
    const z=s*.176
    tube(charcoal,[[.013,.206,z],[-.149,.339,z],[-.486,.561,z],
      [-.589,.794,z],[-.604,1.76,z],[-.57,1.957,z]],.036,.126)
    g.band(iron,[-.602,0,z],1.046,1.115,.057,0,.007,n,top)
    g.band(frost,[-.602,0,z],1.319,1.382,.053,0,.007,n,top)
  }
  die(a,gun,[0,1.239,.027],nose,rect(1.092,1.144),.054,.064,k)
  cassette(a,nose,true)
  cassette(a,back,false)
  // Broken roof line and intake flues. Face lighting tucked up under
  // both lips leaves a dark service path on the ends.
  die(a,iron,[0,0,.47],nose,[[-.703,1.792],[.658,1.802],[.697,1.87],
    [.127,2.079],[-.458,2.208],[-.685,2.158]],.889,.024,k)
  g.beam(frost,[-.579,2.219,-.025],[.656,1.913,-.025],.071,1.074,.011)
  for(const s of pair){
    const b=side(s)
    const x=s*.674
    die(a,reed,[x,1.511,.033],b,rect(.481,.478),.169,.063,k)
    die(a,dark,[x+s*.013,1.52,.033],b,rect(.411,.407),.044,.042,k)
    for(let j=0;j<8;j++)
      g.box(j===5?steel:cast,[x+s*.023,1.375+j*.043,.032],[.057,.025,.348],.004)
    g.box(gun,[.041,1.811,s*.459],[1.153,.077,.1],.011)
    g.box(iceLamp,[.041,1.784,s*.486],[.824,.039,.037],.004)
    w.lamp([0,1.754,s*.466],iceLamp[0],.488,-.579)
  }
  if(!fine)return
  for(let i=0;i<9;i++){
    const x=-.5+i*.131
    const h=2.201-.248*(x+.501)
    g.beam(i%3?steel:frost,[x,h,-.503],[x,h,.473],.027,.025,.004)
  }
  for(let j=0;j<12;j++)screw(a,at(zero,clock(top,j*tau/12),.222,0,.251),top,.033)
  for(const s of pair){
    rust(a,[s*.232,.156,.346],top,.112,.067,722+s)
    screw(a,[s*.308,.174,.172],top,.041)
    for(const t of pair)screw(a,[s*.674,1.317,.036+t*.191],side(s),.026)
  }
  cord(g,dark,[.339,.778,.179],[.321,.452,.388],[.012,.34,.183],[-.164,.424,.053],.017,27)
}
// Salvaged alloy ledgers hung from three different shift gates. A hand
// drum keeps the whole unit serviceable without a mains connection.
function ledger(a:Yard,j:number,b:Axes){
  const {g,n,fine}=a,k=fine?3:1
  const center:V=[0,1.271+[.026,-.064,.071][j],0]
  const q=(x:number,y:number,d:number)=>at(center,b,x,y,d)
  const livery=[red,brown,iron][j]
  die(a,iron,q(0,.011,.286),b,rect(.742,1.287),.071,.019,k)
  die(a,damp,q(0,.014,.299),b,rect(.683,1.241),.022,.013,k)
  die(a,livery,q(0,.532,.338),b,rect(.739,.186),.057,.019,k)
  const title=['AUCTION','LOCKOUT','RATIONS'][j]
  stamp(a,q(0,.539,.338),b,title,.093,chalk)
  for(const s of pair){
    const x=s*.348
    g.band(iron,q(x,0,.294),-.626,.636,.034,0,.006,n,top)
    g.band(steel,q(x,0,.294),-.464,-.413,.043,.024,.004,n,top)
    g.band(steel,q(x,0,.294),.297,.356,.043,.024,.004,n,top)
    for(const r of pair){
      g.beam(brown,q(x,r*.614,.244),q(.051*s,r*.441,.047),.049,.048,.006)
      g.pipe(iron,q(x,r*.528,.271),q(x,r*.549,.363),.013,7)
    }
  }
  const width=[.481,.514,.45][j],h=[.494,.67,.622][j],roll=rand(j+663)
  // Fold away from the old adhesive sealer below each binder strip.
  const y=.372-h*.5
  notice(a,u=>{
    const d=Math.max(0,u-.759)*.072
    const z=.301+.018*Math.pow(Math.sin(u*6.29),2)+d
    return {point:q((u-.5)*width,y+.028*(.43-u),z),normal:b[0]}
  },width,h,912+j,[9,6,7][j])
  g.box(iron,q(0,.379,.319),[.068,.579,.048],.005,b)
  const items=[3,1,2][j]
  for(let i=0;i<items;i++){
    const v=-.195-(3-items)*.121-i*.134
    die(a,i===0?livery:iron,q(0,v,.313),b,rect(.569,.107),.033,.012,k)
    if(fine){
      const text=[['LOT 018','GATE 7','1200'],['DO NOT USE'],['WATER 4L','CREDIT']][j][i]
      stamp(a,q(-.002,v,.313),b,text,.048,chalk)
      for(const s of pair)rivet(a,q(s*.25,v,.313),b,.012)
    }
  }
  g.box(iron,q(0,-.629,.319),[.161,.679,.054],.009,b)
  if(!fine)return
  for(const s of pair){
    screw(a,q(s*.336,.531,.338),b,.031)
    screw(a,q(s*.222,.379,.353),b,.024)
    bleed(a,q(s*.258,.325,.299),b,.219,.048,772+s+j*5)
    chip(a,q(s*.302,-.408,.299),b,.028,.054,j*11+72+s)
    const x=roll()*.096
    g.pipe(dark,q((.207+x)*s,-.653,.284),q(.312*s,-.713,.265),.011,7)
    g.pipe(steel,q(.312*s,-.713,.265),q(.28*s,-.446,.266),.014,8)
  }
  fretting(a,q(0,-.626,.3995),b,.469,.023,17,625+j)
}
function arid(a:Yard){
  const {g,n,fine}=a,k=fine?4:1
  const t0=-.325
  die(a,dirt,[0,.093,0],top,[[-.617,-.222],[-.184,-.546],[.184,-.546],
    [.612,-.208],[.426,.451],[.183,.606],[-.371,.557]],.093,.037,k)
  g.band(iron,zero,.071,.192,.247,0,.011,n*2,top)
  g.turn(brown,zero,[[.167,.123],[.181,.192],[.222,.198],[.296,.139],
    [.327,.129],[.372,.081],[2.117,.076],[2.166,.063],[2.166,0]],n*2,top)
  g.band(steel,zero,.326,.394,.166,0,.008,n,top)
  for(const y of [.811,1.736,2.049])g.band(iron,zero,y-.106,y+.131,.126,.059,.007,n,top)
  for(let i=0;i<3;i++){
    const t=t0+tau*i/3,b=turn(t),q=(x:number,y:number,d:number)=>at(zero,b,x,y,d)
    die(a,cast,q(0,.133,.418),top,rect(.206,.19),.074,.021,k)
    g.beam(iron,q(0,.114,.406),q(0,.414,.091),.061,.08,.01)
    g.beam(steel,q(0,.233,.093),q(0,.369,.337),.039,.054,.007)
    if(fine)screw(a,q(0,.133,.452),top,.058)
    ledger(a,i,b)
    const post=turn(t+Math.PI/3)
    const pole=at(zero,post,0,0,.505)
    const height=[2.144,2.292,2.047][i]
    g.beam(steel,at(zero,post,0,.537,.183),at(zero,post,0,1.067,.516),.053,.057,.009)
    g.pipe(brown,add(pole,[0,.9,0]),add(pole,[0,height+.056,0]),.028,9)
    g.pipe(iron,at(zero,post,0,2.147,.027),at(zero,post,0,height,.638),.028,9)
    for(const h of [1.217,1.806]){
      g.band(nickel,pole,h-.027,h+.021,.041,0,.004,n,top)
      g.beam(iron,add(pole,[0,h,.003]),q(.287,h,.252),.034,.047,.006)
    }
    // Replace the missing storm panel over the windward ledger with
    // a half-width cap. Stitch individual tarps to battered pipe arms.
    const h0=[2.047,2.144,2.292][i]
    const A=at(zero,turn(t-Math.PI/3),0,h0,.631)
    const B=at(zero,turn(t+Math.PI/3),0,height,.631)
    const C=at(zero,b,0,[2.064,2.241,2.142][i],[.699,.576,.467][i])
    const peak:V=[0,2.149,0]
    g.pipe(iron,peak,C,.022,9)
    for(const [j,edge] of [A,B].entries()){
      g.pipe(i===1?steel:brown,C,edge,.017,8)
      const canvas=(u:number,v:number):V=>{
        const tip=add(mul(C,1-u),mul(edge,u)),r=.118+.882*v
        const p=add(mul(tip,r),mul(peak,1-r))
        const fold=(.027*Math.sin(u*Math.PI)+.005*Math.sin(u*34))*Math.sin(v*Math.PI)
        return add(p,[0,.012-fold-.017*Math.sin(Math.PI*u)*v,0])
      }
      // Expose the bracing in one corner. There is still a rain edge
      // directly over the printed sheet.
      if(i===2&&!j){
        g.pipe(steel,add(mul(peak,.38),mul(C,.62)),edge,.013,7)
        g.pipe(steel,add(mul(peak,.23),mul(edge,.77)),C,.014,7)
      }else{
        const f=(u:number,v:number)=>canvas(j?u:1-u,v)
        skin(a,i===1?damp:i===0?dirt:iron,brown,f,13,9,.011)
        if(fine){
          for(let k=0;k<4;k++){
            const p=f(.096+k*.241,.945)
            g.pipe(steel,p,add(p,[0,.008,0]),.009,6)
          }
          a.tube(iron,[f(.04,0),f(.04,.33),f(.04,.67),f(.04,1)],.009,.018)
        }
      }
    }
    if(fine)for(const s of pair){
      const p=s<0?A:B
      cord(g,dark,p,add(p,[0,-.13,0]),q(s*.368,1.959,.351),q(s*.319,1.789,.308),.007,13)
    }
  }
  g.band(iron,zero,2.146,2.232,.16,0,.007,n*2,top)
  g.band(brown,zero,2.203,2.276,.101,0,.009,n,top)
  g.band(steel,zero,.305,.397,.374,.329,.011,n*2,top)
  for(let i=0;i<12;i++){
    const b=turn(i*tau/12)
    const p=at(zero,b,0,.36,.352)
    if(i===11||i===4) {
      g.pipe(steel,at(zero,b,0,.287,.472),p,.026,9)
      die(a,iron,at(zero,b,0,.307,.479),b,rect(.217,.089),.048,.019,k)
      if(fine)stamp(a,at(zero,b,0,.307,.479),b,'TURN',.033,chalk)
    }else g.box(i%3?steel:iron,at(zero,b,0,.36,.369),[.041,.027,.055],.006,b)
    if(fine)rivet(a,add(p,[0,.037,0]),top,.014)
  }
}
