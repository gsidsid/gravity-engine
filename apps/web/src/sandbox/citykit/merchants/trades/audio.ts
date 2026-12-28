import { metal } from '../../../port/metalwork'
import {
  type Rig, ahead, bench, berry, bronze, ebony, edge, ember, flax, glass, gun,
  jade, milk, nickel, oak, oil, pair, pearl, seal, soot, steel, up, warm,
} from './kit'

const graphite=metal.carbon(0x1b191d),copper=metal.turned(0xbd7954),felt=metal.cord(0x382e38)
const silk=metal.cord(0x802c43),paper=metal.grit(0xd7cbac),dusk=metal.enamel(0x30354c)
const needle=metal.optic(0xf28c56),pulse=metal.optic(0x62caca)

// A fabric roll surround, pressed paper cone, phase plug and folded
// horn. The lip of the driver sits proud of the front baffle, so light
// still catches the suspension when the store is viewed very obliquely.
function monitor(b:Rig,x:number,s:number){
  const {rod,t,plate,box,at,fine,ice,dry,bolt}=b
  const frame=dry?oak:ice?steel:ebony
  box(steel,x,.051,.443,.73,.071,.584,.017)
  box(frame,x,.956,.392,.693,1.767,.524,.026)
  plate(oil,x,.971,.657,.659,1.676,.06,.027)
  const n=fine?27:12
  for(const y of [1.013,.448]){
    const a=at(x,y,.684)
    t.band(gun,a,-.007,.048,.27,.215,fine?.006:0,n,ahead)
    t.turn(ice?graphite:seal,a,[[-.002,0],[.074,.196],[.064,.224],[.019,.24]],n,ahead)
    t.turn(dry?flax:ice?felt:paper,a,[[.075,.199],[.017,.078],[-.001,0]],n,ahead)
    rod(dry?graphite:bronze,[x,y,.68],[x,y,.782],.081,13,.039)
    if(fine)for(let j=0;j<8;j++){
      const a=j*Math.PI*.25
      bolt(x+.254*Math.sin(a),y+.254*Math.cos(a),.732,.009)
    }
  }
  const horn=at(x,1.54,.68)
  t.loft(dry?copper:bronze,[[.002,.094,.054,.014],[.079,.292,.166,.027]],horn,ahead)
  t.loft(graphite,[[.073,.263,.14,.019],[.081,.27,.145,.022]],horn,ahead)
  rod(nickel,[x,1.54,.749],[x,1.54,.791],.044,13,.027)
  box(gun,x,1.297,.671,.49,.042,.071)
  box(pulse,x+s*.212,1.297,.706,.034,.017,.008)
  if(!fine)return
  for(const a of pair){
    box(steel,x+.311*a,.97,.686,.025,1.534,.026)
    box(oak,x,1.54+.102*a,.769,.478,.011,.024)
    box(seal,x+.216*a,1.295,.718-.025,.031,.016,.02)
  }
}

// Tangential transport on a damped table. Cue lever, anti-skate weight
// and stylus are offset from the spindle, even on the mirrored lease.
function pickup(b:Rig,x:number,z:number,w:number){
  const {rod,t,at,plate,box,ice,fine}=b
  bench(b,x,z,w,.893,.5,ice?steel:oak)
  const u=x-.169
  box(gun,x,.938,z,.896,.098,.44,.018)
  box(nickel,x,.989,z,.877,.022,.419,.008)
  rod(ebony,[u,.994,z],[u,1.034,z],.203,24)
  rod(soot,[u,1.032,z],[u,1.047,z],.192,28)
  rod(berry,[u,1.046,z],[u,1.051,z],.061,13)
  rod(edge,[u,1.049,z],[u,1.075,z],.009,8)
  const q=x+.126
  rod(steel,[q,.986,z-.109],[q,1.119,z-.109],.043,12)
  rod(nickel,[q+.064,1.109,z-.159],[q-.144,1.096,z+.072],.011)
  rod(steel,[q+.039,1.108,z-.145],[q+.076,1.113,z-.169],.026)
  box(needle,q-.144,1.082,z+.072,.034,.039,.029)
  if(fine){
    for(let j=0;j<4;j++){
      const r=.173-.021*j
      t.band(graphite,at(u,1.045,z),0,.003,r,r-.004,0,28,up)
    }
    box(oil,x+.272,1.003,z,.214,.025,.357)
    for(let j=0;j<3;j++){
      const a=z+(j-1)*.101
      box(soot,x+.277,1.014,a,.147,.014,.018)
      box(j===0?warm:nickel,x+.212+.055*j,1.023,a,.024,.024,.044)
    }
    plate(steel,x,.8,z+.231,.666,.112,.043,.012)
    plate(seal,x,.798,z+.259,.549,.071,.033,.007)
    for(const s of pair)box(pulse,x+s*.116,.799,z+.274,.157,.024,.006)
  }
}

