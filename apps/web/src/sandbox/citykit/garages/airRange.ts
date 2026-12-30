import { metal } from '../../port/metalwork'
import { X,Y,Z,roll,tau,type V,type Coating } from '../../vessel/geometry'
import { type Yard, iron,seal,sides,steel,nickel,shade } from './yard'

const runnel=metal.grit(0x6e7267)
const repair=metal.grit(0x9a9d8e)
const spring=metal.enamel(0x43544e)
const polish=metal.satin(0x98978b)
const oxide=metal.enamel(0x8e4f37)

// The last shock stop has a remote witness. A plunger on the rubbing
// shoe moves the pin in its gauge. Pulling the lower catch releases it.
function witness(b:Yard,x:number){
  const {box,t,v}=b
  const u=x-.119
  box(shade,u,1.337,v-.264,.683,.563,.102)
  box(iron,u,1.338,v-.21,.625,.494,.073)
  box(spring,u,1.363,v-.173,.551,.351,.046)
  box(seal,u,1.383,v-.149,.434,.172,.031)
  box(polish,u,1.388,v-.134,.396,.136,.021)
  box(iron,u-.003,1.391,v-.124,.37,.101,.017)
  box(nickel,u-.008,1.392,v-.116,.339,.024,.012)
  // Sliding scale, a single danger stop and an enamelled follower.
  for(let j=0;j<5;j++)box(j===4?oxide:steel,u-.132+j*.064,1.426,v-.115,
    j===4?.037:.009,j===2?.027:.019,.014)
  box(oxide,u-.063,1.375,v-.104,.044,.119,.024)
  box(iron,u-.059,1.271,v-.118,.032,.116,.046)
  t.box(b.frame,[u,1.587,v-.189],[.698,.039,.256],0,roll(.147))
  box(steel,u,1.566,v-.064,.672,.032,.019)
  for(const s of sides){
    const a=u+s*.258
    box(iron,a,1.36,v-.154,.046,.199,.039)
    t.pipe(polish,[a,1.354,v-.179],[a,1.354,v-.113],.019,6)
  }
  t.pipe(polish,[u-.139,1.188,v-.138],[x+.376,1.188,v-.138],.022,9)
  t.pipe(b.frame,[u-.188,1.188,v-.138],[u-.053,1.188,v-.138],.046,8)
  t.pipe(iron,[x+.057,1.188,v-.138],[x+.192,1.188,v-.138],.049,9)
  t.pipe(steel,[x+.068,1.188,v-.138],[x+.096,1.188,v-.138],.057,8)
  box(spring,x+.299,1.193,v-.167,.097,.136,.135)
  box(iron,u-.128,1.173,v-.15,.043,.15,.086)
  box(oxide,u-.124,1.103,v-.112,.107,.046,.054)
  box(runnel,u,1.041,v-.195,.652,.084,.149)
}

// The bridge shoes bear directly on the stone. The narrow runner under
// the end shoe allows a few centimetres of movement before it bottoms.
function restraint(b:Yard,x:number,end:boolean){
  const {v,t,box}=b
  // The upper bolts are 6 mm shorter than the lower set. Recess each
  // anchor strap so both groups retain the same exposed head height.
  for(const y of [2.609,3.284])
    box(end?shade:iron,x,y,v-(y>3?.353:.347),.757,end?.158:.108,.036)
  if(!end){
    box(runnel,x,2.933,v-.338,.171,.712,.044)
    return
  }
  const u=x-.119
  box(spring,u,2.842,v-.317,.267,1.922,.101)
  box(shade,u,3.726,v-.269,.453,.219,.217)
  box(b.frame,u,1.938,v-.219,.384,.194,.185)
  t.pipe(polish,[u,1.976,v-.201],[u,3.695,v-.201],.044,8)
  t.turn(spring,[u,0,v-.201],[[2.166,0],[2.166,.067],[2.213,.086],[2.963,.086],
    [2.995,.072],[3.064,.072],[3.064,0]],10,[Y,Z,X])
  for(const y of [2.611,3.276]){
    box(iron,u,y,v-.218,.237,.123,.204)
    box(steel,u,y+.003,v-.118,.213,.067,.045)
  }
  t.pipe(iron,[u,2.207,v-.201],[u,2.283,v-.201],.096,9)
  t.pipe(nickel,[u,3.004,v-.201],[u,3.031,v-.201],.081,8)
  box(iron,u,1.752,v-.281,.168,.302,.126)
  box(spring,u,1.713,v-.214,.138,.236,.081)
  box(steel,u,1.94,v-.114,.276,.037,.052)
}

