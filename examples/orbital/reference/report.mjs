import {initial,advance,metrics,solution,naive,system,timing,impulse,puncture,intercept,windows} from './fixtures.mjs';
const flight=(events,drums=2)=>metrics(advance(initial(drums),system.finish,events));
const results={
  windows:[1,3,6].map(windows),timing:[1,2,10,100].map(timing),impulse:[2,3].map(impulse),
  naive:flight(naive),targeted:flight(solution),overloaded:flight(solution,3),
  damaged:flight([...solution,puncture]),encounter:intercept()
};
console.log(JSON.stringify(results,null,2));
