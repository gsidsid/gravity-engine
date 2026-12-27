import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { flue } from '../crown/machine.ts'
import { folded, tray } from '../crown/shop.ts'
import { hatch } from '../crown/service.ts'
import { type Rig, pair, boot, lead, lamp, iron, sill, chalk, zincCoat, guard } from './service.ts'

const pressed=metal.enamel(0x4e5248)
const strip=metal.optic(0xd3d5c5)
const grille=metal.carbon(0x232b30)
const wood=metal.grit(0x625142)

// One canteen table, fixed to the deck. Cross rails and cantilevered
// seats keep the aisle clear of legs. End spaces accept a wheeled cart.
function mess(d:Rig,x:number,z:number,l:number,back:boolean){
  const {mid,near,casework,block,hot,cold,shop}=d
  const seat=cold?d.shell:hot?wood:pressed
  const sides=back?pair:[-1]
  if(!mid){
    block(iron,x,.349,z,l*.61,.698,.347)
    casework(sill,x,z,l,.732,.651,.793,.159)
    return
  }
  for(const s of pair){
    const u=x+l*.331*s
    block(iron,u,.074,z,.234,.148,.892)
    block(lead,u,.393,z,.103,.682,.273)
    block(sill,u,.294,z-(back?0:.323),.147,.114,back?1.577:.926)
    for(const sign of sides)block(iron,u,.354,z+.698*sign,.186,.17,.107)
  }
  block(boot,x,.663,z,l-.18,.113,.516)
  casework(cold?chalk:sill,x,z,l,.745,.686,.777,.116,.029)
  for(const s of sides) {
    const v=z+.695*s
    casework(seat,x,v,l-.132,.375,.412,.494,.086,.031)
    if(near) {
      block(iron,x,.427,v,l-.252,.089,.228)
      block(zincCoat,x,.457,v+s*.179,l-.421,.02,.032)
    }
  }
  if(!near)return
  // Utensil return slot and a bolted water dispenser.
  const u=x-l*.338
  block(boot,u,.817,z,.247,.099,.215)
  block(iron,u,.95,z,.176,.217,.113)
  block(d.caution,u-.031,1.056,z,.066,.061,.085)
  block(zincCoat,u+.061,.994,z+.064,.062,.042,.088)
  shop.bar(iron,[x+l*.229,.779,z-.114],[x+l*.229,.779,z+.114],.023,.136)
}