// The curtain sits on a projecting battered plinth. The road-end footing
// carries the replaceable crash cheek, the far footing takes the downpipe.
export function saddle(b:Yard,x:number,j:number,n:number){
  const {v,box,t,fine,mid}=b
  const end=j===n, h=end?1.684:j===0?1.176:1.379
  const z=v-1.454
  box(shade,x,.277,z,1.324,.517,2.581)
  if(!mid){
    box(j===0?runnel:repair,x,h*.49+.221,z,1.151,h-.025,2.408)
    return
  }
  // Cast plinth, flashing and the smaller rolling contact ledge. Neither
  // the foot nor its top is a second skin on the existing concrete pier.
  box(iron,x,.525,z+.039,1.258,.108,2.519)
  t.loft(j===1&&!end?b.roof:repair,[
    [.567,1.251,.62,.084],[h,1.211,.587,.076],[h+.264,1.161,.505,.045],
  ],[x,0,z],[Y,Z,X])
  box(runnel,x,.638,z+.045,1.24,.163,2.469)
  box(spring,x,h+.263,v-.376,1.066,.111,.247)
  // The end bumper has a heavy inboard rub rail. On an intermediate
  // saddle the shoe is bolted to the field side to keep the drain clear.
  const s=end?1:-1,u=x+s*.427
  box(iron,u,h*.5+.353,v-.243,.278,h-.165,.251)
  box(seal,u,h*.5+.26,v-.167,.191,h-.578,.129)
  if(end){
    box(iron,x+.596,.896,v-.895,.124,1.319,1.292)
    box(seal,x+.664,.932,v-.914,.117,.794,1.157)
    box(b.paint,x+.661,1.467,v-.919,.089,.107,1.093)
  }
  if(!fine)return
  restraint(b,x,end)
  // The replaceable face has a relieved centre. Only the narrow rolled
  // edges can polish through under tyre contact.
  box(spring,u,h*.5+.293,v-.106,.103,h-.716,.033)
  for(const hand of sides)
    box(steel,u+hand*.038,h*.5+.287,v-.091,.016,h-.771,.019)
  // Cast pockets leave room for a socket and a little unswept dirt.
  for(const a of [.348,h+.074]){
    box(j===1?shade:spring,u,a,v-.182,.29,.19,.168,.016)
    t.pipe(seal,[u,a,v-.152],[u,a,v-.083],.074,10)
    t.pipe(polish,[u,a,v-.104],[u,a,v-.055],.042,6)
  }
  if(end){
    for(const a of [.468,1.412])for(const d of [.42,1.376])
      t.pipe(steel,[x+.63,a,v-d],[x+.72,a,v-d],.041,6)
    witness(b,x)
    // The guide for the moving shoe is a separate part. Leave daylight
    // between the top of each polished strip and the socket.
    box(iron,u,.606,v-.167,.206,.115,.137)
    box(polish,u,.639,v-.116,.101,.029,.069)
    box(shade,x-.264,.862,v-.247,.359,.054,.07)
    box(iron,x+.117,.827,v-.24,.211,.102,.089)
    box(runnel,x+.117,.823,v-.186,.154,.035,.043)
    box(runnel,x-.112,.344,v-.156,.523,.194,.057)
    for(const hand of sides){
      const a=x-.117+hand*.174
      t.pipe(iron,[a,.35,v-.143],[a,.35,v-.101],.051,8)
      t.pipe(polish,[a,.35,v-.117],[a,.35,v-.082],.031,6)
    }
  }
  // Sloped rain cap on the upper bearing. A copper drip prevents runoff
  // from the anchor landing staining the entire thrust block.
  t.box(polish,[x,5.264,v-.348],[.853,.052,.364],0,roll(.116))
  box(iron,x,5.222,v-.168,.837,.051,.027)
}

