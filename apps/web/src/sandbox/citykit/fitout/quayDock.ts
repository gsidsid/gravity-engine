import type { Room } from '../../urban/estates/returns'
import { type V, type Coating, Z } from '../../vessel/geometry'
import { formedTube, metal, press } from '../../port/metalwork'
import { inscription } from '../letterpress/cast'

const pair = [-1, 1]
const iron = metal.satin(0x454a49), bronze = metal.turned(0x9e7953)
const zinc = metal.turned(0x9ea397), nickel = metal.turned(0xb8baad)
const gum = metal.elastic(0x171f20), boot = metal.elastic(0x302e2c)
const core = metal.carbon(0x253032), black = metal.grit(0x171e20)
const white = metal.optic(0xf3e4bf), amber = metal.amber(0xcb782c)
const stop = metal.enamel(0xa33826), green = metal.optic(0x6ea99d)
const window = metal.ceramic(0x263735), foil = metal.satin(0x545a56)
const primer = metal.grit(0x675a47), wiring = metal.cord(0x292f2e)
const cold = metal.satin(0x758184), anodized = metal.satin(0x817765)
const mild = metal.satin(0x64706b), traffic = metal.enamel(0xc48939)
const patina = metal.grit(0x484744), enamel = metal.enamel(0x294143)

// Only the secondary closed dock. A neighbouring works with a delivery
// lane or a pump room with a spares hatch keeps its own operating gear.
export function isStores(b:Room) {
  return b.role === 'dock' && !b.words && !b.opening && b.host !== 'PUMP ROOM' && b.w >= 5.2
}

function paint(b:Room) {
  return b.d.ice ? cold : b.d.dry ? anodized : mild
}

function catchBolt(b:Room,x:number,y:number,z:number,r=.023) {
  b.d.t.pipe(zinc,[x,y,z-.016],[x,y,z+.015],r,6)
}

// The parcel mark is three die-cut facets in a lifting saddle. The civic
// numerals identify which side of this address accepts the consignment.
// Roll-up doors have no placard or light fitting on the moving leaves.
function sign(b:Room,u:number,y:number) {
  const {box,t,g,fine,theme,side}=b.d
  box(iron,u,y,-.357,2.473,.881,.407,fine?.036:0)
  box(nickel,u,y,-.164,2.379,.802,.087,fine?.021:0)
  box(enamel,u,y,-.135,2.333,.756,.057,fine?.012:0)
  const a=u-.657
  const plate=(m:Coating,points:[number,number][])=>{
    const face=points.map(([x,h]):V=>[a+x,y+h,-.078])
    const back=face.map(([x,h]):V=>[x,h,-.118])
    t.face(face,m,Z)
    for(let i=0;i<face.length;i++){
      const k=(i+1)%face.length
      t.face([face[i],back[i],back[k],face[k]],bronze,
        [face[k][1]-face[i][1],face[i][0]-face[k][0],0])
    }
  }
  plate(white,[[0,.064],[.22,.16],[0,.25],[-.22,.16]])
  plate(amber,[[-.235,-.083],[-.019,-.181],[-.019,.026],[-.235,.12]])
  plate(white,[[.019,-.181],[.235,-.083],[.235,.12],[.019,.026]])
  box(white,a,y-.259,-.101,.648,.044,.041)
  for(const s of pair)box(white,a+s*.306,y-.167,-.099,.039,.108,.036)
  box(zinc,u-.165,y,-.097,.024,.557,.028)
  inscription(g,side<0?'01':'02',[u+.456,y,-.099],.974,.514,white,true,true,.017,theme)
  if(fine)for(const i of pair)for(const j of pair)catchBolt(b,u+i*1.118,y+j*.328,-.112,.017)
}

export function freightBrow(b:Room) {
  const {x,z,w,cap,s}=b,{box,fine}=b.d
  const y=cap-.494,span=w-.231
  const u=x+s*Math.min((span-2.73)*.31,2.218)
  // The header also carries the outriggers for the rolling barrel.
  box(core,x,y,z+1.012,span,.652,2.067)
  box(paint(b),x,y,-.444,span+.038,.484,.189)
  box(iron,x,y-.301,-.453,span+.065,.098,.262)
  box(b.d.dry?iron:zinc,x,y+.339,-.48,span+.119,.102,.361,fine?.014:0)
  sign(b,u,y)
  if(!fine)return
  const steps=Math.ceil(span/2.21)
  for(let i=0;i<steps;i++) {
    const a=x+span*((i+.5)/steps-.5)
    box(i%3===1?foil:iron,a,y+.052,-.352,span/steps-.033,.369,.067,.015)
    box(core,a,y-.123,-.349,span/steps-.194,.053,.084)
  }
  // Outboard access to the cable tray. Seams on the fall of the drip edge.
  for(const i of pair) {
    const q=x+i*(span*.5-.165)
    box(core,q,y+.026,-.317,.21,.498,.102)
    box(b.d.dry?zinc:traffic,q,y-.066,-.264,.098,.209,.024)
    for(const j of pair)catchBolt(b,q,y+.182*j,-.269)
  }
}

