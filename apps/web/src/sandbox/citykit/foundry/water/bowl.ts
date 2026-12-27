import { type V, type Axes, type Shell, type Coating, X, Y, Z, add, mul } from '../../../vessel/geometry'
import { formedTube, metal } from '../../../port/metalwork'
import { alloy, carbon, front, seal, shade, sides, skin, socketHead, steel, tau } from '../form.ts'

export const porcelain = metal.ceramic(0xb2aea2)
export const pewter = metal.satin(0x78817f)
export const brass = metal.turned(0x8a755a)
export const enamel = metal.enamel(0x394b4c)
export const axis: Axes = [Y,Z,X]
export const spool = metal.enamel(0x364d4a)

// Slipped ceramic and spun stainless sinks both fit the same drain body.
// Radial cut numbers are fractions of the outside radius. The waste is
// actually open; neither the cage nor the washboard hides a solid disc.
export function basin(g:Shell,fine:boolean,c:V,r:number) {
  const n=fine?72:16
  const stock=porcelain
  const rim=brass
  const curve=[
    [.054,.249],[.029,.379],[.024,.469],[.029,.517],[.084,.604],[.162,.776],
    [.236,.892],[.328,.963],[.388,.987],[.433,.999],[.478,1],[.505,.991],[.519,.976],
    [.524,.956],[.522,.937],[.51,.918],[.498,.911],[.461,.9],[.415,.884],
    [.365,.851],[.322,.808],[.264,.71],[.221,.559],[.196,.322],[.187,.269],
    [.18,.249],[.159,.231],[.098,.223],[.06,.228],[.054,.249],
  ]
  const design=fine?curve:curve.filter((_,i)=>[0,2,5,7,10,12,15,18,21,23,25,27,29].includes(i))
  const rows=design.map(([y,rad])=>Array.from({length:n},(_,j):V=>{
    const u=tau*j/n,veer=1+.011*Math.cos(u)
    return [c[0]+r*rad*Math.sin(u),c[1]+r*y,c[2]+r*rad*(veer*Math.cos(u)-.011)]
  }))
  // Start on the underside and roll over the exposed rim into the drain.
  skin(g,rows,(i,j)=>{
    const [h,d]=design[i],angle=tau*j/n
    const line=i>12?.144*Math.max(0,Math.cos(15*angle+.63*h))**4*(1-h):0
    const stain=.21*Math.exp(-91*(d-.25)**2)*(.7+.3*Math.sin(13.16*angle))
    return shade(stock,.965+.036*h+.024*Math.sin(31*angle+i*.41)-line-stain)
  },true)
  const arc=(m:Coating,p:[number,number][])=>g.turn(m,c,p.map(([h,radius])=>[r*h,r*radius]),n,axis)
  arc(rim,[[.391,.98],[.415,1.005],[.429,1.006],[.434,.995]])
  arc(carbon,[[.335,.951],[.34,.973],[.366,.985],[.373,.96]])
  arc(pewter,[[.058,.25],[.051,.212],[.13,.176],[.201,.21],[.206,.24],[.197,.274],[.177,.272]])
  // Dished grate with a bolted hub and actual radial water slots.
  const origin:V=add(c,[0,.155*r,0])
  g.band(seal,c,.004*r,.045*r,.354*r,.196*r,.01*r,n,axis)
  g.band(steel,c,.03*r,.185*r,.062*r,0,.006*r,fine?20:8,axis)
  for(let j=0;j<(fine?22:10);j++){
    const a=tau*j/(fine?22:10)
    const d:V=[Math.sin(a),0,Math.cos(a)]
    const at=(l:number,h:number)=>add(add(origin,mul(d,l*r)),[0,h*r,0])
    g.beam(j%3?steel:pewter,at(.037,.017),at(.199,.029),r*.017,r*(fine?.017:.026))
  }
  // Paired sections of rounded crossbar roll into the back bracket.
  // Their gap takes a bottle without letting a small container tip.
  if(r>.25){
    for(const s of sides){
      const x=c[0]+s*.057
      formedTube(g,steel,[[x,c[1]+.089,c[2]-.228],[x,c[1]+.126,c[2]-.228],
        [x,c[1]+.126,c[2]+.153],[x,c[1]+.07,c[2]+.153]],.007,.022,fine?10:6)
    }
    for(let j=0;j<5;j++){
      const z=c[2]+.107-.064*j
      g.pipe(alloy,[c[0]-.057,c[1]+.128,z],[c[0]+.057,c[1]+.128,z],.005,fine?10:6)
    }
  }
  if(!fine)return
  socketHead(g,add(c,[0,r*.185,0]),Y,.037*r,alloy)
  arc(alloy,[[.151,.063],[.184,.064],[.187,.056],[.181,.055]])
  arc(steel,[[.163,.139],[.189,.137],[.189,.124],[.167,.124],[.163,.139]])

}

