import type { Drawing,inscription as mark } from '../../urban/estates/front'
import { metal } from '../../port/metalwork'
import { coldLoop,flightMotor,intake } from './exhibits'
import { laminate, toolroom, sides, titanium, blackOxide, bronze, soot } from './rigBench'

const seal=metal.elastic(0x212327)
const steel=metal.satin(0x656b6a),nick=metal.turned(0x9c9a8e)
const rim=metal.satin(0x494d50),plate=metal.enamel(0x223239)
const print=metal.ceramic(0xddd3b9)

// Folded weather seal over the projecting 1.138 m sill. All hardware
// remains inside the existing end piers and is fixed to the front wall.
function detail(b:Drawing,side:number,start:number,pitch:number,n:number){
  const {member,hot,cold}=b
  for(let i=0;i<n;i++){
    const x=side*(start+(i+.5)*pitch),w=pitch-.401
    if(w<.57)continue
    member(rim,x,.741,1.119,w,.132,.109)
    member(nick,x,.799,1.107,w-.026,.037,.159)
    if(cold){
      // Warm-air return in the plinth, an intake rather than a blank
      // length of stainless strip.
      member(seal,x,.394,.893,w*.734,.286,.09)
      for(let k=-1;k<=1;k++)
        member(steel,x,.403+k*.069,.953,w*.698,.03,.074)
      member(b.trim,x,.571,.922,w*.758,.084,.177)
    }else if(hot){
      // Outboard sun knife, with a gap to the lintel for exhaust air.
      member(b.trim,x,3.651,.811,w-.086,.098,1.234)
      member(rim,x,3.579,1.386,w-.051,.109,.128)
    }else{
      // Open drip just below the ledge. The loading shoes straddle the
      // returned lip at the actual joint between sheets of the flashing.
      member(seal,x,.631,1.126,w*.897,.041,.067)
      if(w>1.1)for(const s of [-1,1]){
        const q=x+s*(w*.5-.146)
        member(steel,q,.672,1.173,.115,.247,.114)
        member(b.trim,q,.681,1.226,.074,.109,.032)
      }
    }
  }
}

