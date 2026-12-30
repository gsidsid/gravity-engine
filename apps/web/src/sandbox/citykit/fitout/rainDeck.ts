import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Y, type Coating, type V } from '../../vessel/geometry'

type Deck = { g: Works; mid: boolean; fine: boolean; dry: boolean; ice: boolean }
type Seat = [x:number,z:number,y:number,span:number]
const graphite=metal.carbon(0x343838)
const returnFold=metal.satin(0x777e79)
const weatherseal=metal.elastic(0x252c2e)

// Full replacement faces for the two octagonal roof schedules. The outside
// corner coordinates are the actual wall ends. The walk, drain and joint
// recesses divide the existing slab, without a second weather skin.
function bed(b:Deck,rim:V[],shoulder:Coating) {
  const {g:w}=b
  const t=w.g
  const [l,h,z1]=rim[0],r=rim[1][0],z0=rim[4][2]
  t.face([rim[0],rim[5],rim[6],rim[7]],shoulder,Y)
  t.face([rim[1],rim[2],rim[3],rim[4]],shoulder,Y)

  function sheet(m:Coating,a:number,c:number,p:number,q:number,d=0,e=d) {
    t.face([[a,h-d,p],[c,h-d,p],[c,h-e,q],[a,h-e,q]],m,Y)
  }
  // Standing caulks are let into the stone and fibre cement rather
  // than raised above foot level. A lip exposes one edge of the seal.
  function joint(a:number,c:number,p:number,q:number) {
    const lo=p+(q-p)*.287,hi=q-(q-p)*.258
    sheet(graphite,a,c,p,lo,0,.019)
    sheet(weatherseal,a,c,lo,hi,.019)
    sheet(returnFold,a,c,hi,q,.019,0)
    for(const x of [a,c])t.face([[x,h,p],[x,h-.019,lo],[x,h-.019,hi],[x,h,q]],graphite,[x===a?1:-1,0,0])
  }
  function line(a:number,c:number,p:number,q:number,m:Coating) {
    if(!b.fine)sheet(m,a,c,p,q)
    else{
      sheet(m,a,c,p,q-.067)
      joint(a,c,q-.067,q)
    }
  }
  return {l,r,z0,z1,sheet,line}
}

// Cress Yard. The glasshouse light wells sit on a mineral bed. At the
// two exposed courts, a replaceable undercroft of weathered slats follows
// the full seat rails, including the outer feet of the timber screen.
export function courtDeck(b:Deck,rim:V[],seat?:Seat) {
  const {mid,ice,dry}=b
  const palette=ice?[0x75878d,0x566971,0x78838b,0x677982,0x5d6d77]:
    dry?[0x967255,0x78553f,0xad885d,0x94634a,0x784f3b]:
    [0x7f837c,0x585e56,0x9a886a,0x89775d,0x745f4a]
  const [stone,basalt,clear,aged,grain]=palette.map(c=>metal.grit(c))
  const verge=metal.satin(ice?0x64767b:dry?0x96765a:0x58706b)
  const {l,r,z0,z1,sheet,line}=bed(b,rim,basalt)
  const launch=seat?seat[1]-1.616:z1-(rim[0][1]>24?1.866:1.361)
  const stop=seat?seat[1]+1.962:z1-.149
  const x0=seat?seat[0]-seat[3]*.5-.697:l
  const x1=seat?seat[0]+seat[3]*.5+.697:r
  // The head of the stairs and a narrow return at the glazing take
  // the darker, harder stock. Avoid carrying timber under upper rooms.
  const edge=mid?l+1.269:l
  if(mid)sheet(basalt,l,edge,z0,launch)
  const pieces=mid?Math.max(1,Math.round((r-edge)/5.573)):1
  for(let i=0;i<pieces;i++){
    const a=edge+(r-edge)*i/pieces,c=edge+(r-edge)*(i+1)/pieces
    const colour=(i+Math.floor(rim[0][1]))%4===1?basalt:stone
    if(mid&&i>0){
      sheet(verge,a,a+.119,z0,launch)
      sheet(colour,a+.119,c,z0,launch)
    }else sheet(colour,a,c,z0,launch)
  }
  if(seat){
    sheet(basalt,l,x0,launch,stop)
    sheet(basalt,x1,r,launch,stop)
  }
  if(!mid)sheet(seat?aged:verge,x0,x1,launch,stop)
  else {
    const edging=seat?.147:.105
    sheet(verge,x0,x1,launch,launch+edging)
    sheet(verge,x0,x1,stop-edging,stop)
    const count=seat?(b.fine?12:4):b.fine?5:2
    const pitch=(stop-launch-edging*2)/count
    for(let i=0;i<count;i++){
      const p=launch+edging+i*pitch
      const dye=seat?[aged,grain,clear,aged,clear][i%5]:i===0?basalt:stone
      line(x0,x1,p,p+pitch,dye)
    }
  }
  sheet(basalt,l,r,stop,z1)
}

