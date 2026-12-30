import { metal } from '../../port/metalwork'
import type { Site } from '../../urban/fronts/site'
import { type Coating, X, Y, Z } from '../../vessel/geometry'
import { arcadeSeat } from './supports'
import { flex } from './skylineRig'
import { bench, brass, hands, iron, nickel, seal, steel } from './supportsKit'

const garnet=metal.enamel(0x74212b),oxide=metal.enamel(0x9c3924),peacock=metal.enamel(0x1b555a)
const lead=metal.carbon(0x29252a),night=metal.enamel(0x221d28),braid=metal.cord(0x261f22)
const ruby=metal.optic(0xe5385a),cadmium=metal.optic(0xe74b29),aqua=metal.optic(0x44bbd7)
const ivory=metal.optic(0xe8b883),amber=metal.optic(0xda803d),opal=metal.optic(0xb7d6bd)
const strait=metal.optic(0x267999),malt=metal.optic(0xb18c60)
const code=[.015,.029,.016,.043,.014,.027,.046,.015,.021,.012,.031,.017]
type Point=[u:number,v:number]

// The theatre's ticket hangs from the last crossbeam over the aisle.
// A short brace back to the upright takes lateral load. Keep both the
// proprietor's lettering and the illustrated print across the aisle clear.
export function ticketBlade(b:Site){
  if(b.id!==4||!b.mid)return
  const {ice,dry,fine}=b
  const seat=arcadeSeat(b,-1,false),z=b.v-.766,y=4.824
  const {at,t,box}=bench(b.t,ice?'ice':dry?'badlands':'alpine','ticket lantern',seat.x,z,fine)
  const rim=ice?peacock:dry?oxide:garnet
  const glass=ice?aqua:dry?cadmium:ruby,light=ice?opal:dry?ivory:amber

  // The canopy flange overlaps the crossbeam. Both stems carry the
  // head channel independently, with a service loop on its inboard side.
  box(iron,0,6.837,-.017,.381,.167,.861)
  for(const k of hands){
    const u=k*.284
    box(steel,0,6.302,u,.112,1.063,.126)
    box(iron,0,5.874,u,.202,.159,.178)
    if(fine){
      box(rim,0,6.712,u,.191,.121,.254)
      t.pipe(nickel,at(-.121,5.892,u),at(.121,5.892,u),.037,6)
    }
  }
  box(lead,0,y+.942,0,.295,.127,.797)
  box(steel,0,y-.947,0,.258,.081,.734)
  // The short tail lands on two separate webs at Copper. At Frost the
  // weather jacket sits proud of the post and takes a shallower shoe.
  const toe=seat.z-z+(ice?.543:.39),brace=4.139
  box(iron,0,brace,toe+.028,.654,.196,.09)
  box(steel,0,brace,(toe-.485)*.5,.147,.122,-toe-.44)
  if(fine){
    for(const k of hands)t.pipe(brass,at(k*.222,brace,toe+.063),at(k*.222,brace,toe+.103),.037,6)
    box(iron,.091,6.738,-.238,.255,.182,.262)
    box(seal,.133,5.81,.054,.136,.147,.121)
    flex({t,fine},at(.18,6.674,-.238),at(.166,5.861,.054),.197,.024,braid)
    box(rim,.11,6.273,-.178,.193,.089,.251)
  }

  // The notch cuts the whole folded case, including the narrow end
  // faces. The separate thin backing catches the cut edges of the glass.
  const section:Point[]=[
    [-.941,.393],[-.819,.521],[-.53,.521],[-.477,.428],[-.41,.39],
    [-.338,.39],[-.27,.428],[-.218,.521],[.801,.521],[.94,.385],
  ]
  t.loft(rim,section.map(([v,w])=>[v,w,.113,fine?.021:0]),at(0,y,0),[Y,Z,X])
  const edge:Point[]=[
    [-.831,.348],[-.752,.429],[-.582,.429],[-.529,.345],[-.436,.301],
    [-.314,.301],[-.221,.345],[-.17,.429],[.739,.429],[.831,.341],
  ]
  const half=.119
  t.loft(night,edge.map(([v,w])=>[v,w+.022,half,0]),at(0,y,0),[Y,Z,X])

  for(const s of hands){
    const point=([u,v]:Point,d:number)=>at(s*d,y+v,-s*u)
    // Only the exposed cap of a pane is optical. The blackened returns
    // reach into the substrate and leave a real shadow in every joint.
    function pane(m:Coating,points:Point[],open=false){
      const area=points.reduce((r,[u,v],i)=>{
        const [a,c]=points[(i+1)%points.length]
        return r+u*c-v*a
      },0)
      const turn=Math.sign(area)
      const cap=points.map(p=>point(p,.138)),rear=points.map(p=>point(p,.109))
      t.face(cap,m,[s,0,0])
      for(let i=0;i<points.length;i++){
        if(open&&i%2)continue
        const j=(i+1)%points.length,a=points[i],c=points[j]
        t.face([rear[i],rear[j],cap[j],cap[i]],lead,[0,turn*(a[0]-c[0]),s*turn*(a[1]-c[1])])
      }
    }
    // A continuous perimeter follows the stub and its two punched
    // shoulders. Each glass run shares the mitre at its neighbour.
    for(const k of hands){
      for(let i=1;i<edge.length;i++){
        const [a,w]=edge[i-1],[c,v]=edge[i]
        pane(glass,[[k*w,a],[k*v,c],[k*(v-.041),c],[k*(w-.041),a]],true)
      }
      const [v,w]=edge[k===1?edge.length-1:0]
      pane(glass,[[-w,v],[w,v],[w,v+.036*k],[-w,v+.036*k]])
    }

    // Fanlights over the stage. A curved proscenium at Coda, the
    // folded roof of Opera and the faceted crown of Elsi all share
    // the ticket silhouette, each with its own spacing and colours.
    const rays=dry?6:ice?8:7
    function ray(i:number,r:number):Point{
      const f=2*i/rays-1,a=f*Math.PI*.5
      const u=dry?f:Math.sin(a)
      const crown=dry?1-.729*Math.abs(f):Math.cos(a)*(ice?.91+.09*Math.cos(4*a):1)
      return [.337*r*u,.152+.519*r*crown]
    }
    for(let i=0;i<rays;i++){
      const a=i+.044,c=i+.956
      const m=ice?(i%2?strait:malt):(i%2?glass:light)
      pane(m,[ray(a,.289),ray(a,1),ray(c,1),ray(c,.289)])
    }
    for(const k of hands){
      const h=dry?.271:.134
      pane(light,[[k*.316,h],[k*.263,h-.02],[k*.222,-.091],[k*.305,-.116]])
      if(fine)pane(rim,[[k*.224,h-.038],[k*.139,h-.06],[k*.182,-.08],[k*.207,-.096]])
    }
    pane(light,[[-.142,-.097],[.142,-.097],[.127,-.05],[-.127,-.05]])
    // Perforated tear line and the stamped validation bars on the stub.
    for(let i=-2;i<=2;i++){
      const u=i*.096
      pane(i===0?light:brass,[[u-.029,-.389],[u+.029,-.389],[u+.029,-.357],[u-.029,-.357]])
    }
    // Vary the module widths. Longer guard bars at the start, centre
    // and end leave enough room for the narrow slots to stay distinct.
    let u=-.242
    for(let i=0;i<code.length;i++){
      const width=code[i],guard=i===0||i===5||i===6||i===code.length-1
      const v=guard?-.726:-.689
      pane(guard?glass:ice?strait:malt,
        [[u,v],[u,-.552],[u+width,-.552],[u+width,v]])
      u+=width+.018
    }
  }
}