// A hub with three open lightening sectors. Shafts go all the way to
// the motor plate; the tape leaves each reel at the capstan beneath it.
function spool(b:Rig,x:number,y:number,z:number,r:number,s:number){
  const {rod,at,t,fine,dry}=b
  const n=fine?24:11,c=at(x,y,z)
  rod(gun,[x,y,z-.157],[x,y,z+.036],r*.221,n)
  rod(ebony,[x,y,z-.072],[x,y,z-.02],r*(s===1?.842:.511),n)
  t.band(dry?copper:steel,c,-.049,.011,r,.905*r,0,n,ahead)
  for(let j=0;j<3;j++){
    const a=s*.47+j*2.0944
    t.beam(nickel,at(x+r*.178*Math.cos(a),y+r*.178*Math.sin(a),z),at(x+r*.947*Math.cos(a),y+r*.947*Math.sin(a),z),.121*r,.081*r)
  }
  if(fine){
    rod(bronze,[x,y,z+.019],[x,y,z+.052],r*.113,8)
    t.band(edge,c,.007,.021,.977*r,.941*r,0,23,ahead)
  }
}

function recorder(b:Rig){
  const {box,plate,rod,fine,mid:x,span,ice,dry}=b
  const w=Math.min(3.817,span-2.452)
  bench(b,x,.444,w,.814,.643,dry?oak:steel,ebony)
  plate(ice?graphite:ebony,x,1.442,.369,1.683,1.279,.444,.094)
  plate(ice?steel:jade,x,1.453,.593,1.567,1.202,.029,.033)
  plate(dry?bronze:edge,x,1.642,.617,1.455,.821,.048,.039)
  plate(soot,x,1.042,.621,1.446,.293,.062,.029)
  for(const s of pair){
    const u=x+s*.356
    spool(b,u,1.694,.735,.316,s)
    rod(steel,[x+s*.279,1.303,.613],[x+s*.279,1.303,.743],.04)
    rod(seal,[u+s*(s===1?.218:.137),1.554,.699],[x+s*.288,1.297,.699],.009)
    box(warm,x+.141*s,1.058,.654,.253,.139,.015)
    rod(nickel,[x+s*.572,1.035,.651],[x+s*.572,1.035,.73],.075,11)
    if(!fine)continue
    rod(soot,[x+.141*s,.995,.664],[x+.1*s,1.092,.664],.006)
    for(let j=0;j<6;j++){
      const a=x+s*(.337+.027*j)
      box(j<4?pulse:ember,a,1.031,.657,.016,.039+j*.012,.012)
    }
  }
  box(graphite,x,1.304,.682,.566,.038,.054)
  plate(steel,x,1.285,.719,.378,.117,.094,.019)
  if(span>5.97)for(const s of pair){
    const q=x+s*(w*.25+.423)
    const width=w*.5-.904
    box(graphite,q,.979,.426,width,.336,.567,.011)
    box(steel,q,.991,.708,width-.044,.268,.035)
    for(let j=0;j<(fine?6:3);j++){
      const f=q+width*((j+.5)/(fine?6:3)-.5)
      box(soot,f,.992,.728,.024,.225,.012)
      box(j===2?ember:nickel,f,.948+.036*((j+1)%3),.746,.058,.034,.044)
    }
  }
}

function listening(b:Rig){
  const {box,rod,span,mid,p,ice,dry,fine}=b
  for(const s of pair)monitor(b,mid+s*(span*.5-.732),s)
  recorder(b)
  // Slotted oak diffusion screen with nonuniform wells, never a wall
  // of multicoloured stock. The suspended wash grazes its lower edge.
  const count=ice?11:fine?19:9
  const width=Math.min(span-1.47,5.186)
  const step=width/count
  for(let j=0;j<count;j++){
    const u=mid+(j+.5-count*.5)*step
    const d=.08+.029*(j*j%7)
    box(ice?felt:dry?oak:ebony,u,2.567,.103+d*.5,step-.021,.744,d,.018)
  }
  box(gun,mid,2.103,.226,width+.061,.069,.248)
  box(ice?pearl:milk,mid,2.082,.332,width-.187,.036,.079)
  const left=p.bays[0],right=p.bays[p.bays.length-1]
  const z=p.depth-.477
  pickup(b,(left.l+left.r)*.5,z,Math.min(left.r-left.l-.364,1.788))
  const q=(right.r+right.l)*.5
  // An upholstered two-seat audition bench with narrow headrests.
  for(const s of pair){
    const u=q+s*.39
    const pad=dry?flax:ice?oil:berry
    rod(steel,[u,.015,z],[u,.491,z],.057)
    rod(soot,[u,.013,z],[u,.068,z],.224,11)
    box(ebony,u,.391,z,.722,.117,.435,.032)
    box(pad,u,.477,z,.746,.111,.462,.043)
    box(pad,u,.753,z+.172,.712,.691,.138,.062)
    if(fine){
      box(steel,u,.979,z+.235,.461,.077,.044)
      box(gun,u,1.132,z+.187,.341,.136,.135,.038)
      box(felt,u,1.152,z+.139,.328,.116,.109,.033)
    }
  }
}