// Leave a clear strip around each light for the folded rubber return.
// Lenses sit below the outer retaining lip, never on the passing curtain.
function port(b:Room,x:number,y:number,w:number,h:number,z:number) {
  const {t,box,fine}=b.d
  box(window,x,y,z+.018,w-.026,h-.024,.066,fine?.018:0)
  if(!fine)return
  press(t,gum,[x,y,z],[
    [.007,w,h,.045],[.055,w-.009,h-.007,.044],[.067,w-.034,h-.028,.036,foil],
    [.064,w-.075,h-.062,.025,zinc],[.036,w-.084,h-.068,.023,gum],
  ],2)
  for(const s of pair)catchBolt(b,x+s*(w*.5-.071),y,z+.058,.009)
  box(foil,x,y+h*.151,z+.051,w-.102,.008,.006)
}

// Convex interlocks are swept along the opening. Their concealed tips
// enter the side channels. A single dark lining closes all the rebates.
function curtain(b:Room,m:number,head:number) {
  const {x,z,sill,s}=b,{box,t,fine}=b.d
  const width=2*m, skin=paint(b),coat=b.d.dry?traffic:b.band
  const low=sill+.239, high=head-.191,n=Math.round((high-low)/.146)
  const pitch=(high-low)/n, row=Math.round((1.472-low)/pitch)
  box(black,x,(head+sill)*.5,z+.061,width+.113,head-sill,.182)
  const strip=(a:number,c:number,l:number,r:number,mat:Coating)=>{
    const normal:V=[0,l-r,c-a]
    t.face([[x-m-.047,a,z+l],[x+m+.047,a,z+l],
      [x+m+.047,c,z+r],[x-m-.047,c,z+r]],mat,normal)
  }
  for(let i=0;i<n;i++){
    const a=low+i*pitch,h=a+pitch
    if(i===row) {
      const y=a+pitch
      box(iron,x,y,z+.182,width+.058,2*pitch-.009,.076,fine?.011:0)
      const w=Math.min(.874,m*.406)
      const count=m>3.5?3:2
      for(let j=0;j<count;j++) {
        const q=x+s*(m*.487-j*(w+.109))
        port(b,q,y,w,2*pitch-.081,z+.218)
      }
      i++
      continue
    }
    const panel=i===1?coat:skin
    if(fine) {
      strip(a,a+.017,.147,.185,iron)
      strip(a+.017,a+.053,.185,.203,panel)
      strip(a+.053,h-.027,.203,.208,panel)
      strip(h-.027,h-.012,.208,.2,i===1?bronze:zinc)
      strip(h-.012,h-.004,.2,.149,core)
    }else{
      // The trough between rolled edges falls well below one pixel at
      // street distance. Keep the folded profile and its average finish
      // continuous so the black shadow gap cannot alias across a slat.
      strip(a,h-.042,.151,.17,panel)
      strip(h-.042,h,.17,.151,panel)
    }
  }
  // A worn aluminium foot rail compresses two rubber strike seals.
  box(boot,x,sill+.061,z+.195,width+.092,.138,.234,fine?.024:0)
  box(iron,x,sill+.186,z+.194,width+.154,.159,.193,fine?.018:0)
  box(nickel,x,sill+.225,z+.291,width+.09,.059,.023)
  if(!fine)return
  box(gum,x,sill+.039,z+.306,width+.057,.043,.037,.007)
  for(const k of pair) {
    const a=x+k*(m-.314)
    box(foil,a,sill+.171,z+.294,.418,.102,.038)
    for(const v of pair)catchBolt(b,a+v*.146,sill+.173,z+.312)
  }
  // Worn away by skids at two different pallet heights. Individual
  // scars follow the aluminium and stop at the next rolled seam.
  for(const [i,j,size] of [[.63,0,.354],[-.18,1,.411],[.57,1,.238],[-.57,3,.354],[-.52,3,.175]]){
    const a=x+i*m,h=low+j*pitch+.054
    const l=a-size*.51,r=a+size*.49
    t.face([[l,h,z+.20345],[r,h+.016,z+.2046],[a,h+.003,z+.2024]],
      i>0?primer:patina,Z)
  }
}

