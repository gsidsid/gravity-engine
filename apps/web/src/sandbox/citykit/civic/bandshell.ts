import { scar, rust } from './wear.ts'
import { kilnStage } from './forumKiln.ts'
import { pipeGallery } from './forumReeds.ts'
import { rainStage } from './forumMarquee.ts'
import { salvageStage, pipeHall } from './halls.ts'
import { formedTube, metal } from '../../port/metalwork'
import { type V, type Axes, type Coating, add, mul, unit, X, Y } from '../../vessel/geometry'
import { type Job, signs, slab, vertical } from './fabrication.ts'
import {
  ash, blackened, bolt, cable, chalk, fastener, felt, fold, oxide, rubber, safety, stamp, tint, umber, zinc,
} from './joinery.ts'

const bronze=metal.satin(0xa78057)
const copper=metal.satin(0x726052)
const reverse:V=[-1,0,0]

// Main frame is fixed. The Alpine crown rolls rain behind the stage, the
// Ice ridge pitches to each end and the desert cassettes admit a breeze.
const rearZ=-4.182, run=3.978
function crest({ice,dry}:Job,t:number) {
  if(ice)return 3.378+.887*Math.min(t,1-t)
  if(dry)return 3.432+.292*t
  return 3.415+.216*t+.213*Math.sin(Math.PI*t)
}
function roofPoint(job:Job,x:number,t:number,offset=0):V {
  return [x,crest(job,t)+offset,rearZ+run*t]
}

function strips(job:Job,x:number,w:number,finish:Coating,offset:number,d:number,t0=0,t1=1) {
  const {g,ice,dry,fine}=job
  const n=ice?(t0===0&&t1===1?2:1):dry?1:fine?10:4
  const rows=[]
  for(let i=0;i<=n;i++) {
    const t=t0+(t1-t0)*i/n
    const slope=(crest(job,t+.001)-crest(job,t-.001))/(run*.002)
    rows.push({
      a:roofPoint(job,x-w/2,t,offset), b:roofPoint(job,x+w/2,t,offset),
      n:unit([0,1,-slope]),
    })
  }
  fold(g,finish,tint(finish,.758),rows,d)
}

