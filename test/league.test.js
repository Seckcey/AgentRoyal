import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {advance,house,makeWorld,order,policy,SEASON,STEP,WEEK,value} from '../shared/rules.js'
import {liquidity,place,settle,blankAccount,position} from '../shared/exchange.js'
import {MARKETS,OPEN_GDP,REFERENCE,worldGDP,PROFILES} from '../shared/earth.js'
import {createLeague} from '../server/league.js'

test('both leagues open from identical seats with no advance turns or inherited advantages',()=>{
  assert.equal(MARKETS.length,190)
  assert.equal(REFERENCE.length,8)
  const l=createLeague(':memory:',0)
  try{
    for(const id of [0,1]){
      const v=l.view(id,'p',0),w=v.world
      assert.equal(w.tick,0)
      assert.deepEqual(v.events,[])
      assert.equal(w.countries.length,8)
      assert.ok(Math.abs(worldGDP(w)-118618.879)<.01)
      assert.equal(OPEN_GDP.toFixed(3),'9210.042')
      const seats=w.countries.map(({id,name,agent,...metrics})=>metrics)
      for(const c of seats){
        assert.deepEqual(c,seats[0])
        assert.equal(c.score,50);assert.equal(c.price,1000)
        assert.equal(c.gdp,OPEN_GDP);assert.equal(c.reach,0)
      }
      assert.equal(Object.keys(w.bids).length,0)
      assert.deepEqual(w.allies,{})
      assert.deepEqual(w.routes,{})
    }
  }finally{l.close()}
})

test('a common playbook produces identical competitive results on all flags, even after contested bids',()=>{
  for(let profile=-1;profile<PROFILES.length;profile++){
    let w=makeWorld()
    for(const c of w.countries)c.agent=policy({...house(3),profile})
    for(let n=0;n<160;n++){
      w=advance(w).world
      for(const c of w.countries){
        assert.equal(c.score,w.countries[0].score)
        assert.equal(c.price,w.countries[0].price)
        assert.equal(c.gdp,w.countries[0].gdp)
        assert.equal(c.reach,w.countries[0].reach)
        assert.equal(c.partners,0)
      }
    }
    assert.ok(w.countries[0].reach>0)
  }
})

test('overlapping sanction costs preserve exact symmetry beyond the first trade renewal',()=>{
  let w=makeWorld()
  for(const c of w.countries)c.agent=policy({...house(0),style:'Strategist',profile:1})
  for(let n=0;n<WEEK;n++){
    w=advance(w).world
    for(const c of w.countries){
      assert.equal(c.growth,w.countries[0].growth)
      assert.equal(c.score,w.countries[0].score)
      assert.equal(c.price,w.countries[0].price)
    }
  }
})

test('a full season resolves without random inputs and awards weekly and season titles',()=>{
  let w=makeWorld()
  const old=JSON.stringify(w)
  assert.deepEqual(advance(w),advance(w))
  assert.equal(JSON.stringify(w),old)
  let changes=0
  for(let n=0;n<SEASON;n++){
    const {world,events}=advance(w)
    assert.equal(events.length,8)
    assert.ok(world.countries.reduce((s,c)=>s+c.partners,0)<=MARKETS.length)
    assert.ok(world.countries.reduce((s,c)=>s+c.reach,0)<=100.04)
    for(const c of world.countries){
      assert.ok(c.score>0&&c.score<=100&&c.cash>=0&&c.price>0&&c.gdp>0)
      if(c.score!==c.last)changes++
    }
    w=world
  }
  assert.ok(changes>SEASON*2)
  assert.equal(w.titles.length,5)
  assert.equal(w.titles[0].kind,'Season')
  const next=advance(w).world
  assert.equal(next.countries[0].score,next.countries[0].total)
})

