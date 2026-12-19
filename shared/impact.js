import {advance,house,round} from './rules.js'

// Replay the inherited economy with a house agent in the entrant's seat.
// Keep the other governments' current strategies, not their actual decisions.
// This lets opponents respond to differences between the two histories.
function snapshot(w){
  return {...w,countries:w.countries.map(({agent,...c})=>c)}
}
export function controlAt(w){
  return {world:snapshot(w),turns:0,difference:0,edge:0}
}
export function updateControl(control,before,after,i){
  const countries=control.world.countries.map((c,j)=>({...c,agent:i===j?house(j,before.id):before.countries[j].agent}))
  const {world}=advance({...control.world,countries})
  const turns=control.turns+1
  const difference=control.difference+after.countries[i].score-world.countries[i].score
  return {world:snapshot(world),turns,difference,edge:round(difference/turns)}
}