// Split cover instead of an exposed shaft above a pedestrian recess.
// The drum brake, reduction stage and motor are all on the control side.
function roller(b:Room,m:number,h:number) {
  const {x,z,s}=b,{t,box,fine,g}=b.d
  const w=2*m,skin=paint(b)
  box(iron,x,h+.046,z+.374,w+.933,.655,.794,.074)
  box(core,x,h-.157,z+.692,w+.196,.263,.409,fine?.046:0)
  box(skin,x,h+.094,z+.761,w+.164,.378,.232,.065)
  box(black,x,h-.172,z+.913,w-.223,.143,.218,fine?.024:0)
  box(white,x,h-.167,z+1.02,w-.413,.076,.026,fine?.008:0)
  g.lamp([x,h-.167,z+1.078],white[0],Math.min(2.6,1.133+(w-.413)*.26),-1)
  const u=x+s*(m+.62)
  box(core,u,h+.024,z+.471,.718,.656,.895,.058)
  t.pipe(iron,[u,h+.042,z+.894],[u,h+.042,z+1.083],.261,fine?12:7,.224)
  if(!fine)return
  t.pipe(zinc,[u,h+.042,z+1.063],[u,h+.042,z+1.097],.193,12)
  t.pipe(black,[u,h+.042,z+1.091],[u,h+.042,z+1.131],.157,12)
  for(let i=-2;i<=2;i++)
    box(foil,u,h+.043+i*.049,z+1.131,.279-.027*Math.abs(i),.016,.027)
  for(const i of pair) {
    const v=x+i*(m+.162)
    box(iron,v,h+.007,z+.812,.232,.527,.23,.041)
    box(skin,v,h+.031,z+.923,.111,.336,.064)
    for(const j of pair)catchBolt(b,v,h+.031+j*.103,z+.95)
    // Wear strips for the roller bearings, clear of the task lens.
    const a=x+i*(m-.172)
    box(boot,a,h+.094,z+.876,.064,.362,.047)
    box(zinc,a,h+.093,z+.903,.056,.331,.02)
  }
  box(core,x,h+.11,z+.87,w-.693,.144,.033)
  box(foil,x,h+.109,z+.888,w-.732,.069,.018)
}

function shoe(b:Room,a:number,k:number){
  const {z,sill}=b,{t,box,fine,ice}=b.d
  const u=a+k*.052,v=z+1.412,body=ice?traffic:iron
  box(iron,u,sill+.059,v,.487,.132,.596,fine?.031:0)
  box(gum,u,sill+.153,v,.324,.112,.393,fine?.02:0)
  box(body,u,sill+.576,v,.259,.813,.323,.058)
  box(boot,u,sill+.543,v+.177,.208,.712,.117,fine?.044:0)
  box(traffic,u,sill+.988,v,.283,.178,.348,fine?.047:0)
  if(!fine)return
  box(zinc,u,sill+1.031,v+.148,.262,.042,.068)
  for(const i of pair){
    for(const j of pair)
      t.pipe(zinc,[u+i*.185,sill+.112,v+j*.203],[u+i*.185,sill+.153,v+j*.203],.031,6)
    box(patina,u,sill+.527+i*.174,v+.198,.201,.063,.108,.017)
  }
  // Replaceable pads in a recessed steel shoe, abraded nearest the driver.
  for(const [r,h] of [[-.035,.282],[.012,.629],[.054,.776]]) {
    t.face([[u+r-.047,sill+h,v+.236],[u+r+.039,sill+h+.023,v+.237],
      [u+r-.013,sill+h+.01,v+.234]],foil,Z)
  }
}