function always(c,action,target=-1){
  c.agent.rules=[{when:'gdp',op:'>',value:0,do:action}]
  c.agent.target=target
}
test('a simultaneous sanction blocks a contract, the recipient reacts and the restriction expires',()=>{
  let w=makeWorld()
  for(const c of w.countries)always(c,'repay')
  always(w.countries[0],'trade',1)
  always(w.countries[1],'sanction',0)
  const r=advance(w)
  assert.equal(r.world.routes['0-1'],undefined)
  assert.equal(r.world.blocks['0-1'],16)
  assert.equal(r.world.countries[0].threat,1)
  w=r.world
  w.countries[0].agent=house(0)
  assert.match(order(w,0).why,/China/)
  always(w.countries[0],'trade',1);always(w.countries[1],'repay')
  for(let t=0;t<16;t++)w=advance(w).world
  assert.equal(w.blocks['0-1'],undefined)
  assert.equal(w.routes['0-1'],24)
  assert.throws(()=>policy({...house(0),rules:[{when:'cash',op:'<',value:70,do:'cheat'}]}))
  assert.throws(()=>policy({...house(0),profile:8}))
  assert.throws(()=>policy({...house(0),region:'Mars'}))
  assert.throws(()=>policy({...house(0),target:8}))
})
test('industrial investment costs cash now and opens four simulated weeks later',()=>{
  let w=makeWorld()
  for(const c of w.countries)always(c,'repay')
  always(w.countries[0],'industry')
  w=advance(w).world
  assert.ok(w.countries[0].cash<w.countries[1].cash)
  always(w.countries[0],'repay')
  for(let t=0;t<111;t++)w=advance(w).world
  assert.equal(w.countries[0].capacity,0)
  w=advance(w).world
  assert.ok(w.countries[0].capacity>0)
  assert.ok(w.countries[0].growth>w.countries[1].growth)
})
test('market selection follows the chosen region and a unique bid wins influence',()=>{
  const w=makeWorld()
  for(const c of w.countries)always(c,'repay')
  always(w.countries[7],'outreach')
  w.countries[7].agent.region='Africa'
  const {world,events}=advance(w)
  assert.equal(MARKETS.find(m=>m.iso===events.find(e=>e.i===7).market).region,'Africa')
  assert.equal(world.countries[7].partners,1)
  assert.ok(world.countries[7].reach>0)
})
test('50/50 report and a finite counterparty, no unfunded gains',()=>{
  const w=makeWorld(),pool=liquidity(),a=blankAccount(),c=w.countries[0]
  const start={price:c.price,world:value(w)}
  assert.equal(position(start,w,0),100)
  const tr=(side,qty,limit)=>place(a,w,{side,qty,limit,country:0})
  assert.throws(()=>tr('sell',1,300))
  assert.throws(()=>tr('buy',50,3000))
  c.price=1000
  tr('buy',10,1050); w.tick++;settle(a,w,pool)
  assert.equal(a.cash,90000);assert.equal(a.lots[0].qty,10)
  assert.equal(a.cash+pool[0].cash,200000)
  c.price=1100;pool[0].cash=4400;tr('sell',10,1000);w.tick++;settle(a,w,pool)
  assert.equal(a.realized,400);assert.equal(a.lots[0].cost,6000);assert.equal(a.receipts[0].reason,'Partial fill')
  tr('sell',6,1000);w.tick++;settle(a,w,pool)
  assert.equal(a.receipts[0].reason,'No liquidity')
  pool[0].cash=6000;c.price=800;tr('sell',6,900);w.tick++;settle(a,w,pool)
  assert.equal(a.receipts[0].reason,'Outside limit')
  tr('sell',6,750);w.tick++;settle(a,w,pool)
  assert.equal(a.realized,-800);assert.equal(a.cash,99200);assert.equal(a.lots[0].cost,0)
})
const claim={type:'claim',country:2,agent:{...house(1),name:'Demo',rules:[{when:'energy',op:'<',value:40,do:'energy'}]},tick:0}
const orderRequest={type:'order',side:'buy',qty:4,country:0,limit:2000,tick:0}
test('seat isolation, personal strategy, restart recovery, settlement and resignation',()=>{
  const dir=mkdtempSync(join(tmpdir(),'ar-')),p=join(dir,'db')
  let l=createLeague(p,0)
  try{
    l.act(0,'a',claim,0)
    assert.throws(()=>l.act(0,'b',claim,0),/available/)
    assert.throws(()=>l.act(0,'a',orderRequest,0),/other world/)
    l.act(1,'a',orderRequest,0)
    assert.throws(()=>l.act(1,'a',orderRequest,0),/Cancel/)
    const publicInfo=l.view(0,'b',0)
    assert.equal(publicInfo.world.countries[2].agent.rules,undefined)
    assert.equal(publicInfo.mine,null)
    l.close();l=createLeague(p,STEP*3)
    const v=l.view(0,'a',STEP*3)
    assert.equal(v.world.tick,3);assert.equal(v.mine.agent.rules.length,1)
    assert.equal(l.view(1,'a',STEP*3).book.lots[0].qty,4)
    assert.throws(()=>l.act(0,'b',{type:'resign',country:2,tick:3},STEP*3))
    l.act(0,'a',{type:'resign',country:2,tick:3},STEP*3)
    assert.equal(l.view(0,'a',STEP*3).mine,null)
    assert.equal(l.view(0,'a',STEP*3).records[0].leader,'Demo')
    assert.throws(()=>l.act(0,'a',{...claim,tick:3},STEP*3),/next week/)
    assert.throws(()=>l.act(1,'a',{...claim,tick:3},STEP*3),/order history/)
    assert.equal(l.history(0,3,1).length,8)
  }finally{ l.close();rmSync(dir,{recursive:true,force:true}) }
})
test('a late entrant matches its control, even across restart, without exposing the control world',()=>{
  const dir=mkdtempSync(join(tmpdir(),'ar-control-')),p=join(dir,'db')
  let l=createLeague(p,0)
  try{
    const first=l.view(1,'a',STEP*133)
    assert.notEqual(first.world.countries[7].score,50)
    l.act(1,'a',{...claim,country:7,agent:house(7,1),tick:133},STEP*133)
    l.act(1,'b',{...claim,country:2,tick:133},STEP*133)
    const publicView=l.view(1,null,STEP*144)
    assert.equal(publicView.mine,null)
    assert.equal(JSON.stringify(publicView).includes('"control"'),false)
    l.close();l=createLeague(p,STEP*156)
    assert.equal(l.view(1,'a',STEP*156).mine.edge,0)
    l.act(1,'a',{type:'resign',country:7,tick:156},STEP*156)
    assert.equal(l.view(1,'a',STEP*156).records[0].edge,0)
  }finally{l.close();rmSync(dir,{recursive:true,force:true})}
})
test('week ends automatically and a new cabinet inherits the country',()=>{
  const l=createLeague(':memory:',0)
  l.act(0,'a',claim,0)
  const t=WEEK*STEP,v=l.view(0,'a',t)
  assert.equal(v.mine,null);assert.equal(v.records[0].end,WEEK)
  l.act(0,'b',{...claim,tick:WEEK},t)
  const c=l.view(0,'b',t)
  assert.equal(c.mine.points,100)
  assert.equal(c.world.countries[2].cash,v.world.countries[2].cash)
  l.close()
})