// The fan is deep in the plenum, ahead of the motor can. The retaining
// spider and two concentric guard hoops sit proud of the blade sweep.
function fan(b:Yard,x:number){
  const {t,v,fine,box}=b
  const y=1.764,origin:V=[x,y,v],count=fine?24:12
  box(iron,x,y,v-.991,1.791,1.689,.411)
  t.band(b.frame,origin,-.891,-.511,.811,.703,0,count,[Z,X,Y])
  t.pipe(seal,[x,y,v-.872],[x,y,v-.771],.715,count)
  t.pipe(steel,[x,y,v-.794],[x,y,v-.526],.202,count)
  // Individual folded vanes have pitch and backward sweep, all rooted
  // at the drum. The tips run clear of the stationary circular bellmouth.
  for(let j=0;j<7;j++){
    const angle=tau*j/7+.09,c=Math.cos(angle),s=Math.sin(angle)
    const r:V=[c,s,0],h:V=[-.868*s,.868*c,.496],d:V=[.496*s,-.496*c,.868]
    t.loft(polish,[[.113,.061,.019,0],[.545,.138,.013,0,-.071],
      [.643,.097,.012,0,-.102]],[x,y,v-.63],[r,h,d])
  }
  for(const s of sides)
    t.beam(iron,[x-.541,y+s*.542,v-.486],[x+.541,y-s*.542,v-.486],.039,.078+s*.004)
  t.pipe(spring,[x,y,v-.554],[x,y,v-.437],.174,count)
  if(!fine)return
  t.band(steel,origin,-.536,-.472,.798,.735,.012,28,[Z,X,Y])
  t.band(iron,origin,-.495,-.459,.548,.525,0,24,[Z,X,Y])
  t.band(iron,origin,-.493,-.461,.342,.32,0,20,[Z,X,Y])
  t.pipe(polish,[x,y,v-.48],[x,y,v-.412],.092,10)
  // Thin wires sit inside the load-bearing spider, terminating at the
  // second guard ring. Keep them out of the bore and the blade sweep.
  for(let j=0;j<8;j++){
    const a=tau*(j+.5)/8,c=Math.cos(a),s=Math.sin(a)
    t.beam(iron,[x+c*.331,y+s*.331,v-.466],[x+c*.76,y+s*.76,v-.466],.016,.026)
  }
  for(const s of sides){
    t.beam(iron,[x+s*.786,y,v-.481],[x+s*.096,y,v-.481],.029,.058)
    t.beam(iron,[x,y+s*.786,v-.479],[x,y+s*.096,v-.479],.068,.029)
    for(const k of sides){
      const a=x+s*.78,h=y+k*.754
      t.pipe(steel,[a,h,v-.794],[a,h,v-.743],.044,6)
    }
  }
}

function filters(b:Yard,x:number,w:number,paint:Coating,split:boolean){
  const {box,t,v,fine}=b
  const rows=fine?6:4
  box(seal,x,1.748,v-1.081,w,1.699,.342)
  for(const s of sides)box(iron,x+s*(w*.5-.064),1.742,v-.781,.13,1.781,.711)
  const wide=split?w*.476:w-.173
  for(let k=0;k<(split?2:1);k++){
    const u=split?x+w*(k===0?-.244:.244):x
    // The opening drains outward. The rolled front hem catches the light,
    // with a visible gap between its cut ends and the edge of the channel.
    const blade=roll(k===0?.436:.626)
    for(let i=0;i<rows;i++){
      const h=1.166+i*1.219/(rows-1)
      t.box(i===0?runnel:paint,[u,h,v-.755],[wide,fine?.049:.082,.482],0,blade)
      if(fine)box(k?iron:spring,u,h+.24*blade[2][1]-.017,v-.755+.24*blade[2][2],
        wide-.047,.056,.041)
    }
  }
  if(split)box(spring,x,1.751,v-.817,.109,1.835,.816)
  if(!fine)return
  for(const s of sides){
    const a=x+s*(w*.5-.072)
    box(steel,a,1.737,v-.444,.111,1.659,.061)
    for(const y of [1.012,2.473])
      t.pipe(iron,[a,y,v-.472],[a,y,v-.386],.036,6)
  }
}

