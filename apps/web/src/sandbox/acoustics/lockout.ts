import { limit, type Listening } from './flight.ts'

type Part = 'near' | 'far' | 'rack'
type Channel = { gain:number, rate:number, cutoff:number, pan:number }
type Bank = Record<Part,Channel>

const tau=2*Math.PI
const period=2.74
const ramp=(x:number)=>{const f=limit(x);return f*f*(3-2*f)}

// Two offset air horns on opposite sides of the lock. A diaphragm takes
// time to pick up its pitch and pressure. The resonator keeps ringing when
// the valve shuts. The samples can be reused at either size of installation.
export function horn(t:number, far=false) {
  const a=far?.484:.063, b=far?.382:.689
  const f=far?277.4:206.2
  const at=t-a
  if(at<0||at>b+.526)return 0
  const exhaust=Math.max(0,at-b)
  const fill=1-Math.exp(-at*22.4)
  const env=ramp(at/.092)*Math.exp(-exhaust*10.81)*(1-ramp((exhaust-.318)/.208))
  const phase=tau*f*(at-.0052*fill-.036*exhaust*exhaust)
  const reed=Math.sin(phase+.061*Math.sin(31*at))
  const bell=Math.sin(phase*1.997)*.25+Math.sin(phase*3.008)*.192+
    Math.sin(phase*4.01)*.075+Math.sin(phase*6.96)*.04
  const beat=.96+.04*Math.cos(13.7*at+.122)
  return env*beat*(.499*reed+.59*bell*Math.exp(-exhaust*7))
}

// Integer cycles avoid a release discontinuity across the gearbox loop.
// 32 teeth, a double helical reduction and sidebands around the gear mesh.
export function pinion(t:number){
  const x=t*tau
  const shaft=x*9
  const rumble=Math.sin(shaft*4+.11*Math.sin(x*3))
  const mesh=32*shaft+.68*Math.sin(shaft)+.45*Math.sin(x*4)
  const pin=Math.sin(mesh)+.26*Math.sin(mesh*2)
  return .33*rumble+.112*Math.sin(shaft*8)+.066*Math.sin(x*63)+
    .082*pin*(.65+.35*Math.sin(x*7))+.119*Math.sin(x*47)
}

// The clock includes service after a successful touchdown. Power depends
// on the measured speed of the steel, independently of the valve relay.
export function switchgear(f:Listening,armed:boolean):Bank{
  const enabled=armed&&f.air&&!f.crash&&!f.failed
  const shelter=f.inside?.68+.32*f.open:1
  const distance=enabled?Math.sqrt(f.near)*shelter:0
  const demand=distance*f.warning*(f.cockpit?.67:1)
  const tone=(f.cockpit?1330:5700)*(.65+.35*distance)
  const speed=Math.sqrt(limit(Math.abs(f.doorRate)*(f.capital?18:6)))
  const ratio=f.capital?.735:1
  const beam=Math.cos(tau*f.doorTime/period)
  const smear=f.cockpit?.19:.41
  const rate=ratio*(1+(f.doppler-1)*.27)
  return {
    near:{gain:demand*(.157+.022*beam),rate,pan:limit(f.pan*.66-smear,-1,1),cutoff:tone},
    far:{gain:demand*(.098-.019*beam),rate,pan:limit(f.pan*.66+smear,-1,1),cutoff:tone*.72},
    rack:{gain:distance*speed*(f.capital?.386:.247)*(f.cockpit?.72:1),rate:(.74+.39*speed)*(f.capital?.91:1.22),
      pan:f.pan*.46,cutoff:(f.cockpit?720:1910)*(.41+.59*speed)}
  }
}

type Voice={source:AudioBufferSourceNode,level:GainNode,filter:BiquadFilterNode,panner:StereoPannerNode}
export function interlock(ctx:BaseAudioContext,output:AudioNode){
  const buffers=new Map<Part,AudioBuffer>()
  const active=new Map<Part,Voice>()
  const keys:Part[]=['near','far','rack']
  let prev=-Infinity
  function start(key:Part,t:number,config:Channel){
    let sample=buffers.get(key)
    if(!sample){
      const length=Math.round(ctx.sampleRate*(key==='rack'?1:period))
      sample=ctx.createBuffer(1,length,ctx.sampleRate)
      const data=sample.getChannelData(0)
      for(let i=0;i<length;i++) data[i]=key==='rack'?pinion(i/length):horn(i*period/length,key==='far')
      buffers.set(key,sample)
    }
    const source=ctx.createBufferSource(),level=ctx.createGain()
    const panner=ctx.createStereoPanner(),filter=ctx.createBiquadFilter()
    source.buffer=sample
    source.loop=true
    level.gain.value=0
    filter.Q.value=-3.6
    source.playbackRate.value=config.rate
    panner.pan.value=config.pan
    filter.frequency.value=config.cutoff
    source.connect(filter).connect(level).connect(panner).connect(output)
    source.onended=()=>{source.disconnect();filter.disconnect();level.disconnect();panner.disconnect()}
    source.start(ctx.currentTime,Math.max(0,t*config.rate)%sample.duration)
    const voice={source,level,filter,panner}
    active.set(key,voice)
    return voice
  }
  function stop(key:Part) {
    const v=active.get(key)
    if(!v)return
    v.level.gain.setTargetAtTime(0,ctx.currentTime,.021)
    v.source.stop(ctx.currentTime+.145)
    active.delete(key)
  }
  return {
    frame(f:Listening,armed:boolean){
      if(!armed||(!f.warning&&!f.doorRate)||f.near<.0004){
        if(active.size)for(const key of keys)stop(key)
        return
      }
      if(prev>f.doorTime || f.doorTime-prev>.74)for(const key of keys)stop(key)
      prev=f.doorTime
      const setting=switchgear(f,armed)
      const now=ctx.currentTime
      for(const key of keys){
        const config=setting[key]
        if(config.gain<.00016){stop(key);continue}
        const v=active.get(key)??start(key,prev,config)
        v.level.gain.setTargetAtTime(config.gain,now,.051)
        v.panner.pan.setTargetAtTime(config.pan,now,.07)
        v.filter.frequency.setTargetAtTime(config.cutoff,now,.09)
        v.source.playbackRate.setTargetAtTime(config.rate,now,.158)
      }
    },
    reset(){for(const k of keys)stop(k);prev=-Infinity}
  }
}
