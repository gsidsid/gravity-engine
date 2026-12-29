import { type Coating, type V, unit } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Shop, amber, boot, edge, mill, tape, zinc } from './steel'

const manganese=metal.satin(0x414949), ash=metal.grit(0x666b69), wick=metal.turned(0x947451)
const shale=metal.satin(0x394752), staple=metal.turned(0x8e9593)
const cast=metal.carbon(0x292f31), scale=metal.satin(0x554b41)
const heat=metal.ceramic(0xc2c6c5), seal=metal.elastic(0x161b1d)

// Stations are lengths of complete prefabricated units, not a uniform
// row of stickers. Both faces use the same transverse expansion seals.
// Keep fittings off the terminal cut, leg shoe and 12 m reflector seats.
const rain=[-18,-15.33,-10.78,-5.98,-1.38,3.84,8.64,13.94,18]
const polar=[-18,-14.96,-10.44,-6.06,-2.49,2.01,6.51,10.21,14.68,18]
const ore=[-18,-16.3,-11.21,-7.09,-1.71,3.51,6.94,11.29,15.4,18]
type Point=[z:number,y:number]
type Fold=[z:number,y:number,finish:Coating]

// Press a partial panel against the same curve facets as the full road.
// A returned cover closes both ends back into its bed. The continuous
// coping has no caps at its cross joints and remains exactly 440 mm wide.
function length(a:Shop,l:number,r:number,start:Point,rows:Fold[],closed=false){
  const {t,side,s,curve}=a
  let [z,y]=start
  for(const [v,h,m] of rows){
    const n=unit([0,v-z,s*(y-h)])
    const run=(i:number,j:number)=>t.face(
      [side(i,y,z),side(j,y,z),side(j,h,v),side(i,h,v)],m,n,[n,n,n,n])
    let x=l
    if(curve)for(const cut of curve.rows){
      if(cut.x>=r)break
      if(cut.x>x){run(x,cut.x);x=cut.x}
    }
    run(x,r)
    if(closed){
      const root=start[0]
      for(const i of [l,r]){
        const p=[side(i,y,z),side(i,h,v)]
        if(v!==root)p.push(side(i,h,root))
        if(z!==root)p.push(side(i,y,root))
        t.face(p,cast,[i===l?-1:1,0,0])
      }
    }
    z=v;y=h
  }
}

// The cap is the seat for a 429 mm shaft anywhere along this run. Make
// the joint strip and the retaining bar flush in the lid itself instead
// of placing proud bolts where a lamp base could land.
function lid(a:Shop,l:number,r:number,i:number,last:boolean){
  const {ice,dry,fine,p}=a
  const sheet=ice?i%3===2?p.flank:heat:dry?i%4===3?scale:mill:
    i%3===0?manganese:i%3===1?zinc:p.flank
  const run=(x:number,u:number,metal:Coating,fold:Coating,side:Coating)=>
    length(a,x,u,[0,1.05],[[.22,1.05,metal],[.252,1.018,fold],[.252,.944,side]])
  const left=l===-18?l:l+.088,right=last?r:r-.088
  run(left,right,sheet,dry?staple:edge,ice?shale:dry?mill:manganese)
  if(last)return
  const ferrule=ice?staple:dry?scale:mill
  if(fine){
    run(right,r-.023,ferrule,mill,ferrule)
    run(r-.023,r+.023,seal,boot,seal)
    run(r+.023,r+.088,ferrule,mill,ferrule)
  }else run(right,r+.088,boot,boot,cast)
}

// Mounting pad under the lid, a paired tie in slotted guides, and the
// weep outlet below the kick. The anchors have a different upper and
// lower gauge to leave room for vertical thermal travel of the plate.
function splice(a:Shop,x:number,i:number){
  const {side,ice,dry,fine,t,p,bolt}=a
  const shoe=ice?shale:dry?scale:manganese
  t.box(boot,side(x,.618,.2625),[.182,.279,.041])
  t.box(shoe,side(x,.616,.289),[.131,.258,.049])
  t.box(ice?p.flank:mill,side(x,.873,.232),[.143,.194,.069])
  if(!fine)return
  t.box(ironBand(a),side(x,.957,.263),[.133,.111,.037])
  t.box(seal,side(x,.681,.315),[.045,.076,.014])
  bolt(x,.689,.321,.016,true)
  bolt(x,.531,.312,.02,true)
  if((i+(a.s>0?1:0))%2===0){
    t.box(cast,side(x,.266,.396),[.477,.082,.034])
    for(const j of [-1,0,1])t.box(staple,side(x+.103*j,.265,.412),[.012,.078,.02])
  }
}
const ironBand=(a:Shop)=>a.ice?heat:a.dry?mill:zinc

