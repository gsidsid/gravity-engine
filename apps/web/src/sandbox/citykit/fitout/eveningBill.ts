import { acoustic,heater } from './billSeats'
import { proscenium } from './billArch'
import type { Site } from '../../urban/fronts/site'
import { type Coating, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { merchant } from '../merchants/shops'
import { signature } from '../merchants/lettering'
import { brass, hands, nickel, seal, steel } from './supportsKit'
import { black, boot, copper, enamel, eye, flex, grey, oxide } from './skylineRig'

const ruby=metal.optic(0xff164d),indigo=metal.optic(0x715aff)
const cyan=metal.optic(0x11ccff),white=metal.optic(0xffe3c3),pink=metal.optic(0xff418d)
const shell=metal.enamel(0x48142a),bronze=metal.satin(0x8d654a)
const ceramic=metal.ceramic(0xadb8ac)
const edge=metal.optic(0xff6528)

// The blade stands on the unoccupied deck in front of the upper
// foyer. Four base shoes, a weather head and a wall tie carry both
// sheets. The street header and the aperture over the door are below.
export function eveningBill(b:Site){
  const {g,t,fine,box,dry,ice,base}=b
  const [name,trade]=b.plan.street[0]
  const owner=merchant(ice?'ice':dry?'badlands':'alpine',name,trade)
  const x=5.76,z=b.v-2.166,foot=base+.328
  const y=foot+3.424,roof=y+3.511
  const skin=dry?oxide:ice?enamel:shell
  const n=fine?22:11
  for(const k of hands){
    const v=z+k*1.675
    box(black,x,base+.049,v,1.22,.126,.642)
    box(steel,x,base+.149,v,1.041,.131,.494)
    // A full-height inboard leg takes the two wall ties. The open
    // bearing at the street end stops under the sprung arch or skirt.
    const crown=y+(k<0?3.397:dry?1.462:ice?2.307:2.894)
    const low=base+.173
    box(skin,x,(low+crown)*.5,v,.355,crown-low,.238)
    box(nickel,x,crown-.081,v,.403,.185,.31)
    if(fine){
      for(const j of hands){
        const u=x+.392*j
        box(boot,u,base+.222,v,.193,.044,.255)
        t.pipe(brass,[u,base+.229,v],[u,base+.302,v],.074,6)
        t.beam(grey,[u,base+.212,v],[x+j*.107,foot+.695,v],.132,.117)
      }
      box(bronze,x,crown-.406,v+.119*k,.21,.338,.068)
    }
  }
  box(black,x,foot+.184,z,.432,.34,3.742)
  box(steel,x,foot+.38,z,.356,.097,3.676)
  // Upper and lower sockets share the full-height inboard post.
  for(const a of [foot+.634,roof-.856]){
    box(black,x,a,17.053,.537,.524,.178)
    box(grey,x,a,17.663,.268,.243,1.226)
    if(fine){
      box(steel,x,a,18.084,.431,.364,.192)
      t.beam(copper,[x,a,17.103],[x,a+.414,18.153],.102,.096)
      eye(b,[x-.224,a,18.088],[-1,0,0],.106)
    }
  }
  if(fine){
    const m=z-1.403
    box(black,x,foot+.702,m,.332,.646,.361)
    box(bronze,x,foot+.834,m+.191,.24,.212,.109)
    flex(b,[x-.043,foot+.806,m+.206],[x+.041,foot+.359,z-.443],.306,.036,copper)
    // A return lead under the inner wall cleat clears the daylight
    // aperture in the arch. No exposed cable crosses the image.
    flex(b,[x,roof-.811,17.52],[x,roof-1.269,z-1.723],.239,.036,boot)
  }
  // Cold halls have a sealed, opal-faced case. The foundry district
  // keeps the hot side open between ceramic letter supports. The music
  // hall has a black acoustic grille behind a drawn ruby-glass spiral.
  if(dry)proscenium(b,x,y,z)
  else if(ice)heater(b,x,y,z)
  else acoustic(b,x,y,z)
  box(skin,x,y-2.218,z,.296,1.407,3.191)
  box(steel,x,y-1.477,z,.348,.099,3.294)

  for(const s of hands){
    const at=(u:number,v:number,d:number):V=>[x+s*d,y+v,z-s*u]
    const out:V=[s,0,0]
    const stroke=(m:Coating,u:number,h:number,w:number,l:number,d=.174)=>
      box(m,x+s*d,y+h,z-s*u,2*(d-.099),l,w)
    // A formed channel with a narrow optical cap over a deeper dark
    // washer. Walk the entire arc with one surface, including the ends.
    const arc=(m:Coating,cx:number,cy:number,r:number,w:number,start:number,end:number,offset=0)=>{
      const point=(i:number,q:number,d:number):V=>{
        const a=start+i*(end-start)/n
        return at(cx+(r+q*w)*Math.cos(a),cy+(r+q*w)*Math.sin(a),d)
      }
      const d=.213+offset
      const ring=(i:number)=>[point(i,-1,.092),point(i,-.84,d),point(i,.84,d),point(i,1,.092)]
      let a=ring(0)
      t.face(a,seal,[0,-Math.cos(start),s*Math.sin(start)])
      for(let i=1;i<=n;i++){
        const c=ring(i),mid=start+(i-.5)*(end-start)/n
        for(let j=0;j<3;j++){
          const k=j-1
          t.face([a[j],c[j],c[j+1],a[j+1]],j===1?m:j?grey:boot,
            j===1?out:[0,k*Math.sin(mid),-s*k*Math.cos(mid)])
        }
        a=c
      }
      t.face(a,seal,[0,Math.cos(end),-s*Math.sin(end)])
    }
    if(ice){
      // A field of inset glass prisms, tuned like organ pipes and
      // fed from the same ceramic bus under the frosted screen.
      stroke(ceramic,0,-1.103,2.967,.107,.157)
      for(let i=0;i<11;i++){
        const a=i-5,h=1.013+2.709*Math.exp(-.11*(a+1.17)**2)+.872*Math.exp(-.52*(a-3.4)**2)
        stroke(i%3?cyan:white,a*.246,-1.005+h*.5,.102,h)
        if(fine)stroke(grey,a*.246,-.856+h,.17,.086,.153)
      }
      stroke(cyan,0,-2.753,1.923,.049)
    }else if(dry){
      // Staggered proscenium arches, held open at the bottom.
      for(let i=0;i<3;i++){
        const r=1.321-.347*i,m=i===2?cyan:i?edge:ruby
        arc(m,0,1.397,r,.107,0,Math.PI)
        for(const k of hands){
          const leg=2.257-.223*i+.275*k
          // Same dark flanges at the spring. The straight lenses are
          // deeper than the bend to catch both approaches. A formed
          // 54 mm shoulder closes the return without a visible step.
          const rail=(v:number,face:number)=>[at(k*r-.107,v,.092),at(k*r-.08988,v,face),
            at(k*r+.08988,v,face),at(k*r+.107,v,.092)]
          const a=rail(1.397,.213),bent=rail(1.343,.327),c=rail(1.397-leg,.327)
          for(let j=0;j<3;j++){
            const rim:V=[0,0,s*(1-j)]
            t.face([a[j],a[j+1],bent[j+1],bent[j]],j===1?m:j?grey:boot,j===1?[s,2.111,0]:rim)
            t.face([bent[j],bent[j+1],c[j+1],c[j]],j===1?m:j?grey:boot,j===1?out:rim)
          }
          t.face(c,seal,[0,-1,0])
          if(fine)stroke(bronze,k*r,1.34-leg,.23,.114,.223)
        }
      }
      stroke(white,0,1.076,.238,.551)
      stroke(edge,.096,-2.724,2.036,.057)
    }else{
      // The broken outer circle and two inner grooves share a centre.
      // A separate, cyan illuminated needle plays across the open end.
      const h=1.074
      arc(pink,-.034,h,1.319,.124,.478,5.94)
      arc(ruby,-.034,h,1.026,.071,.74,5.425,.009)
      arc(indigo,-.034,h,.679,.128,.197,5.919)
      arc(white,-.034,h,.296,.067,.976,5.073,.026)
      stroke(cyan,.73,h+.076,1.153,.125,.227)
      stroke(ruby,-.659,-1.038,1.616,.108)
      stroke(pink,-.938,-.743,1.051,.063)
      for(let j=0;j<3;j++)stroke(j?indigo:cyan,.547+.342*j,-1.012,.177,.38)
      if(fine)for(const v of [-.833,.288,2.684]){
        const p=at(1.478,v,.129)
        box(copper,...p,.104,.142,.138)
        eye(b,at(1.478,v,.222),out,.08)
      }
    }
    signature(g,owner,at(0,-2.113,.202),2.803,.827,.065,0,'name',out,
      dry?white:ice?white:pink)
    if(fine){
      for(const k of hands){
        const p=at(k*1.406,-2.621,.136)
        t.pipe(nickel,p,at(k*1.406,-2.621,.209),.046,7)
      }
    }
  }
}
