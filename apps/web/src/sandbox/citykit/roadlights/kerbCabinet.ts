import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { X,Y,Z,type Coating,type V } from '../../vessel/geometry'

const zinc=metal.satin(0x8e9a9a), nickel=metal.turned(0xb1b4ae)
const blue=metal.enamel(0x53697a), oxide=metal.grit(0x715241)
const bronze=metal.turned(0x995c39), green=metal.enamel(0x425e5d)
const iron=metal.carbon(0x373d40), seal=metal.elastic(0x212830)
const lead=metal.satin(0x596262), sides=[-1,1]

// The original face is 724 x 181 mm, 244 mm off the axis. All load is
// carried behind its plane. Only the cap returns over the glass.
export function finder(g:Works,theme:PortTheme,lod:number,y:number) {
  const t=g.g,ice=theme==='ice',dry=theme==='badlands'
  const shell=ice?blue:dry?oxide:green, band=ice?zinc:dry?bronze:lead

  // Cross sections in the shade run from the front towards the street.
  // The valley / ridgeline is continuous on the resident drawing.
  type Section=[u:number,h:number,d:number,k:number]
  function cap(paint:Coating,rows:Section[]) {
    t.loft(paint,rows.map(([x,h,d,k])=>[x,k,d,0,h,0]),[0,y,0],[X,Y,Z])
  }
  if(ice) {
    // Folded roof standing on the outer cheeks. The ends drain
    // beyond the seal and their inner surfaces shade the cassette.
    cap(zinc,[[-.329,.156,.423,.022],[0,.266,.43,.022],[.329,.156,.423,.022]])
  }else if(dry) {
    cap(oxide,[[-.39,.179,.422,.019],[-.219,.194,.427,.029],
      [.219,.194,.427,.029],[.39,.179,.422,.019]])
  }else{
    cap(green,[[-.314,.181,.426,.021],[-.184,.167,.423,.019],
      [.184,.167,.423,.019],[.314,.181,.426,.021]])
  }
  if(!lod)return

  // Removable one-piece pan. The spigots below it are tucked inboard
  // of the narrow bezel, where a driver sees the lower line of type.
  const pan=[0,y-.158,0] as V
  t.box(iron,pan,[.447,.049,.827])
  for(const s of sides){
    const side:V=[s,0,0]
    const at=(x:number,h:number,z:number):V=>[x*s,y+h,z]
    if(ice){
      // Bearing channel for the two halves of the snow roof. The
      // hinge barrels and their captive pins sit under the eaves.
      t.box(blue,at(.178,.177,0),[.089,.067,.796])
      t.box(iron,at(.309,.131,0),[.038,.023,.839])
      t.box(blue,at(.207,-.206,0),[.051,.057,.619])
      for(const z of [-.318,.318]){
        t.pipe(zinc,at(.204,-.201,z-.049),at(.204,-.201,z+.051),.037,lod===2?12:6)
        if(lod===2)t.pipe(iron,at(.204,-.201,z-.061),at(.204,-.201,z+.065),.019,8)
      }
    }else if(dry){
      // A rolled-off brow on a little pressed sun break. Only the
      // folded end projects past the original transverse housing.
      t.box(iron,at(.379,.156,0),[.027,.043,.851])
      t.box(bronze,at(.371,.134,0),[.044,.014,.848])
      t.box(seal,at(.164,.153,0),[.081,.04,.8])
      for(const z of [-.398,.398])
        t.beam(lead,at(.194,.121,z),at(.361,.168,z),.026,.029)
    }else{
      t.box(zinc,at(.301,.2,0),[.041,.038,.86])
      t.box(iron,at(.291,.169,0),[.023,.026,.843])
      // Separate channel underneath the sign for runoff, pitched
      // towards the end cap where the drain pulls away.
      t.beam(green,at(.206,-.172,-.379),at(.206,-.203,.383),.039,.041)
      t.box(zinc,at(.208,-.197,.357),[.041,.077,.077])
    }
    // Sheet-metal end closures hold the opposing faces in one yoke.
    // The visible side of each closing plate points along the arm.
    const face=(u:number,h:number,z:number):V=>[u,y+h,z*s]
    t.box(shell,face(0,0,.409),[.404,.317,.035])
    const low=ice?-.034:dry?.037:.002
    const span=ice?.26:dry?.184:.291
    t.box(seal,face(0,low,.427),[span,ice?.072:.119,.012])
    if(dry)t.box(iron,face(0,-.079,.423),[.382,.061,.019])
    if(lod<2)continue
    t.box(band,face(0,low+.003,.433),[span-.026,ice?.042:.082,.008])
    for(const x of [-.162,.162]){
      t.pipe(nickel,face(x,.108,.423),face(x,.108,.437),.015,8)
      t.pipe(iron,face(x,-.118,.423),face(x,-.118,.436),.016,6)
    }
    const keeper=ice?.256:dry?.309:.234
    const offset=ice?.186:dry?.214:.189
    for(const z of [-.309,.303]){
      t.loft(band,[[keeper-.04,.038,.029,.007,offset-.031,z],
        [keeper+.026,.023,.024,.003,offset-.006,z]],[0,y,0],[side,Y,Z])
      t.pipe(nickel,at(keeper+.021,offset-.009,z),at(keeper+.035,offset-.009,z),.012,6)
    }
  }
}

