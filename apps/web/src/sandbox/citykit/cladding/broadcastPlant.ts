import { type Shop, type Bay, shoe, iron, milled, zinc, bead } from './broadcastShop'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'

const ceramic = metal.ceramic(0x858d89)
const oil = metal.satin(0x59504a)
const down: V = [0,-1,0]

// Recessed intake bank. The two lips follow the same station on each
// blade. At street distance the returning fold hides the naked cut edge.
// Cold air is admitted through vertical traps behind the heated head.
export function vanes(s: Shop, bay: Bay, count: number, low = bay.base, high = bay.cap, other = false) {
  const { x0: a, x1: b, depth } = bay
  const { t,n,fine,point,skin,strip,cold,dry,block } = s
  const vertical = cold !== other
  const width = b-a, height = high-low
  const step = (vertical ? width : height) / count
  const throwM = Math.min(.382, depth*.343, step*.468)
  const face = depth*.279
  const run = (u: number, d: number) => vertical
    ? [point(a+u,low,d),point(a+u,high,d)] : [point(a,low+u,d),point(b,low+u,d)]
  const stock = vertical ? cold ? ceramic : zinc : dry ? oil : skin
  const hint: V = vertical ? [n[2],0,-n[0]] : down
  for (let i=0;i<count;i++) {
    const x = step*(i+.43)
    const lip = run(x,face)
    const heel = run(x+throwM,face+throwM)
    const m = i===0 && other ? strip : stock
    t.face([lip[0],lip[1],heel[1],heel[0]],m,n)
    if (!fine) continue
    const nose = run(x-.123*throwM,face)
    t.face([lip[0],lip[1],nose[1],nose[0]],cold?skin:shoe,n)
    const hem = run(x-.123*throwM,face+.28*throwM)
    t.face([nose[0],nose[1],hem[1],hem[0]],zinc,hint)
  }
  if (vertical && height>4.8)
    block(shoe,(a+b)*.5,(low+high)*.5,face+.031,width,.196,.25)
  if (!vertical && width>4.8) {
    const split = width > 11 ? 3 : 2
    for(let i=1;i<split;i++)
      s.hat(shoe,a+width*i/split-.101,a+width*i/split+.101,low,high,face-.113,depth-.082,.038)
  }
}

// A protected pressure door sitting behind a 1.2–1.7 m working platform.
// Front elevations never acquire false rows of windows behind the steps.
export function serviceWalk(s: Shop, bay: Bay, exchange = false, right = false) {
  const {x0: a, x1: b, base, cap, depth} = bay
  const {panel,block,hat,rail,skin,strip,light,lamp,fine,cold,dry,keeper} = s
  const width = b-a, centre = (b+a)*.5
  const landing = base+.125
  const guide = .266
  const left = right?b-2.302:a+.621, mid=left+.732
  const y = landing+1.229
  // No hidden backplates under the doors. The jambs and the head trim
  // are pressed around the mating surface of the two leaves.
  panel(shoe,a,b,base,cap,depth)
  hat(iron,left-.172,left+1.636,landing,landing+2.681,depth-.238,depth,.046,true)
  for(const k of [-1,1]) {
    const x=mid+k*.364
    block(k<0?skin:light,x,y,depth-.271,.708,2.445,.077)
    if (!fine) continue
    block(strip,x,y+.482,depth-.322,.687,.109,.049)
    block(milled,mid+k*.087,y-.108,depth-.351,.053,.369,.098)
    block(iron,x,y+.724,depth-.327,.382,.237,.054,.017)
  }
  const latch=right?left-.411:left+1.875
  if(fine)block(iron,latch,y+.134,depth-.071,.224,.41,.17)
  if(fine)block(s.lamp,latch,y+.209,depth-.165,.113,.048,.025)
  block(zinc,mid,landing+2.763,depth-.225,2.113,.176,.477)
  block(lamp,mid,landing+2.697,depth-.424,1.193,.059,.094)
  // Protected distribution bus and its station isolators.
  const lo=right?a+.51:left+2.415, hi=right?left-.928:b-.514
  if(hi-lo>1.55){
    const span=hi-lo, n=Math.min(4,Math.max(1,Math.round(span/(exchange?1.694:2.481))))
    const w=span/n
    for (let j=0;j<n;j++) {
      const x=lo+w*(j+.5)
      const line=(exchange?1.73:1.413)-(dry&&j===0?.232:0)
      const h=exchange?1.857:1.149
      hat(j===n-1?strip:cold?skin:zinc,x-.465*w,x+.465*w,landing+line-h*.5,landing+line+h*.5,
        depth-.332,depth,.062,true)
      if (!fine)continue
      const v=landing+line
      block(iron,x,v+.125,depth-.349,w*.576,.277,.054)
      for(let k=0;k<3;k++)block(k===1&&j===0?rail:bead,x+w*(k*.102-.194),v+.146,depth-.383,w*.067,.081,.021)
      block(milled,x,v-.209,depth-.344,w*.52,.047,.069)
    }
    if(exchange)block(shoe,(lo+hi)*.5,landing+.542,depth-.106,span+.313,.161,.257)
    else block(iron,(lo+hi)*.5,landing+2.132,depth-.203,span+.073,.126,.462)
  }
  // The service deck is borne on the lower return of the opening. An
  // open-bottom toe plate and cap beam sit on either side of real posts.
  s.panel(iron,a,b,base,landing,guide-.084)
  s.slab(zinc,a,b,landing,guide-.084,depth,true)
  const studs=Math.max(2,Math.ceil(width/(fine?2.76:3.58)))
  for(let j=0;j<=studs;j++) {
    const x=a+.101+(width-.202)*j/studs
    block(shoe,x,landing+.489,guide,.074,.999,.079)
  }
  block(cold?skin:rail,centre,landing+1.014,guide,width,.078,.112)
  if (!fine) return
  block(milled,centre,landing+.519,guide+.018,width,.047,.059)
  block(strip,centre,landing+.076,guide-.052,width,.127,.058)
  for(const x of [a+.172,b-.172])keeper(x,landing+.078,guide-.081)
  for(let k=0;k<2;k++){
    const x=k?a+.349:b-.491
    block(zinc,x,cap-.122,depth*.49,.163,.296,depth*.93)
  }
}

