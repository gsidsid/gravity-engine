import { type Stand, card, charcoal, cord, edge, honey, ink, iron, ivory, leather,
  ochre, rack, rubber, sizes, teal, tin, wine, worktop } from './merchStand'
import { pantry } from './merchPantry'

// A low copy press with two separate steel rollers, a screw, and the
// transverse hand bar. The bindery stocks signatures below its platen.
function press(q:Stand,x:number,h:number,binding:boolean){
  const {pipe,box,round,paint}=q
  box(iron,x,h+.068,-.982,2.237,.163,.843)
  for(const s of sizes){
    box(paint,x+s*.911,h+.679,-1.012,.19,1.136,.526)
    box(charcoal,x+s*.911,h+.571,-.761,.118,.618,.073)
    box(edge,x+s*.911,h+.38,-.726,.074,.178,.034)
  }
  box(paint,x,h+1.234,-1.03,2.183,.231,.48)
  round(tin,x,h,-1.045,[[.779,.091],[1.51,.091],[1.531,.115],[1.632,.115],[1.664,0]],12)
  pipe(honey,[x-.533,h+1.575,-1.045],[x+.343,h+1.575,-1.045],.037,12)
  box(iron,x,h+.834,-.987,1.674,.137,.669)
  if(binding){
    for(let i=0;i<3;i++){
      const a=x+.031*i,y=h+.243+i*.18
      box(ivory,a,y,-.992+.013*i,1.251,.193,.517)
      box(i===2?wine:leather,a,y+.064,-.98+.013*i,1.305,.036,.561)
    }
  }else{
    for(let i=0;i<2;i++){
      const k=h+.309+i*.312
      pipe(i?rubber:tin,[x-.939,k,-.929],[x+.939,k,-.929],.153,16)
    }
    box(edge,x,h+.231,-.652,1.542,.061,.338)
    box(ivory,x,h+.262,-.656,1.259,.013,.281)
  }
}

// A group of dye vats, a warm kiln, or a flanged supply valve. The two
// gauge apertures use a deep rolled lip around a recessed dial.
function vessel(q:Stand,x:number,h:number,n:number){
  const {box,face,id,round,pipe,paint}=q
  const kiln=id===9,liquid=id===3,m=liquid?[wine,ink,teal][n]:kiln?ochre:paint
  const r=kiln?.498:liquid?.261:.364,k=kiln?1.274:liquid?.571+.122*n:.856
  box(charcoal,x,h+.077,-.948,2*r+.181,.188,2*r+.091)
  round(m,x,h,-.961,[[.111,r*.89],[.209,r],[k,r],[k+.096,.81*r],[k+.124,0]],16)
  round(tin,x,h+k,-.961,[[-.114,.984*r],[-.087,r+.024],[-.041,r+.024],[-.021,.99*r]],16)
  if(liquid){
    round(charcoal,x,h+k,-.961,[[.084,.107],[.157,.091],[.159,0]])
    box(ivory,x,h+.308,-.709,.27,.112,.061)
    return
  }
  if(kiln){
    const front=-.544
    face(iron,x,h+.678,front,[[0,.293],[.131,.319],[.142,.246],[.077,.248]],20)
    face(rubber,x,h+.678,front,[[.086,.27],[.083,0]],16)
    box(honey,x+.34,h+.678,-.479,.053,.292,.101)
    return
  }
  round(honey,x,h+k,-.961,[[.092,.084],[.443,.078],[.443,0]])
  round(wine,x,h+k,-.961,[[.327,.271],[.38,.271],[.38,.227],[.327,.227],[.327,.271]],16)
  pipe(wine,[x-.249,h+k+.35,-.961],[x+.25,h+k+.35,-.961],.026)
  pipe(wine,[x,h+k+.351,-1.21],[x,h+k+.351,-.712],.026)
  face(edge,x,h+.562,-.693,[[0,.164],[.17,.178],[.179,.143],[.133,.14]],16)
  face(ivory,x,h+.562,-.693,[[.154,.163],[.161,0]],16)
  pipe(iron,[x-.052,h+.493,-.529],[x+.041,h+.639,-.531],.011)
}

