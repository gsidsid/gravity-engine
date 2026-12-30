import { type Rig, signs } from '../../../motorpool/shop'
import { formedTube, metal } from '../../../port/metalwork'
import type { V } from '../../../vessel/geometry'
import { aft, deck, dark, lip, iron, bronze, oil, amber, mark, head, panel, stamp, draw } from './pintleKit'

// The four working packs share one insulated access opening. Recess the
// inner latch panel inside the pressed return. A full-width eyebrow sheds
// spray above the dogs and the unit number remains readable from the hold.
export function hatch(r:Rig){
  const t=r.g.g,face=metal.enamel(r.ivory),seal=metal.elastic(0x172226)
  const p:V=[0,2.111,-4.458]
  if(r.near){
    draw(r,aft,p,dark,[
      [-.077,1.288,.732,.224],[.014,1.304,.716,.219],
      [.044,1.279,.684,.206,iron],[.066,1.225,.641,.192,face],
      [.066,1.151,.576,.161,face],[.044,1.114,.539,.146,seal],
      [.044,1.037,.461,.117,seal],[.072,1.018,.446,.105,iron],
      [.076,.992,.417,.096,face],
    ],4)
  }else{
    panel(r,aft,[0,2.111,-4.512],iron,1.17,.604,.142,.166)
    panel(r,aft,[0,2.111,-4.532],face,.971,.403,.042,.105)
  }
  panel(r,aft,[-.102,2.134,-4.553],dark,.592,.278,.041,.054)
  const bar=metal.enamel(r.accent)
  t.box(bar,[.332,2.136,-4.551],[.12,.311,.052])
  t.box(iron,[0,2.464,-4.451],[1.132,.075,.254],r.near?.021:0)
  if(!r.near)return

  t.box(mark,[0,2.487,-4.532],[1.067,.04,.151],.012)
  t.box(oil,[0,2.441,-4.565],[.916,.031,.064])
  t.box(lip,[0,2.437,-4.598],[.949,.021,.016])
  for(const s of signs){
    // Pinned hinges to port. The two compression shoes drop aside
    // independently of the central isolator and lever.
    const y=2.106+s*.104
    t.box(iron,[-.488,y,-4.529],[.153,.077,.061],.009)
    t.pipe(dark,[-.554,y-.061,-4.546],[-.554,y+.061,-4.546],.04,12)
    t.pipe(lip,[-.554,y-.049,-4.546],[-.554,y+.048,-4.546],.042,10)
    head(r,[-.451,y,-4.5595],aft,.018,dark)
    t.box(dark,[.49,y,-4.527],[.128,.083,.064],.011)
    t.box(lip,[.501,y,-4.559],[.178,.036,.033],.007)
    head(r,[.454,y,-4.5755],aft,.022,dark)
    head(r,[.335,2.136+s*.111,-4.577],aft,.017,oil)
  }
  formedTube(t,bronze,[[.309,2.057,-4.566],[.309,2.057,-4.623],
    [.309,2.203,-4.623],[.309,2.203,-4.566]],.015,.024,9)
  const unit=String(10+r.id%90)
  stamp(r,[-.108,2.146,-4.555],aft,'F '+unit,.447,.156)
  for(let j=0;j<4;j++){
    const x=-.239+j*.089
    t.box(j===r.id%4?amber:iron,[x,2.032,-4.555],[.068,.014,.009])
  }
  // Heated sill and two removable skid blocks. Open corners let the
  // wash drain rather than forming a pocket below the return.
  for(const s of signs){
    t.box(dark,[s*.342,1.799,-4.478],[.204,.094,.183],.019)
    t.box(amber,[s*.343,1.795,-4.571],[.141,.036,.017])
  }
}

// Rear dry breaks. The feed has a lockable three-lobe collar and a
// heated blind cap. The flush return is recessed behind a hinged grip.
export function port(r:Rig,s:number){
  const t=r.g.g,x=s*1.246,y=1.79,p:V=[x,y,0]
  const n=r.near?22:10,paint=metal.enamel(r.paint)
  const body=s===1?amber:mark
  t.turn(dark,p,[[4.264,.222],[4.34,.344],[4.423,.344],[4.46,.288],[4.46,0]],n,aft)
  t.turn(body,p,[[4.442,.314],[4.477,.305],[4.496,.278],[4.496,.221],[4.483,.208]],n,aft)
  t.turn(oil,p,[[4.451,.23],[4.498,.216],[4.505,0]],n,aft)
  if(s===1){
    t.turn(lip,p,[[4.497,.134],[4.525,.146],[4.546,.113],[4.546,0]],n,aft)
    t.turn(paint,p,[[4.541,.101],[4.556,.101],[4.565,.085],[4.565,0]],8,aft,0,Math.PI*2,true)
  }else{
    panel(r,aft,[x,y,-4.533],iron,.36,.203,.054,.068)
    t.box(mark,[x,y,-4.554],[.269,.048,.048])
  }
  if(!r.near)return
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3+.134
    const u=x+.254*Math.cos(a),v=y+.254*Math.sin(a)
    t.pipe(iron,[u,v,-4.482],[u,v,-4.523],.036,10)
    head(r,[u,v,-4.523],aft,.022,oil)
  }
  if(s===1){
    head(r,[x,y,-4.565],aft,.029,bronze)
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3+1.199
      t.beam(iron,[x+.127*Math.cos(a),y+.127*Math.sin(a),-4.53],
        [x+.229*Math.cos(a),y+.229*Math.sin(a),-4.503],.049,.064)
    }
  }else for(const q of signs){
    t.pipe(bronze,[x+q*.116,y-.059,-4.547],[x+q*.116,y+.058,-4.547],.029,10)
    t.box(dark,[x+q*.144,y,-4.537],[.067,.119,.042],.008)
  }
}

// Low issue with two top filling ports. A buried neck meets the steel
// plate through the grating. Both handles keep the original height limit.
export function scuttles(r:Rig){
  const t=r.g.g
  for(const z of [-3.181,-2.149]){
    const p:V=[0,0,z],n=r.near?20:10
    t.turn(iron,p,[[2.776,.325],[2.88,.419],[2.953,.418],[2.987,.383],[2.987,0]],n,deck)
    t.turn(oil,p,[[2.982,.336],[3.03,.339],[3.044,.307],[3.044,0]],n,deck)
    t.turn(mark,p,[[3.037,.274],[3.074,.274],[3.098,.228],[3.098,0]],n,deck)
    t.box(metal.enamel(r.accent),[0,3.13,z],[.348,.076,.078],r.near?.013:0)
    if(!r.near)continue
    for(const s of signs){
      t.box(iron,[s*.161,3.118,z],[.069,.102,.107],.006)
      head(r,[s*.161,3.169,z],deck,.028,dark)
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI*.25+.307
      head(r,[.356*Math.cos(a),2.987,z+.356*Math.sin(a)],deck,.02)
    }
  }
}
