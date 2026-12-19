import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {advance,house,makeWorld,order,policy,SEASON,STEP,WEEK,value} from '../shared/rules.js'
import {liquidity,place,settle,blankAccount,position} from '../shared/exchange.js'
import {createLeague} from '../server/league.js'

test('a season conserves territory, produces medals and resolves without random input',()=>{
  let w=makeWorld()
  const old=JSON.stringify(w)
  assert.deepEqual(advance(w),advance(w))
  assert.equal(JSON.stringify(w),old)
  let changes=0
  for(let n=0;n<SEASON;n++){
    const {world,events}=advance(w)
    assert.equal(events.length,6)
    assert.equal(world.countries.reduce((s,c)=>s+c.land,0),36)
    for(const c of world.countries){
      assert.ok(c.land>=1&&c.score>0&&c.score<=100&&c.cash>=0&&c.price>0)
      if(c.score!==c.last)changes++
    }
    w=world
  }
  assert.ok(changes>SEASON*2)
  assert.equal(w.titles.length,5)
  assert.equal(w.titles[0].kind,'Season')
  const next=advance(w).world
  assert.equal(next.countries[0].score,next.countries[0].total)
  assert.equal(w.countries[0].id,next.countries[0].id)
})
test('simultaneous defenses count and rules take priority',()=>{
  const w=makeWorld()
  for(const c of w.countries)c.agent.rules=[{when:'score',op:'>',value:0,do:'harvest'}]
  w.countries[0].agent.rules[0].do='raid';w.countries[0].agent.target=1
  w.countries[0].defense=70;w.countries[1].defense=60
  assert.equal(order(w,0).act,'raid')
  assert.equal(advance(w).world.countries[1].land,5)
  w.countries[1].agent.rules[0].do='defend'
  assert.equal(advance(w).world.countries[1].land,6)
  assert.throws(()=>policy({...house(0),rules:[{when:'cash',op:'<',value:70,do:'cheat'}]}))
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
const claim={type:'claim',country:2,agent:{...house(1),name:'Demo',rules:[{when:'food',op:'<',value:40,do:'harvest'}]},tick:16}
const orderRequest={type:'order',side:'buy',qty:4,country:0,limit:2000,tick:16}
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
    assert.equal(v.world.tick,19);assert.equal(v.mine.agent.rules.length,1)
    assert.equal(l.view(1,'a',STEP*3).book.lots[0].qty,4)
    assert.throws(()=>l.act(0,'b',{type:'resign',country:2,tick:19},STEP*3))
    l.act(0,'a',{type:'resign',country:2,tick:19},STEP*3)
    assert.equal(l.view(0,'a',STEP*3).mine,null)
    assert.equal(l.view(0,'a',STEP*3).records[0].leader,'Demo')
    assert.throws(()=>l.act(0,'a',{...claim,tick:19},STEP*3),/next week/)
    assert.throws(()=>l.act(1,'a',{...claim,tick:19},STEP*3),/order history/)
    assert.equal(l.history(0,18,1).length,6)
  }finally{ l.close();rmSync(dir,{recursive:true,force:true}) }
})
test('week ends automatically and a new cabinet inherits the country',()=>{
  const l=createLeague(':memory:',0)
  l.act(0,'a',claim,0)
  const t=(WEEK-16)*STEP,v=l.view(0,'a',t)
  assert.equal(v.mine,null);assert.equal(v.records[0].end,WEEK)
  l.act(0,'b',{...claim,tick:WEEK},t)
  const c=l.view(0,'b',t)
  assert.equal(c.mine.points,100)
  assert.equal(c.world.countries[2].cash,v.world.countries[2].cash)
  l.close()
})
