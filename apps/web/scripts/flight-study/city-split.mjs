// Fixture only. Babylon already binds each effect through Pipeline's MRT
// adapter. Observe that boundary instead of wrapping every WebGL draw.
// No readback, wait, extra camera pass, changed material or omitted geometry.
export function installCitySplit(){
  addEventListener('DOMContentLoaded',()=>{
    const next=window.__afterFlightFrame
    if(typeof next!=='function')throw Error('City split requires the flight fixture')
    let installed=false
    function attach({scene,lumen,camera}){
      const engine=scene.getEngine(),enable=engine.enableEffect
      const known=new WeakMap()
      let arm,seen=false,last=-1
      scene.onBeforeRenderingGroupObservable.add(info=>{
        const test=window.__flightTest
        if(test?.split!==true||info.renderingManager!==scene.renderingManager||
          info.camera!==camera||scene.activeCamera!==camera||scene._viewHistoryIsReadOnly||
          scene.metadata?.portCapture||!lumen.drawing||!lumen.targets?.main||
          engine._currentRenderTarget!==lumen.targets.main)return
        const frame=scene.getFrameId()
        if(frame===last)return
        last=frame
        arm=test
        seen=false
      },1)
      scene.onAfterRenderingGroupObservable.add(info=>{
        if(info.renderingManager===scene.renderingManager&&info.camera===camera)arm=undefined
      },1)
      engine.enableEffect=function(input){
        const result=enable.call(this,input)
        if(!arm||!lumen.drawing||engine._currentRenderTarget!==lumen.targets?.main||
          scene.activeCamera!==camera||scene.metadata?.portCapture)return result
        const effect=engine._currentEffect
        if(!effect)return result
        let city=known.get(effect)
        if(city===undefined){
          const d=effect.defines||''
          city=/^#define CITY_OPAQUE(?:[ \t]+1)?[ \t]*\r?$/m.test(d)&&
            /^#define CITY_COVER(?:[ \t]+1)?[ \t]*\r?$/m.test(d)
          known.set(effect,city)
        }
        if(city)seen=true
        else if(seen){
          const current=arm
          arm=undefined
          if(current===window.__flightTest&&current.split===true&&last===scene.getFrameId()){
            engine._gl.flush()
            current.stats.splits++
          }
        }
        return result
      }
    }
    window.__afterFlightFrame=function(f){
      if(!installed&&f.canvas.dataset.state==='ready'){
        attach(f)
        installed=true
      }
      return next(f)
    }
  },{once:true})
}
