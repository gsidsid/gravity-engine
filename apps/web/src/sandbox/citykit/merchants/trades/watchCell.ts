import { formedTube, metal } from '../../../port/metalwork'
import { type Rig, ahead, bench, bronze, edge, gun, jade, nickel, pair, seal, soot, steel, zinc } from './kit'
import { aluminium, amber, cream, marine, mint, oxideRed, resin, safety } from './watchTask'

const red=metal.elastic(0x883622),coil=metal.enamel(0xc28350)
const core=metal.enamel(0x283d52),casework=metal.ceramic(0x96b6c1)

// Unnumbered analogue load indicator. The pointer is driven from a pin
// through an ivory dial, with a red-line sector and major divisions.
export function meter(b:Rig,x:number,y:number,z:number,r:number,reading:number){
  const {rod,t,at,fine}=b
  const n=fine?22:12
  rod(gun,[x,y,z-.021],[x,y,z+.041],r,n,.967*r)
  rod(cream,[x,y,z+.033],[x,y,z+.05],r*.863,n)
  const point=(a:number,d:number,h:number)=>at(x+r*d*Math.sin(a),y+r*d*Math.cos(a),z+h)
  const cap=at(x,y,z)
  t.beam(oxideRed,point(reading,-.18,.056),point(reading,.727,.056),.076*r,.014)
  rod(steel,[x,y,z+.046],[x,y,z+.069],.134*r,8)
  if(!fine)return
  t.band(nickel,cap,.036,.062,.958*r,.819*r,.002,n,ahead)
  for(let i=-4;i<=4;i++){
    const a=i*.489
    t.beam(i>2?oxideRed:gun,point(a,i%2?.651:.552,.051),
      point(a,.778,.051),.045*r,.006)
  }
}

// Disconnect cassette. One side is a real cutaway, with each cell
// retained by a bus on top and a different keeper at the foot.
function cutaway(b:Rig,x:number,skin:typeof cream){
  const {rod,box,plate,fine,ice,dry}=b
  const count=ice?3:dry?5:4,pitch=.654/count
  plate(resin,x,1.262,.474,.849,.622,.126,.049)
  for(const y of [.996,1.516])box(skin,x,y,.59,.836,.097,.263)
  for(const s of pair){
    const u=x+s*.387
    box(nickel,u,1.294,.619,.056,.626,.207)
    box(ice?marine:oxideRed,u,1.336,.728,.038,.248,.025)
    for(const y of [1.057,1.537])b.bolt(u,y,.7225,.017)
  }
  for(let j=0;j<count;j++){
    const a=x+(j-(count-1)*.5)*pitch
    if(dry){
      // Finned ceramic blade cells need a dust gap between plates.
      plate(j%2?cream:aluminium,a,1.238,.624,.104,.434,.241,.015)
      if(fine)box(gun,a,1.241,.742,.047,.278,.02)
    }else{
      const m=j===0?oxideRed:ice?casework:marine
      rod(m,[a,1.035,.628],[a,1.416,.628],.442*pitch,12)
      if(fine){
        rod(cream,[a,1.093,.628],[a,1.154,.628],.458*pitch,12)
        rod(gun,[a,1.374,.628],[a,1.422,.628],.462*pitch,12)
      }
    }
    rod(coil,[a,1.403,.622],[a,1.484,.622],.247*pitch,8)
  }
  box(coil,x,1.465,.627,.667,.037,.099)
  box(aluminium,x,1.084,.76,.725,.045,.046)
  for(const s of pair)box(gun,x+.303*s,1.077,.718,.039,.078,.127)
}