// Two isolated shafts in the same opening on Copper. Range leaves
// the rainwater leader exposed. Frost encloses the return under a
// ceramic jacket, with a second heated line beside the valve body.
export function riser(s: Shop, bay: Bay, braces: number[], alternate = false) {
  const {x0:a,x1:b,base:y,cap:h,depth:d} = bay
  const {t,point,hat,block,panel,strip,light,skin,cold,dry,fine}=s
  const span=b-a,x=(a+b)*.5
  const thick = Math.min(span*.124,d*.186)
  const face=d*.455
  let low=y
  for(const joint of braces){
    panel(iron,a,b,low,joint,d)
    low=joint
  }
  panel(iron,a,b,low,h,d)
  const duct = cold || (dry && !alternate)
  const first=x-span*.182, other=x+span*.247
  if (duct) {
    hat(cold?light:strip,a+span*.069,x+span*.076,y,h,d*.304,d*.944,Math.min(.19,.1*span))
    if(fine)hat(shoe,first-.053,first+.053,y,h,d*.26,d*.306,.013)
  } else {
    // Continuous carriers seat inside the oblique throat. Their caps
    // are omitted where they enter the return below and above.
    const n = fine?16:9
    pipe(s,first,y,h,face,thick,cold?light:dry?oil:zinc,n)
  }
  if (cold || !dry) {
    pipe(s,other,y,h,face+.067,thick*.736,cold?zinc:oil,fine?12:8)
  } else {
    hat(alternate?skin:shoe,other-.14*span,other+.14*span,y,h,d*.386,d*.898,.084)
  }
  for (let i=0;i<braces.length;i++) {
    const m=braces[i]
    block(i%3===1?strip:shoe,x,m,d*.609,span,.227,d*.704)
    // Comb shares the bearing, its lips project at both edges.
    if(fine||i%3===1)block(i%3===1?skin:zinc,x,m+.027,d*.251,span-.022,.084,d*.162)
    if(!fine||i%2!==0)continue
    if(!duct){
      const r=thick*1.173
      t.pipe(cold?skin:oil,point(first,m+.197,face),point(first,m+.418,face),r,14)
      t.pipe(bead,point(first,m+.315,face),point(first,m+.369,face),r+.023,14)
    }
    const latch = a+span*.658
    block(shoe,latch,m+.169,d*.304,.277,.432,d*.281,.038)
    for(const k of [-1,1])s.keeper(latch+k*.072,m+.214,d*.164,.036)
  }
}
function pipe(s: Shop, x: number,y: number,h: number,d: number,radius: number,stock: Coating,n: number){
  const {point,t}=s
  const at=point(x,y,d)
  t.turn(stock,at,[[0,radius],[h-y,radius]],n,[Y,[0,0,1],[1,0,0]])
}
