import { metal, formedTube } from '../../port/metalwork'
import { type Bench, seal, soot, zinc, pair } from '../tenants/workbench'
import { diecut } from './diecut'

const iron=metal.carbon(0x30383a),slate=metal.satin(0x596568),lead=metal.satin(0x494d46)
const copper=metal.turned(0xb97240),brass=metal.satin(0xdfa455),nickel=metal.satin(0x8f958d)
const lacquer=metal.enamel(0x8e3521),cloth=metal.grit(0x772714),fired=metal.ceramic(0xb0bdb9)
const cut=metal.grit(0x502515),ochre=metal.grit(0xb17b45),carbon=metal.satin(0x263638)
const ready=metal.optic(0x758956),service=metal.optic(0x9c501a)

// The public drawing still terminates under the rain lip. A stainless
// sump, two removable sections of flashing and the access compartment
// sit in the 42 mm rebate of the stock roof, below its standing seam.
export function scupper(b:Bench){
  const {box,pan,fine,at,t,lod,bolt,wear}=b
  const y=5.201
  box(soot,.003,y,.119,4.78,.286,.013)
  box(copper,-.084,y+.163,.118,4.694,.034,.058)
  box(slate,.01,y-.163,.123,4.832,.029,.041)
  for(const [k,[x,w]] of [[-1.676,1.361],[-.535,.892],[.557,1.259]].entries()){
    box(k===0?lacquer:k===1?lead:iron,x,y,.124,w,.247,.017)
    if(k===0){
      // Rolled, overlapped liner with a hand-polished leading edge.
      box(cut,x,y-.033,.131,w-.153,.039,.015)
      box(brass,x+.132,y-.026,.138,w-.486,.019,.009)
      if(lod)for(let j=0;j<5;j++)box(j===1?copper:lead,x-.506+.079*j,y+.056,.135,.041,.047,.018)
    }else if(k===1){
      pan(seal,x+.051,y,.132,.546,.168,.011,.02)
      for(let j=0;j<(lod?7:4);j++){
        const u=x+(lod?-.159+j*.069:-.106+j*.096)
        box(j===0?ready:j===2?service:brass,u,y,.14,lod?.029:.044,.093,.012)
      }
    }else{
      box(nickel,x,y,.134,w-.108,.182,.013)
      box(lead,x,y+.028,.141,w-.161,.078,.009)
      if(lod)for(let j=0;j<9;j++)box(zinc,x+(j-4)*.098,y+.019,.147,.038,.084,.011)
    }
    if(fine){
      for(const a of pair)bolt(x+a*(w*.5-.034),y+.022,.1325,.012)
      wear(x,y-.077,.1325,w-.179,.034,8+k,3.92+k)
    }
  }
  box(lead,1.799,y,.122,1.121,.252,.016)
  const count=lod?11:7
  for(let j=0;j<count;j++){
    const u=1.31+(j+.5)*.969/count
    box(j===0?copper:soot,u,y,.133,.059,.212,.015)
    if(fine)box(zinc,u+.019,y,.142,.013,.169,.017)
  }
  for(const u of [-.989,-.058,1.213]){
    box(lead,u,y+.008,.127,.064,.329,.032)
    box(nickel,u,y+.063,.141,.073,.124,.013)
    if(lod)bolt(u,y+.082,.1475,.01)
  }
  // Each hanging appears separately weighted. A brass compression
  // grommet retains the folded selvedge at the foot of the banner.
  for(const s of pair){
    diecut(b,cloth,cut,.087,.077,
      s<0?[-1.917,4.627,-1.867,3.723,-1.845,3.716,-1.894,4.63]:
        [-.875,4.636,-.952,3.806,-.927,3.812,-.862,4.628])
    const u=-1.407+s*.387
    t.pipe(brass,at(u,3.803,.076),at(u,3.803,.092),.023,lod?12:7)
    t.pipe(cut,at(u,3.803,.089),at(u,3.803,.096),.011,lod?10:6)
  }
  if(fine)wear(-1.409,3.722,.082,.695,.068,13,8.26)
}