// A compression union has three visually different cutting operations.
// The flats clear the rolled collars; the ferrule disappears into a hose.
export function union(g:Shell, at:V, a:Axes,r:number,fine:boolean){
  const n=fine?22:8
  const run=(m:Coating,pts:[number,number][],k=n,flat=false)=>
    g.turn(m,at,pts.map(([x,y])=>[x*r,y*r]),k,a,0,tau,flat)
  run(seal,[[-1.25,.91],[-1.25,1.18],[1.09,1.18],[1.09,.91]])
  run(brass,[[-.77,1.03],[-.68,1.43],[-.54,1.57],[.51,1.57],[.61,1.48],[.75,1.08]],6,true)
  if(!fine)return
  for(const s of sides){
    const x=s*.899
    run(alloy,[[x-.104,1.16],[x-.08,1.278],[x+.081,1.278],[x+.105,1.13]])
  }
}

/** A threaded, serviceable aerator with an open screen and a distinct
 * metal mounting lip. The mesh sits behind the rim even at street LOD. */
export function aerator(g:Shell,c:V,d:number,fine:boolean){
  const n=fine?40:12
  const collar=(m:Coating,profile:[number,number][])=>g.turn(m,c,profile.map(([y,r])=>[y*d,r*d]),n,axis)
  collar(steel,[[.36,0],[.36,.61],[.12,.71],[0,.74],[0,.857],[.09,.943],[1.11,.943],[1.2,.786],[1.2,.52]])
  collar(seal,[[.82,.903],[.84,.976],[.966,.976],[.982,.913]])
  collar(brass,[[.021,.809],[.021,.9],[.067,.963],[.107,.946],[.107,.924]])
  if(!fine){
    g.pipe(alloy,add(c,[-d*.7,d*.236,0]),add(c,[d*.7,d*.236,0]),d*.032,5)
    return
  }
  for(let j=0;j<36;j++){
    const a=tau*j/36,x=c[0]+.94*d*Math.sin(a),z=c[2]+.94*d*Math.cos(a)
    g.pipe(pewter,[x,c[1]+.214*d,z],[x,c[1]+.74*d,z],.035*d,5)
  }
  for(let j=-5;j<=5;j++){
    const x=j*.111*d, length=Math.sqrt(.695*.695-(x/d)**2)*d
    g.pipe(alloy,add(c,[-length,.236*d,x]),add(c,[length,.236*d,x]),d*.021,5)
    g.pipe(carbon,add(c,[x,.26*d,-length]),add(c,[x,.26*d,length]),d*.021,5)
  }
}

export function taps(g: Shell,fine:boolean) {
  const n=fine?22:6
  const x=-.267, r=.026
  const m=brass
  formedTube(g,m,[[x,.722,-.263],[x,1.306,-.263],[x,1.306,.092],[x,1.172,.092]],r,.083,n)
  union(g,[x,.922,-.263],axis,r,fine)
  union(g,[x,1.306,-.089],front,r,fine)
  aerator(g,[x,1.146,.092],.043,fine)
  // Lower bib routes around the tower door and turns down before entering
  // the small bowl. Keep the two supplies physically separate.
  formedTube(g,m,[[.351,.407,-.149],[.351,.407,.164],[.351,.33,.164]],.018,.044,n)
  union(g,[.351,.407,-.006],front,.019,fine)
  aerator(g,[.351,.311,.164],.027,fine)
  if(fine){
    for(const h of [.791,1.161]){
      g.band(steel,[x,h,-.263],-.015,.015,r+.013,r-.003,.003,28,axis)
      g.box(pewter,[x+.047,h,-.264],[.061,.026,.042],.005)
      socketHead(g,[x+.056,h,-.243],Z,.006)
    }
  }
}
