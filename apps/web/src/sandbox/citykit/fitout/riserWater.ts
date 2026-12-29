import { metal, formedTube } from '../../port/metalwork'
import { Y, type V } from '../../vessel/geometry'
import type { Bearing } from './supports'
import { brass, green, gun, iron, nickel, seal, steel, hands } from './supportsKit'
import { riserDie } from './riserDie'

const glass=metal.ceramic(0xadb7a9),rib=metal.satin(0x688785)
const black=metal.elastic(0x222d2c),stain=metal.grit(0x4f5846)

// Range. The wet riser returns into a stone shoe rather than into the
// queue. Cast-in trunk and dry break are legible from the far kerb.
export function feed(a:Bearing,top:number,out:boolean,c:number,knee:number) {
  const {t,hand:s,fine,b,corner}=a
  const {point:p,block,peel,turn,captive,token}=riserDie(a,s)
  const z=c+.242,head=top-.407
  block(iron,.41,.763,z,.126,.506,.096)
  block(gun,.466,.702,z,.139,.127,.063)
  block(green,.453,(head+1.39)*.5,z,.088,head-1.39,.097)
  if(!fine)return
  // Corners carry the vane valve. Service columns carry the pressure
  // interrupter and locking clamp as well as the brass duty line.
  const valve=b.plan.street[s<0?0:1][1]
  const potable=valve==='ticket'||valve==='cafe'||valve==='clinic'
  t.pipe(potable?brass:steel,p(.507,1.565,z),p(.507,head+.031,z),.026,9)
  for(const h of [1.84,head-.164]){
    block(iron,.504,h,z,.126,.054,.037)
    block(rib,.528,h,z,.093,.034,.025)
  }
  if(corner)return
  // The pressure riser enters the fork through a packed sleeve. The
  // 45° soffit at x=.507 is knee+.113; seat into the concrete above it.
  // The rain trap on the other post is a separate, gravity-fed line.
  if(!out && knee-top>.6){
    const y=top+.45*(knee-top)
    t.pipe(potable?brass:steel,p(.507,top-.061,z),p(.507,knee+.222,z),.038,10)
    t.pipe(iron,p(.507,knee-.033,z),p(.507,knee+.208,z),.068,9)
    t.pipe(nickel,p(.507,top-.009,z),p(.507,top+.081,z),.056,9)
    // Dovetailed two-piece cleat with the cap removable from the aisle.
    block(gun,.435,y,z,.226,.114,.107)
    block(steel,.518,y,z,.173,.068,.079)
    for(const side of hands)block(iron,.558,y,z+side*.061,.032,.031,.024)
  }
  t.pipe(brass,p(.471,.625,z),p(.471,.974,z),.028,10)
  t.pipe(nickel,p(.471,.772,z),p(.471,.831,z),.043,8)
  // Quarter-turn lock has a captive ring and an actual counterbore.
  const y=top-.225
  if(out){
    turn(brass,1.477,c,[[.61,.087],[.637,.087],[.644,.077],[.644,.053],[.62,.053]],12)
    peel(.5695,1.34,c+.148,.12,.092,true)
    for(const d of hands)captive(.5695,1.328,c+d*.163,.023)
    block(green,.462,1.978,c-.056,.231,.138,.089)
    token(.5065,1.978,c-.056,true)
    return
  }
  // The valve feed enters from the rear and returns into the gauge.
  const lead=c-.145
  block(gun,.471,1.686,lead,.086,.078,.089)
  formedTube(t,seal,[p(.505,1.686,lead),p(.567,1.686,lead),p(.567,y-.063,lead),
    p(.532,y-.063,lead)],.011,.024,7)
  block(gun,.507,2.089,lead,.112,.063,.135)
  block(steel,.573,2.088,lead,.057,.039,.032)
  turn(rib,y,c+.016,[[.556,.116],[.582,.116],[.593,.101],[.593,.077],[.568,.077]],14)
  turn(black,y,c+.016,[[.575,.07],[.582,.07],[.582,0]],12)
  block(brass,.582,y,c+.016,.102,.025,.036)
  peel(.5265,top-.427,c-.093,.149,.12,true)
  token(.535,1.791,c+.016,true)
  block(iron,.471,1.792,c+.016,.244,.141,.128)
}

// The shutter and retaining ring in the former die casting have been
// replaced by a hygienic bottle alcove. Drain fingers sit over a dark
// sloping floor, preserving the space under the downturned spout.
export function refill(a:Bearing,c:number){
  const {t,hand:s}=a
  const {point:p,block,turn,captive,peel}=riserDie(a,s)
  block(black,.526,1.264,c,.407,.452,.038)
  block(rib,.548,1.249,c,.322,.405,.023)
  block(gun,.553,1.422,c,.192,.081,.116)
  // Ferrule and a rolled stainless return. Its bore faces the tray.
  formedTube(t,nickel,[p(.593,1.417,c),p(.639,1.417,c),p(.639,1.351,c)],.024,.031,9)
  t.turn(steel,p(.639,1.36,c),[[-.006,.023],[.011,.032],[.045,.032],[.049,.027],[.049,.017],[.031,.017]],
    12,[[0,-1,0],[s,0,0],[0,0,s]])
  t.pipe(black,p(.639,1.323,c),p(.639,1.318,c),.018,9)
  // Brushed nose with a rubber under-sill. Across the cup rest the
  // metal strips retain the same width and the gaps are real.
  block(iron,.554,.97,c,.527,.112,.239)
  const terrace:V[]=[p(.552,1.029,c-.211),p(.673,1.023,c-.211),
    p(.673,1.023,c+.211),p(.552,1.029,c+.211)]
  t.face(terrace,stain,Y)
  block(steel,.674,.999,c,.499,.077,.039)
  block(black,.672,.953,c,.489,.023,.048)
  for(const d of hands){
    block(glass,.618,1.011,c+d*.225,.051,.086,.163)
    captive(.6935,.989,c+d*.162,.018)
    block(green,.546,1.262,c+d*.185,.035,.403,.041)
    captive(.567,1.194,c+d*.186,.014)
  }
  for(let i=-3;i<=3;i++)
    block(i===-2?rib:steel,.61,1.036,c+i*.055,.033,.029,.123)
  // Yellowed drain bloom terminates at the rubbed catch.
  peel(.5595,1.216,c+.124,.179,.047,true)
  peel(.6935,.997,c-.101,.053,.096)
  turn(brass,1.298,c-.123,[[.555,.032],[.574,.031],[.574,.019],[.564,.019]],9)
}