// Two film feed reels share a common transport. For the ferry slip the
// same turned stock gets rope flanges, a brake face and a bearing stand.
function transport(q:Stand,x:number,h:number,film:boolean){
  const {box,face,paint}=q
  box(iron,x,h+.072,-.975,2.373,.173,.823)
  box(paint,x,h+.627,-1.259,2.172,1.018,.372)
  for(const s of sizes){
    const a=x+s*.557,y=h+.781,r=film?.382:.469
    face(film?rubber:cord,a,y,-1.116,[[0,.392],[.398,r*.91]],18)
    face(tin,a,y,-.742,[[0,r],[.047,r],[.053,r*.928],[.032,r*.883],[.037,.069]],20)
    if(film){
      for(let i=0;i<5;i++){
        const theta=1.25664*i
        face(charcoal,a+.229*Math.cos(theta),y+.229*Math.sin(theta),-.719,
          [[0,.091],[.019,.084],[.021,0]],10)
      }
    }else box(iron,a,y-.36,-.695,.193,.664,.223)
    face(film?honey:paint,a,y,-1.121,[[0,.074],[.559,.082],[.58,.049],[.581,0]],12)
  }
  box(tin,x,h+.233,-.754,.714,.208,.409)
  for(let j=-2;j<=2;j++)box(j===-2?wine:ivory,x+j*.108,h+.227,-.549,.08,.091,.056)
}

// Four distinct stock profiles per trade. A product can stand on the
// first tier or hook onto the spine behind the bench.
function samples(q:Stand,x:number,h:number,n:number){
  const {id,round,box,face,paint}=q,z=-.982
  if(id===6||id===3){
    const c=[wine,ink,teal,ochre][n%4]
    if(id===3){
      round(c,x,h,z,[[-.008,.141],[.259,.145],[.301,.083],[.363,.081]],12)
      round(tin,x,h+.352,z,[[0,.064],[0,.104],[.058,.104],[.058,0]],12)
      box(ivory,x,h+.129,z+.129,.097,.148,.051)
    }else for(let i=0;i<3;i++) {
      const a=x+i*.025,y=h+.052+i*.104
      box(i%2?c:leather,a,y,z+.014*i,.486,.113,.469)
      box(ivory,a,y,z+.233+.014*i,.412,.064,.021)
    }
    return
  }
  if(id===8){
    const y=h+.206
    box(iron,x,h+.079,z,.332,.173,.482)
    face(rubber,x,y,z-.212,[[0,.161],[.406,.183],[.431,.154],[.359,.137]],16)
    face(q.b.p.glass,x,y,z-.212,[[.384,.168],[.391,0]],16)
    face(honey,x,y,z-.212,[[.262,.17],[.268,.191],[.296,.191],[.306,.171]],16)
    return
  }
  const r=.171+.031*(n%2)
  round(id===9?leather:paint,x,h,z,[[-.004,.823*r],[.053,r],[.321,r],[.342,.84*r],[.342,0]],12)
  if(id===11){
    round(tin,x,h,z,[[.32,.079],[.483,.069],[.497,.0]])
    box(charcoal,x,h+.426,z,.355,.063,.082)
  }else{
    round(iron,x,h,z,[[.333,.116],[.333,.161],[.421,.147],[.421,.08],[.364,.072],[.364,0]])
  }
}

export function workshop(q:Stand,parts:boolean) {
  const {w,id,seed,box,frame}=q
  if(id===9&&parts){pantry(q,false);return}
  const h=parts?.527:.461,turn=parts?1:-1
  worktop(q,h,parts?6:4,q.dry?leather:tin)
  const machine=turn*w*.207
  if(id===6)press(q,machine,h,parts)
  else if(id===8||id===11)transport(q,machine,h,id===8)
  else if(id===3)for(let i=0;i<3;i++)vessel(q,machine+(i-1)*.839,h,i)
  else vessel(q,machine,h,0)
  const shelf=-turn*w*.242,span=w*.403
  rack(q,h,h+(parts?1.565:1.361),w*.937,-1.427)
  for(const side of sizes)
    box(frame,shelf+side*.483*span,h+.658,-1.292,.071,1.356,.089)
  for(let row=0;row<2;row++){
    const k=h+.052+.625*row
    box(frame,shelf,k-.044,-1.039,span,.098,.777)
    for(let j=-1;j<=1;j++)samples(q,shelf+span*.283*j,k,j+row*4+seed+3)
  }
  card(q,shelf,h-.064,-.338,ivory)
}