// Service hatch with a shutter pocket, divided pickup windows, cold
// holding cabinet and slotted return. These dimensions stay human-scale
// on the largest of the factory roofs as well.
function counter(d:Rig,x:number,z:number,L:number,ceiling:number){
  const {P,vector,mid,near,block,casework,cold,hot,shell,s}=d
  const rear=z-1.49, w=L*.5, depth=1.97
  const canopy=Math.min(ceiling-.14,2.543)
  const shelf=1.027
  casework(iron,x,rear,L,depth,0,.218,.186,.036)
  casework(shell,x,rear,L-.158,depth-.214,.159,ceiling,.301,.124)
  if(!mid){
    block(grille,x,1.49,z-.483,L-.593,1.179,.323)
    block(sill,x,shelf,z-.162,L-.373,.109,.641)
    return
  }
  const bays=Math.max(2,Math.round((L-.79)/2.713)),span=(L-.79)/bays
  const left=x-w+.395
  // The interior is behind a deep roller track. Fixed mullions double
  // as the bearings for the shutter drum and grease hood.
  const head=canopy-.316
  const face=z-.562
  block(grille,x,(head+.219)*.5,face,L-.62,head-.219,.209)
  for(let i=0;i<=bays;i++){
    const edge=left+span*i
    block(lead,edge,head*.5+.061,face+.214,.154,head-.037,.496)
    if(near)block(zincCoat,edge,1.384,face+.461,.056,1.293,.063)
    if(i===bays)break
    const c=edge+span*.5, l=span-.212
    const closed=i===bays-1||cold&&i%3===0
    const upper=head-.052
    const m=closed?iron:hot?pressed:lead
    block(m,c,.604,z-.25,l,.804,.498)
    block(sill,c,shelf,z-.083,l+.094,.141,.714)
    if(closed) {
      block(m,c,(shelf+head)*.5-.067,face+.124,l+.104,head-shelf+.046,.128)
      const rows=near?9:3
      for(let j=0;j<rows;j++)block(j?d.roof:d.caution,c,
        shelf+.167+(upper-shelf-.213)*j/rows,face+.193,l,.035,.047)
    } else {
      const point=(u:number,y:number)=>P(u,y,face+.127)
      s.g.sheet(tile.glazing,cold?0x4c6266:0x70604c,[point(c-l*.5,upper),point(c+l*.5,upper),
        point(c+l*.5,shelf),point(c-l*.5,shelf)],vector(0,0,1))
      block(iron,c,head-.079,face+.138,l+.07,.184,.164)
      block(strip,c,head-.078,face+.223,l*.661,.036,.064)
      if(near){
        const u=c-l*.307
        casework(iron,u,z-.121,.378,.262,shelf+.043,shelf+.127,.048,.022)
        block(boot,u,shelf+.228,z-.146,.264,.235,.088)
        block(d.caution,u,shelf+.241,z-.101,.193,.107,.024)
        for(const a of pair) {
          const v=c+l*(.217+a*.088)
          block(zincCoat,v,1.155,z-.164,.179,.172,.267)
          block(lead,v,1.25,z-.164,.192,.037,.286)
        }
      }
    }
    if(near){
      block(boot,c,.754,z-.007,l*.751,.198,.058)
      for(let i=-1;i<=1;i++)block(sill,c,.754+.053*i,z+.026,l*.706,.021,.029)
    }
  }
  folded(d.shop,x-w+.118,x+w-.118,[
    [z-.81,head-.023,lead],[z-.81,canopy+.121,d.pipe],[z+.102,canopy+.121,d.roof],
    [z+.301,canopy-.078,iron],[z+.301,head-.023,boot]],iron)
  block(boot,x,head+.048,z+.29,L-.647,.116,.119)
  block(lamp,x-w*.547,head+.048,z+.352,L*.267,.044,.038)
}
// A pair of load paths, from the back wall to a short compression brace
// at the street edge of the awning. The awning cantilevers beyond the
// outside post. The closed end takes a shear plate instead of a knee.
function roofFrame(d:Rig,x:number,rear:number,front:number,y:number,closed:boolean) {
  const {line,block,near,mid,cold,hot}=d
  const girder=cold?d.shell:iron
  for(const s of pair) {
    const z=s>0?front:rear
    if(mid){
      d.casework(iron,x,z,.459,.494,0,.291,.117,.054)
      if(near)for(const side of pair)d.bolt(x+.134*side,z-.142,.291)
    }
    block(girder,x,y*.5+.045,z,.226,mid?y-.074:y+.09,.271)
    if(!mid)continue
    const q=Math.min(.799,(front-rear)*.29)
    const m=closed?d.roof:hot?sill:lead
    line(m,[x,y-q-.152,z],[x,y-.152,z-q*s],.192,.151)
    if(near){
      block(m,x,y-q-.133,z,.267,.182,.317)
      block(sill,x,y-.132,z-s*q,.271,.296,.181)
      block(iron,x,.978,z,.269,.311,.301)
      block(d.caution,x,1.031,z,.294,.143,.322)
    }
  }
  block(girder,x,y-.059,(rear+front)*.5,.238,.291,front-rear+.443)
  if(mid)block(sill,x,y-.179,(rear+front)*.5,.295,.071,front-rear+.647)
}

