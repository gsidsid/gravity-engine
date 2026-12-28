import { type Yard, rib, ink, zinc } from '../../../urban/admiralty/works'
import { X, Y, Z, type Axes } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { hands, ochre, rim, steel } from '../section'

const bore:Axes=[Z,X,Y]
const dark=metal.carbon(0x243134)
const spring=metal.satin(0x8d7154)
const dryer=metal.turned(0x9e643f)
const skirt=metal.enamel(0x654236)
const label=metal.ceramic(0xd7d7bd)

// Alpine. Keep the axle datum and old bottom clearance. The two locking
// rings retain the cover in the centre, leaving the latches accessible.
export function carrier(d:Yard,h:number) {
  const {t,fine}=d, n=fine?36:18
  const x=-.223
  if(!d.mid) {
    t.pipe(d.hull,[x,h,-.729],[x,h,.729],.773,10)
    return
  }
  const base:[number,number,number]=[x,h,0]
  const cheek=(sign:number)=>{
    const r=sign<0?-.729:.504
    if(!fine){
      t.turn(d.hull,base,[[r,.744],[r+.225,.744]],n,bore)
      return
    }
    // Exposed gaiter, enamel saddle, rolled steel end.
    t.turn(d.hull,base,[[r,.744],[r+.225,.744]],n,bore)
    const z=sign*.592
    t.turn(dark,base,[[z-.028,.739],[z-.024,.762],[z+.024,.762],[z+.028,.739]],n,bore)
  }
  cheek(-1)
  t.turn(dark,base,[[-.504,.744],[-.504,.726],[-.393,.726],[-.393,.753]],n,bore)
  t.turn(d.service,base,[[-.393,.753],[.393,.753]],n,bore)
  t.turn(dark,base,[[.393,.753],[.393,.726],[.504,.726],[.504,.744]],n,bore)
  cheek(1)
  // Both outer diameters share the same drum and trunnion sockets.
  t.turn(steel,base,[[-.729,.548],[-.729,.744]],n,bore)
  t.turn(steel,base,[[.729,.744],[.729,.548]],n,bore)
  if(!fine)return
  for(const sign of hands){
    const u=x+.432*sign
    d.box(ink,u,h-.609,0,.161,.102,.558,.012)
    d.box(rim,u,h-.657,0,.129,.063,.464,.007)
    for(const k of hands)
      t.pipe(dark,[u,h-.668,k*.161],[u,h-.704,k*.161],.038,6)
  }
  // The forward maintenance opening has a captive sliding latch.
  d.box(ink,x,h-.730,.037,.362,.046,.437,.009)
  d.box(steel,x,h-.746,.02,.338,.034,.377)
  d.box(ochre,x,h-.759,-.09,.233,.021,.075)
}

// Side plates and wet-weather shutters. Add one set to each viewing face.
export function yoke(d:Yard,s:number,h:number) {
  const {box,t,fine}=d
  for(const k of hands) {
    const u=k*1.228
    box(rib,u,7.963,.302,.195,.624,.075)
    if(fine) {
      box(steel,u,7.932,.34,.109,.436,.035)
      for(const v of [7.743,8.194])
        t.pipe(zinc,[u,v,.318],[u,v,.369],.036,6)
    }
  }
  if(!fine)return
  const x=-.223*s
  // The four plugs lie in the turned face outside the optics plate.
  for(const side of hands)for(const row of hands){
    const u=x+side*.488,v=h+row*.469
    t.pipe(ink,[u,v,.712],[u,v,.746],.052,10)
    t.pipe(zinc,[u,v,.741],[u,v,.753],.034,6)
  }
  box(dark,.779*s,7.259,.76,.43,.052,.034)
  for(const i of [-1,0,1])box(steel,(.778+i*.108)*s,7.174,.751,.037,.107,.048)
  // Hood seam with a replaceable narrow rain lip.
  box(dark,x,h+.634,1.164,1.084,.082,.038)
  box(rim,x,h+.65,1.184,.983,.029,.028)
}

// Frost. Air knives and the twin heater feeds share a plate between the
// two access cheeks. The grey groove behind each louvre remains visible.
export function heatedPlate(d:Yard) {
  const {box,t,fine}=d
  box(dark,0,6.687,0,1.974,.066,1.674)
  for(const k of hands){
    const x=k*.466
    box(steel,x,6.646,0,.871,.062,1.491,.014)
    box(ink,x,6.617,-.083,.716,.033,1.031)
    if(!fine)continue
    for(let j=0;j<7;j++){
      const z=j*.139-.49
      box(j===6?spring:rib,x,6.606,z,.643,.027,.078)
    }
    for(const end of hands) {
      t.pipe(zinc,[x+end*.259,6.645,.573],[x+end*.259,6.602,.573],.046,6)
      box(dryer,x+end*.183,6.668,-.732,.072,.123,.138)
    }
    box(rib,x,6.619,.566,.273,.034,.086)
  }
  box(dark,0,6.658,0,.054,.089,1.633)
}

// Copper. The inspection cassette is drawn forward on two skids. Narrow
// replaceable dust baffles protect the bearings and leave a purge path.
export function dustScreen(d:Yard) {
  const {box,t,fine}=d
  box(skirt,0,6.678,0,1.973,.073,1.472)
  box(ink,0,6.644,0,1.53,.043,1.218)
  for(const k of hands){
    const x=k*.893
    box(steel,x,6.628,0,.119,.061,1.327)
    if(!fine)continue
    for(const row of hands){
      t.pipe(rib,[x,6.618,row*.516],[x,6.592,row*.516],.038,6)
      box(dark,k*.596,6.629,row*.496,.123,.027,.144)
    }
  }
  for(let i=0;i<(fine?7:3);i++){
    const x=(i-(fine?3:1))*(fine?.186:.351)
    box(i===0?ochre:skirt,x,6.621,0,fine?.117:.169,.041,.776)
  }
}

export function shutterLatch(d:Yard,k:number) {
  const {box,t}=d
  const x=k*(d.dry?.739:1.142)
  if(d.dry){
    box(rib,x,8.539,.869,.193,.179,.057)
    box(label,x,8.55,.902,.122,.029,.013)
    for(const j of hands)t.pipe(steel,[x+j*.052,8.47,.877],[x+j*.052,8.47,.909],.019,6)
  }else{
    box(ink,x,7.34,1.108,.128,.497,.046)
    box(rim,x,7.412,1.137,.074,.314,.042)
    box(spring,x,7.175,1.146,.058,.062,.031)
    for(const i of [-1,0,1]){
      box(rib,k*.952,6.867+i*.039,.974,.107,.022,.159)
    }
  }
}
