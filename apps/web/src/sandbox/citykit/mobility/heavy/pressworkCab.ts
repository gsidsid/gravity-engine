import { type Car, iron, seal, steel, sides } from '../../../urban/fleet/schedule'
import { type V, X,Y,Z } from '../../../vessel/geometry'
import { amber, flank, front, grit, hydraulic, insert, oil, pin, shell, top } from './form'
import { hem, lens } from '../motor/die'

type Cell={
  x:number; w:number; z:number; nose:number; floor:number; roof:number; cut:number; rake:number
}

// Substitutable collision corner ahead of the opening vent pane, and
// drain spouts under each cab. Windshield and mirrors retain their own
// angled seal. The two parts disappear under the gutter at different
// heights so the upright still shows an exposed metal return.
export function cantrail(b:Car,c:Cell,low:number,high:number,narrow:number) {
  const {t,model,fine,mid}=b
  const {x,w,nose,cut,rake}=c
  const clean=model===1,tug=model===2
  const pos=(s:number,u:number,v:number,d:number):V=>
    [x+s*(w-narrow*v-cut*(1-u)+d),low+v*(high-low),nose-rake*v-cut*u+d]
  for(const s of sides){
    const stock=tug&&s>0?grit:clean?b.accent:iron
    const foot=pos(s,.58,-.021,.034)
    const head=pos(s,.58,.868,.027)
    const topEnd=pos(s,.716,1.042,.029)
    hem(b,stock,[foot,pos(s,.58,.133,.041),head,topEnd],clean?.079:.104,clean?.068:.083)
    // Captive drain slot. On the towing cab this angles out into an
    // impact shield against rigging loads on the power pack side.
    if(!mid)continue
    t.beam(hydraulic,pos(s,.528,.112,.073),pos(s,.531,.901,.056),.021,.022,.004)
    t.beam(seal,pos(s,.669,.179,.06),pos(s,.67,.798,.051),.017,.026)
    for(const v of [.167,.831]){
      const a=pos(s,.58,v,.047),end=pos(s,.58,v,.084)
      t.pipe(iron,a,end,.029,8)
      if(fine)t.pipe(steel,pos(s,.58,v,.079),pos(s,.58,v,.088),.017,6)
    }
  }
  const screen=nose-rake
  if(clean){
    // Replaceable impact shade carries the scanner independently of
    // the glass aperture. Turned-up ends channel spray past the seals.
    shell(b,b.ink,[
      [1.213,.814,2.054,2.168,.026,.041,x],
      [1.47,.916,2.033,2.194,.032,.048,x],
      [screen+.052,.948,2.011,2.158,.048,.057,x],
      [screen+.162,.834,1.985,2.096,.031,.043,x],
      [screen+.201,.704,1.991,2.055,.019,.017,x],
    ])
    insert(b,oil,[x,2.018,screen+.218],front,1.302,.048,.011,.066)
    if(!mid)return
    for(const s of sides){
      const u=x+s*.603
      t.pipe(hydraulic,[u,2.023,screen+.161],[u,2.023,screen+.232],.039,12)
      t.pipe(lens,[u,2.023,screen+.224],[u,2.023,screen+.239],.026,12)
      t.box(steel,[x+s*.854,2.106,screen-.122],[.194,.126,.103],.026)
      insert(b,amber,[x+s*.964,2.118,screen-.131],flank(s),.078,.049,.013,.053,.007)
    }
  } else if(tug){
    // Horns of the reinforced brow return down the offset driver's
    // side. No full-width fascia over the heat exchanger or hose deck.
    shell(b,iron,[
      [screen-.618,.511,1.983,2.064,.021,.036,x],
      [screen-.272,.656,1.968,2.107,.051,.047,x],
      [screen-.087,.682,1.967,2.111,.039,.042,x],
      [screen+.034,.634,1.945,2.092,.032,.043,x],
      [screen+.219,.563,1.918,2.016,.016,.036,x],
      [screen+.261,.458,1.911,1.97,.019,.021,x],
    ])
    if(!mid)return
    for(const s of sides){
      const u=x+s*.476
      t.loft(b.ink,[
        [screen-.588,.041,.024,.017,u,2.061],[screen-.266,.076,.031,.018,u,2.087],
        [screen-.076,.082,.029,.011,u,2.091],[screen+.054,.079,.026,.011,u,2.068],
        [screen+.209,.061,.024,.011,u,2.007],
      ],[0,0,0],[Z,X,Y])
      insert(b,amber,[u+s*.013,1.98,screen+.226],front,.09,.034,.009,.064,.006)
      if(fine)pin(b,[u,2.111,screen-.168],top,.015)
    }
    insert(b,oil,[x,1.94,screen+.271],front,.701,.042,.011,.061)
  } else {
    // Highway refrigerator. Pair of rain eyebrows folded out of the
    // windfoil, with a short lower edge ahead of the screen sprayers.
    shell(b,b.ink,[
      [1.786,.724,2.232,2.336,.033,.038],
      [2.302,1.008,2.201,2.374,.055,.049],
      [screen-.021,1.057,2.171,2.347,.064,.061],
      [screen+.188,.968,2.126,2.261,.041,.05],
      [screen+.298,.719,2.132,2.195,.018,.019],
    ])
    if(!mid)return
    insert(b,seal,[0,2.161,screen+.31],front,1.348,.049,.011,.097)
    for(const s of sides){
      t.loft(b.accent,[
        [1.978,.023,.034,.012,s*.793,2.289],
        [2.313,.068,.055,.033,s*.96,2.315],
        [screen-.013,.088,.053,.041,s*.982,2.296],
        [screen+.171,.073,.042,.029,s*.902,2.221],
        [screen+.263,.042,.022,.009,s*.736,2.172],
      ],[0,0,0],[Z,X,Y])
      insert(b,amber,[s*.57,2.161,screen+.32],front,.139,.022,.005,.034)
    }
  }
}