// Pressure-tight cold crown, air-cooled desert soffit or a pair of
// alpine drip edges. Exposed pitched returns remove equal material in
// height and depth. The kitchen hood exits above the maintenance lane.
export function canteen(d:Rig){
  const {length:L,width:D,h,hot,cold,mid,near,block,casework,shop}=d
  const r=Math.min(L*.437,15.357)
  const z=-Math.min(8.267,D*.399)
  const depth=Math.min(cold?8.411:hot?6.993:5.429,D*.591)
  const span=Math.min(r*.718,Math.max(2.337,r-3.099))
  const x=-(r-span)*.368
  const y=h-(cold?.748:.671)
  const sight=z+depth*.764
  const rear=z+.051
  const edge=hot?z+depth-.633:z+depth-.474
  const first=-r+.649,last=r-.663
  const bays=Math.max(2,Math.ceil((last-first)/(cold?4.215:6.267)))
  const chamber=y+.176
  const deep=z+2.796
  counter(d,x,deep,span*2,y-.166)
  // Leave the delivery side open. The opposing end is stiffened with a
  // single clipped wind wall and a transom reading the access return.
  const n=mid?bays:1
  for(let i=0;i<=n;i++){
    const u=first+(last-first)*i/n
    roofFrame(d,u,rear,edge,y,i===0)
  }
  casework(iron,0,z+depth*.5,2*r,depth,y+.018,chamber,.571,.073)
  const cover=h-(hot?.373:cold?.261:.357)
  const baffle=hot?.704:cold?.892:.814
  const breadth=depth*baffle
  const center=z+.143*depth+breadth*.5-depth*.068
  casework(d.shell,0,center,2*r-.417,breadth,chamber-.071,cover,.733,.143)
  if(!mid){
    casework(lead,r*.472,z+depth*.371,r*.604,depth*.253,cover-.03,h,.29)
    return
  }
  const sillZ=z+depth-.136
  const grilleZ=center+breadth*.5
  block(boot,0,y+.234,grilleZ,r*2-1.956,.129,.164)
  for(const side of pair) {
    const q=side*(r-.648)
    const midZ=(rear+edge)*.5
    const reach=edge-rear
    if(side<0||cold){
      casework(iron,q,midZ,.276,reach,.189,1.153,.103,.057)
      block(d.shell,q,.221,midZ,.315,.248,reach-.156)
      // Internal laminated wind screen, held at both ends.
      if(cold){
        block(shop.pane,q,(1.061+y)*.5,midZ,.073,y-1.061,reach-.154)
        for(const v of [-.194,.134])block(d.roof,q,(1.061+y)*.5,midZ+v*reach,.127,y-.996,.086)
      }
    }
    if(near) {
      const count=Math.ceil(r*.739)
      for(let i=0;i<count;i++){
        const u=side*(.617+(r-1.646)*i/count)
        block(i===1?d.caution:sill,u,y+.099,sillZ,.347,.061,.287)
      }
    }
  }
  const plenumX=x+span*.52
  const plenumZ=z+depth*.415
  const pLength=Math.min(4.684,span*.738)
  const pDepth=Math.min(depth*.284,1.485)
  const lid=cover+.136
  casework(grille,plenumX,plenumZ,pLength,pDepth,cover-.072,lid,.316,.064)
  const size=Math.min(pDepth*.312,pLength*.136)
  for(const s of pair)flue(shop,plenumX+s*pLength*.235,lid-.021,plenumZ,size,h-lid+.021,d.pipe)
  for(let i=0;i<bays;i++){
    // The lamp strips face the working surface under the lintel.
    const gap=(last-first)/bays
    const u=first+gap*(i+.5)
    block(iron,u,y-.023,sight,gap-.325,.118,.392)
    if(near)block(cold?lamp:strip,u,y-.082,sight,gap-.827,.031,.171)
  }
  const start=-r+1.179
  const end=plenumX-pLength*.5-.461
  const width=end-start
  if(width>1.329) {
    const n=Math.max(2,Math.round(width/(hot?(near?.466:.834):cold?2.781:1.778)))
    const length=width/n
    const place=hot?center:plenumZ
    for(let i=0;i<n;i++){
      const u=start+length*(i+.5)
      if(hot){
        // Perforated awning fins. Each cap is a solid folded return.
        const a=place-breadth*.381,b=place+breadth*.324
        const v=cover+.147
        folded(shop,u-length*.28,u+length*.28,[
          [a,cover-.043,iron],[a+.19,v,d.roof],[b-.19,v,sill],[b,cover-.043,iron]],i%5?lead:d.shell)
      }else if(cold||i%3===1){
        hatch(shop,u,place,cover-.035,length*.882,breadth*.413,cold?chalk:pressed,.161)
      }else block(shop.pane,u,cover-.015,place,length-.066,.116,breadth*.427)
    }
  }
  coverServices(d,r,z,depth,cover,plenumX+pLength*.5+.477)
  // Free queue in front of the servery. Rows of smaller tables are
  // anchored independently of the canopy and the discharge aisle.
  const front=Math.min(.414*D,9.172)
  const startZ=Math.max(deep+2.16,Math.min(front-.751,edge+1.132))
  const seats=Math.max(1,Math.floor((front-startZ)/2.824)+1)
  const places=Math.max(2,Math.floor((r*2-1.143)/3.643))
  const pitch=(2*r-1.336)/places
  for(let row=0;row<seats;row++){
    const station=startZ+2.824*row
    const both=station<front-1.132
    if(station>front-.71)break
    for(let k=0;k<places;k++){
      if(row%2&&k===0||!row&&places>3&&k===places-1)continue
      mess(d,pitch*(k-(places-1)*.5),station,Math.min(2.64,pitch-.891),both)
    }
  }
  guard(d,[-r+.257,front],[r-.257,front])
  if(front-edge>2.178)guard(d,[first,edge+.532],[first,front-.306])
}
// Repair plates on the removable side of the duct. The two insulated
// runs share a service trunk only on the ice roofs. In the desert the
// cableway runs behind the dust screens, beneath the cap of the canopy.
function coverServices(d:Rig,r:number,z:number,D:number,y:number,begin:number) {
  const {near,cold,hot,shop,block,casework}=d
  const right=r-.816
  const extent=right-begin
  if(extent>1.143){
    const center=(right+begin)*.5
    const loc=z+D*.397
    const w=D*(cold?.321:.318)
    casework(boot,center,loc,extent,w,y-.029,y+.074,.254,.034)
    const n=Math.max(2,Math.min(8,Math.round(extent/(cold?1.674:1.146))))
    const pitch=(extent-.299)/n
    for(let i=0;i<n;i++){
      const x=begin+.1495+pitch*(i+.5)
      const roof=i===0?d.shell:i===1?d.roof:cold?lead:pressed
      const len=pitch-.066
      casework(roof,x,loc,len,w-.153,y+.055,y+.131,.128,.026)
      if(near){
        if(hot||i===0) {
          const blades=hot?8:5
          block(grille,x,y+.128,loc,len*.744,.028,w*.658)
          for(let j=0;j<blades;j++){
            const v=loc+(j-(blades-1)*.5)*w*.59/blades
            block(j?lead:sill,x,y+.154,v,len*.769,.037,.059)
          }
        }else{
          block(iron,x,y+.136,loc+.149*w,.177*len,.056,.162*w)
          for(const s of pair)block(d.roof,x,y+.131,loc-.308*w+s*.071,len*.74,.048,.032)
        }
      }
    }
  }
  const first=-r+1.029
  const last=r-1.144
  const span=last-first
  const layer=hot?.129:cold?.748:.727
  const front=z+D*layer
  const sign=hot?-1:1
  const leg=Math.min(.149*D,hot?.344:.786)
  // Badlands uses its shallow cable edge for both drops. Maintain
  // equal-length setbacks on each 45 degree return near the plug.
  const line:[number,number][]=[
    [first,front-sign*leg*.177],[first+leg*.51,front+leg*.333*sign],
    [first+span*.355,front+leg*.333*sign],[first+span*.355+leg*.316,front+leg*.649*sign],
    [first+span*.815,front+leg*.649*sign],[first+span*.815+leg*.391,front+leg*.258*sign],
    [last,front+leg*.258*sign],
  ]
  const body=hot?y-.098:y-.038
  const size=hot?.136:.283
  tray(shop,grille,body,line,size,.112)
  if(near)tray(shop,cold?d.pipe:d.roof,body+.112,line,size*.56,.063)
  for(const [u,v]of [line[0],line[line.length-1]]){
    casework(d.roof,u,v,.643,.558,body-.064,body+.181,.144,.051)
    block(iron,u,body+.178,v,.266,.021,.119)
  }
  if(!near)return
  if(!hot){
    const count=Math.max(2,Math.ceil(span/1.371))
    for(let j=0;j<count;j++){
      const x=first+span*(j+.5)/count
      const frac=(x-first)/span
      const dz=frac<.355?.333:frac<.815?.649:.258
      const v=front+dz*leg
      block(j%4?zincCoat:d.pipe,x,y+.086,v,.091,.189,size*1.23)
    }
  }
  // Folded fastening strip on the closed edge, clear of the eaves.
  const coverZ=z+.176*D
  if(cold)for(const v of [coverZ,coverZ+.081])block(sill,0,y+.019,v,
    2*r-2.283,.071,.038)
}