// Sealed module under load. The raised relief is a current shunt in
// its own insulating plinth and a switching handle in the safe detent.
function witness(b:Rig,x:number,skin:typeof cream){
  const {plate,box,rod,ice,dry,p,fine}=b
  plate(skin,x,1.262,.569,.865,.664,.397,.061)
  plate(ice?marine:core,x-.079,1.299,.772,.588,.464,.058,.041)
  meter(b,x-.128,1.31,.784,.178,(p.index%5-2)*.478+.14)
  const v=x+.312
  box(resin,v,1.296,.767,.14,.511,.061)
  for(const s of pair){
    const y=1.288+s*.145
    rod(nickel,[v,y,.787],[v,y,.814],.051,10)
    if(fine)rod(gun,[v,y,.809],[v,y,.829],.029,6)
  }
  box(coil,v,1.286,.816,.046,.245,.024)
  rod(oxideRed,[v,1.288,.802],[v,1.288,.839],.054,9)
  if(fine){
    box(ice?cream:aluminium,x-.081,1.012,.769,.577,.047,.019)
    box(dry?amber:mint,x+.133,1.011,.781,.096,.016,.013)
    for(const s of pair){
      b.bolt(x+.127*s-.078,1.498,.801,.011)
      box(steel,x+.369*s,.943,.66,.065,.071,.229,.012)
    }
  }
}

export function charging(b:Rig){
  const {box,rod,plate,mid:x,fine,at,t,dry,ice,p}=b
  const skin=ice?cream:dry?safety:jade
  bench(b,x,.456,2.815,.846,.685,ice?aluminium:steel)
  // The open sides of the subframe reveal the venue wall. A pair of
  // bus supports carries the isolator and the stepped test harness.
  const left=p.index%2?1:-1
  plate(core,x,2.129,.279,2.43,.342,.242,.039)
  box(steel,x,2.282,.172,2.511,.074,.147)
  box(ice?aluminium:cream,x,2.142,.402,2.034,.231,.047)
  for(const s of pair){
    box(steel,x+s*1.073,1.476,.18,.121,1.477,.158)
    box(skin,x+s*1.074,1.757,.263,.073,.306,.026)
    const u=x+s*.544
    plate(gun,u,.924,.521,.941,.166,.554,.033)
    box(ice?marine:safety,u,.945,.797,.713,.038,.013)
    if(s===left)cutaway(b,u,skin)
    else witness(b,u,skin)
    // Right-angled compression lugs transition into staggered cables.
    for(const k of pair){
      const a=u+k*.234
      const h=1.682+.048*k
      box(nickel,a,1.575,.571,.137,.088,.207)
      rod(cream,[a,1.591,.581],[a,h,.581],.061,9,.053)
      const m=k===s?seal:red
      rod(m,[a,h-.023,.581],[a,h+.057,.581],.046,9)
      const v=a+k*.103
      formedTube(t,m,[at(a,h+.038,.581),at(a,1.806+.038*k,.581),
        at(v,1.876,.311),at(v,2.032,.311)],.023,.047,fine?8:6)
      if(fine){
        rod(bronze,[v,1.918,.311],[v,1.985,.311],.047,9)
        rod(zinc,[a,h+.021,.581],[a,h+.038,.581],.048,6)
      }
    }
    const v=x+s*.667
    box(soot,v,2.141,.421,.481,.157,.049)
    for(let i=0;i<4;i++){
      const h=.046+.019*i
      box(i===3&&left!==s?steel:s===left?amber:mint,v+s*(i-1.5)*.079,2.096+h*.5,.449,.045,h,.018)
    }
    if(fine){
      rod(steel,[x+s*.189,2.135,.413],[x+s*.189,2.135,.463],.081,14)
      box(edge,x+s*.189,2.138,.471,.031,.091,.026)
      b.bolt(x+s*1.144,2.123,.4,.019)
    }
  }
  // Collector cradle, filtered grille and drawer under the test deck.
  box(resin,x,.579,.415,1.94,.471,.634,.018)
  box(aluminium,x,.584,.738,1.813,.35,.044)
  box(seal,x,.572,.76,1.591,.257,.028)
  for(let j=0;j<(fine?7:4);j++)box(zinc,x,.477+j*(fine?.031:.063),.78,1.562,.018,.026)
}