// The draw-press head has its own steel gutter. Make the old perimeter
// return one weatherproof edge, with a recessed zinc gutter bed
// sloping at both sides. In ice districts only the cable route in the invert
// is traced, leaving the exposed folded cheeks to take the snow.
function gutter(b:Deck,rim:V[]) {
  const {g:w,ice,dry,mid}=b
  const tin=metal.satin(ice?0x798991:dry?0x906b4a:0x778982)
  const lip=metal.enamel(ice?0x4b6978:dry?0x845237:0x3d665f)
  const e=Math.SQRT2-1
  const dx=[e,-e,-1,-1,-e,e,1,1],dz=[-1,-1,-e,e,1,1,e,-e]
  const at=(i:number,d:number,drop:number):V=>
    [rim[i][0]+dx[i]*d,rim[i][1]-drop,rim[i][2]+dz[i]*d]
  const side=(a:number,d:number,q:number,h:number,m:Coating)=>{
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      w.g.face([at(i,a,d),at(j,a,d),at(j,q,h),at(i,q,h)],m,Y)
    }
  }
  side(0,0,.526,0,tin)
  const low=mid?.126:0
  if(mid){
    side(.526,0,.616,low,lip)
    side(1.013,low,1.146,0,tin)
  }
  const channel=()=>side(mid?.616:.526,low,mid?1.013:1.146,low,graphite)
  if(ice)w.heatedFloor(channel)
  else channel()
  return rim.map((_,i)=>at(i,1.146,0))
}

// A 1.5 m service walk follows the working side of the scrubber. It
// passes the end covers and turns down the free side of the machine.
// This leaves one continuous sheet over each of the three exchange
// galleries, with the joints and working access over the load lines.
export function pressDeck(b:Deck,rim:V[],scrubberX:number,scrubberZ:number,hand:number) {
  const {g:w,ice,dry,mid,fine}=b
  const skin=metal.grit(ice?0x465560:dry?0x735845:0x3f5356)
  const plate=metal.satin(ice?0x697985:dry?0x9e7e63:0x738481)
  const board=metal.grit(ice?0x47545f:dry?0x98815d:0x857862)
  const seam=metal.satin(ice?0x758696:dry?0xa88b6e:0x8a9692)
  const infill=metal.grit(ice?0x52636a:dry?0x614639:0x535e58)
  const {l,r,z0,z1,sheet,line}=bed(b,gutter(b,rim),graphite)
  const x=scrubberX+hand*12.218,z=scrubberZ+7.865
  const left=x-.879,right=x+.879
  const front=z+.879,back=z-.879

  function trays(a:number,c:number,p:number,q:number,flip:boolean) {
    const count=!mid?1:Math.max(2,Math.round((c-a)/(fine?3.867:7.612)))
    for(let i=0;i<count;i++){
      const strake=a+(c-a)*i/count,edge=a+(c-a)*(i+1)/count
      const foot=!mid||i===0?strake:strake+(fine?.108:.166)
      if(foot>strake)sheet(seam,strake,foot,p,q)
      // Repair sheets and load strips in whole runs, not a tinted
      // square grid. The narrow metal neck is exposed at each splice.
      const replacement=(flip?count-i:i)%4===1
      sheet(replacement?infill:skin,foot,edge,p,q)
    }
  }
  trays(l,left,z0,back,false)
  trays(right,r,z0,back,true)
  trays(l,r,front,z1,true)
  const attend=()=>{
    if(!mid){
      sheet(board,l,r,back,front)
      sheet(board,left,right,z0,back)
      return
    }
    const hem=.131
    sheet(plate,l,left,back,back+hem)
    sheet(plate,right,r,back,back+hem)
    sheet(plate,l,r,front-hem,front)
    sheet(plate,left,left+hem,z0,back+hem)
    sheet(plate,right-hem,right,z0,back+hem)
    const pieces=fine?Math.ceil((back+hem-z0)/3.132):2
    for(let j=0;j<pieces;j++){
      const a=z0+(back+hem-z0)*j/pieces,c=z0+(back+hem-z0)*(j+1)/pieces
      line(left+hem,right-hem,a,c,j%5===1?infill:board)
    }
    // The main transverse landing has short demountable covers at
    // its ends and beside the two removable filter cassettes.
    const cuts=[l,l+1.286,scrubberX-9.381,scrubberX,scrubberX+9.381,r-1.286,r]
    for(let k=1;k<cuts.length;k++){
      const a=cuts[k-1],c=cuts[k]
      const width=fine?.074:.133
      sheet(plate,a,a+width,back+hem,front-hem)
      sheet(k===1||k===cuts.length-1?infill:board,a+width,c,back+hem,front-hem)
    }
  }
  if(ice)w.heatedFloor(attend)
  else attend()
}