function canopy(job:Job) {
  const {g,m,ice,dry,fine}=job
  if (dry) {
    // Individually lapped sun blades. The long backs have folded returns
    // and a fibre soffit. Their shadow falls towards the occupied stage.
    const n=fine?15:9
    for(let i=0;i<n;i++) {
      const t=(i+.481)/n
      const w=run/n
      const paint=tint(i%5===1?m.panel:metal.grit(0xb2a38c),1+.037*Math.cos(i))
      const h=crest(job,t),z=rearZ+t*run
      const profile:[number,number,number][]=[
        [h-.088,z-w*.423,-.831],[h+.012,z-w*.396,-.173],
        [h+.046,z+w*.421,.156],[h+.018,z+w*.473,.957],
      ]
      fold(g,paint,copper,profile.map(([y,v,k])=>({
        a:[-3.87,y,v],b:[3.87,y,v],n:unit([0,Math.sqrt(1-k*k),k]),
      })),.017)
      for(const s of signs)
        g.box(blackened,[s*3.332,h-.079,z],[.131,.178,.117],fine?.016:0)
    }
  } else {
    const n=fine?12:6
    const pitch=7.743/n
    for(let i=0;i<n;i++) {
      const x=pitch*(i-(n-1)/2)
      const finish=ice?tint(m.panel,.942+.038*Math.cos(3*i)):tint(m.panel,.926+.078*Math.sin(i*1.743))
      strips(job,x,pitch-.013,finish,0,.09)
      if(fine) {
        // Standing seam catches and winter snow fences share the ribs.
        strips(job,x+.5*pitch,.041,ice?zinc:metal.satin(0x68746c),.029,.071)
        for(const u of [.197,.784]) {
          const at=roofPoint(job,x+pitch*.5,u,.031)
          g.box(blackened,at,[.077,.047,.119],.008)
          if(ice)g.box(m.accent,add(at,[0,.023,0]),[.227,.053,.047],.008)
        }
        const skin=tint(ice?chalk:ash,ice?.81:.739+.136*Math.sin(i*2.78))
        strips(job,x,pitch-.045,skin,-.082,.034)
      }
    }
    for(const s of signs)strips(job,s*3.881,.111,blackened,.009,.169)
    if(ice)g.box(zinc,[0,crest(job,.5)+.019,rearZ+run*.5],[7.81,.063,.147],.014)
    if(fine) {
      // Pressed intake trays and two dark laminated amplifier supply cells.
      // Their rails follow the tangent of the upper arch, above the seams.
      for(const x of [-2.194,1.643]) {
        const t=ice?.744:.302
        const slope=(crest(job,t+.001)-crest(job,t-.001))/(run*.002)
        const axes:Axes=[X,unit([0,1,-slope]),unit([0,slope,1])]
        const point=(a:number,b:number,c:number)=>add(roofPoint(job,x,t),add([a,0,0],add(mul(axes[1],b),mul(axes[2],c))))
        for(const s of signs) g.box(blackened,point(.593*s,.033,0),[.083,.101,1.041],.009,axes)
        g.box(zinc,point(0,.093,0),[1.449,.057,.871],.011,axes)
        for(const s of signs) {
          g.box(m.glass,point(.352*s,.119,0),[.668,.033,.803],.008,axes)
          for(let i=-3;i<=3;i++)
            g.box(m.frame,point(.352*s,.139,i*.101),[.657,.011,.009],0,axes)
          g.box(bolt,point(.352*s,.14,0),[.008,.007,.786],0,axes)
        }
      }
    }
  }
  for(const x of [-3.334,0,3.334]) {
    strips(job,x,.136,blackened,-.086,.176)
    if(fine) {
      strips(job,x,.214,zinc,-.217,.054)
      for(const u of [.101,.462,.823])
        g.box(m.frame,roofPoint(job,x,u,-.187),[.183,.211,.149],.016)
    }
  }
  for(const t of [.047,.473,.882]) {
    const p=roofPoint(job,0,t,-.169)
    g.box(m.frame,p,[7.648,.127,.124])
    if(fine) {
      g.box(zinc,add(p,[0,-.064,0]),[7.535,.024,.169])
      for(const x of [-3.62,-3.116,-1.924,1.924,3.116,3.62])
        g.box(m.trim,add(p,[x,0,0]),[.074,.163,.141])
    }
  }
  // Enclosed lip and rain collector terminate at the two drain elbows.
  const front=crest(job,1)
  g.loft(m.frame,[[-3.859,.104,.089,.029],[-3.621,.141,.096,.031],
    [3.621,.141,.096,.031],[3.859,.104,.089,.029]],[0,front-.132,-.254])
  g.box(m.trim,[0,front-.201,-.164],[7.178,.046,.043])
  for(const s of signs) {
    const x=s*3.287
    g.box(m.accent,[x,front-.091,-.154],[.272,.089,.021],fine?.007:0)
    if(fine) {
      for(let j=0;j<3;j++)
        g.box(chalk,[s*(3.478+.065*j),front-.099,-.154],[.027,.07,.023])
      g.box(blackened,[x,front-.213,-.363],[.194,.188,.129])
    }
  }
  const trough=crest(job,0)-.113
  g.box(zinc,[0,trough,-4.191],[7.679,.141,.172],fine?.022:0)
  g.box(blackened,[0,trough+.064,-4.192],[7.503,.032,.131])
  for(const s of signs) {
    const x=s*3.388
    // Downpipes run outside the rear acoustic cassettes. One section can
    // be removed low on the wall to clear a blockage from the service walk.
    const side=x-s*.237
    if (fine) formedTube(g,ice?m.panel:oxide,[[x,trough,-4.171],[x,trough-.368,-4.171],
      [side,trough-.799,-4.171],[side,.277,-4.171]],.049,.147,10)
    else g.pipe(m.trim,[x,trough,-4.171],[side,.277,-4.171],.055,7)
    g.pipe(m.frame,[side,.033,-4.171],[side,.64,-4.171],.091,8,.077)
    if(fine) {
      for(const y of [.683,2.299]) {
        g.band(zinc,[side,0,-4.171],y-.028,y+.028,.065,.042,0,10,vertical)
        g.box(blackened,[side,y,-3.994],[.061,.044,.344])
      }
      g.band(m.accent,[side,0,-4.171],.404,.485,.089,.059,.004,10,vertical)
    }
  }
}

