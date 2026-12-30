import { metal } from '../../port/metalwork'
import { type WorksBench, dark, alloy, oxidised, seal, brass, edge, duo, chalk, amber } from './rigWorksBench'

const ceramic=metal.ceramic(0x9ea9aa)
const joint=metal.enamel(0x3f545f)
const insulator=metal.elastic(0x2c373c)
const porcelain=metal.ceramic(0xc2c5b9)

// Twin insulated return ducts frame the working room. A header heats
// the optically clear middle third, with independently removable plate
// covers and a narrow condensation catch below each inspection slit.
export function insulatedBay(q:WorksBench){
  const {b,h,w,rise,rows,block,d,pitch,columns,fore,close,large,bolt,label,riser,pipe}=q
  const station=Math.max(1,Math.round(columns*.25))*pitch
  const group=fore?2:1
  const lift=Math.max(1,Math.round(.57*rows))
  const cowl=fore?d+.617:d-.086
  const centres=fore?[station,w-station]:[w*.5]
  for(const [index,x] of centres.entries()){
    const width=fore?large?1.685:1.297:.977
    block(dark,x,h*.5,cowl*.372,width+.235,h-.061,.77*cowl,.053)
    block(joint,x,h*.496,cowl*.773,width+.126,h-.292,cowl*.205,.031)
    for(let i=0;i<rows;i++){
      const y=rise*(i+.5)
      const m=i===lift-1||index===1&&i===rows-1?alloy:ceramic
      block(m,x,y,cowl*.89,width,rise-.087,cowl*.224,.071)
      if(!close)continue
      for(const s of duo){
        const a=x+s*(width*.5-.143)
        block(oxidised,a,y,cowl+.003,.033,rise-.427,.047)
        for(const v of duo)bolt(a,y+(rise*.5-.298)*v,cowl+.028,dark,.028)
      }
      block(joint,x,y-.31,cowl+.015,width-.558,.415,.052,.03)
      if(i===lift-1){
        block(seal,x,y-.324,cowl+.044,width-.683,.259,.033)
        block(amber,x-.085,y-.315,cowl+.062,.27,.029,.022)
      }else{
        for(let j=0;j<3;j++)block(dark,x,y-.422+j*.094,cowl+.043,width-.671,.045,.021)
      }
    }
    if(close){
      const s=index===0?1:-1
      const u=x+s*(width/2+.153)
      block(oxidised,u,h*.5,cowl*.526,.192,h-.55,cowl*.672)
      riser(u,cowl*.859,.314,h-.311,.083,brass)
    }
  }
  for(let k=0;k<=rows;k++){
    const y=k===0?.125:k===rows?h-.288:k*rise-.171
    const height=k===lift?1.129:k===rows?.681:.563
    const reach=d*(k===lift?.918:.654)
    block(insulator,w/2,y,reach*.49,w-.082,height,reach+.017,.029)
    if(!b.fine)continue
    for(let j=0;j<group;j++){
      const width=w/group
      block(k===lift?joint:alloy,width*(j+.5),y+.039,reach+.049,width-.09,height-.091,.167)
    }
    block(edge,w*.5,y-.5*height+.081,reach+.137,w-.148,.108,.128)
    if(k===lift&&fore){
      const x=w*.5
      label(x,y,reach+.165,large?'RECLAIM 2':'FEED 1',2.196,chalk)
    }
  }
  if(!fore)return

  // A shallow heated sill on each side of the pair. Vertical return
  // posts remain deep in the recess, clear of the heater inspection face.
  for(const s of duo){
    const x=w*.5+s*(w*.5-.354)
    block(joint,x,h*.5,d*.302,.439,h-.164,.649*d,.039)
    const y=lift*rise+.667
    block(oxidised,x,y,d*.657,.329,1.001,.201,.042)
    if(close){
      block(seal,x,y,d*.657+.112,.211,.813,.073,.016)
      for(let j=0;j<5;j++)block(porcelain,x,y-.291+j*.145,d*.657+.152,.142,.042,.038)
    }
  }

  const lo=station+.801,hi=w-station-.801
  const y=lift*rise-.647
  const z=d+.317
  block(joint,w*.5,y,d*.637,hi-lo+.243,.443,1.331*d,.053)
  if(!close)return
  for(const s of duo){
    const u=w*.5+s*(w*.5-station-1.133)
    block(oxidised,u,y-.187,z-.028,.764,.579,.329,.063)
    block(seal,u,y-.248,z+.122,.627,.303,.123,.019)
    block(amber,u,y-.29,z+.181,.493,.09,.043,.012)
  }
  const a=lo+.827,bay=hi-.827
  pipe(edge,[a-.172,y-.03,z],[bay+.172,y-.03,z],.102,14)
  for(let j=0;j<21;j++){
    const x=a+(bay-a)*j/20
    block(j%5?oxidised:ceramic,x,y-.069,z,.049,.396,.311,.011)
  }
}
