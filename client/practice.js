import {makeWorld,advance,policy,value,DAY,NAMES,round} from '../shared/rules.js'
import {controlAt,updateControl} from '../shared/impact.js'
import {blankAccount,place,settle,position,liquidity} from '../shared/exchange.js'

export function simulation(i,agent,id=0) {
  const world=makeWorld(id),events=[]
  if(agent)world.countries[i].agent=policy(agent)
  const initial=world.countries.map(c=>[c.score,c.price,c.agent.name])
  const start=agent?{world:value(world),price:world.countries[i].price,score:world.countries[i].score}:null
  const mine=agent?{country:i,agent,start,begin:0,points:100,change:0,edge:0}:null
  return {world,events,control:mine?controlAt(world):null,book:blankAccount(),pool:liquidity(),canJoin:true,canTrade:true,mine,records:[],previous:{stats:initial,tick:0}}
}
export function run(game,count) {
  const result={...game,book:structuredClone(game.book),pool:structuredClone(game.pool)}
  let {world}=game
  const events=[]
  for(let n=0;n<count;n++){
    if(count>=96 && count-n===96)result.previous={stats:world.countries.map(c=>[c.score,c.price,c.agent.name]),tick:world.tick}
    const step=advance(world)
    if(result.mine)result.control=updateControl(result.control,world,step.world,result.mine.country)
    world=step.world
    settle(result.book,world,result.pool)
    if(n>=count-96)events.unshift(...step.events)
  }
  result.events=events.concat(game.events).slice(0,DAY*NAMES.length)
  result.world=world
  const m=result.mine
  if(m)result.mine={...m,edge:result.control.edge,change:round(world.countries[m.country].score-m.start.score),points:position(m.start,world,m.country)}
  return result
}
export function practiceOrder(game,data) {
  const result={...game,book:structuredClone(game.book)}
  if(data.type==='cancel')result.book.pending=null
  else place(result.book,result.world,data)
  return result
}

// Compare like for like. Reset to exactly the same economy before swapping seats.
export function compare(agent,id=0) {
  function play(i) {
    let world=makeWorld(id)
    if(i!==null)world.countries[i].agent=agent
    for(let t=0;t<96;t++)world=advance(world).world
    return world.countries.map(c=>c.total/96)
  }
  const control=play(null)
  const rows=control.map((base,i)=>{
    const score=play(i)[i]
    return {base,score,delta:score-base}
  })
  return {rows,average:rows.reduce((n,r)=>n+r.delta,0)/rows.length}
}