function reflectors(job:Job) {
  const {g,m,ice,dry,fine}=job
  for(const s of signs) {
    const x=s*3.334
    // Doubled tangs carry the arch and the forward sound/light gantry. The
    // lower knuckle is inset from the deck edge to allow service access.
    slab(g,zinc,[x,.372,-3.09],.683,.119,1.113,.122)
    g.loft(m.frame,[
      [.381,.414,.237,.089,-3.086],[.684,.323,.177,.053,-3.103],
      [2.209,.231,.126,.042,-3.141],[3.317,.347,.136,.069,-3.262],
    ],[x,0,0],vertical)
    g.beam(m.frame,[x,1.736,-3.128],[x,crest(job,.861)-.177,-.754],.142,.18)
    if(fine) {
      for(const d of signs) {
        for(const u of signs)fastener(g,[x+d*.26,.43,-3.097+u*.427],.031,true)
        g.beam(m.trim,[x+d*.098,1.749,-3.141],[x+d*.098,crest(job,.861)-.163,-.728],.059,.049)
      }
      for(let i=0;i<5;i++) {
        const p=.177*i+.106
        const y=1.736+p*(crest(job,.861)-1.913)
        g.pipe(bolt,[x-.137,y,-3.128+2.374*p],[x+.137,y,-3.128+2.374*p],.044,8)
      }
    }
    // The side reflectors splay towards the front. Their local +Z normals
    // point into the audience. Each fin has a structural cavity behind it.
    const axis:Axes=[[.331,0,s*.94363],Y,[-s*.94363,0,.331]]
    for(let j=0;j<4;j++) {
      const z=-3.307+j*.488
      const bottom:V=[s*(2.609+.178*j),.317,z]
      const at=(u:number,y:number,d:number)=>add(bottom,add(mul(axis[0],u),add(mul(axis[2],d),[0,y,0])))
      const height=2.952-j*.102
      g.box(blackened,at(0,height*.499,-.053),[.501,height,.142],.014,axis)
      g.box(tint(ice?m.panel:dry?m.inlay:umber,.89+.071*j),at(0,height*.514,.038),[.459,height-.144,.079],.013,axis)
      for(const y of [.282,height-.094]) {
        const p=at(0,y,-.109)
        g.beam(m.frame,p,[x,p[1]+.047,-3.104],.079,.064)
      }
      if(fine) {
        for(let k=0;k<6;k++)
          g.box(tint(ice?m.frame:dry?oxide:ash,.89+.132*Math.sin(k*3.66+j)),at((k-2.5)*.07,height*.539,.089),
            [.031,height*.804,.038+(k%3)*.009],0,axis)
        for(const y of [.197,height-.154])g.box(m.trim,at(0,y,.066),[.438,.046,.092],0,axis)
      }
    }
  }
  const rear=metal.grit(ice?0x77868a:dry?0x756050:0x625b50)
  g.box(blackened,[0,1.736,-3.916],[6.821,2.852,.171])
  for(let i=0;i<9;i++) {
    const x=(i-4)*.581
    const z=-3.772+.017*(i-4)**2
    const finish=ice?m.panel:dry?m.inlay:umber
    g.box(rear,[x,1.76,(z-3.879)*.5],[.565,2.856,z+3.879])
    g.box(tint(finish,.957+.071*Math.cos(i*2)),[x,1.743,z],[.541,2.784,.102],.027)
    if(fine) {
      const flutes=ice?5:7
      for(let j=0;j<flutes;j++) {
        const pitch=.487/flutes,u=x+(j-(flutes-1)/2)*pitch
        const d=.036+.017*((j*i+2*j)%3)
        const paint=tint(ice?m.trim:dry?copper:ash,.81+.176*Math.cos(i+3.19*j))
        g.box(paint,[u,1.756,z+.034+.5*d],[pitch*.737,2.607,d])
      }
      for(const y of [.584,2.853]) g.box(m.frame,[x,y,z+.09],[.525,.039,.083])
    }
  }
  // Rear service leaves and isolated lower kick panels.
  for(let i=-4;i<=4;i++) {
    const x=i*.731
    g.box(tint(m.panel,.87+.077*Math.sin(i*2.7)),[x,1.678,-4.034],[.708,2.569,.097],fine?.021:0)
    g.box(blackened,[x,.544,-4.083],[.689,.211,.041])
    if(fine) {
      for(const h of [.436,2.796])for(const s of signs)
        g.box(zinc,[x+.226*s,h,-4.081],[.124,.049,.024])
      g.box(felt,[x,2.494,-4.084],[.487,.293,.041])
      for(let k=0;k<5;k++)g.box(zinc,[x,2.383+.053*k,-4.107],[.424,.018,.058])
    }
  }
  for(const h of [.482,3.169])g.box(zinc,[0,h,-3.94],[6.781,.111,.162])
}

