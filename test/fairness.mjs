// Longer, exhaustive comparison. Run separately from the fast build checks.
import assert from 'node:assert/strict'
import {advance,house,makeWorld,METRICS,STYLES,WEEK,WORLDS} from '../shared/rules.js'
import {PROFILES} from '../shared/earth.js'

let scenarios=0
for(const id of WORLDS.keys()){
  for(const style of Object.keys(STYLES)){
    for(let profile=-1;profile<PROFILES.length;profile++){
      let w=makeWorld(id)
      for(const c of w.countries)c.agent={...house(0),style,profile}
      for(let t=1;t<=WEEK;t++){
        w=advance(w).world
        for(const key of [...METRICS,'price','capacity','total']){
          const first=w.countries[0][key]
          assert.ok(Number.isFinite(first))
          assert.ok(w.countries.every(c=>c[key]===first),
            [WORLDS[id],style,PROFILES[profile]?.name||'Balanced','turn',t,key].join(' '))
        }
      }
      assert.equal(w.titles[0].winners.split(' & ').length,w.countries.length)
      scenarios++
    }
  }
}
console.log(scenarios+' equal-policy scenarios passed through '+WEEK+' turns each.')
