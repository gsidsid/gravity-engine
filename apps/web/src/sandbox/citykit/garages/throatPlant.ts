import { type Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { rampHalf, rampX } from './plan'
import { type Yard, down, iron, nickel, seal, steel, sides } from './yard'

const bronze=metal.satin(0x8c764f),boot=metal.elastic(0x292d2b)
const rub=metal.turned(0xafa893),scale=metal.grit(0x75563f)
const amber=metal.optic(0xffdfb5),daylight=metal.optic(0xe0eceb)

// One shielded fitting over each tyre lane. Only the lower glass has
// luminous area. The area-light collector reads the two real windows,
// with no invisible point source or second unrelated layer of bloom.
function lamp(b:Yard,x:number,paint:Coating,width:number){
  const {v,t,box,fine}=b
  const z=v-2.337
  box(iron,x,4.201,z,width+.216,.171,.324)
  box(b.frame,x,4.193,z+.111,width+.093,.109,.158)
  const h=4.108,d=b.ice?.087:b.dry?.064:.074
  for(const s of sides){
    const k=x+s*(width*.5+.013)
    box(b.ice?b.skin:steel,k,4.176,z,.083,.166,.375)
    if(fine){
      box(nickel,k,4.126,z+.164,.097,.054,.082)
      t.pipe(seal,[k,4.155,z+.179],[k,4.155,z+.212],.024,6)
    }
  }
  const a=x-width*.5,r=x+width*.5
  t.face([[a,h,z-d],[r,h,z-d],[r,h,z+d],[a,h,z+d]],paint,down)
}

// Inside the guides the foot of the casting takes tyre impacts, with
// two levels of replaceable facing. Bronze is exposed only on the
// leading return, where the rubbing edge would actually be polished.
function feet(b:Yard,s:number){
  const {v,box,t,dry,ice,fine}=b
  const u=(a:number)=>rampX+a*s
  box(iron,u(3.469),.582,v-1.036,.226,1.027,1.122)
  box(dry?scale:ice?steel:b.paint,u(3.361),.393,v-.984,.136,.536,1.213)
  box(boot,u(3.408),.794,v-1.019,.176,.221,1.038)
  box(dry?bronze:rub,u(3.338),.61,v-.349,.118,.072,.146)
  if(!fine)return
  for(const k of [1.389,.59]){
    box(b.frame,u(3.309),.388,v-k,.098,.258,.092)
    t.pipe(nickel,[u(3.299),.385,v-k],[u(3.236),.385,v-k],.042,7)
  }
  // Unequal rubs, sheltered by the lip and clear of protruding fixings.
  const a=s<0?.463:.702
  box(rub,u(3.289),.554,v-(a+1.363)*.5,.019,.047,1.363-a)
  if(!ice)box(dry?bronze:steel,u(3.295),.583,v-.894,.027,.027,.363)
  box(steel,u(3.378),.847,v-.502,.112,.141,.127)
  t.pipe(iron,[u(3.372),.861,v-.536],[u(3.372),.861,v-.416],.032,7)
}

// A side branch of the existing intake bank projects over the climbing
// lane. The extractor returns to the real west wall behind the lining.
// Keep its lower lid above the shutter and out of the uphill sweep.
function extract(b:Yard){
  const {t,v,fine,ice,dry,box}=b
  const west=rampX-rampHalf,span=ice?3.397:dry?2.632:3.028
  const x=west+.624,z=v-3.376-span*.5
  box(b.frame,x,4.726,z,1.513,.877,span+.177)
  box(iron,x+.184,4.294,z,1.074,.125,span-.114)
  box(ice?b.skin:dry?scale:steel,x+.722,4.756,z,.146,.912,span+.083)
  const a=z+span*.5
  box(steel,x+.129,4.609,a+.084,1.18,.609,.162)
  box(seal,x+.158,4.543,a+.163,.944,.392,.081)
  for(let i=0;i<3;i++)
    box(dry?bronze:steel,x+.147,4.435+i*.11,a+.193,.857,.046,.087)
  if(!fine)return
  for(const s of sides){
    const u=x+.181+s*.479
    box(ice?b.skin:steel,u,4.266,z,.102,.171,span-.073)
    for(const k of sides){
      const p=z+k*(span*.5-.196)
      t.pipe(iron,[u,4.223,p],[u,4.156,p],.037,7)
    }
  }
  if(ice){
    // Paired steel tubes with bonded trace straps drain the defroster.
    for(const k of [-.082,.288]){
      const u=x+.186+k
      t.pipe(steel,[u,4.235,z-span*.48],[u,4.235,z+span*.48],.085,10)
    }
    for(const k of sides)box(bronze,x+.267,4.198,z+k*span*.364,.668,.147,.09)
  }else if(dry){
    // Independently removable dust cells, each with a draw catch.
    for(const s of sides){
      const p=z+s*.577
      box(scale,x+.164,4.254,p,.777,.167,1.106)
      box(boot,x+.154,4.173,p,.604,.095,.968)
      for(let j=-2;j<=2;j++)
        box(steel,x+.147,4.151,p+j*.173,.558,.094,.055)
      box(bronze,x+.502,4.163,p,.083,.088,.205)
    }
  }else{
    // Drainable plenum with staggered baffles and a copper outlet.
    for(let j=0;j<7;j++)
      box(j===0?b.paint:steel,x+.156,4.209,z+(j-3)*.358,.731,.131,.097)
    t.pipe(bronze,[x-.198,4.236,z-span*.47],[x-.198,4.236,z+span*.47],.046,10)
  }
}

export function throatPlant(b:Yard){
  for(const s of sides){
    lamp(b,rampX+s*1.557,b.dry?amber:daylight,b.dry?1.173:b.ice?1.469:1.269)
    feet(b,s)
  }
  extract(b)
}
