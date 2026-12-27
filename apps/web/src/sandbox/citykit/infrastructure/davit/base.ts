/** Roof rail, captured bogies and thrust bearing. The two wheel flanges
 * and the up-stop keep the trolley on its rails under an overturning load. */
import { type V, type Axes, Y, add } from '../../../vessel/geometry.ts'
import { type Stock, front, gasket, signs, steel, oil, upright, line } from '../stock.ts'
import {
  aft, bearing, bolt, braid, bronzePatina, carbide, chevrons, clip,
  cubic, ferrule, grease, grime, iron, number, pinhead, scuff, side,
  slip, spot, stamp, table, tag, tone, vents, zinc,
} from '../precision.ts'

const track=.714, deckZ=-1.317

function rail(a:Stock,s:number) {
  const {g,m,dust,frost}=a,x=s*track
  for(const z of [-2.319,-.513]) {
    const sole:V=[x,.048,z]
    stamp(a,frost?m.inlay:gasket,sole,table,clip(.492,.591,.058),.048,.006)
    stamp(a,zinc,[x,.089,z],table,clip(.468,.539,.052),.049,.009)
    stamp(a,m.frame,[x,.151,z],table,clip(.361,.492,.037),.087,.009)
    for(const b of signs)for(const v of signs) {
      const foot:V=[x+.178*b,.139,z+.167*v]
      g.box(m.inlay,foot,[.094,.038,.112],.007)
      g.pipe(steel,[foot[0],.073,foot[2]],[foot[0],.173,foot[2]],.017,10)
      bolt(a,[foot[0],.164,foot[2]],table,.031,b<0?scuff:steel)
    }
  }
  // One manifold I section, uninterrupted running face between the buffers.
  g.box(m.frame,[x,.162,-1.412],[.281,.046,2.696],.009)
  g.box(iron,[x,.231,-1.412],[.061,.152,2.686],.007)
  g.box(scuff,[x,.311,-1.412],[.197,.068,2.69],.011)
  g.box(slip,[x,.343,-1.412],[.112,.017,2.658],.005)
  for (const z of [-2.478,-2.122,-1.633,-1.177,-.704,-.219]) {
    for(const b of signs)g.beam(m.trim,[x+.097*b,.169,z],[x+.034*b,.281,z],.039,.047)
  }
  for (const b of signs) {
    const z=-1.411+1.237*b
    g.loft(m.inlay,[[-.107,.09,.063,.021],[.107,.09,.063,.021]],[x,.416,z])
    g.pipe(gasket,[x,.456,z],[x,.456,z-.116*b],.064,12)
    chevrons(a,[x,.424,z+.069*b],b>0?front:aft,.181,.081,3,m.accent)
  }
  if (frost) {
    g.pipe(bronzePatina,[x-.082*s,.239,-2.742],[x-.082*s,.239,-.092],.018,8)
    for(const z of [-2.429,-1.164,-.365])g.box(m.accent,[x-.084*s,.226,z],[.066,.111,.102],.005)
  } else if (dust) {
    g.box(grime,[x-.077*s,.273,-1.413],[.101,.033,2.582])
    g.box(gasket,[x-.133*s,.226,-1.413],[.023,.116,2.579])
  }
}

function bogie(a:Stock,s:number,z:number) {
  const {g,m}=a, x=s*track,b=side(s),q:V=[x,.493,z]
  const at=(u:number,v:number,d:number)=>spot(q,b,u,v,d)
  g.turn(carbide,q,[[-.156,0],[-.156,.178],[-.119,.179],[-.091,.143],[.089,.143],[.109,.175],[.152,.17],[.152,0]],24,b)
  for(const j of signs){
    const n=side(j),p:V=[x+j*.193,.503,z]
    stamp(a,m.panel,p,n,clip(.41,.278,[.067,.067,.033,.031]),.05,.009)
    bearing(a,p,n,.092,iron)
    for(const k of signs)bolt(a,spot(p,n,k*.153,.022,.001),n,.021,zinc)
    // Spring shoe below the running lip.
    for(const k of signs) {
      const c:V=[x+j*.141,.288,z+k*.161]
      g.box(m.frame,c,[.068,.267,.084],.009)
      g.box(carbide,add(c,[-.041*j,-.037,0]),[.124,.037,.11],.006)
      pinhead(a,add(c,[.033*j,0,0]),n,.021)
    }
  }
  g.box(m.frame,[x,.645,z],[.376,.068,.496],.011)
  g.box(m.tread,[x,.667,z],[.284,.061,.361],.012)
  for(const end of signs) {
    const z0=z+end*.232
    g.beam(m.inlay,[x,.647,z0],[x,.381,z0+end*.058],.084,.211,.013)
    g.box(gasket,[x,.368,z0+.063*end],[.18,.051,.072])
  }
  const marker=at(.006,.108,.19)
  stamp(a,m.trim,marker,b,clip(.147,.049,.009),.019,.004)
  number(a,z<-1?'A1':'A2',marker,b,.033)
}