export function manifold(b:Yard,q:number,step:number,last:boolean){
  const {box,v,mid,fine,t}=b
  const w=step-1.417
  const l=q-w*.5
  box(iron,q,1.741,v-1.269,w+.068,1.947,.41)
  if(!mid)return
  if(last)fan(b,l+1.008)
  const cover=last?2.053:.013
  filters(b,q+cover*.5,w-cover,last?steel:b.frame,!last)
  // Folded rain guard and common sump rail. Saddles tie the heavy lower
  // channel back to the plinth, leaving a real clean-out under the fan.
  box(b.frame,q,2.672,v-.961,w+.153,.149,1.173)
  box(steel,q,2.612,v-.387,w+.082,.106,.097)
  box(b.frame,q,.822,v-.878,w+.133,.196,1.037)
  for(const s of sides){
    const x=q+s*(w*.5-.294)
    box(iron,x,.547,v-1.132,.243,.456,.752)
    if(fine)t.beam(steel,[x,.44,v-1.163],[x,.777,v-.463],.108,.076)
  }
  if(!fine)return
  box(iron,q,.815,v-.386,w-.105,.091,.072)
  for(const s of sides){
    const x=q+s*(w*.5-.299)
    box(spring,x,2.934,v-1.497,.117,.462,2.063)
    t.beam(iron,[x,2.694,v-.482],[x,3.019,v-1.489],.075,.071)
    box(steel,x,.806,v-.389,.194,.225,.138)
    t.pipe(iron,[x,.805,v-.361],[x,.805,v-.296],.046,6)
  }
  // The last bank has one common opening link on the outboard stile.
  // A covered rockshaft drives the side cranks at the rolled hems.
  if(last)damper(b,q+w*.5)
  // Wash pipe drops from the last rib and elbows into the collector.
  if(last){
    const x=l+1.957
    t.pipe(iron,[x,.766,v-.517],[x,2.693,v-.517],.059,9)
    t.pipe(nickel,[x,1.107,v-.517],[x,1.306,v-.517],.084,10)
    box(spring,x,1.215,v-.409,.189,.096,.128)
    // Below the tray a short trap feeds the dark scupper in the upstand.
    t.pipe(iron,[x,.324,v-.483],[x,.764,v-.483],.076,10)
    t.pipe(steel,[x,.417,v-.483],[x,.523,v-.483],.094,10)
    box(runnel,x,.273,v-.377,.508,.207,.417)
    box(seal,x,.259,v-.174,.393,.097,.064)
    t.box(spring,[x,.33,v-.183],[.491,.036,.166],0,roll(.311))
  }
}

// The pin centres align with the *front* weather hems. A keyed
// standoff keeps the long sliding link clear of those moving blades.
function damper(b:Yard,right:number){
  const {t,v,box}=b
  const x=right-.166,z=v-.377
  box(iron,right-.071,1.767,v-.414,.094,1.54,.151)
  box(steel,x,1.749,z,.039,1.371,.043)
  for(let j=0;j<6;j++){
    const y=1.166+j*1.219/5
    // Return the tail through the rolled blade. The exposed length
    // changes only at the over-centre linkage on the second hinge.
    t.beam(j===1?polish:spring,[right-.095,y+.013,v-.69],[x,y-.052,z],.039,.058)
    t.pipe(iron,[x,y-.051,z-.044],[x,y-.051,z+.057],.033,7)
  }
  box(iron,x,1.675,v-.386,.259,.319,.145)
  box(b.frame,x-.009,1.68,v-.308,.204,.24,.067)
  t.pipe(steel,[x,1.677,v-.292],[x,1.677,v-.249],.066,8)
  t.beam(spring,[x,1.677,v-.252],[x-.145,1.546,v-.252],.062,.043)
  t.pipe(iron,[x,1.677,v-.265],[x,1.677,v-.213],.036,6)
  t.pipe(oxide,[x-.145,1.546,v-.267],[x-.145,1.546,v-.147],.028,7)
  t.box(polish,[x-.011,1.851,v-.334],[.324,.027,.288],0,roll(.149))
}
