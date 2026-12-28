import { type V, Y, Z } from '../../../vessel/geometry'
import { type Shop, amber, boot, edge, mill, red, soot, tape, zinc } from './steel'

// Only interior full-size pieces on a straight run can receive a
// repair rack. The overlay never changes a merge or a terminal edge.
// The phase belongs to the road, not to the viewer or the current LOD.
export function workSide(owner:number,i:number,k:number,n:number,span:number){
  if(k<1||k+1>=n||span<31||span>44)return 0
  const hash=(Math.imul(owner,0x5b1d9143)^Math.imul(i,0x45d9f3b))>>>0
  if((k+hash%29)%29!==0)return 0
  return (hash>>>9^Math.floor(k/29))&1?1:-1
}

// At a constrained shoulder, folded warning boards and call equipment
// occupy the toe of the parapet. The full outside running lane remains
// usable for the long refrigerated truck and its steering envelope.
export function refuge(a:Shop){
  const {p,t,s,side,mid,fine,dry,ice,die,bolt}=a
  const colour=ice?red:dry?tape:amber
  const nearby=(u:number,y:number,z:number):V=>side(s*u,y,z)
  const u=-4*s
  t.box(boot,side(u,.574,12.32),[1.223,1.173,.213])
  die(p.frame,u,.591,12.126,1.147,1.043,.275,.077)
  die(colour,u,.836,12.098,.996,.466,.063,.051)
  die(soot,u,.333,12.085,.998,.413,.085,.036)
  if(!mid)return
  // Quick-release door, lock rod and protected emergency handset.
  die(boot,u,.832,12.067,.667,.301,.057,.029)
  t.box(mill,side(u,.836,12.053),[.613,.264,.049])
  t.box(ice?tape:edge,side(u,.883,12.026),[.399,.061,.034])
  for(const q of [-1,1]){
    const x=u+q*.397
    t.box(zinc,side(x,.329,12.067),[.094,.312,.069])
    t.box(edge,side(x,.316,12.041),[.043,.239,.064])
    if(fine)for(const y of [.197,.431])bolt(x,y,12.031,.014)
  }
  t.box(zinc,side(u,.733,12.018),[.451,.034,.068])
  if(fine){
    t.box(red,side(u+.074,.815,12.022),[.064,.064,.032])
    t.box(boot,side(u-.064,.806,12.024),[.074,.083,.043])
    t.box(colour,side(u-.063,.809,12.004),[.041,.031,.025])
  }

  for(const x of [-14,-10,-7,3,10]){
    const z=12.197
    t.box(mill,nearby(x,.062,z),[.523,.142,.373])
    t.loft(boot,[[.107,.164,.122,.028],[.221,.093,.093,.027],
      [.74,.055,.094,.026]],nearby(x,0,z),[Y,Z,[1,0,0]])
    for(const h of [.296,.472,.672]){
      t.box(h===.472?tape:colour,nearby(x,h,z),[.206,.103,.166])
    }
    if(fine) {
      t.box(zinc,nearby(x,.736,z),[.186,.061,.158],.013)
      t.box(amber,nearby(x,.779,z),[.129,.067,.104],.014)
    }
  }
  // Three mitred arrows share their centre edge. The pressed return
  // ends flush on the impact plate so the chevrons have no hidden cap.
  const x=-12*s
  die(mill,x,.773,12.306,2.933,.784,.323,.068)
  for(const j of [-1,0,1])for(const q of [-1,1]){
    const c=x+j*.672
    const profile=(z:number)=>[
      side(c+.058*s,.773,z), side(c+.209*s,.773,z),
      side(c-.055*s,.773+.264*q,z), side(c-.206*s,.773+.264*q,z),
    ]
    const front=profile(12.279), back=profile(12.306)
    t.face(front,colour,a.inside)
    t.face([front[1],front[2],back[2],back[1]],colour,[s,q,0])
    t.face([front[2],front[3],back[3],back[2]],colour,[0,q,0])
    t.face([front[3],front[0],back[0],back[3]],colour,[-s,-q,0])
  }
}
