import { metal } from '../../port/metalwork'
import { X,Y,Z,roll,tau,type V,type Coating } from '../../vessel/geometry'
import { type Yard, iron,seal,sides,steel,nickel,shade } from './yard'

const runnel=metal.grit(0x6e7267)
const repair=metal.grit(0x9a9d8e)
const spring=metal.enamel(0x43544e)
const polish=metal.satin(0x98978b)
const oxide=metal.enamel(0x8e4f37)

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
  box(seal,u,h*.5+.381,v-.167,.191,h-.422,.129)
  if(end){
    box(iron,x+.596,.896,v-.895,.124,1.319,1.292)
    box(seal,x+.664,.932,v-.914,.117,.794,1.157)
    box(b.paint,x+.661,1.467,v-.919,.089,.107,1.093)
  }
  if(!fine)return
  // The replaceable face has a relieved centre. Only the narrow rolled
  // edges can polish through under tyre contact.
  box(spring,u,h*.5+.419,v-.106,.103,h-.648,.033)
  for(const hand of sides)
    box(steel,u+hand*.038,h*.5+.427,v-.091,.016,h-.721,.019)
  // Cast pockets leave room for a socket and a little unswept dirt.
  for(const a of [.348,h+.074]){
    box(j===1?shade:spring,u,a,v-.182,.29,.19,.168,.016)
    t.pipe(seal,[u,a,v-.152],[u,a,v-.083],.074,10)
    t.pipe(polish,[u,a,v-.104],[u,a,v-.055],.042,6)
  }
  if(end){
    for(const a of [.468,1.412])for(const d of [.42,1.376])
      t.pipe(steel,[x+.63,a,v-d],[x+.72,a,v-d],.041,6)
    // The bumper deflects against a captive telltale. Its red dog stays
    // at peak travel until the shoe is inspected and the slide is reset.
    box(iron,x-.132,1.338,v-.247,.442,.205,.084)
    box(steel,x-.129,1.346,v-.205,.342,.122,.038)
    box(seal,x-.124,1.343,v-.19,.302,.081,.029)
    box(nickel,x-.121,1.349,v-.177,.267,.021,.015)
    box(oxide,x-.167,1.344,v-.171,.042,.074,.037)
    for(const hand of sides)t.pipe(seal,[x-.13+hand*.195,1.33,v-.24],
      [x-.13+hand*.195,1.33,v-.184],.016,6)
    t.box(spring,[x-.127,1.453,v-.213],[.469,.029,.162],0,roll(.164))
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
