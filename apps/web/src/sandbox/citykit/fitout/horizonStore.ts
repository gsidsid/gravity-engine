import type { Site } from '../../urban/valley/frame'
import { type V, X, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { horizonEdge, type Edge, traverse, airGap, clamp, lead, joint } from './horizonEdge'

const wrap=metal.grit(0x9c9c8f)
const stain=metal.grit(0x524f46)
const oxide=metal.enamel(0x94583a)

// The paired pressure returns over the receiver roof. Keep the centre
// pane, including its interior survey, entirely clear between the hoods.
function scoop(e:Edge,x:number,width:number,sill:number,top:number) {
  const {box,blade,frost,edge,fine,cover}=e
  const w=width*.5, y=(top+sill)*.5, h=top-sill
  const out=frost?2.227:1.916
  for(const side of [-1,1]){
    const cheek=x+side*(w+.037)
    box(airGap,cheek,y,.462,.347,h+.657,1.029)
    box(cover,cheek,y+.054,.989,.283,h+.613,1.338)
    if(!fine)continue
    box(edge,cheek,y+.061,1.684,.157,h+.524,.13)
    for(const yy of [sill+.369,top-.583]) {
      box(lead,cheek,yy,1.661,.41,.262,.323)
      box(clamp,cheek,yy,1.857,.179,.109,.127)
    }
  }
  const lip=top+.347
  blade(x-w-.317,x+w+.297,lip,.159,out,edge,.179)
  box(airGap,x,sill-.256,.702,width+.484,.49,1.615)
  box(cover,x,sill-.142,1.561,width+.577,.181,.246)
  const amount=fine?5:3
  for(let i=0;i<amount;i++){
    const a=sill+.376+(h-.627)*i/(amount-1)
    blade(x-w+.064,x+w-.074,a,.471,1.48,i===amount-1?edge:lead,.269)
  }
  if(!fine)return
  for(const a of [x-w*.526,x+w*.478]){
    e.strut(lead,[a,lip-.097,out-.254],[a,lip+.798,.092],.119,.142)
    box(cover,a,lip+.789,.112,.384,.443,.418,.045)
    box(airGap,a,y,1.424,.131,h+.17,.225)
  }
}

// The insulated supply and return cross the facade above the transfer
// roof. Split sleeves, slip couplings and individual saddle ears let
// the tubes expand through the difference between the two cold stores.
function manifold(e:Edge) {
  const {box,g,at,fine,edge,cover,paint}=e
  const pipe=(a:V,b:V,r:number,m=lead)=>g.g.pipe(m,at(...a),at(...b),r,fine?12:7)
  for(const [x,y,z,r] of [[38.082,62.13,.967,.433],[39.282,61.231,1.067,.272]]) {
    const end=64.087
    pipe([x,y,z],[end,y,z],r,r>.3?wrap:lead)
    box(cover,x,y,z,.841,.916,.987,.108)
    box(paint,end,y,z,.787,.877,.922,.093)
    pipe([end,y,z],[end,y,-.122],r*.898)
    pipe([x,y,z],[x,57.117,z],r)
    box(airGap,x,57.235,z*.5,.973,.726,z+.782)
    if(!fine)continue
    for(const u of [40.981,45.104,50.416,56.477,61.813]){
      pipe([u-.16,y,z],[u+.142,y,z],r+.082,paint)
      pipe([u-.095,y,z],[u+.059,y,z],r+.11,edge)
    }
    for(const h of [58.187,60.45])pipe([x,h-.11,z],[x,h+.092,z],r+.067,edge)
  }
  for(const x of [40.311,49.745,57.131,63.38]){
    box(airGap,x,61.591,.136,.443,3.064,.511)
    box(lead,x,60.746,1.094,.351,.183,1.921)
    box(cover,x,61.663,1.855,.331,2.101,.295)
    box(edge,x,62.629,.938,.377,.174,2.134)
    if(fine){
      box(clamp,x,62.373,2.029,.426,.432,.112)
      box(joint,x,62.359,2.096,.221,.192,.048)
    }
  }
  // A single insulated branch and actuator, accessible from the walk.
  const x=45.94
  box(paint,x,60.079,.293,3.889,2.964,.715,.161)
  box(airGap,x,60.413,.683,2.698,1.684,.289)
  pipe([x,60.38,.719],[x,60.38,1.783],.419,cover)
  pipe([x,60.38,1.434],[x,60.38,1.611],.628,lead)
  pipe([x,60.38,1.702],[x,60.38,1.855],.359,oxide)
  if(fine){
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4,q=x+.527*Math.cos(a),y=60.38+.527*Math.sin(a)
      pipe([q,y,1.568],[q,y,1.707],.073,clamp)
    }
    box(edge,x,60.382,1.899,.429,.131,.147)
    for(const u of [x-1.57,x+1.561])box(oxide,u,59.979,.68,.173,2.016,.186)
  }
}

