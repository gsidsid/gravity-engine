import { formedTube, metal } from '../../port/metalwork'
import { X, Y, Z, type V } from '../../vessel/geometry'
import { type Shop, bronze, chrome, frame, gasket, hands, iron, paper, red, safety, zinc } from './servicesKit.ts'
import { stamp, bezel } from './servicesStamp.ts'

const verdigris=metal.enamel(0x49776a),reed=metal.enamel(0x71938a)
const tin=metal.satin(0x97573e),steel=metal.turned(0x8a958c)
const rubber=metal.elastic(0x172122),stain=metal.enamel(0x573d2e)

export function weirFinish(a:Shop){
  const {t,box}=a
  // The water-side edge of each oil radiator is a curled return.
  // Long tie rails span the open fins on six clamped supports.
  for(let i=0;i<17;i++){
    const x=.619+(i/16-.5)*1.531
    t.pipe(i%4?verdigris:reed,[x,.4,.693],[x,1.72,.693],.021,9)
  }
  for(const s of hands){
    const y=1.05+s*.459
    for(let i=-1;i<=1;i++){
      const x=.619+i*.574
      t.loft(steel,[[-.031,.057,.038,.009],[.016,.057,.038,.009],
        [.021,.051,.032,.007]],[x,y,.719],[Z,Y,X])
      t.pipe(iron,[x,y,.731],[x,y,.752],.022,6)
    }
    stamp(a,.617,y,.7185).wear(0,.003,1.637,.021,s+482,11)
    const x=.62+s*.847
    for(const y of [.811,1.35]){
      t.pipe(frame,[x,y-.047,.606],[x,y+.047,.606],.074,12)
      t.pipe(steel,[x,y-.017,.606],[x,y+.017,.606],.081,12)
    }
  }
  // Isolated bottom drain with a compression coupling. Connect into the
  // right-hand upright and the underframe, below the removable fin pack.
  formedTube(t,bronze,[[1.467,.508,.606],[1.467,.263,.606],[.994,.263,.606],[.994,.263,.475]],.031,.079,8)
  t.pipe(iron,[1.18,.263,.606],[1.306,.263,.606],.053,9)
  t.pipe(chrome,[1.204,.263,.606],[1.279,.263,.606],.06,6)
  const door=stamp(a,-.952,1.149,.672)
  door.lip(.493,.021,.023,1.315,.018,zinc,frame,true)
  door.lip(.019,.737,.937,.017,.024,zinc)
  door.wear(-.061,.711,.771,.112,417,8)
  door.wear(-.194,-.164,.213,.163,782,4)
  door.wear(-.14,-.659,.559,.074,860)
  // Glazed meter, stepped scale, replaceable screw-in push switches.
  bezel(a,-.75,1.274,.7065,.251,.194,.043,steel)
  const glass=stamp(a,-.749,1.276,.731)
  for(let i=-3;i<=3;i++)
    glass.tab(.018*i,-.021,.009,i%2?.018:.032,.003,i===3?red:paper)
  for(let i=-1;i<=1;i++){
    const x=-.75+.071*i
    box(gasket,x,1.102,.711,.059,.064,.015)
    box(i===-1?safety:i?red:steel,x,1.102,.721,.036,.044,.016)
  }
  const latch=stamp(a,-.697,.924,.672)
  latch.lip(0,.063,.293,.029,.038,frame)
  latch.wear(0,-.039,.223,.081,281)
  // Sacrificial lower brightwork is discoloured at the standing water line.
  stamp(a,.214,.078,.732).wear(0,.046,2.582,.086,65,21)
  stamp(a,-.969,2.025,.6715).lip(0,-.019,1.147,.027,.017,steel)
}