// Cable, heating and drainage are behind separate removable sections.
// A removable section closes against the fixed bed at z=.262 m. Its
// lower edge stops above the impact ramp. Nothing overhangs the toe.
function shutter(a:Shop,l:number,r:number,i:number){
  const {ice,dry,fine,p}=a
  const root=.248
  const hot=i%3===1, patched=a.event?.damage==='splice'&&i===2
  const face=ice?hot?shale:p.flank:dry?patched?ash:i%2?p.frame:scale:
    hot?manganese:p.frame
  const cut=(start:number,rows:Fold[])=>length(a,l,r,[root,start],rows,true)
  if(ice){
    // Insulated removable jacket with a continuous trace in the return.
    if(!fine)return cut(.741,[[.299,.713,face],[.299,.646,face],[.279,.624,seal],
      [.299,.601,shale],[.299,.536,face],[root,.514,mill]])
    cut(.741,[[.289,.729,staple],[.301,.717,p.flank],[.301,.655,face],
      [.279,.633,mill],[.279,.616,wick],[.299,.596,shale],
      [.299,.54,face],[.289,.53,staple],[root,.519,cast]])
  }else if(dry){
    // Folded steel liner backed by a sacrificial abrasion strip.
    if(!fine)return cut(.727,[[.296,.71,face],[.296,.65,face],[.316,.63,staple],
      [.316,.562,scale],[root,.532,mill]])
    cut(.727,[[.284,.719,staple],[.296,.707,face],[.296,.651,face],
      [.315,.632,staple],[.315,.569,patched?zinc:scale],[.302,.556,ash],
      [.278,.549,cast],[root,.532,mill]])
  }else{
    // Wet side has a drip hood above a set-back ventilated cable cover.
    if(!fine)return cut(.735,[[.305,.71,p.flank],[.305,.679,face],
      [.273,.648,seal],[.273,.599,mill],[root,.57,p.flank]])
    cut(.735,[[.295,.721,p.flank],[.306,.71,staple],[.306,.68,face],
      [.275,.649,cast],[.275,.593,mill],[.288,.58,p.flank],
      [.288,.568,zinc],[root,.555,cast]])
  }
}


// A tool-free cover can be opened from the shoulder. Keep it below the
// protected top of the tie. Its cam, pin and retaining hinge each meet
// the skin behind them. The other bays expose a drainage or intake bank.
function access(a:Shop,l:number,r:number,i:number){
  const {ice,dry,fine,t,side,bolt}=a
  const free=(i+(a.s>0?1:0))%3===1
  const x=l+(r-l)*((i%2===0)===free ? .319 : .671)
  if(Math.abs(x-12*Math.round(x/12))<.663)return
  if(free){
    const y=ice?.629:dry?.62:.633
    const face=ice?heat:dry?ash:staple
    // The assembly stops just short of the face of the impact shoe.
    t.box(boot,side(x,y,.304),[.537,.191,.075])
    t.box(ice?shale:dry?scale:manganese,side(x,y,.344),[.496,.164,.019])
    t.box(face,side(x-.189,y,.355),[.04,.151,.024])
    if(!fine)return
    t.box(mill,side(x+.073,y-.013,.357),[.195,.069,.024])
    t.box(face,side(x+.041,y-.013,.369),[.118,.019,.017])
    bolt(x+.132,y-.014,.365,.017,true)
    t.box(ice?wick:cast,side(x-.189,y,.369),[.03,.058,.023])
    return
  }
  if(!fine||i%2!==0)return
  const y=ice?.683:dry?.607:.624,z=ice?.304:dry?.319:.279
  t.box(seal,side(x,y,z),[.414,.047,.016])
  if(dry){
    t.box(staple,side(x,y,z+.014),[.358,.022,.017])
    return
  }
  for(const j of [-2,-1,0,1,2]){
    const f=x+.069*j
    t.box(ice?heat:zinc,side(f,y,z+.011),[.019,.055,.017])
  }
}

