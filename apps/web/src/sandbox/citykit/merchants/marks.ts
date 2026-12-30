import { cross, sub, type V, type Shell, type Coating } from '../../vessel/geometry'
import type { Device } from './shops'
import type { Bed } from './paint'

// Sign painter's patterns. The islands are cut out of one sheet with
// actual negative spaces between them. All paths below are convex, in a
// square of side one. Extrude along the local normal on both blade faces.
export function device(t:Shell,id:Device,at:Bed,n:V,center:number,size:number,
                       cap:Coating,side:Coating,depth:number,full:boolean) {
  const patch=(...pairs:number[])=>{
    const count=pairs.length/2
    const front:V[]=[],back:V[]=[]
    let area=0
    for(let i=0;i<count;i++){
      const x=pairs[2*i],y=pairs[2*i+1],j=(i+1)%count
      area+=x*pairs[2*j+1]-y*pairs[2*j]
      front.push(at(center+x*size,y*size,0))
      back.push(at(center+x*size,y*size,-depth))
    }
    if(area<0){front.reverse();back.reverse()}
    t.face(front,cap,n,front.map(()=>n))
    for(let i=0;i<(full?count:1);i++){
      const j=(i+1)%count
      t.face([front[i],front[j],back[j],back[i]],side,cross(sub(front[j],front[i]),n))
    }
  }
  const block=(x:number,y:number,w:number,h:number)=>{
    const a=w*.5,b=h*.5
    patch(x-a,y-b,x+a,y-b,x+a,y+b,x-a,y+b)
  }
  const sides=[-1,1]
  switch(id){
    case 'fan':{
      // Memel. The lacquered screen radiates from an exposed hinge.
      for(let j=-2;j<=2;j++){
        const a=j*.433,c=Math.cos(a),s=Math.sin(a)
        const ray:number[]=[]
        for(const [u,v] of [[-.034,.197],[.034,.197],[.128,.764],[0,.819],[-.128,.764]])
          ray.push(.702*(u*c+v*s),.916*(v*c-u*s)-.392)
        patch(...ray)
      }
      patch(-.089,-.344,0,-.252,.089,-.344,0,-.445)
      return
    }
    case 'floe':
      // Eira's mountain silhouette and a second, reflected cut in the ice.
      patch(-.471,-.032,-.128,.422,-.058,.263,-.224,-.032)
      patch(-.163,-.032,.129,.312,.43,-.032)
      patch(-.448,-.097,.471,-.097,.241,-.202,-.306,-.202)
      patch(-.196,-.259,.21,-.259,.03,-.447)
      return
    case 'heartwood':
      // Two coiled leaves over a severed cambium ring.
      patch(-.423,.467,-.139,.361,-.019,.173,-.026,-.031,-.246,.067,-.384,.246)
      patch(.044,-.048,.112,.196,.289,.324,.442,.345,.405,.158,.281,.047)
      patch(-.459,-.017,-.397,-.202,-.171,-.387,-.123,-.226)
      patch(.434,-.052,.373,-.214,.169,-.371,.123,-.236)
      block(.002,-.318,.1,.269)
      return
    case 'ember':
      // Moran. Negative space between the central tongue and the two
      // cast-iron returns is a full slot, visible at both sizes.
      patch(-.176,-.297,-.1,.136,.133,.447,.114,-.013)
      patch(-.446,.091,-.246,-.068,-.224,-.303,-.424,-.169)
      patch(-.091,-.317,.306,.006,.42,.191,.371,-.167,.181,-.317)
      block(0,-.424,.732,.093)
      return
    case 'split':
      // The two stamps on ENN's induction range share a common diagonal.
      for(const s of sides){
        patch(s*.037,-.144,s*.127,.143,s*.373,.371,s*.319,.133)
        patch(s*.05,-.364,s*.117,-.181,s*.363,.038,s*.306,-.139)
      }
      return
    case 'crescent':{
      // A shallow pan seen end on, with the handle clear of the rim.
      const arc:number[]=[]
      for(let j=0;j<=12;j++){
        const a=Math.PI*j/12
        arc.push(.425*Math.cos(a),-.096-.321*Math.sin(a))
      }
      patch(...arc)
      patch(-.406,-.025,.228,-.025,.476,.206,.377,.206)
      block(-.248,.23,.119,.193)
      block(-.041,.289,.123,.297)
      return
    }
    case 'escapement':
      // Pair of mirror-cut escapement pallets on a long silver pin.
      // The slits between the wings and the pin survive the small die.
      patch(-.058,.349,0,.494,.058,.349,.038,-.242,0,-.459,-.038,-.242)
      for(const a of sides){
        patch(.104*a,.239,.224*a,.362,.494*a,.438,.413*a,.202,.113*a,-.142)
        patch(.169*a,-.186,.376*a,.051,.301*a,-.218,.125*a,-.401)
      }
      return
    case 'tidal':{
      // An off-centre S between two crests. Both are stamped from
      // the same curved blank, with one turned end for end.
      for(const a of sides){
        const rim:number[]=[]
        for(let j=0;j<=16;j++){
          const q=.356+(Math.PI-.712)*j/16
          const x=.486*Math.cos(q),y=.431*Math.sin(q)
          rim.push(a*x,a*(y-.226*x+.018))
        }
        patch(...rim)
        patch(-.459*a,.231*a,-.334*a,.102*a,.349*a,-.051*a,.454*a,.024*a)
      }
      return
    }
    case 'clevis':
      // The two forks of a recovery shackle and the through pin.
      for(const a of sides){
        patch(a*.493,.402,a*.313,.402,a*.234,.262,a*.234,-.289,a*.337,-.402,a*.493,-.402)
        patch(a*.173,.36,a*.087,.202,a*.087,-.16,a*.173,-.302)
      }
      block(0,.036,.087,.279)
      return
    case 'grain':
      patch(0,.5,.085,.366,.072,.243,0,.158,-.072,.243,-.085,.366)
      for(const a of sides)for(let i=0;i<2;i++){
        const y=.319-i*.329
        patch(a*.38,y,a*.381,y-.121,a*.303,y-.258,a*.039,y-.433,
          a*.039,y-.241,a*.155,y-.115)
      }
      return
    case 'malt':{
      // Six germinating grains and the exposed hexagonal die centre.
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3,c=Math.cos(a),s=Math.sin(a),ray:number[]=[]
        for(const [u,v] of [[0,.126],[.105,.232],[.083,.379],[0,.491],[-.087,.372],[-.097,.24]])
          ray.push(c*u+s*v,c*v-s*u)
        patch(...ray)
      }
      patch(-.09,0,-.045,.078,.045,.078,.09,0,.045,-.078,-.045,-.078)
      return
    }
    case 'seed':
      // A split seed stamped into the two sides of a folded bag.
      patch(-.041,.472,-.289,.326,-.398,.131,-.403,-.032,-.266,-.268,-.062,.052)
      patch(.039,.471,.276,.351,.414,.159,.399,-.051,.073,.113)
      patch(-.208,-.327,.003,.002,.377,-.163,.283,-.311,.072,-.456,-.065,-.459)
      return
    case 'water':{
      const drop:number[]=[0,.5,.242,.173]
      for(let j=0;j<=14;j++){
        const a=(1-2*j/14)*Math.PI*.5
        drop.push(.282*Math.sin(a),.031-.251*Math.cos(a))
      }
      patch(...drop,-.242,.173)
      patch(-.438,-.285,.446,-.285,.347,-.374,-.368,-.374)
      patch(-.243,-.426,.229,-.426,.166,-.493,-.184,-.493)
      return
    }
    case 'rime':
      // Three porcelain fins on the maker's mark. The central raised
      // cap echoes the tall heat riser over the service hatch.
      for(const x of [-.282,0,.282]){
        const a=x===0?.463:.275
        patch(x-.103,-a+.097,x-.103,a-.1,x+.103,a,x+.103,-a)
      }
      return
    case 'sunray':{
      // A cast sunrise above two uneven hand-painted strata.
      const arch:number[]=[]
      for(let i=0;i<=10;i++){
        const a=i*Math.PI*.1
        arch.push(Math.cos(a)*.281,-.086+Math.sin(a)*.28)
      }
      patch(...arch)
      patch(-.44,-.157,.44,-.157,.363,-.25,-.363,-.25)
      patch(-.295,-.312,.295,-.312,.2,-.427,-.2,-.427)
      for(let j=-2;j<=2;j++){
        const a=j*.602,c=Math.cos(a),d=Math.sin(a)
        const ray:number[]=[]
        for(const [u,v] of [[-.041,.337],[.041,.337],[.068,.508],[-.068,.508]])
          ray.push(c*u+d*v,c*v-d*u-.086)
        patch(...ray)
      }
      return
    }
    case 'kiln':
      // Glazed foot ring and three brush cuts rising off the lip.
      patch(-.49,-.065,.49,-.065,.367,-.234,.196,-.332,-.196,-.332,-.367,-.234)
      block(0,-.428,.413,.096)
      for(let i=-1;i<=1;i++){
        const x=i*.224
        patch(x-.095,.009,x-.103,.167,x+.084,i?.401:.499,x+.062,.201)
      }
      return
    case 'fold':
      for(let i=0;i<3;i++){
        const y=.253-i*.286,x=.404-i*.086
        patch(-x-.069,y-.111,-x+.039,y+.033,.041,y+.151,.066,y-.011)
        patch(.151,y+.135,x+.099,y+.029,x+.029,y-.112,.175,y-.027)
      }
      return
    case 'warp':
      for(let i=0;i<4;i++){
        const turn=(x:number,y:number)=>i===1?[-y,x]:i===2?[-x,-y]:i===3?[y,-x]:[x,y]
        patch(...turn(.182,.475),...turn(.463,.194),...turn(.313,.044),...turn(.032,.325))
      }
      return
    case 'forge':
      patch(-.48,.482,-.031,.482,-.031,.234,-.253,.103,-.48,.103)
      patch(.48,.482,.055,.482,.055,.131,.194,.131,.48,.316)
      block(-.302,-.058,.356,.185)
      block(.232,-.053,.496,.196)
      patch(-.481,-.221,.48,-.221,.309,-.469,-.481,-.469)
      return
    case 'comb':
      for(let i=0;i<4;i++){
        const x=i*.196-.473,y=-.422+i*.101
        patch(x,y,x+.137,y,x+.347,.434,x+.218,.434)
      }
      return
    case 'arc':
      // Slender V across the break in the two transformer rails.
      for(const s of sides){
        patch(s*.47,.427,s*.264,.427,s*.023,-.089,s*.023,-.466)
        patch(s*.453,.077,s*.475,.077,s*.475,-.261,s*.31,-.261)
      }
      patch(-.007,.234,.051,.479,.141,.479,.019,.243)
      return
    case 'inductor': {
      // Offset air gaps in two split toroids, open towards the bus.
      for(const s of sides)for(let i=0;i<9;i++){
        const a=-2.518+i*5.036/9+.019,b=a+5.036/9-.038
        const x=(q:number,r:number)=>s*r*Math.cos(q)
        const y=(q:number,r:number)=>s*r*Math.sin(q)
        const inner=s>0?.352:.16,outer=inner+.132
        patch(x(a,inner),y(a,inner),x(a,outer),y(a,outer),x(b,outer),y(b,outer),x(b,inner),y(b,inner))
      }
      patch(-.058,.055,.058,.119,.058,-.055,-.058,-.119)
      return
    }
    case 'cell':
      for(const i of sides){
        patch(i*.041,i*.488,i*.441,i*.488,i*.441,i*.318,i*.041,i*.318)
        patch(i*.441,i*.25,i*.441,-i*.223,i*.241,-i*.223,i*.241,i*.104)
      }
      patch(-.157,-.21,.154,-.137,.154,.216,-.157,.139)
      return
    case 'cross':
      block(0,0,.97,.31)
      for(const i of sides)block(0,i*.341,.31,.274)
      return
    case 'leaf':
      for(const a of sides){
        patch(a*.045,-.385,a*.277,-.319,a*.431,-.157,a*.477,.211,a*.234,.161,a*.061,-.061)
      }
      patch(0,.486,.132,.333,0,.066,-.132,.333)
      return
    case 'page':
      for(const a of sides){
        patch(a*.044,.23,a*.231,.344,a*.475,.397,a*.475,-.24,a*.045,-.417)
      }
      return
    case 'beam':
      for(let i=0;i<6;i++){
        const turn=(a:number,r:number)=>{
          const t=(a+i)*Math.PI/3
          return [Math.cos(t)*r,Math.sin(t)*r]
        }
        patch(...turn(0,.494),...turn(.87,.494),...turn(.319,.213),...turn(-.27,.213))
      }
      return
    case 'press':
      patch(-.455,.259,.248,.259,.227,-.106,.088,-.26,-.254,-.26,-.393,-.106)
      patch(.32,.245,.476,.209,.448,.069,.3,-.076)
      block(-.027,-.37,.885,.095)
      patch(-.287,.333,-.193,.464,.161,.464,.075,.333)
      return
    case 'pin':
      for(const i of sides){
        block(i*.217,.302,.364,.254)
        patch(i*.038,.095,i*.392,.095,i*.14,-.445,i*.038,-.445)
      }
      return
    case 'hall':{
      // Coda. A moving strip cropped to two concentric C shapes.
      for(const [r,w,m] of [[.472,.112,13],[.294,.118,10]]){
        for(let j=0;j<m;j++){
          const a=.643+4.997*j/m,b=.643+4.997*(j+.983)/m
          const u=Math.cos(a),v=Math.sin(a),x=Math.cos(b),y=Math.sin(b)
          patch(u*r,v*r,u*(r-w),v*(r-w),x*(r-w),y*(r-w),x*r,y*r)
        }
      }
      block(.216,0,.477,.135)
      return
    }
    case 'aurora':
      // Elsi. A vertical curtain of light over its shifted reflection.
      for(let i=-2;i<=2;i++){
        const x=.179*i,h=.467-.096*Math.abs(i),v=-.02+.043*i
        patch(x-.064,v+.049,x+.064,v+.081,x+.064,h-.012,x-.064,h-.048)
        patch(x-.064,v-.119,x+.064,v-.084,x+.064,-h+.044,x-.064,-h+.01)
      }
      return
    case 'gantry':
      // Opera. A jack lifting two leaves of the proscenium.
      for(const s of sides){
        patch(s*.043,.027,s*.148,.367,s*.458,.447,s*.305,.106)
        patch(s*.142,-.055,s*.294,.001,s*.403,-.382,s*.264,-.382)
      }
      block(0,-.243,.169,.277)
      return
    case 'stylus':
      for(const s of sides){
        patch(.034*s,-.125,.236*s,.201,.477*s,.347,.424*s,.076,.034*s,-.417)
        patch(.031*s,.041,.031*s,.362,.228*s,.416)
      }
      return
    case 'meter':
      for(let j=-2;j<=2;j++){
        const r=.376-.104*Math.abs(j)
        block(j*.178,-.338+r,.125,r*2)
        block(j*.178,-.25+2*r,.125,.064)
      }
      return
    case 'dial':
      for(let i=0;i<8;i++){
        const a=i*Math.PI*.25,x=Math.cos(a),y=Math.sin(a)
        const r=i%2?.39:.317
        patch(r*x-.048*y,r*y+.048*x,.481*x-.064*y,.481*y+.064*x,
          .481*x+.064*y,.481*y-.064*x,r*x+.048*y,r*y-.048*x)
      }
      patch(-.171,-.087,.13,.182,.118,-.122)
      return
    case 'gate':
      block(-.34,0,.257,.883)
      block(.126,.326,.496,.231)
      block(.239,-.103,.478,.43)
      return
    case 'mast':
      patch(-.47,.17,-.055,.484,-.055,.234,-.466,-.078)
      patch(.02,.482,.467,.157,.467,-.101,.02,.227)
      patch(-.36,-.191,-.016,.059,.357,-.191)
      patch(-.12,-.246,.111,-.246,.024,-.486)
      return
    case 'portage':
      patch(-.459,.106,.088,.424,.458,.202,-.083,-.111)
      patch(-.043,-.178,.457,.123,.457,-.135,-.043,-.436)
      patch(-.463,.019,-.125,-.17,-.125,-.428,-.463,-.23)
      return
    case 'kite':
      patch(-.483,.216,.488,.438,-.101,-.042)
      patch(.457,.325,.209,-.389,-.038,-.111)
      patch(-.352,-.09,-.191,-.191,-.362,-.417)
      return
    case 'quay':
      // The open L is cut from three separate, nested quay stones.
      patch(-.453,.433,-.282,.433,-.282,-.198,-.453,-.369)
      patch(-.213,.351,-.046,.351,-.046,.031,-.213,-.136)
      patch(-.202,-.227,-.031,-.056,.423,-.056,.423,-.227)
      patch(-.389,-.454,-.218,-.283,.34,-.283,.34,-.454)
      return
    case 'seal':
      for(const a of sides)for(const b of sides)
        patch(a*.04,b*.475,a*.442,b*.247,a*.442,b*.036,a*.04,b*.251)
      patch(-.225,0,0,.159,.225,0,0,-.159)
  }
}
