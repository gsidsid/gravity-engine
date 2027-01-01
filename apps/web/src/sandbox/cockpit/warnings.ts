import { warningLabel, type Warnings } from '../avionics/alerts.ts'

/** Second row of the overhead texture, in the same six 192 × 112 units
 * as the rockers. Only repainted as the warning state changes. */
export function paintWarnings(ctx:CanvasRenderingContext2D,alerts:Warnings){
  const first=alerts[0],pending=alerts.some(w=>!w.acknowledged)
  const urgent=first?.urgent
  const lamp=!first||first.cleared?'#708093':first.acknowledged?'#ebb786':urgent?'#ff6340':'#ffb54a'
  ctx.fillStyle='#090f17'
  ctx.fillRect(0,0,1152,112)
  ctx.textAlign='center'
  const key=(x:number,down:boolean)=>{
    const base=ctx.createLinearGradient(0,0,0,108)
    base.addColorStop(0,down?'#0d171f':'#415569')
    base.addColorStop(.55,'#253543')
    base.addColorStop(1,down?'#394754':'#161e27')
    ctx.fillStyle=base
    ctx.fillRect(x+4,down?7:3,184,100)
    ctx.fillStyle=down?'#15212a':'#8493a5'
    ctx.fillRect(x+7,down?8:4,178,3)
  }
  key(0,true)
  const lit=!!first&&!first.cleared&&!first.acknowledged
  if(lit){
    ctx.fillStyle=ctx.shadowColor=urgent?'#a72a13':'#925009'
    ctx.shadowBlur=16
    ctx.fillRect(9,12,174,90)
  }
  ctx.font='bold 30px sans-serif'
  ctx.fillStyle=lit?'#fff0ce':lamp
  ctx.fillText('MASTER',96,51)
  ctx.fillText(urgent?'WARN':'CAUT',96,87)
  ctx.shadowBlur=0
  key(960,!!first&&!pending)
  ctx.fillStyle=first?'#edf4f4':'#8893a2'
  ctx.fillText(first&&!pending?'REARM':'SILENCE',1056,51,166)
  ctx.font='bold 29px monospace'
  ctx.fillStyle=first&&!pending?'#8ef0ee':'#a2afbd'
  ctx.fillText(first&&!pending?'MUTED':'Y',1056,88)
  ctx.fillStyle='#040d13'
  ctx.fillRect(198,4,756,104)
  if(!first){
    ctx.font='bold 31px monospace'
    ctx.fillStyle='#85a9a6'
    ctx.fillText('SYSTEMS NORMAL',576,68)
    return
  }
  const colour=lit?(urgent?'#ff9679':'#ffcf84'):lamp
  const second=alerts[1]
  ctx.fillStyle=ctx.shadowColor=colour
  ctx.shadowBlur=lit?7:0
  ctx.font='bold '+(second?'40':'49')+'px monospace'
  const label=(w:typeof first)=>warningLabel(w,pending).toUpperCase()
  ctx.fillText(label(first),576,second?46:73,728)
  if(second){
    ctx.font='bold 31px monospace'
    if(second.acknowledged||second.cleared)ctx.shadowBlur=0
    ctx.fillStyle=second.cleared?'#91a2af':second.acknowledged?'#9ebdbd':second.urgent?'#ff987a':'#efcda1'
    ctx.fillText(label(second)+(alerts.length>2?'  +'+(alerts.length-2):''),576,89,728)
  }
}
