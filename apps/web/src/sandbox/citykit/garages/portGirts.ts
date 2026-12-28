import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { V, Coating } from '../../vessel/geometry'

const zinc=metal.satin(0x89928e),tie=metal.carbon(0x343d42),seal=metal.elastic(0x222628)
const ox=metal.grit(0x6e4c39),red=metal.enamel(0x98492d),stone=metal.grit(0x888782)
const light=metal.satin(0xb0b2a9),umber=metal.grit(0x605445)
export const girders=[-11.7,-3.9,3.9,11.7]

/** The lower flange carries across the two A1 box girders. Bearings
 * engage their undersides at Z±7.53 in the road frame. A separate
 * transverse tie bears on the existing gallery beam at road X52.60,
 * keeping all four transfers independent of the first hillside pier. */
export function portGirts(g:Works,theme:PortTheme,lod:number){
  const ice=theme==='ice',dry=theme==='badlands',fine=lod===2,mid=lod>0
  const t=g.g
  const skin=ice?metal.enamel(0x8c9899):dry?ox:stone
  const web=dry?metal.grit(0x514438):ice?metal.satin(0x56676d):metal.grit(0x565c59)
  const edge=dry?red:ice?light:zinc
  const box=(m:Coating,x:number,y:number,z:number,a:number,h:number,b:number,r=0)=>
    t.box(m,[x,y,z],[a,h,b],mid?r:0)
  // Four faces only. The roadway owns the plumb cut adjoining its
  // cheek and the inset wearing course owns every triangle at Y=0.
  const rear=-18.5,nose=10.364,sill=-1.387
  t.face([[-16,sill,rear],[16,sill,rear],[16,sill,nose],[-16,sill,nose]],web,[0,-1,0])
  t.face([[-16,0,rear],[16,0,rear],[16,sill,rear],[-16,sill,rear]],skin,[0,0,-1])
  for(const s of [-1,1]){
    const u=s*16
    t.face([[u,0,rear],[u,0,nose],[u,sill,nose],[u,sill,rear]],skin,[s,0,0])
    box(tie,s*15.574,-1.448,-4.146,.742,.431,28.408,.072)
    if(mid){
      box(edge,s*15.816,-1.501,-4.144,.335,.171,28.201,.043)
      for(let i=0;i<8;i++){
        const a=-16.424+i*3.521
        box(web,s*15.862,-.928,a,.257,.633,.226,.051)
        t.beam(zinc,[s*15.526,-1.531,a],[s*12.514,-2.193,a],.319,.224,.034)
      }
    }
  }
  // Cantilever tie, spherical bearing packs and webs to the rear face.
  box(web,-7.759,-5.933,-6.837,46.842,2.853,1.774,.259)
  box(edge,-7.911,-4.559,-6.84,46.374,.475,2.433,.077)
  box(tie,-7.821,-7.302,-6.84,46.521,.539,2.491,.084)
  for(const z of [-16.971,-.133,8.935]){
    box(web,0,-1.865,z,31.401,1.079,1.103,.144)
    box(edge,0,-2.372,z,31.493,.243,1.261,.052)
  }
  if(mid){
    for(const x of [-28.654,-24.016,-19.363,-15.498,-7.316,.831,8.345,14.286]){
      box(skin,x,-5.934,-6.838,.291,2.599,2.216,.094)
      if(fine)for(const y of [-5.156,-6.829])
        t.pipe(zinc,[x,y,-8.059],[x,y,-7.829],.084,7)
    }
    // Service return under the exposed edge, including the welded
    // hangers. Terminate on both crossbeams, clear of the road crown.
    for(const u of [-14.913,14.913]){
      t.pipe(ice?zinc:tie,[u,-2.167,-17.018],[u,-2.167,9.176],ice?.24:.168,fine?14:8)
      for(const z of [-15.3,-7.582,3.695,8.156]){
        box(edge,u,-1.832,z,.227,1.072,.218,.037)
        t.pipe(skin,[u,-2.167,z-.103],[u,-2.167,z+.153],ice?.29:.22,8)
      }
    }
  }
  for(const x of girders){
    const end=(z:number,y:number):V=>[x,y,z]
    // A replaceable key takes the underside of the gallery tie down
    // to the girder cap. Its lower lip sandwiches the continuous plate.
    box(skin,x,-7.777,-6.837,1.822,.791,1.917,.087)
    if(mid){
      box(tie,x,-7.737,-6.833,2.159,.279,2.051,.053)
      if(fine)for(const s of [-1,1])for(const k of [-1,1])
        t.pipe(zinc,[x+s*1.012,-7.727,-6.838+k*.754],
          [x+s*1.166,-7.727,-6.838+k*.754],.076,7)
    }
    // Flat elastomer pads seat against the two 7.584 m soffits. No
    // wedges are required, since the first approach is held level.
    for(const z of [18.474,33.503]){
      box(seal,x,-7.677,z,2.32,.329,1.902,.044)
      box(edge,x,-7.943,z,2.588,.378,2.091,.048)
      if(fine)for(const s of [-1,1])for(const k of [-1,1])
        t.pipe(tie,[x+s*1.094,-8.182,z+k*.749],[x+s*1.094,-7.679,z+k*.749],.098,7)
    }
    // A continuous tension flange below the roadway takes the load
    // back across the median. The outer end is supported on a knee.
    box(web,x,-8.341,10.812,1.683,.669,47.334,.106)
    box(edge,x,-8.133,10.789,2.271,.383,47.261,.062)
    box(web,x,-1.838,-3.715,1.39,1.211,27.709,.124)
    box(edge,x,-2.317,-3.736,2.171,.462,27.812,.057)
    t.beam(tie,end(-16.989,-2.227),end(-12.228,-8.339),.943,1.638,mid?.134:0)
    t.beam(web,end(-12.336,-8.451),end(8.313,-12.715),.889,1.251,mid?.128:0)
    t.beam(web,end(8.287,-12.764),end(33.984,-8.31),.757,1.338,mid?.103:0)
    if(dry){
      // Open lattice girders, with field-bolted gussets at each
      // transfer node instead of a repeating painted stripe.
      for(let j=0;j<4;j++){
        const q=-12.347+j*5.553,r=q+5.553
        const a=end(q,-8.333),b=end(q+2.764,-2.237),c=end(r,-8.333)
        t.beam(ox,a,b,.632,1.054,mid?.084:0)
        t.beam(umber,b,c,.599,.994,mid?.071:0)
        if(mid)box(red,x,-7.927,q,1.367,1.391,1.537,.133)
      }
    }else if(ice){
      box(skin,x,-5.272,-1.275,1.351,5.977,21.825,.331)
      if(mid)for(const s of [-1,1]){
        const p=x+s*.704
        box(web,p,-5.517,.611,.25,1.478,17.381,.104)
        box(zinc,p+s*.111,-4.776,.608,.169,.219,17.436,.044)
        for(const z of [-8.568,1.019,9.119])
          box(edge,p+s*.068,-5.253,z,.197,5.441,.413,.062)
      }
    }else{
      for(const z of [-11.038,1.141,8.561])
        box(skin,x,-5.281,z,1.247,5.987,2.134,.284)
      t.beam(stone,end(-8.162,-2.366),end(-11.036,-8.083),1.191,1.152,mid?.117:0)
      t.beam(stone,end(5.192,-2.339),end(8.593,-8.143),1.386,1.199,mid?.133:0)
      if(mid)for(const s of [-1,1]){
        t.pipe(zinc,[x+s*.689,-2.283,6.731],[x+s*.689,-8.211,-10.954],.081,fine?12:7)
        for(const z of [-11.038,8.561])box(tie,x+s*.587,-6.841,z,.241,.822,1.613,.082)
      }
    }
    for(const z of [-6.617,1.194,8.314,17.92,26.114]){
      const y=z<8.314?-8.45-(z+12.336)*.206:-12.74+(z-8.314)*.172
      box(dry?ox:web,x,(y-8.26)*.5,z,1.012,-8.02-y,.931,.164)
      if(mid)box(edge,x,y+.116,z,1.522,.708,1.249,.126)
      if(fine)for(const s of [-1,1]){
        const p=x+s*.733
        t.pipe(zinc,[p,y+.194,z],[p+.138*s,y+.194,z],.104,7)
      }
    }
    if(mid){
      box(tie,x,-3.113,-16.902,1.781,1.489,1.518,.213)
      for(const s of [-1,1])
        box(edge,x+s*.883,-3.18,-16.893,.184,.621,1.441,.055)
      if(fine)for(const u of [-.475,.485])
        t.pipe(zinc,[x+u,-3.191,-17.539],[x+u,-3.191,-17.796],.125,8)
    }
  }
  if(mid){
    for(const x of [-7.8,0,7.8]){
      t.beam(tie,[x-3.87,-8.501,1.901],[x+3.87,-11.847,7.934],.323,.503,.042)
      t.beam(tie,[x-3.87,-11.847,7.934],[x+3.87,-8.501,14.342],.323,.503,.042)
    }
  }
}