// Folded blade with a downward drip and a black lining. It stands away
// from the filter bed. Adjacent blades share neither pitch nor faces.
export function greaseBlind(b:Bench){
  const {box,t,lod,at,bolt,fine,wear}=b
  const u=.566
  box(soot,u,4.221,.012,2.349,.655,.068)
  box(copper,u,4.558,.034,2.487,.061,.082)
  for(let j=0;j<6;j++){
    const v=3.97+.093*j,skin=j===2?ochre:j===4?lead:lacquer
    const left=(y:number,z:number)=>at(-.589,v+y,z)
    const right=(y:number,z:number)=>at(1.716,v+y,z)
    const a=left(.034,.036),p=left(.006,.095),q=left(-.023,.097)
    const A=right(.034,.036),P=right(.006,.095),Q=right(-.023,.097)
    t.face([a,A,P,p],skin,[0,1,-.475])
    t.face([p,P,Q,q],j===2?brass:skin,[0,0,-1])
    t.face([q,Q,A,a],iron,[0,-1,.935])
    if(lod){
      t.face([a,p,q],slate,[1,0,0])
      t.face([A,P,Q],slate,[-1,0,0])
    }
  }
  for(const [k,x] of [-.398,.963].entries()){
    box(k===1?slate:copper,x,4.188,.07,.062,.737,.094)
    if(lod)for(const y of [3.882,4.489]){
      box(lead,x,y,.111,.127,.067,.026)
      bolt(x,y,.124,.018)
    }
  }
  box(lacquer,1.943,4.303,.016,.214,.51,.088)
  box(iron,1.937,4.33,.061,.139,.314,.031)
  box(nickel,1.939,4.378,.081,.085,.117,.027)
  t.pipe(lead,at(1.939,4.378,.09),at(1.939,4.378,.113),.032,lod?12:8)
  box(brass,1.938,4.375,.113,.014,.039,.009)
  box(ready,1.938,4.242,.077,.059,.033,.013)
  if(fine)wear(1.141,4.577,.075,.933,.021,9,13.59)
}

// Two independent pressure returns run below the Yori sign. The thinner
// capillary crosses the chilled pipe on its own two-piece clamp.
export function heatTrace(b:Bench){
  const {box,t,at,fine,lod,bolt,wear}=b
  const y=3.493
  box(lead,-.355,y,.016,3.181,.053,.073)
  for(let j=0;j<5;j++){
    const x=-1.687+j*.564
    box(j===0?slate:j===4?carbon:fired,x,y-.029,.036,.544,.089,.056)
    if(lod)for(const s of pair)bolt(x+.217*s,y-.026,.064,.012)
  }
  const n=fine?14:8
  formedTube(t,nickel,[at(.381,3.654,.016),at(.381,3.431,.051),at(1.224,3.431,.051),
    at(1.224,3.607,.043)],.027,.062,n)
  formedTube(t,copper,[at(.618,3.667,.078),at(.618,3.412,.087),at(1.627,3.412,.087),
    at(1.627,3.628,.081)],.018,.051,n)
  box(iron,.989,3.451,.051,.116,.134,.131)
  box(nickel,.979,3.438,.115,.074,.068,.026)
  bolt(.979,3.439,.128,.016)
  for(const s of pair){
    const x=1.313+s*.41
    box(slate,x,4.013,.043,.137,.31,.117)
    for(let j=0;j<(lod?5:2);j++){
      const v=3.926+(lod?.04:.113)*j
      box(j===1?copper:zinc,x,v,.097,.154,.024,.039)
    }
  }
  if(fine){
    wear(-.536,3.498,.064,1.468,.031,11,16.17)
    wear(1.284,3.783,.1195,.894,.052,7,7.65)
  }
}
