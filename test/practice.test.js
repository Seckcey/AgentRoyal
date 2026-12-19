import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compare,simulation,run} from '../client/practice.js'
import {house} from '../shared/rules.js'
test('same-seat benchmark uses identical starting conditions',()=>{
  const report=compare(house(4))
  assert.equal(report.rows.length,8)
  assert.equal(report.rows[4].delta,0)
})
test('a one-day jump matches the outcome of 96 individual turns',()=>{
  const from=simulation(3,house(2))
  let slow=from
  for(let t=0;t<96;t++)slow=run(slow,1)
  const fast=run(from,96)
  assert.deepEqual(fast.world,slow.world)
  assert.equal(fast.mine.points,slow.mine.points)
  assert.equal(fast.mine.edge,slow.mine.edge)
  assert.notEqual(fast.mine.edge,0)
  assert.equal(fast.events.length,768)
  assert.equal(from.world.tick,0)
})
