import { type Car,iron,sides,seal,steel } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { flank, hydraulic, insert, oil, amber, pin, shell } from './form'
import { hem } from '../motor/die'
import { frontWing } from './pressingReefer'
import { bolster, splash } from './drawbarShield'

// Load path of the crash beam goes around the projector buckets, then
// back to the two rails below each cab. Keep every part aft of the
// forward lens datum, including the exposed lips of the deflector.
export function horn(b:Car){
  const { t,nose,model,mid,fine }=b
  for(const s of sides){
    const p=(x:number,y:number,d:number):V=>[s*x,y,nose-d]
    if(model===1){
      // Splash blades start below the drip sill and terminate outside
      // the pair of atomisers. The drain spout discharges on the return.
      if(mid)splash(b,s)
      else shell(b,b.accent,[
        [1.536,.077,.919,1.069,.019,.044,s*.827],
        [1.709,.139,.888,1.101,.039,.036,s*.81],
        [1.886,.159,.872,1.118,.046,.053,s*.721],
        [1.989,.142,.873,1.048,.038,.048,s*.627],
        [2.012,.099,.891,.947,.019,.012,s*.611],
      ])
      if(!mid)continue
      hem(b,iron,[p(.902,1.017,.429),p(.898,1.048,.314),p(.691,.991,.078),p(.548,.956,.062)],.032,.047)
      t.pipe(steel,p(.834,.924,.262),p(.899,.841,.145),.026,8)
      t.pipe(oil,p(.883,.861,.173),p(.912,.824,.127),.018,8)
    }else if(model===2){
      // On the tug the left rail climbs under the driver's floor. The
      // other side shields the exposed intercooler block and air lines.
      const x=s>0?.803:.711,y=s>0?1.291:1.141
      if(mid)bolster(b,s)
      else shell(b,iron,[
        [2.664,.159,.886,y-.061,.053,.049,x*s],
        [2.923,.189,.841,y,.043,.063,x*s],
        [3.061,.193,.836,y-.068,.044,.047,x*s],
        [3.144,.122,.823,1.009,.039,.036,(x-.052)*s],
      ])
      if(!mid)continue
      t.beam(hydraulic,p(x+.083,y-.041,.271),p(x+.087,.862,.109),.048,.071,.011)
      t.beam(steel,p(x-.087,y-.039,.271),p(x-.088,.862,.108),.049,.067,.01)
      t.pipe(seal,p(x,.953,.229),p(x,.953,.081),.069,12)
      // The pressed recovery pocket closes at z=3.161. Keep the end
      // of each buffer sleeve 7 mm behind it, in the back of the jaw.
      t.pipe(steel,p(x,.953,.119),p(x,.953,.066),.04,10)
    }else{
      // The refrigerator's divided air curtain follows the front tyre,
      // then bends inward over the headlight at the radiator opening.
      if(mid)frontWing(b,s)
      else shell(b,b.ink,[
        [2.403,.131,1.023,1.195,.032,.033,s*.946],
        [2.686,.127,.873,1.198,.039,.048,s*1.011],
        [2.897,.129,.836,1.233,.049,.066,s*.986],
        [3.086,.146,.826,1.149,.039,.051,s*.872],
        [3.176,.125,.839,.931,.021,.026,s*.708],
      ])
      if(!mid)continue
      insert(b,amber,p(1.139,1.024,.439),flank(s),.123,.054,.018,.043,.008)
      if(fine)pin(b,p(1.138,1.121,.498),flank(s),.015)
    }
  }
}