function signal(a:Shop,x:number){
  const {ice,dry,t,side,fine}=a
  // Hooded passive reflector. A dark optical pocket remains legible
  // during the day, with no additional light or illuminated material.
  t.box(boot,side(x,.637,.303),[.409,.139,.102])
  t.box(ice?tape:amber,side(x,.637,.357),[.311,.066,.019])
  t.box(ice?shale:dry?scale:manganese,side(x,.704,.331),[.43,.024,.084])
  if(!fine)return
  for(const k of [-1,1]){
    const u=x+k*.179
    a.bolt(u,.639,.349,.012,true)
  }
  // Cable breakout behind the hood under an overlapping steel lip.
  t.box(cast,side(x-.116,.85,.222),[.542,.072,.052])
  t.box(staple,side(x-.104,.868,.248),[.506,.026,.022])
}

export function median(a:Shop){
  const {mid,ice,dry,p,press}=a
  const cuts=ice?polar:dry?ore:rain
  const rail=dry?mill:ice?p.frame:zinc
  if(mid){
    for(let i=1;i<cuts.length;i++){
      const l=cuts[i-1],r=cuts[i]
      lid(a,l,r,i,i===cuts.length-1)
      const u=l+(l===-18?.133:.107),v=r-(r===18?.133:.107)
      shutter(a,u,v,i)
      access(a,u,v,i)
      if(i!==cuts.length-1)splice(a,r,i)
    }
    for(const x of [-12,0,12])signal(a,x)
  }else press([0,1.05],[[.22,1.05,rail],[.252,1.018,edge],[.252,.944,rail]])
  press([.252,.944],[[.209,.901,mill],[.209,.812,boot],[.262,.759,mill],
    [.262,.478,p.rib],[.399,.341,p.rib],[.399,.218,p.flank],
    [.384,.203,p.frame],[.384,.171,boot],[.407,.148,p.frame],[.44,0,p.flank]])
}

// Central gusset under a handrail joint. It bridges to both halves of
// the coping and the I-post, leaving the wind outlet behind it open.
export function bearer(a:Shop,x:number){
  const {fine,t,side,inside,ice,dry}=a
  const k=ice?.324:dry?.258:.298
  const shape=(z:number):V[]=>[
    side(x-k,1.189,z),side(x-k,1.125,z),
    side(x-.073,.957,z),side(x+.083,.957,z),
    side(x+k,1.141,z),side(x+k,1.189,z),
  ]
  const back=shape(12.694),front=shape(12.599)
  t.face(front,ice?shale:dry?scale:manganese,inside)
  t.face(back,cast,a.out)
  for(let i=0;i<6;i++){
    const j=(i+1)%6
    const hint:V=[front[j][1]-front[i][1],front[i][0]-front[j][0],0]
    t.face([front[i],front[j],back[j],back[i]],mill,hint)
  }
  if(!fine)return
  t.box(cast,side(x,1.064,12.597),[.131,.163,.044])
  a.bolt(x,1.077,12.575,.021)
  for(const j of [-1,1]){
    const u=x+j*(k-.05)
    a.bolt(u,1.143,12.598,.018)
  }
}

// Guard strips lap on the traffic side, well clear of the cones, access
// hatch and impact bays. The polar drains are higher to keep road slush
// off the heater line. Each plate follows its particular steel profile.
export function lap(a:Shop,x:number){
  const {fine,ice,dry,side,t}=a
  if(!fine)return
  const root=dry?12.573:12.592
  const plate=(y:number)=>length(a,x-.132,x+.132,[root,y],[
    [12.527,y+.012,mill],[12.441,y+.098,zinc],[12.441,y+.158,staple],
    [12.541,y+.258,zinc],[root,y+.271,mill]],true)
  if(dry){
    for(const y of [.414,.746])plate(y)
  }else{
    length(a,x-.132,x+.132,[root,.419],[
      [12.546,.425,mill],[12.439,.532,zinc],[12.439,.591,staple],
      [12.498,.65,zinc],[12.498,.664,mill],[12.439,.723,zinc],
      [12.439,.782,staple],[12.549,.892,zinc],[root,.898,mill]],true)
  }
  for(const [v,h] of [[-.054,dry?.54:.56],[.054,dry?.877:.751]]){
    a.bolt(x+v,h,dry?12.441:12.439,.018)
  }
  const y=ice?.256:dry?.177:.217
  t.box(boot,side(x,y,12.416),[.711,.083,.049])
  for(const j of [-1,0,1])t.box(mill,side(x+.186*j,y,12.387),[.022,.074,.028])
}