function deck(a:Stock) {
  const {g,m}=a
  for(const s of signs) {
    const x=s*track, b=side(s)
    g.box(m.frame,[x,.728,deckZ],[.334,.147,1.916],.031)
    for (const j of signs)g.box(scuff,[s*.851,.729+j*.068,deckZ],[.14,.027,1.862],.005)
    const plate:V=[s*.907,.73,deckZ]
    stamp(a,m.inlay,plate,b,clip(1.812,.185,.046),.091,.012)
    stamp(a,oil,spot(plate,b,0,0,.009),b,clip(1.716,.127,.029),.022,.004)
    for(let j=-1;j<=1;j++){
      const q=spot(plate,b,j*.556,0,.022)
      stamp(a,m.panel,q,b,clip(.523,.099,.017),.019,.004)
      for(const y of signs)pinhead(a,spot(q,b,y*.227,0),b,.011)
      if(j===0)tag(a,spot(q,b,0,0,.001),b,.247,'warning')
      else chevrons(a,spot(q,b,0,0,.003),b,.321,.061,4,m.trim)
    }
    const z=deckZ+s*.817
    g.box(m.frame,[0,.734,z],[1.492,.173,.209],.031)
    const end:V=[0,.743,z+s*.116]
    stamp(a,zinc,end,s>0?front:aft,clip(1.343,.131,.019),.037,.004)
    for(const k of signs)vents(a,[k*.379,.743,z+s*.128],s>0?front:aft,.496,.089,3,iron)
    for (const v of signs)
      g.beam(m.inlay,[x,.698,deckZ+s*.042],[s*.161,.695,deckZ+v*.793],.129,.122,.019)
  }
  stamp(a,iron,[0,.851,deckZ],table,clip(1.772,1.849,.157),.093,.019)
  for (const s of signs)for(const t of signs) {
    const p:V=[s*.687,.867,deckZ+t*.688]
    stamp(a,tone(m.frame,zinc,.25),p,table,clip(.316,.378,.09),.021,.004)
    for (let j=-2;j<=2;j++)g.box(scuff,[p[0],.869,p[2]+.054*j],[.211,.016,.016])
  }
}

function slew(a:Stock) {
  const {g,m,frost,dust}=a,q:V=[0,0,deckZ]
  // Exposed race with machined bolt circle and protected grease channels.
  g.turn(m.inlay,q,[[.828,0],[.828,.739],[.917,.739],[.951,.661],[.99,.613],
    [1.056,.613],[1.103,.558],[1.213,.558],[1.232,.642],[1.304,.642],[1.304,0]],44,upright)
  g.band(slip,q,.914,.939,.692,.647,0,40,upright)
  g.band(grease,q,.968,1.072,.635,.594,.013,40,upright)
  g.band(m.trim,q,1.074,1.176,.596,.523,.014,44,upright)
  g.band(gasket,q,1.193,1.24,.613,.551,.009,40,upright)
  for(let j=0;j<36;j++) {
    const u=j*Math.PI/18,r:V=[Math.cos(u),0,Math.sin(u)]
    const b:Axes=[r,[-r[2],0,r[0]],[0,-1,0]]
    stamp(a,carbide,[.612*r[0],1.126,deckZ+.612*r[2]],b,clip(.058,.079,.006),.048,.004)
    if(!(j%2))bolt(a,[.709*r[0],.917,deckZ+.709*r[2]],table,.022)
  }
  // Reversible pinion motor and a hollow rotary electrical coupler.
  const x=-.692,z=-1.041
  g.turn(m.frame,[x,0,z],[[.821,.111],[.883,.153],[1.151,.149],[1.222,.115],[1.222,0]],18,upright)
  for(let j=0;j<5;j++)g.band(zinc,[x,0,z],.913+j*.044,.934+j*.044,.166,.125,0,14,upright)
  bearing(a,[x,1.216,z],table,.096,slip)
  for(const j of signs) {
    const p:V=[x+j*.056,.947,-.696]
    g.box(m.inlay,p,[.079,.168,.173],.013)
    braid(a,cubic(p,[x+j*.064,1.107,-.588],[x-.146,1.183,-.71],[x-.07,1.143,z]),.016)
    ferrule(a,p,Y,.019)
  }
  if (frost) {
    for(const y of [1.001,1.166])g.band(m.panel,q,y-.031,y+.031,.663,.564,.01,38,upright)
  } else if(dust) {
    g.turn(m.trim,q,[[1.064,.594],[1.054,.683],[1.191,.628],[1.212,.548]],38,upright)
  } else {
    line(a,bronzePatina,[[.691,.819,-.687],[.691,1.006,-.687],[.691,1.006,-1.152],[.589,1.006,-1.152]],.021,.064)
  }
}

export function carriage(a:Stock){
  for(const s of signs) {
    rail(a,s)
    for (const z of [-1.987,-.679])bogie(a,s,z)
  }
  deck(a)
  slew(a)
}
