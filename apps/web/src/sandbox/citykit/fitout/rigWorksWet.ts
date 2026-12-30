import { metal } from '../../port/metalwork'
import { type WorksBench, dark, darkBrass, oxidised, alloy, edge, seal, brass, ivory, duo } from './rigWorksBench'

const enamel=metal.enamel(0x345954),tap=metal.ceramic(0x75918b)

// Mountain water works. The open deck follows the sampling main rather
// than the full building. Its air gap, drain, rail and insulators can all
// be seen from under the transfer. The smaller wing is the intake.
export function sampleDeck(q:WorksBench){
  const {w,h,rows,rise,pitch,columns,d,block,bolt,fore,close,large,beam,riser,pipe,label}=q
  const y=Math.round(.4*rows)*rise
  for(let k=3;k<columns;k+=3){
    const x=pitch*k
    block(enamel,x,h*.5,.192,.229,h-.093,.437)
    if(q.b.fine)block(alloy,x-.049,h*.503,.418,.041,h-.292,.044)
  }
  if(!fore){
    block(oxidised,w/2,y-.096,.225,w-.104,.213,.464)
    for(const side of duo)riser(w*(.5+side*.367),.307,.061,h-.083,.091,side<0?alloy:enamel)
    return
  }
  const left=large?.25:2.89,right=large?w-2.75:w-.35,width=right-left,mid=(left+right)/2
  const lip=d+.772,seat=d-.403
  block(oxidised,mid,y-.22,(lip-.016)/2,width,.403,lip+.034,.027)
  block(dark,mid,y-.015,(lip+seat)/2,width-.051,.071,lip-seat+.043,.015)
  block(enamel,mid,y-.286,lip+.027,width+.035,.359,.182,.024)
  block(edge,mid,y-.078,lip+.105,width-.073,.081,.111)
  const n=Math.ceil(width/2.14)
  for(let k=0;k<=n;k++){
    const x=left+.147+(width-.294)*k/n
    block(alloy,x,y+.462,lip-.093,.068,1.382,.077)
    if(k%2===0||k===n){
      block(dark,x,y-.862,.28,.313,1.581,.611,.041)
      beam(oxidised,[x,y-1.498,.459],[x,y-.302,lip-.224],.194,.221)
      if(close){
        block(edge,x,y-1.352,.571,.282,.117,.119,.013)
        block(oxidised,x,y-.23,lip+.129,.195,.242,.094,.015)
        bolt(x,y-.19,lip+.177)
      }
    }
  }
  for(const level of [.545,1.131]){
    const l=left+(large?.102:1.096),r=right-(large?1.096:.102)
    pipe(level>1?edge:alloy,[l,y+level,lip-.093],[r,y+level,lip-.093],.041,9)
    if(!close&&level>1)beam(oxidised,[large?r:l,y+.034,lip-.093],[large?r:l,y+1.135,lip-.093],.072)
  }
  for(const x of [left+.147,right-.147]){
    block(oxidised,x,y+.512,seat,.073,1.281,.084)
    beam(alloy,[x,y+1.125,seat],[x,y+1.125,lip-.102],.074,.078)
  }
  // Feed and return are physically keyed into the cross take-off.
  const x0=large?w-1.386:1.395
  block(oxidised,x0,h*.5,.392,2.094,h-.083,.814,.053)
  block(seal,x0,h*.5,.831,1.814,h-.31,.121)
  for(const s of duo){
    const x=x0+s*.371,r=s>0?.169:.237
    riser(x,1.091,.354,h-.316,r,s>0?brass:tap)
    for(const a of [.393,y+.261,h-.384]){
      block(enamel,x,a,.912,.576,.309,.414,.035)
      if(close){
        pipe(edge,[x,a-.085,1.091],[x,a+.09,1.091],r+.044,14)
        block(dark,x,a,1.1+r+.02,.169,.114,.049)
      }
    }
  }
  const mast=large?x0-.37:x0+.37
  const stop=large?left+.672:right-.661
  pipe(darkBrass,[mast,y-.66,1.081],[stop,y-.66,1.081],.097,13)
  for(let j=0;j<4;j++){
    const u=left+width*(j+.5)/4
    block(dark,u,y-.531,1.081,.116,.373,.262)
    if(close)block(alloy,u,y-.642,1.204,.133,.135,.061,.013)
  }
  if(!close)return
  const x=mid+(large?-2:2)
  label(x,y-.265,lip+.135,large?'SAMPLE 2':'INTAKE',2.087)
  block(seal,x,y-.502,lip+.072,2.413,.125,.174,.015)
  block(ivory,x,y-.538,lip+.151,1.972,.035,.047)
  // Rungs land at the same elevation as the working grate. A ladder run
  // is pinched between the two collector shoes at the edge of the deck.
  const end=large?right-.619:left+.619
  const inboard=large?right-1.107:left+1.107
  block(oxidised,inboard,y+.535,lip-.089,.073,1.211,.082)
  const reach=lip+.432
  for(const s of duo){
    const x=end+.279*s
    pipe(alloy,[x,-1.452,reach],[x,y+1.088,reach],.041,9)
    block(dark,x,-1.454,reach,.214,.108,.216,.013)
    for(const level of [-.866,y*.4,y-.398])
      block(oxidised,x,level,reach*.503,.116,.098,reach+.084)
    const top=s===(large?1:-1)?(large?right-.147:left+.147):inboard
    beam(edge,[x,y+1.074,reach],[top,y+1.076,lip-.084],.057,.061)
  }
  const steps=Math.round((y+1.41)/.332)
  for(let j=0;j<steps;j++)block(edge,end,-1.343+(y+1.343)*j/steps,reach-.017,.557,.046,.068)
}
