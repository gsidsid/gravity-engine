import { type Hall, lock, steel, seal, hall, label } from './postCase'
import { finishedWorks } from '../surface'
import { metal, formedTube } from '../../port/metalwork'
import { X,Y,Z } from '../../vessel/geometry'

const signs=[-1,1]
const black=metal.carbon(0x252a2c)
const brass=metal.turned(0xa17d4c)
const red=metal.enamel(0x963822)
const edge=metal.satin(0x617378)

// Secure receiving wicket. Pulling the storm shutter leaves a brass
// step with an inlaid scanner and parcel bridge at the base. It serves
// the covered approach without competing with the van on the return.
function rain(h:Hall) {
  const {box,t,p,casework,field,trim,mid,fine}=h
  const x=27.266
  box(p.frame,25.381,4.402,45.511,11.103,.519,.411)
  box(brass,25.406,4.127,45.637,10.943,.123,.224)
  box(field,x,1.739,44.28,3.634,2.842,.478)
  box(black,x,1.749,44.541,3.329,2.321,.164)
  box(casework,x,2.188,44.681,3.057,1.311,.181)
  box(p.rib,x,.913,44.523,3.311,.601,.419)
  box(steel,x,1.193,44.702,3.224,.174,.528,.044)
  if(!mid)return
  box(black,x,3.201,44.417,3.756,.403,.651,.052)
  box(trim,x,3.069,44.726,3.602,.109,.129)
  box(field,x,3.232,44.759,2.928,.262,.071)
  for(const s of signs){
    const u=x+s*1.53
    box(brass,u,2.121,44.763,.136,1.717,.128)
    box(steel,u,2.067,44.826,.062,1.304,.034)
    t.beam(p.frame,[u,.581,44.432],[u,1.182,44.913],.119,.103)
  }
  for(let i=0;i<(fine?11:5);i++){
    const y=1.58+i*(fine?.123:.284)
    box(i===0?trim:edge,x,y,44.772,2.954,fine?.094:.223,.076)
  }
  box(lock,x+.716,1.233,44.901,.923,.103,.147,.014)
  box(black,x+.721,1.286,44.893,.766,.043,.12)
  box(p.shell,x+.731,1.307,44.9,.478,.019,.093)
  for(const a of [21.012,23.375,25.739,28.099]){
    box(casework,a,4.373,45.717,2.282,.409,.046)
    if(fine)for(const s of signs)box(brass,a+s*.991,4.383,45.749,.063,.214,.036)
  }
  if(!fine)return
  for(const s of signs)box(s<0?brass:h.ink,x+.714*s,3.235,44.796,1.31,.058,.016)
  for(const s of signs){
    const u=x+s*.766
    box(seal,u,1.528,44.807,.667,.131,.087)
    formedTube(t,brass,[[u-.164,1.525,44.811],[u-.164,1.525,44.914],
      [u+.164,1.525,44.914],[u+.164,1.525,44.812]],.021,.043,10)
  }
  for(let i=0;i<4;i++)box(steel,x-1.014+i*.241,.945,44.719,.151,.267,.054)
}

// The cold chain returns its heat to the lockers. The breaks between
// insulated lids are real drainage gaps and the bulky upper housing
// takes a short pair of return ducts over the dispatch-room roof.
function locker(h:Hall){
  const {box,t,p,casework,field,trim,mid,fine,ink}=h
  const x=27.271
  box(casework,25.412,4.39,45.349,11.164,.66,.613,.048)
  for(const [a,w] of [[22.202,4.291],[26.936,4.843],[30.119,1.397]]){
    box(p.rib,a,4.494,45.546,w,1.133,.654,.114)
    box(trim,a,4.522,45.819,w-.211,.705,.211,.062)
    if(mid)box(casework,a,4.48,45.936,w-.346,.212,.024)
  }
  box(field,x,1.667,44.481,3.606,3.082,.623,.081)
  box(casework,x,.287,44.539,3.746,.516,.817,.071)
  box(lock,x,1.697,44.778,3.494,2.449,.193)
  box(steel,x,3.159,44.566,3.751,.38,.824,.091)
  box(p.rib,x,3.68,44.983,2.281,1.263,.763,.092)
  if(!mid)return
  for(let j=0;j<3;j++){
    const u=x+(j-1)*1.133
    for(let k=0;k<2;k++){
      const y=1.131+k*1.145
      box(j===1?trim:p.shell,u,y,44.851,1.076,1.095,.168,.033)
      box(casework,u+.318,y+.121,44.931,.304,.306,.067,.013)
      box(black,u+.318,y+.121,44.97,.222,.189,.023)
      box(ink,u+.324,y+.157,44.981,.153,.047,.018)
      if(!fine)continue
      box(edge,u-.187,y+.104,44.932,.371,.096,.032)
      for(const s of signs){
        box(steel,u-.489,y+s*.322,44.921,.091,.233,.081)
        t.pipe(lock,[u-.504,y+s*.322-.083,44.958],[u-.504,y+s*.322+.082,44.958],.021,8)
      }
      box(lock,u+.261,y-.205,44.949,.268,.094,.045)
      box(steel,u+.251,y-.193,44.971,.194,.045,.028)
    }
  }
  for(const s of signs){
    const u=x+s*.733
    box(p.rib,u,4.773,43.709,.619,.523,2.669,.09)
    box(p.shell,u,4.843,43.764,.587,.467,2.598,.087)
    box(casework,u,4.704,42.499,.742,.583,.52,.058)
    box(p.frame,u,3.609,45.365,.138,.752,.133)
    if(fine)for(const z of [42.84,43.718,44.653])
      box(steel,u,4.873,z,.649,.489,.108,.044)
  }
  box(field,x,3.631,45.347,1.297,.539,.09)
  if(fine)h.text('-18 C',x,3.655,45.398,1.184,.226)
}