// Sectional cladding at the return end of the west chamber. Each
// removable bay sheds meltwater down the external channel, outboard
// of the roof inspection walk. This wall has no occupied windows.
function jacket(e:Edge) {
  const {box,blade,cover,alloy,paint,edge,fine}=e
  const y=54.415
  const l=-10.573,r=33.471
  box(airGap,(l+r)*.5,y,.169,r-l,18.212,.629)
  const stations=[l,-4.475,1.63,12.84,23.176,r]
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i],x=(a+b)*.5
    const low=i===3?51.117:48.378
    const high=i<=2?61.628:62.845
    box(i===4?paint:cover,x,(low+high)*.5,.567,b-a-.148,high-low,.41)
    box(alloy,x,low-.229,.621,b-a-.187,.254,.476)
    if(!fine)continue
    box(lead,a+.23,y,.738,.227,17.903,.381)
    for(const h of [low+.47,high-.769]) {
      box(edge,a+.227,h,1.011,.453,.682,.243)
      box(lead,a+.226,h,1.164,.167,.151,.144)
    }
    if(i<3)e.access(x,55.491,.744,b-a-1.573,6.45)
    if(i!==5)continue
    for(const u of [x-2.104,x+1.471])
      box(stain,u,low+.693,.774,.346,1.356,.059)
  }
  // Extraction baffle and weatherproofed electrical cabinet.
  box(airGap,7.376,56.94,.851,8.788,8.986,.45)
  const count=fine?9:5
  for(let i=0;i<count;i++)blade(3.263,11.473,53.034+i*7.778/(count-1),.871,2.131,alloy,.328)
  e.access(18.541,55.698,.728,6.163,5.383,alloy)
  box(airGap,18.558,59.021,.811,6.902,.349,1.929)
  traverse(e,-8.138,23.225,51.621,.035,3.132)
  box(lead,11.248,65.968,.374,46.577,.744,1.341)
  blade(l-.331,10.926,66.298,.077,2.123,edge,.212)
  blade(11.051,r+.46,66.298,.186,1.747,alloy,.083)
}

// The control gallery stands inside the roof of the smaller receiver.
// The exposed pressure walk rests on the shell, clear of the skylights.
export function horizonStore(b:Site) {
  const theme=b.ice?'ice':b.dry?'badlands':'alpine', lod=b.fine?2:1
  const east=horizonEdge(b.g,theme,lod,[0,0,16],Z)
  const west=horizonEdge(b.g,theme,lod,[-31.32,0,0],X)
  jacket(west)
  for(const x of [41.748333,66.781667])scoop(east,x,10.821,66.213,70.096)
  manifold(east)
  traverse(east,35.804,52.258,58.064,-.147,3.739)
  const {box,edge,cover,blade,fine}=east
  box(airGap,54.206,64.926,.317,38.421,.786,.92)
  blade(35.086,48.013,65.087,.227,2.431,cover,.22)
  blade(48.161,72.948,65.087,.232,1.819,edge,.153)
  const lower=horizonEdge(b.g,theme,lod,[0,0,39.91],Z)
  for(const x of [50.123,66.532])scoop(lower,x,6.347,48.651,54.001)
  lower.box(airGap,57.541,56.242,.411,26.749,.876,1.127)
  lower.blade(44.664,70.122,56.468,.292,1.988,edge)
  // Zinc clips and cap on the level transition.
  for(let i=0;i<7;i++){
    const x=45.084+i*3.866
    lower.box(lead,x,56.745,.421,.264,1.519,.396)
    if(fine)lower.box(cover,x,56.782,.689,.481,.314,.286)
  }
  lower.box(edge,56.686,57.479,.436,23.503,.154,.404)
}