export function lockerFinish(a:Shop){
  const {t,box}=a
  const doors=stamp(a,0,0,.6165)
  for(let k=0;k<2;k++)for(let j=0;j<5;j++){
    const x=.659+(k-.5)*.797,y=1.135+(j-2)*.3606
    // Pulls are bent out of the door pressing. Preserve the open
    // shadow under each handhold and expose the worn upper shoulder.
    const handle=k===0&&j===2?bronze:j===4?chrome:steel
    t.loft(handle,[[-.185,.013,.009,0,0,-.011],[-.158,.013,.009,0,0,.048],
      [.158,.013,.009,0,0,.048],[.185,.013,.009,0,0,-.011]],
      [x-.039,y-.089,.6165],[X,Y,Z])
    bezel(a,x+.207,y,.6445,.223,.141,.029,k===0&&j===2?bronze:steel)
    doors.wear(x+.22,y-.083,.219,.049,438*k+j+561,3)
    doors.wear(x-.301,y-.115,.079,.021,411*k+j+57,2)
    stamp(a,x-.307,y,.627).lip(0,-.001,.021,.201,.014,stain,iron,true)
  }
  const counter=stamp(a,-.847,.642,.4085)
  counter.lip(.015,-.348,.923,.026,.034,tin,iron)
  counter.wear(.005,-.246,.94,.071,342,7)
  counter.wear(-.183,.219,.36,.097,124,5)
  box(rubber,-.825,.738,.412,.439,.092,.031)
  bezel(a,-.825,.738,.4085,.475,.127,.037,bronze)
  const slot=stamp(a,-.825,.738,.4275)
  slot.lip(0,.013,.402,.043,.021,steel)
  const canopy=stamp(a,0,2.306,.861)
  canopy.wear(.027,.008,3.173,.026,443,19)
  const apron=stamp(a,0,.074,.6635)
  apron.wear(.018,.047,2.886,.093,306,16)
  const reader=stamp(a,-.551,1.473,.5255)
  for(let i=0;i<4;i++)reader.tab(-.054+.028*i,-.046,.013,.012+.007*i,.005,paper)
  bezel(a,-.554,1.322,.511,.285,.079,.028,steel)
}

// Material silhouettes pressed into a pair of cold enamel tiles. The
// tile and rolled lip physically meet the car, independent of its lamp.
function sortTile(a:Shop,x:number,y:number,s:number){
  const {t,box}=a
  box(s>0?tin:verdigris,x,y,.597,.157,.177,.027)
  bezel(a,x,y,.594,.176,.199,.021,steel)
  const at=(i:number,j:number,d=.614):V=>[x+i,y+j,d]
  const width=s>0?.043:.032
  const toe=s>0?-.041:-.057
  const head=s>0?.044:.02
  t.face([at(-width,toe,.6105),at(width,toe,.6105),at(width,head),at(-width,head)],paper,Z)
  const mark=stamp(a,x,y,.6105)
  if(s>0){
    mark.tab(0,.054,.101,.013,.007,paper)
    mark.tab(0,-.051,.101,.013,.007,paper)
    mark.tab(0,.002,.069,.029,.008,iron)
  }else{
    t.face([at(-width,.02),at(width,.02),at(.014,.041,.6105),at(-.014,.041,.6105)],paper,Z)
    mark.tab(0,.051,.028,.022,.006,paper)
    mark.tab(0,.065,.037,.008,.004,paper)
    mark.tab(0,-.012,.055,.022,.009,verdigris)
  }
}

export function cartFinish(a:Shop){
  const {t,box}=a
  for(const s of hands){
    const x=.79*s
    sortTile(a,x-.521*s,1.041,s)
    const body=stamp(a,x,0,.6345)
    const collar=stamp(a,x,0,.594)
    const chute=stamp(a,x,0,.6965)
    body.wear(-.048,1.676,.908,.033,s+82,7)
    collar.wear(.079,.809,.612,.058,200+s)
    collar.wear(.037,.566,.339,.067,517+s,4)
    chute.wear(.013,1.359,.839,.076,s+143,11)
    chute.lip(0,1.313,.638,.031,.035,steel,iron)
    for(const d of hands){
      const q=x+d*.467
      box(frame,q,1.446,.679,.13,.078,.119)
      t.pipe(steel,[q,1.446,.718],[q,1.446,.751],.032,8)
      collar.lip(d*.397,.636,.021,.247,.023,chrome,frame,true)
      const runner=stamp(a,x+d*.573,.642,.5895)
      runner.wear(0,.145,.058,.203,43+s*3+d,2)
      box(iron,x+d*.336,.982,.616,.028,.209,.076)
    }
    // A continuous channel catches the fragments shed by the flap.
    box(steel,x,.903,.617,.747,.039,.16)
    box(iron,x,.931,.681,.749,.044,.033)
    stamp(a,x,.931,.6975).wear(0,.005,.707,.018,561+s,9)
  }
  const head=stamp(a,0,1.78,.709)
  head.wear(0,.049,3.213,.034,91,21)
  stamp(a,0,.057,.753).wear(0,.023,3.117,.064,527,19)
}
