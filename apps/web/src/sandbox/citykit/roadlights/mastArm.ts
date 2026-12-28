import { type V, X, Y } from '../../vessel/geometry'
import { type Mast, dark, edge, mill, salt, steel } from './mastShop'

// All lateral connections start on the centre gearbox. No part of
// the removable working beam descends into the low traffic aperture.
export function crosshead(a:Mast){
  const {t,p,h,near,lod,dry,ice,band}=a
  t.box(p.frame,[0,h-1.281,0],[2.328,2.318,1.986],lod?.186:0)
  t.box(dry?p.flank:ice?salt:steel,[0,h-.212,0],[2.482,.393,2.306],lod?.117:0)
  for(const s of [-1,1]){
    if(ice)shield(a,s)
    else if(dry)truss(a,s)
    else cradle(a,s)
    if(!lod)continue
    const x=s*1.174
    t.box(mill,[x,h-1.243,0],[.153,1.721,1.622],.061)
    t.box(p.rib,[s*1.252,h-1.196,0],[.059,1.432,1.387],.026)
    t.box(band,[s*1.279,h-1.449,0],[.053,.318,1.145],.011)
    if(!near)continue
    for(const y of [.722,1.791])for(const z of [-.499,.499])
      t.pipe(edge,[s*1.25,h-y,z],[s*1.326,h-y,z],.056,6)
    for(let j=0;j<3;j++)t.box(dark,[s*1.277,h-.848-.126*j,0],[.044,.061,.687])
  }
}

// Rain belt. A pair of long C-sections drains to the outside ends.
// The high tension strap is jointed to the trailing beam on each side.
function cradle(a:Mast,s:number){
  const {p,t,boom,h,near,lod}=a
  if(!lod){
    boom(p.flank,s,0,1.075,.597,11.512,1.461,.54,.081)
    boom(p.frame,s,0,.49,.648,8.651,.775,.239,.034)
  }else{
    for(const q of [-1,1]){
      const x=q*.521
      boom(p.flank,s,x,1.083,.584,11.49,.294,.543,.043)
      boom(p.frame,s,x,1.304,.791,11.537,.398,.152,.037)
      boom(steel,s,x,.832,.754,11.536,.386,.138,.032)
      boom(p.trim,s,x,.372,.83,8.306,.134,.148,.028)
      t.beam(steel,[x,h-.372,s*8.248],[x,h-.852,s*8.728],.135,.126,near?.022:0)
      t.beam(p.rib,[x,h-.861,s*1.419],[x,h-1.924,s*.356],.35,.297,near?.054:0)
    }
    for(const z of [2.664,6.144,8.171]){
      t.box(p.frame,[0,h-.63,z*s],[1.294,.606,.252],.038)
    }
  }
  t.box(p.frame,[0,h-1.039,s*11.392],[1.546,.708,.526],lod?.093:0)
  t.box(p.trim,[0,h-1.081,s*11.616],[1.117,.381,.205],lod?.067:0)
  if(!near)return
  for(const z of [1.328,4.178,7.896,10.684]){
    t.box(mill,[0,h-1.071,z*s],[1.488,.683,.168],.035)
    for(const q of [-1,1])t.pipe(edge,[q*.726,h-1.03,z*s],[q*.796,h-1.03,z*s],.061,6)
  }
  t.pipe(dark,[0,h-1.322,s*.87],[0,h-1.322,s*11.33],.104,12)
}

// Ice belt. The thermally isolated roof sheds to a central gutter.
// The thickened outer plough is a solid wind shield for the last lamp.
function shield(a:Mast,s:number){
  const {t,p,h,near,lod,boom}=a
  boom(p.frame,s,0,1.088,.473,11.413,1.211,.667,.115)
  if(!lod){
    boom(p.rib,s,0,.635,.556,11.575,2.356,.517,.092)
  }else{
    const axis:V=[0,0,s]
    t.loft(salt,[
      [.628,.274,1.245,.091],[10.761,.274,1.245,.091],
      [11.265,.274,.741,.088],[11.561,.274,.741,.088],
    ],[0,h-.611,0],[axis,Y,X])
    for(const q of [-1,1]){
      const x=q*.669
      boom(p.trim,s,x,.903,.796,11.194,.243,.184,.036)
      boom(dark,s,x*.8,.371,.807,10.659,.109,.144,.026)
      if(near)for(let i=0;i<4;i++){
        const z=s*(1.893+i*2.416)
        t.box(steel,[q*1.191,h-.645,z],[.278,.44,.238],.036)
        t.box(p.frame,[q*1.315,h-.623,z],[.075,.353,.176],.031)
      }
    }
  }
  t.box(p.frame,[0,h-1.178,s*11.384],[1.747,1.793,.441],lod?.131:0)
  t.box(p.trim,[0,h-1.549,s*11.605],[1.684,.375,.156],lod?.044:0)
}

// Copper belt. Dust passes through the alternating open Warren web.
// The two bars take opposite faces of the chord, with a shared shoe.
function truss(a:Mast,s:number){
  const {t,p,h,lod,near,boom}=a
  boom(p.rib,s,0,1.268,.614,11.571,1.039,.313,.069)
  boom(p.flank,s,0,.353,.717,11.567,.674,.309,.042)
  for(let i=0;i<11;i++){
    if(!lod&&i%2)continue
    const z=.963+i*.941,v=i%2===0?1:-1,x=v*.226
    t.beam(i%2?p.rib:p.flank,[x,h-.81-v*.4705,z*s],
      [x,h-.81+v*.4705,(z+.941)*s],.154,.172,near?.024:0)
  }
  t.box(p.flank,[0,h-.89,11.446*s],[1.186,1.514,.441],lod?.093:0)
  if(!lod)return
  for(let i=1;i<11;i+=2){
    const z=(.963+i*.941)*s
    t.box(mill,[0,h-.34,z],[.817,.381,.317],.048)
    if(near)for(const q of [-1,1])t.pipe(steel,[q*.382,h-.339,z],[q*.456,h-.339,z],.086,8)
  }
}