function theatre(b:Rig){
  const {p,box,plate,rod,fine,span,mid:x,dry,ice}=b
  const w=Math.min(4.378,span-1.839)
  const cloth=dry?berry:ice?dusk:silk
  plate(ebony,x,1.833,.128,w+.149,1.968,.103,.078)
  plate(soot,x,1.825,.171,w+.047,1.824,.074,.048)
  plate(ice?pearl:warm,x,1.827,.211,w,1.767,.036,.034)
  // Physical shadow-play screen. Two suspended, interlocking ridges
  // frame a backlit disc. Stand-offs cast their own parallax shadows.
  const q=x-w*.17
  rod(berry,[q,2.039,.224],[q,2.039,.255],.486,31)
  for(const s of pair){
    const m=w*.25*s
    const a=1.519+.117*s
    b.t.loft(s===-1?dusk:jade,[
      [-.46,.039,w*.235,.008],[.102,.043,w*.229,.012],
      [.399,.047,w*.127,.007,0,w*.08*s*p.side],
    ],b.at(x+m,a,.227),up)
  }
  box(steel,x,.619,.422,w+.444,1.216,.613,.032)
  box(ebony,x,1.24,.443,w+.588,.112,.692,.027)
  for(const s of pair){
    const u=x+s*(w*.5+.416)
    box(gun,u,1.555,.217,.669,3.034,.282)
    for(let j=0;j<(fine?5:3);j++){
      const v=u+(j-((fine?5:3)-1)*.5)*(fine?.137:.217)
      const r=fine?.095:.139
      rod(cloth,[v,.025+j*.0027,.378],[v,2.983-j*.003,.378],r,11,r*.828)
    }
  }
  const side=p.hand===1?0:p.bays.length-1
  const bay=p.bays[side],z=p.depth-.458,u=(bay.l+bay.r)*.5
  // Restored portable projector at the window, reels raised above
  // a machined intermittent gate. The lens points toward the screen.
  bench(b,u,z,1.359,.829,.484,ebony)
  box(steel,u,.887,z,.816,.137,.402,.024)
  plate(graphite,u,1.177,z-.013,.693,.523,.287,.075)
  for(const s of pair){
    rod(steel,[u+.187*s,1.372,z-.049],[u+.281*s,1.686,z-.049],.027)
    spool(b,u+.281*s,1.686,z+.084,.236,s)
  }
  rod(steel,[u-.146,1.174,z-.102],[u-.146,1.174,z-.217],.118,12)
  rod(glass,[u-.146,1.174,z-.198],[u-.146,1.174,z-.241],.094,15)
  plate(steel,u,1.199,z+.133,.571,.368,.034,.029)
  if(fine){
    for(let j=0;j<7;j++)box(gun,u+.098,1.058+j*.034,z+.154,.239,.016,.01)
    rod(copper,[u-.16,1.189,z+.138],[u-.16,1.189,z+.195],.085,13)
    box(ember,u-.163,1.308,z+.156,.095,.024,.019)
  }
  const opposite=p.bays[p.bays.length-1-side]
  const lip=(opposite.l+opposite.r)*.5
  box(bronze,lip,.087,z,1.804,.144,.352)
  for(let j=-1;j<=1;j++){
    const k=lip+.556*j
    box(ebony,k,.339,z,.322,.416,.266,.035)
    box(cloth,k,.483,z,.523,.156,.455,.052)
    box(cloth,k,.803,z+.197,.491,.714,.17,.068)
    box(nickel,k,1.084,z+.284,.126,.052,.014)
  }
}

export function audio(b:Rig){
  if(b.p.m.business==='theatre')theatre(b)
  else listening(b)
}
