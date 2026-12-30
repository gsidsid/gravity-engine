import { metal } from '../../port/metalwork'
import { type Coating, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { type Stall, forward, pair, gold, lead, walnut, cream, porcelain,
  tin, nickel, skin } from './arcadeKit'

const ink=metal.grit(0x244d55),shoal=metal.grit(0x78a49b),lagoon=metal.grit(0x508083)
const shore=metal.grit(0xe1cca2),valley=metal.grit(0x809172),high=metal.grit(0x516f59)
const sand=metal.grit(0xbc885e),firn=metal.grit(0xb0c6c2),cliff=metal.grit(0x907769)
const patina=metal.satin(0x98704a),course=metal.enamel(0xc44e30)

// Distance along the estuary, channel centre and half-width. Each shore
// advances independently outside the buoyed channel. A common inshore
// sounding datum registers the laser-cut layers against the timber frame.
const shorelines=[
  [-1.472,-.06,.052],[-1.414,-.047,.051],[-1.341,.019,.071],[-1.214,.055,.067],
  [-1.101,.171,.06],[-.989,.206,.08],[-.907,.133,.1],[-.838,.121,.09],
  [-.747,.069,.119],[-.712,.013,.113],[-.594,-.082,.109],[-.53,-.089,.149],
  [-.431,-.068,.126],[-.343,-.071,.142],[-.247,-.006,.179],[-.174,.04,.161],
  [-.111,.048,.242],[-.034,.079,.231],[.158,.043,.327],[.234,.067,.388],
  [.323,.135,.367],[.363,.107,.322],[.463,.059,.379],[.547,.058,.476],
  [.62,.033,.482],[.661,.006,.426],[.812,-.038,.51],[.891,-.029,.557],
  [.977,-.004,.607],[1.101,.011,.632],[1.293,.001,.638],[1.443,.003,.641],
]

function estuary(b:Stall,x:number,y:number,z:number){
  const {t,at,detail,ice,dry}=b
  const ground=dry?sand:ice?firn:valley
  const layers:[Coating,number,number][]=[
    [lagoon,.047,0],[shoal,.057,.048],[shore,.071,.088],[ground,.087,.123],
    [dry?cliff:ice?porcelain:high,.103,.215],
  ]
  for(const hand of pair){
    for(let j=0;j<layers.length;j++){
      if(detail!==!!(j%2))continue
      const [colour,top,distance]=layers[j],base=.0124+.0008*j
      const outline=shorelines.map(([a,v,u],k):[number,number,number,number,number,number]=>{
        const variation=Math.sin(k*1.752+hand*2.111)*(ice?.29:dry?.12:.22)
        const edge=.677-j*.0035
        const coast=Math.min(edge-.008,hand*v+u+distance*(1+variation))
        const end=k===0?-.002*j:k===shorelines.length-1?.002*j:0
        return [a+end,(edge-coast)/2,(top-base)/2,0,(edge+coast)*hand*.5,(top+base)*.5]
      })
      t.loft(colour,outline,at(x,y,z))
    }
  }
  // A shoal and an island in the outer anchorage. A pair of points of
  // land in the lee of the island show where a channel can be crossed.
  for(const [u,v,w,r] of [[.478,-.125,.178,.089],[.787,-.226,.103,.052],[-.218,.048,.043,.023]]){
    const h=detail?.676:1,e=detail?.043:.022
    t.loft(detail?ground:shore,[[-w*h,r*.211*h,e,0],[-.51*w*h,r*.846*h,e,0,r*.309],
      [.096*w*h,r*h,e,0,-.132*r],[.489*w*h,r*.727*h,e,0,-.345*r],
      [w*h,r*.125*h,e,0,-.733*r]],at(x+u,y+v,z+e+(detail?.021:.013)))
  }
}

function rose(b:Stall,x:number,y:number,z:number){
  const {at,t,rod}=b
  const c=at(x,y,z)
  t.band(gold,c,.018,.046,.214,.208,0,32,forward)
  t.band(lead,c,.016,.039,.163,.158,0,26,forward)
  for(let j=0;j<8;j++){
    const u=Math.sin(j*Math.PI/4),v=Math.cos(j*Math.PI/4),r=j%2?.131:.238
    const center=at(x,y,z+.069),end=at(x+u*r,y+v*r,z+.047)
    for(const s of pair){
      const k=s*Math.tan(Math.PI/8)
      const q=at(x+(u+k*v)*.036,y+(v-k*u)*.036,z+.045)
      t.face([q,center,end],s>0?lead:j===0?course:skin,Z)
    }
  }
  rod(gold,[x,y,z+.022],[x,y,z+.074],.017,10)
  castText(t,b.m.theme,'N',.064,.061,porcelain,Z,
    (u,v,d)=>at(x+u,y+.293+v,z+.035+d),.013)
}

function soundings(b:Stall,x:number,y:number,z:number){
  const {t,rod,at,box}=b
  for(const [a,v,label] of [[.053,-.081,8],[.078,.132,6],[.335,.29,14],
    [.823,-.01,9],[1.199,-.237,23],[.582,-.288,11]]){
    castText(t,b.m.theme,String(label),.067,.037,skin,Z,
      (u,h,d)=>at(x+a+u,y+v+h,z+.037+d),.012)
  }
  // Two charted lights and the bearings taken from the pilot station.
  const bearings=[[.035,.354],[.276,.067],[.212,-.361]]
  for(const [i,[a,v]] of bearings.entries()){
    rod(patina,[x+a,y+v,z+.019],[x+a,y+v,z+.144],.031,12)
    rod(i===1?lead:cream,[x+a,y+v,z+.136],[x+a,y+v,z+.153],.019,10)
    if(i){
      const [p,q]=bearings[i-1]
      b.beam(course,[x+p,y+q,z+.125],[x+a,y+v,z+.13],.009,.008)
    }
  }
  for(let i=1;i<18;i+=2){
    const [a,v]=shorelines[i]
    rod(gold,[x+a,y+v,z+.022],[x+a,y+v,z+.055],.008,7)
  }
  for(let j=0;j<6;j++)box(j%2?lead:skin,x-1.159+.073*j,y-.506,z+.092,.072,.027,.03)
  box(patina,x-.974,y-.527,z+.094,.465,.01,.033)
}

export function chart(b:Stall){
  const {box,at,detail}=b
  const x=-2.599,y=1.723,z=-.513
  if(!detail){
    box(walnut,x,y,z-.065,3.313,1.641,.181)
    box(ink,x,y,z+.009,3.108,1.432,.039)
    for(const s of pair){
      box(patina,x,y+s*.716,z+.025,3.148,.049,.069)
      box(patina,x+s*1.516,y,z+.031,.107,1.439,.079)
    }
    box(lead,x,2.526,z+.022,3.365,.117,.368)
  }else{
    box(cream,x,2.464,z+.143,2.979,.021,.044)
    b.g.lamp(at(x,2.426,z+.15),cream[0],1.322,-1)
    // A faint graticule belongs to the open water. The shoals and
    // higher contours stand proud of it.
    for(let i=-4;i<5;i++)box(lagoon,x+i*.314,y,z+.026,.004,1.374,.013)
    for(let i=-2;i<3;i++)box(lagoon,x,y+i*.245,z+.026,2.933,.004,.009)
    for(const s of pair)for(const h of pair){
      const u=x+s*1.581,v=y+h*.701
      box(tin,u,v,z+.028,.087,.118,.038)
      b.rod(nickel,[u,v,z+.045],[u,v,z+.056],.018,7)
    }
    rose(b,x+1.149,y+.183,z)
    soundings(b,x,y,z)
  }
  estuary(b,x,y,z)
}
