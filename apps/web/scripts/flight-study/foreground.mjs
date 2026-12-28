// Optional runner preload. Use a normal foreground Chrome window to keep
// the automation backend from coalescing idle animation callbacks. Record
// this explicitly in job logs. Do not alter refresh flags in the browser.
import {chromium} from 'playwright'
const original=chromium.launch
// Let the two live recorders distinguish this optional preload from the
// default headless launch. The page must independently show focus.
globalThis[Symbol.for('gravity.flight.foreground')]=true
chromium.launch=function(options={}){
  if(options.headless===true||options.args?.some(flag=>flag.startsWith('--headless')))
    throw Error('Conflicting browser modes')
  console.log('Flight fixture in a visible browser window')
  return original.call(this,{...options,headless:false})
}
