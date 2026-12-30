import { metal } from '../../port/metalwork'
import { type Bench, pair, seal, soot, zinc, linen, diffuser } from '../tenants/workbench'
import { signature } from './lettering'
import type { Merchant } from './shops'
import { diecut } from './diecut'

const red=metal.grit(0x83312d),saffron=metal.grit(0xd08940)
const plum=metal.grit(0x441327),twine=metal.grit(0xe5cfa8)
const dyed=metal.grit(0x153d45),clay=metal.grit(0xaa5e36)
const cog=metal.satin(0x7e603f),navy=metal.enamel(0x203039)
const gold=metal.satin(0xcd9856)

// Cloths wrap a common rod. Each weighted end has a folded selvedge
// stitched in a different colour so it can be paired with its laundry.
function swatches(b:Bench,x:number,w:number,colours:typeof red[]){
  const {at,t,lod,box,bolt,fine}=b
  const size=colours.length,pitch=(w-.27)/size
  t.pipe(cog,at(x-w*.5,.316,.063),at(x+w*.5,.316,.063),.058,lod?12:8)
  for(const s of pair){
    const u=x+s*(w*.5-.061)
    box(navy,u,.312,.038,.109,.225,.131)
    if(fine)bolt(u,.391,.1035)
  }
  for(const [j,ink] of colours.entries()){
    const u=x+(j+.5-size*.5)*pitch,l=u-pitch*.5+.023,r=u+pitch*.5-.023
    const low=-.139-.248*(.5+.5*Math.cos(j*1.942))
    const shift=.043*Math.sin(j*1.754+.921),hi=.329
    diecut(b,ink,cog,.096,.069,[l,hi,l,low,r,low+shift,r,hi],true)
    if(lod){
      const pin=ink===twine?red:twine
      diecut(b,pin,ink,.099,.092,[l+.012,low+.04,r-.012,low+shift+.04,
        r-.012,low+shift+.061,l+.012,low+.061])
      if(fine)box(cog,u+.058,.297,.106,(r-l)*.332,.074,.029)
    }
  }
}

export function pressFabric(b:Bench,m:Merchant){
  const {at,t,g,lod,box,bolt,wear,view:[n]}=b
  if(b.dry){
    // An unlettered botanical dye sample with its four-sided maker's
    // cut. The rammed-earth return is left bare between the two hooks.
    swatches(b,-2.089,3.793,[dyed,twine,dyed,saffron,clay,red,dyed])
    const x=.791
    t.pipe(cog,at(.049,.386,.046),at(3.952,.386,.046),.056,lod?12:8)
    for(const u of [.159,1.577,3.796]){
      box(soot,u,.398,.04,.137,.165,.117)
      bolt(u,.407,.0985)
    }
    diecut(b,twine,cog,.075,.039,[.238,.408,.292,-.338,x,-.458,1.294,-.338,1.358,.408],true)
    signature(g,m,at(x,.009,.086),.764,.738,.015,lod,'seal',n,dyed)
    // The tapering lengths dry on the side away from the public slot.
    for(let j=0;j<5;j++){
      const l=1.438+.462*j,r=l+.415,foot=-.336+.076*j
      diecut(b,j===0?dyed:j===3?clay:twine,cog,.092,.054,
        [l,.391,l+.037,foot+.032,r-.03,foot,r,.391],true)
      if(lod)box(j===0?twine:dyed,l+.24,foot+.101,.094,.24,.066,.009)
    }
    return
  }
  if(b.ice){
    // Yrsa. Ruby vitreous letters seated directly on the white heat
    // store. No secondary carrier. Two pipes disappear behind its side.
    const x=-1.538
    signature(g,m,at(x,-.011,.12),3.136,.713,.13,lod,'name',n,metal.enamel(0x721c28))
    for(let i=0;i<2;i++){
      const u=-3.834+.201*i
      t.pipe(i?zinc:cog,at(u,-.347,.044),at(u,.476,.044),.063,lod?12:8)
      for(const s of pair)t.pipe(navy,at(u,.04+s*.279,.044),at(u,.108+s*.279,.044),.078,lod?12:8)
    }
    box(seal,-3.733,.024,.019,.51,.151,.088)
    box(zinc,x+.36,.422,.024,2.726,.079,.084)
    diffuser(b,x+.157,.418,.064,2.184,metal.optic(0x956546))
    // Roll-press station, ceramic nips above an insulated driven shaft.
    for(let i=0;i<2;i++){
      const v=.199-.382*i
      t.pipe(i?navy:zinc,at(.318,v,.036),at(3.824,v,.036),.093,lod?16:10)
      for(const u of [.523,3.641]){
        t.pipe(cog,at(u-.049,v,.036),at(u+.04,v,.036),.109,lod?14:8)
        box(navy,u,v,.013,.219,.324,.087)
      }
      const gage=i?3:4
      for(let j=0;j<gage;j++){
        const u=.641+j*2.892/gage
        t.pipe(i?metal.ceramic(0x426356):j===1?red:linen,at(u,v,.036),
          at(u+2.892/gage-.042,v,.036),.118,lod?14:8)
      }
    }
    return
  }
  // Mirel. A forked unbleached canvas pelmet on the outside rail.
  // The hanging layers leave air under the hem and reveal the roller.
  swatches(b,-2.032,3.962,[plum,saffron,red,twine,dyed])
  const x=1.642
  t.pipe(gold,at(.079,.371,.063),at(3.996,.371,.063),.042,lod?12:8)
  for(const u of [.168,3.829]){
    box(cog,u,.352,.017,.115,.183,.105)
    t.pipe(gold,at(u,.372,.089),at(u,.372,.131),.076,lod?14:8)
  }
  diecut(b,red,cog,.05,.025,[.483,.349,.179,-.282,2.981,-.459,3.657,.391],true)
  diecut(b,twine,cog,.089,.063,[.285,.395,.368,-.279,2.802,-.406,3.621,.382],true)
  diecut(b,twine,cog,.097,.054,[3.544,.386,3.18,-.062,3.643,-.387,3.71,.391],true)
  diecut(b,plum,cog,.102,.092,[3.621,.317,3.362,-.068,3.509,-.167,3.666,.253])
  signature(g,m,at(x,.018,.097),2.214,.506,.014,lod,'name',n,plum)
  wear(1.607,.339,.089,2.23,.028,16,2.6)
}