// The lower cabinet keeps the door, disconnect, sockets and side channels
// of the original service module. A compression ring seats the upper pole
// on its base. Leave the centre of each access hatch removable.
export function bootDress(g:Works,theme:PortTheme,lod:number){
  const t=g.g,ice=theme==='ice',dry=theme==='badlands',fine=lod===2
  const shell=ice?blue:dry?oxide:green
  const band=ice?zinc:dry?bronze:lead
  const trim=ice?metal.enamel(0xb65a29):dry?metal.enamel(0xb88747):metal.enamel(0x446b5e)
  const a=lod?.076:0
  t.loft(iron,[
    [1.037,.241,.26,a],[1.057,.261,.278,a],
    [1.112,.258,.275,a],[1.149,.237,.252,a],
  ],[0,0,0],[Y,X,Z])
  t.loft(trim,[[1.084,.264,.281,a],[1.11,.263,.28,a]],[0,0,0],[Y,X,Z])

  // Stand-off above the lock doubles as a drip edge. The bronze
  // pull, thermal seal or shallow zinc drip is visible in silhouette.
  const breadth=ice?.216:dry?.188:.209
  const front=ice?.36:dry?.335:.381
  t.loft(shell,[
    [.24,breadth,.036,0,0,1.002],[front,breadth-.006,.018,0,0,ice?.976:dry?1.002:.959],
  ],[0,0,0],[Z,X,Y])
  if(!lod){
    t.box(band,[0,.779,.313],[ice?.177:.128,.106,.059])
    t.box(iron,[0,.547,.306],[dry?.208:.239,.099,.042])
    return
  }
  t.box(ice?iron:band,[0,ice?.957:dry?.982:.94,front-.007],[2*breadth-.026,.029,.027])
  // The removable side bars seat in the casting, outside the gasket.
  // A zinc return over the boot and an open rear flange sit clear of
  // the socket shutter, the drain channel and the four existing studs.
  for(const s of sides) {
    const at=(u:number,v:number,w:number):V=>[u*s,v,w]
    const side:V=[s,0,0]
    t.box(seal,at(.179,.677,.249),[.047,.593,.089])
    if(dry){
      // Vertical knuckles on a pinned, side-opening dust cover.
      t.box(oxide,at(.179,.675,.286),[.031,.558,.073])
      if(s<0){
        for(const y of [.537,.849]) {
          t.pipe(bronze,at(.181,y-.075,.321),at(.181,y+.075,.321),.026,fine?12:6)
          if(fine)t.pipe(iron,at(.181,y-.085,.321),at(.181,y+.084,.321),.014,8)
        }
      }else{
        t.box(iron,at(.18,.691,.322),[.038,.189,.022])
        t.box(zinc,at(.181,.698,.347),[.028,.142,.037])
      }
      // Scuff rails beneath the grit drawers. Only the upper tooth
      // carries the bright edge, the backing stays dark in the recess.
      t.loft(iron,[
        [.171,.043,.207,.014,.359,.016],[.34,.04,.178,.011,.257,.016],
        [.405,.031,.161,.011,.247,.016],
      ],[0,0,0],[Y,side,Z])
      t.box(lead,at(.288,.381,.01),[.016,.043,.288])
      t.box(band,at(.385,.204,.014),[.035,.039,.334])
    }else if(ice){
      // Two over-centre catches pull the insulated hatch against
      // a captive seal. A low boot guard keeps packed snow off the toe.
      t.box(blue,at(.181,.661,.285),[.036,.514,.053])
      for(const h of [.493,.881]){
        t.box(iron,at(.181,h,.312),[.061,.099,.036])
        t.box(zinc,at(.182,h+.002,.339),[.026,.066,.037])
      }
      t.loft(blue,[
        [.139,.036,.217,.021,.381,.009],[.222,.033,.196,.017,.364,.009],
        [.389,.029,.165,.016,.266,.009],
      ],[0,0,0],[Y,side,Z])
      t.beam(lead,at(.39,.211,-.167),at(.293,.38,-.121),.035,.038)
    }else{
      // Flashing to both sides of the access door. Left over right
      // at the sill, where the discharge can wash out the throat.
      t.box(green,at(.183,.671,.291),[.043,.559,.034])
      t.box(lead,at(.194,.672,.309),[.018,.535,.018])
      t.loft(zinc,[
        [.25,.081,.025,.009,.104,.392],[.344,.087,.018,.008,.106,.349],
        [.386,.083,.021,.009,.11,.349],
      ],[0,0,0],[Z,side,Y])
    }
    if(!fine)continue
    t.box(seal,at(.202,.704,-.237),[.031,.631,.064])
    t.box(shell,at(.202,.72,-.266),[.024,.541,.041])
    for(const y of [.457,.974]){
      t.pipe(lead,at(.201,y,-.27),at(.201,y,-.297),.021,9)
      t.pipe(nickel,at(.201,y,-.294),at(.201,y,-.306),.012,6)
    }
    t.pipe(band,at(.184,1.06,.179),at(.244,1.06,.179),.023,10)
    t.pipe(iron,at(.24,1.06,.179),at(.25,1.06,.179),.014,6)
    // Protected tow edge by each front corner of the foot casting.
    t.box(iron,at(.216,.122,.36),[.076,.082,.049])
    t.box(band,at(.217,.128,.382),[.061,.056,.034])
  }
  if(!fine) {
    // Both disconnect and duct are readable on the working street mesh.
    t.pipe(band,[0,.786,.288],[0,.786,.333],.073,8)
    t.pipe(iron,[0,.786,.32],[0,.786,.344],.043,6)
    t.box(lead,[0,.552,.304],[.222,.127,.04])
    for(const y of [.537,.582])t.box(seal,[0,y,.323],[.194,.019,.013])
    t.box(seal,[0,.679,-.313],[.243,.181,.024])
    t.box(shell,[0,.775,-.32],[.272,.031,.067])
    return
  }
  // Quarter-turn catch and a replaceable polymer sill. Keep the slot
  // and the lower vents clear of the weather lip.
  t.box(seal,[0,.389,.281],[.364,.043,.067])
  if(ice||dry)t.loft(band,[[.297,.158,.014,.006,0,.379],[.343,.143,.011,.005,0,.358]],[0,0,0],[Z,X,Y])
}
