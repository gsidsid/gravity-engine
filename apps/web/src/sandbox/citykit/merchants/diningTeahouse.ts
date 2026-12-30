import { metal,press } from '../../port/metalwork'
import { type Lintel, iron, rubber, brass, nickel, oak, amber, opal, band, front, pair } from './diningLintel'

const cord=metal.cord(0x5a483c),bronze=metal.satin(0x806448)
const walnut=metal.grit(0x553829),blue=metal.enamel(0x253a42)

// Tea room. A woven name panel is tensioned on two turned battens.
// The textile passes behind four sliding loops. A small second length
// of fabric at the door hangs lower, carrying only the house emblem.
export function screen(b:Lintel){
  const {t,h,w,p,face,rod,at,seal,word,span,detail,field,bead,wall,leaf}=b
  const label=Math.min(w-1.397,3.89)
  const run=span(label,.529)+.418
  const mid=-p.side*(h-1.081-run*.5),badge=-p.side*(h-.528)
  const y=3.91
  face(field,mid,y,-.016,run,.782,.066,.009)
  face(wall,badge,3.854,-.041,.781,.946,.072,.012)
  // Counterweight and dowels for changing the cloth from the aisle.
  rod(oak,[-h+.036,4.322,-.048],[h-.043,4.322,-.048],.075,16)
  rod(brass,[mid-run*.5-.072,3.519,-.018],[mid+run*.5+.072,3.519,-.018],.034,12)
  rod(iron,[badge-.421,3.399,-.036],[badge+.421,3.399,-.036],.043)
  seal(badge,3.852,.04,.542,.064,leaf)
  word(mid,y+.003,.055,label,.529,.048)
  if(!detail)return
  for(const s of pair){
    const a=mid+s*(run*.5-.077)
    face(bead,a,y,.014,.036,.733,.019)
    face(cord,a,4.303,-.037,.124,.207,.168,.018)
    face(nickel,a,4.251,.049,.082,.026,.012)
    face(brass,badge+s*.257,4.284,-.017,.08,.168,.128,.01)
    face(cord,badge+s*.349,3.872,-.005,.022,.883,.011)
    // Thin oil finish on the removable hem.
    t.band(walnut,at(a,3.594,.015),-.005,.015,.03,0,0,12,front)
  }
  const spare=w-run-1.315
  if(spare>.5){
    const x=p.side*(h-.146-.5*spare)
    face(walnut,x,3.947,-.223,spare,.817,.029)
    const n=Math.max(3,Math.floor(spare/.192))
    for(let i=0;i<n;i++){
      const u=x+spare*((i+.5)/n-.5)
      face(i%4?oak:bronze,u,3.956,-.176,.041,.786,.083)
    }
    face(opal,x,4.291,-.179,spare-.108,.031,.05)
  }
}

// Espresso bar. The mark is stamped into a turned cup, bolted through
// a circular escutcheon. Light falls between the rolled steel ridges.
// No large circular silhouette extends outside the shutter casing.
export function drum(b:Lintel){
  const {t,h,w,face,at,seal,word,span,rivet,field,wall,bead,letter,detail}=b
  const cap=Math.min(3.662,w-1.495),run=span(cap,.471)+.363
  const house=run+1.036,y=3.962,x=.431,a=-house*.5+.478
  face(rubber,0,4.19,-.153,house-.093,.371,.133)
  press(t,field,at(x,y,0),[[-.167,run,.746,.122],[.036,run,.746,.122],
    [.068,run-.052,.694,.099,field]],detail?6:2,true)
  const c=at(a,y,0)
  t.turn(bronze,c,[[-.193,0],[-.193,.368],[-.126,.427],[.023,.427],[.068,.399],
    [.068,.363],[.029,.342],[.029,0]],detail?36:16,front)
  t.band(blue,c,.025,.049,.343,0,.008,detail?28:14,front)
  seal(a,y,.112,.462,.068)
  word(x,y,.129,cap,.471,.071,letter)
  // Narrow picture lights to either side of the drum, inside the
  // frosted rail on short shops or bridging a longer shutter on wide ones.
  const free=h-house*.5-.243
  if(free>.221)for(const s of pair){
    const u=s*(h-.096-free*.5)
    face(wall,u,3.975,-.162,free,.799,.084)
    face(iron,u,3.948,-.11,free+.007,.447,.037)
    face(opal,u,3.958,-.087,free*.77,.049,.02)
    if(detail)for(const j of pair)face(bead,u,3.974+j*.177,-.086,free-.065,.043,.046)
  }
  if(!detail)return
  t.band(nickel,c,.038,.067,.361,.34,0,28,front)
  for(const s of pair){
    const u=x+s*(run*.5-.117)
    face(band,u,4.332,-.035,.072,.268,.189,.013)
    rivet(u,4.379,.058)
    face(iron,u,3.583,-.071,.098,.11,.155,.015)
  }
  face(amber,x,3.601,-.035,run-.325,.028,.073)
}

// Bakery. A glazed proofing-cabinet section carries kiln-fired letters.
// The wing panels use actual woven straps and a hinged bronze header.
export function proofCase(b:Lintel){
  const {t,h,w,p,face,rod,at,seal,word,span,rivet,field,bead,leaf,detail}=b
  const cap=Math.min(4.112,w-1.153),run=span(cap,.474)+.302
  const wide=run+.816,x=-p.side*(h-.052-wide*.5)
  const stamp=x-wide*.5+.409,centre=x+.331
  face(walnut,x,3.975,-.179,wide,.867,.141,.014)
  face(field,centre,3.914,-.039,run,.663,.189,.026)
  face(iron,stamp,3.925,-.037,.673,.698,.172,.041)
  t.band(brass,at(stamp,3.925,0),.033,.081,.309,.284,.006,detail?24:14,front)
  seal(stamp,3.925,.097,.391,.059)
  word(centre,3.924,.123,cap,.474,.078,leaf)
  face(brass,x,4.289,.019,wide+.022,.108,.384,.014)
  face(opal,centre,4.232,.145,run-.128,.016,.078)
  face(bead,x,3.571,-.067,wide+.013,.099,.22)
  if(!detail)return
  for(const s of pair){
    const u=x+s*(wide*.5-.032)
    face(bead,u,3.972,-.036,.061,.834,.295)
    for(const y of [3.672,4.126])rivet(u,y,.11,.017)
  }
  const spare=w-wide-.253
  if(spare>.65){
    const u=p.side*(h-.092-spare*.5)
    face(walnut,u,3.987,-.245,spare,.745,.047)
    rod(iron,[u-.49*spare,4.194,-.142],[u+.49*spare,4.194,-.142],.037)
    const n=Math.max(2,Math.floor(spare/.561))
    for(let j=0;j<n;j++){
      const a=u+spare*((j+.5)/n-.5)
      face(brass,a,4.192,-.224,.081,.074,.164)
      face(cord,a,3.969,-.145,.056,.455,.091,.009)
      face(oak,a,3.755,-.129,.166,.115,.106,.02)
    }
  }
}