function controls(b:Room,m:number,h:number){
  const {x,s,z}=b,{box,t,fine,ice}=b.d
  const u=x+s*(m+.731),a=x+s*(m+.264)
  // The key switch, mushroom stop and shutter jog pair are reachable
  // beside the guard post. The opposite guide only carries a photocell.
  box(iron,u,1.384,z+.426,.477,.941,.909,fine?.023:0)
  box(gum,u,1.396,z+.887,.451,.824,.116)
  box(ice?zinc:paint(b),u,1.397,z+.959,.416,.789,.076,fine?.018:0)
  box(core,u,1.622,z+.999,.344,.253,.077)
  box(green,u,1.68,z+1.036,.241,.037,.025)
  box(black,u,1.822,z+.974,.523,.083,.311,fine?.025:0)
  const e=u-.086*s
  t.pipe(traffic,[e,1.142,z+.971],[e,1.142,z+1.027],.094,8)
  t.pipe(stop,[e,1.142,z+1.015],[e,1.142,z+1.123],.045,8,.077)
  t.pipe(foil,[u,1.789,z+.432],[u,h-.245,z+.432],.052,8)
  if(!fine)return
  t.pipe(zinc,[u+.102*s,1.139,z+.977],[u+.102*s,1.139,z+1.042],.043,9)
  box(boot,u+.102*s,1.14,z+1.037,.012,.054,.019)
  for(const k of pair) {
    const v=u+k*.091
    t.pipe(core,[v,1.381,z+.978],[v,1.381,z+1.038],.058,10)
    t.pipe(k>0?zinc:bronze,[v,1.381,z+1.034],[v,1.381,z+1.061],.042,9)
  }
  box(foil,u-.045,1.573,z+1.036,.158,.026,.012)
  for(let i=0;i<3;i++)box(zinc,u+.065+i*.027,1.573,z+1.036,.012,.029,.014)
  // Stub to the insulated trunk, then a service loop with swaged ends.
  formedTube(t,wiring,[[u,1.837,z+.799],[u,2.142,z+.799],[a,2.142,z+.799],
    [a,2.298,z+.799],[a,2.298,z+.485]],.023,.065,7)
  for(const i of [1.904,2.354,h-.478])
    box(zinc,u,i,z+.312,.161,.053,.373)
}

// Each rail is a pair of sections. The blade projecting in front of
// the guide protects the light curtain and hides the return of the slats.
function guide(b:Room,m:number,h:number,k:number) {
  const {x,z,s,sill}=b,{box,fine,ice}=b.d
  const u=x+k*(m+.23),y=(h+sill)*.5,H=h-sill
  box(core,u,y,z+.235,.492,H+.014,.572,fine?.025:0)
  box(iron,u-k*.167,y,z+.372,.176,H-.043,.367,fine?.012:0)
  box(boot,u-k*.228,y,z+.303,.097,H-.121,.084)
  box(paint(b),u+k*.061,y,z+.515,.316,H-.098,.186)
  box(black,u-k*.117,y,z+.567,.081,H-.259,.117)
  box(ice?nickel:bronze,u-k*.129,y,z+.625,.019,H-.336,.018)
  box(gum,u,1.449,z+.623,.153,.302,.136)
  box(amber,u,1.448,z+.694,.079,.137,.033)
  shoe(b,u,k)
  if(!fine)return
  const n=Math.round(H/.937)
  for(let i=0;i<n;i++) {
    const v=sill+.369+i*(H-.795)/n
    box(foil,u+k*.073,v,z+.613,.241,.117,.042)
    for(const j of pair)catchBolt(b,u+k*.073+j*.081,v,z+.628)
  }
  const edge=x+k*(m+.428)
  box(gum,edge,y,z+.448,.036,H-.054,.287)
  // A removable service skin covers the fixed wall beside each track.
  // Its width is driven by the lease. On narrow entries a single steel
  // return behind the station is sufficient.
  const end=x+k*(b.w*.5-.098)
  const dep=k===s?.126:.165
  const width=Math.abs(end-edge)
  box(iron,(edge+end)*.5,y,z+.046,width+.053,H-.17,.148)
  if(width<.784)return
  const span=width-.083
  box(paint(b),(edge+end)*.5,y,z+dep,span,H-.25,.127)
  for(const v of [sill+.42,h-.493]){
    box(core,(edge+end)*.5,v,z+dep+.063,span-.114,.171,.071)
    box(foil,(edge+end)*.5,v,z+dep+.104,span-.135,.047,.039)
  }
}

export function rollingDock(b:Room) {
  const half=Math.min(9.831,b.w-2.124)*.5,head=b.cap-1.186
  curtain(b,half,head)
  roller(b,half,head)
  for(const k of pair)guide(b,half,head,k)
  controls(b,half,head)
}