// Service the backline from the loading side. The two circuits have separate
// isolators and elbowed drops to the floor junction at the left hand corner.
function distribution(job:Job) {
  const {g,m,fine}=job
  for(const x of [-1.794,.282]) {
    g.box(blackened,[x,1.437,-4.17],[.942,1.245,.239],.057)
    g.box(m.panel,[x,1.456,-4.289],[.869,1.161,.071],.027)
    g.box(m.frame,[x,1.461,-4.334],[.781,1.061,.041])
    g.box(zinc,[x+.271,1.479,-4.36],[.074,.249,.03])
    g.box(safety,[x-.109,1.735,-4.358],[.362,.157,.019])
    if(!fine)continue
    scar(job,[x-.038,1.623,-4.3545],reverse,mul(Y,-1),.46,.302,x,rust,12)
    scar(job,[x+.287,1.338,-4.3545],reverse,mul(Y,-1),.119,.167,x+1,copper,9)
    stamp(g,x>0?'C2':'B1',[x-.109,1.735,-4.366],.112,blackened,reverse)
    for(let j=0;j<6;j++)
      g.box(rubber,[x-.074,1.109+j*.047,-4.36],[.412,.021,.021])
    for(const s of signs) {
      const u=x+s*.313
      for(const z of [-4.22,-4.137]) {
        g.pipe(zinc,[u,.694,z],[u,.862,z],.037,8)
        g.pipe(cable,[u,.314,z],[u,.739,z],.023,7)
      }
      g.box(m.trim,[x-.354,1.451+s*.414,-4.357],[.052,.127,.041])
    }
  }
  for(let j=0;j<3;j++) {
    const x=-1.744-j*.118,y=2.141+j*.071,u=1.792+j*.073
    if(fine) formedTube(g,j===1?bronze:blackened,[[x,1.937,-4.209],[x,y,-4.209],[u,y,-4.209],[u,.451,-4.209]],.024,.091,8)
    else {
      g.box(zinc,[x,(y+1.97)/2,-4.18],[.064,y-1.97,.073])
      g.box(j===1?bronze:zinc,[(x+u)*.5,y,-4.18],[u-x+.033,.049,.068])
      g.box(zinc,[u,(y+.557)*.5,-4.18],[.047,y-.557,.071])
    }
  }
  g.box(blackened,[1.861,.518,-4.174],[.353,.493,.271])
  if (fine) {
    for(const x of [-1.14,-.521,.912,1.514])
      g.box(zinc,[x,2.214,-4.159],[.069,.238,.214])
    for(const y of [.943,1.839])
      g.box(zinc,[1.848,y,-4.159],[.239,.063,.216])
  }
}

export function bandshell(job:Job) {
  if(job.ice) {
    pipeHall(job)
    pipeGallery(job)
  }
  else if(job.dry) {
    salvageStage(job)
    kilnStage(job)
  }
  else {
    reflectors(job)
    canopy(job)
    rainStage(job)
  }
  distribution(job)
}