// One fully built exhibit per works gallery. Middle-distance drawings
// retain the cradle, identifying silhouette and head rail. Avoid a change
// of position as the more expensive cutaway replaces it on approach.
export function galleryFit(
  b:Drawing,side:number,start:number,width:number,bays:number,near:boolean,letter:typeof mark,
){
  const {g,works,hot,cold,lease}=b
  const pitch=width/bays
  if(near)detail(b,side,start,pitch,bays)
  if(!works||pitch<2.995||width<5.9)return
  const slot=Math.floor(bays/2)
  const x=side*(start+(slot+.5)*pitch)
  const a=Math.min(3.457,pitch-.428)
  const rig=side!==lease.direction?(hot?2:cold?1:0):(hot?1:cold?0:2)
  const {at,t,block,stud,tint}=toolroom(b,x,near)
  const theme=cold?'ice':hot?'badlands':'alpine'
  const cap=a*.5
  const diffuse=metal.optic(cold?0xb8c5c2:hot?0xd2bb9a:0xbdc5bb)
  // A heavy drawer keys through the sill at street level and seats in
  // the original masonry rebate. Separate lip, runner and packing shim.
  block(blackOxide,0,.916,.625,a,.419,.971,.022)
  block(soot,0,1.085,.682,a-.048,.078,.895,.008)
  block(titanium,0,1.121,.698,a-.065,.041,.864,.008)
  block(seal,0,3.508,.612,a,.25,.955,.015)
  block(b.frame,0,3.566,.674,a-.038,.133,.969,.017)
  // Behind the laminate, a removable acoustic backing replaces a patch
  // of unrelated shop inventory. Each seam has a folded side return.
  const first=t.pos.length/3
  block(soot,0,2.234,.235,a-.143,2.458,.16)
  const skin=cold?metal.satin(0x404e54):hot?metal.satin(0x534840):metal.satin(0x434e4b)
  for(const s of sides){
    const span=cap-.067
    block(skin,s*(span/2+.008),2.226,.315,span-.023,2.198,.041,.007)
    if(near){
      for(const q of [1.297,3.117])stud(s*(cap-.283),q,.337,.022,blackOxide)
      // Protect the race from contact with long tools on the bench.
      block(blackOxide,s*(cap-.173),2.135,.341,.071,2.137,.069,.011)
      block(titanium,s*(cap-.172),2.245,.373,.015,2.108,.025)
    }
  }
  if(near){
    const length=Math.min(a-.538,2.71)
    block(seal,0,3.125,.357,length,.202,.076,.012)
    for(let j=0;j<3;j++)block(blackOxide,0,3.058+j*.062,.395,length-.07,.031,.034)
  }
  if(rig===0)flightMotor(b,x,near)
  else if(rig===1)coldLoop(b,x,near)
  else intake(b,x,near)
  laminate(b,x,first,a)
  // Compression gasket and opaque silk screen continue all around the
  // optical plane at +1.122. Do not add a transparent sheet to PortMetal.
  for(const s of sides){
    const q=s*(cap-.065)
    block(blackOxide,q,2.244,.676,.112,2.368,.851,.012)
    block(seal,q-s*.054,2.245,1.101,.056,2.358,.069,.009)
    block(tint,q,2.244,1.125,.09,2.337,.063,.012)
    if(!near)continue
    // Removable screw dogs, two isolators on the lower rail.
    for(const y of [1.299,3.231]){
      block(titanium,q,y,1.151,.113,.102,.044,.011)
      stud(q,y,1.176,.018,soot)
    }
    block(nick,q+s*.034,2.263,1.153,.011,1.635,.012)
    block(soot,s*(cap-.306),1.091,1.122,.094,.057,.041,.006)
  }
  block(plate,0,.956,1.112,a-.18,.219,.067,.008)
  block(blackOxide,0,3.385,.785,a-.153,.127,.661,.014)
  block(tint,0,3.423,1.107,a-.12,.116,.11,.011)
  for(const s of sides){
    const u=s*a*.2
    block(seal,u,3.322,.83,a*.365,.058,.219,.009)
    block(diffuse,u,3.289,.826,a*.332,.017,.068)
    if(near)block(blackOxide,u,3.276,.903,a*.349,.048,.037,.007)
  }
  if(!near)return
  // A numbered issue and its description on the replaceable faceplate.
  const inscription=['CORE','CHILLER','FAN'][rig]
  const serial=['M90','CL 4','AF 8'][rig]
  const col=-cap+.449
  block(tint,col,.953,1.144,.422,.171,.027,.006)
  letter(g,serial,at(col,.956,1.159),.337,.087,print,true,true,.002,theme)
  letter(g,inscription,at(.054,.956,1.147),1.019,.116,print,true,true,.002,theme)
  for(const s of sides){
    stud(s*(cap-.156),.946,1.146,.014)
    block(blackOxide,s*(cap-.27),3.422,1.154,.203,.062,.035,.008)
    for(const d of sides)stud(s*(cap-.27)+d*.066,3.422,1.172,.009)
  }
  // The outlet is a recessed ventilation slot. The short active bar
  // is behind a metal hood, in the same position in every service case.
  const p=cap-.456
  block(soot,p,.955,1.142,.394,.123,.034,.006)
  for(let i=0;i<8;i++)block(i===0?bronze:titanium,p-.152+.035*i,.954,1.16,.016,.087,.019)
  block(diffuse,p+.144,.955,1.161,.049,.015,.012)
  // Seal an upper brass cable gland into the folded return.
  block(soot,0,3.413,1.154,.19,.074,.037,.007)
  stud(0,3.413,1.172,.024,bronze)
}