// Mail bags from the mines pass through a negative-pressure room.
// Four quick-drop service cartridges hang on their own take-off manifold
// behind the crash rail. The short covered discharge ends in a catch pot.
function filter(h:Hall){
  const {box,t,p,casework,field,trim,mid,fine}=h
  const x=27.244
  box(lock,25.473,4.231,45.328,11.127,.319,.38)
  box(p.frame,25.457,4.863,45.341,11.133,.165,.264)
  for(const a of [20.119,22.578,25.144,27.411,29.435,30.946]){
    box(casework,a,4.521,45.421,.132,.773,.283)
    if(mid)box(trim,a,4.692,45.567,.154,.191,.053)
  }
  box(casework,x,1.944,44.442,3.518,2.723,.471,.052)
  box(black,x,1.837,44.712,3.416,2.21,.139)
  box(field,x,2.879,44.745,3.577,.622,.547,.076)
  box(p.rib,x,.773,44.651,3.546,.241,.764,.027)
  if(!mid)return
  for(let i=0;i<4;i++){
    const center=x+(i-1.5)*.797
    const z=44.931
    const o:[number,number,number]=[center,.819,z]
    t.turn(i===2?p.rib:trim,o,[[0,0],[0,.083],[.16,.083],[.432,.285],[1.498,.285],[1.698,.204],
      [1.839,.204],[1.839,0]],fine?24:12,[Y,Z,X])
    for(const y of [.514,1.428])t.band(casework,o,y-.041,y+.041,.308,.277,.009,fine?22:10,[Y,Z,X])
    box(steel,center,2.518,z,.572,.118,.493)
    box(i===2?red:black,center,.931,z+.108,.148,.066,.264,.017)
    if(!fine)continue
    box(field,center,1.769,z+.269,.273,.214,.073,.012)
    box(label,center,1.78,z+.308,.171,.055,.024)
    for(const y of [1.348,2.244]){
      box(p.rib,center+.044,y,z+.296,.123,.162,.074)
      box(brass,center+.052,y,z+.338,.086,.076,.022)
    }
    t.pipe(steel,[center,2.541,z+.024],[center,2.541,z+.277],.101,18)
    t.pipe(black,[center,2.541,z+.266],[center,2.541,z+.292],.089,18)
    t.beam(label,[center,2.541,z+.288],[center-.04,2.591,z+.29],.014,.017)
  }
  for(const s of signs){
    const a=x+s*1.514
    box(steel,a,.502,45.354,.169,.979,.172)
    t.beam(black,[a,.631,44.703],[a,.977,45.376],.094,.112)
  }
  t.pipe(trim,[x-1.681,.972,45.369],[x+1.681,.972,45.369],.073,fine?16:8)
  box(lock,x,2.994,45.009,2.079,.348,.101)
  if(!fine)return
  for(let i=0;i<4;i++)h.front(i===2?brass:h.ink,x-.717+i*.477,3.013,45.068,.329,.064)
  for(const k of [-1,0,1])box(field,x+.921*k,.961,45.367,.469,.193,.178,.021)
  for(let i=0;i<4;i++){
    const u=x+(i-1.5)*.799
    t.beam(casework,[u,3.126,44.804],[u,3.631,45.309],.149,.228)
    box(trim,u,3.847,45.289,.293,.517,.317,.037)
  }
}

export function dispatchBay(h:Hall){
  const has=hall(finishedWorks(h.g,h.theme,'post-dispatch'),h.theme,h.level)
  if(has.ice)locker(has)
  else if(has.dry)filter(has)
  else rain(has)
}
