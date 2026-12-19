import {NAMES, value, round} from './rules.js'

export function blankAccount() {
  return {cash:100000, lots:NAMES.map(()=>({qty:0,cost:0})), realized:0, pending:null, receipts:[]}
}
export function liquidity() {
  return NAMES.map(()=>({cash:100000,qty:1000}))
}
export const portfolio=(a,w)=>a.cash+a.lots.reduce((n,l,i)=>n+l.qty*w.countries[i].price,0)
export function position(start,w,i) {
  return round(50*w.countries[i].price/start.price+50*value(w)/start.world)
}
export function place(a,w,{country,side,qty,limit}) {
  if(a.pending)throw Error('Cancel the current order before placing another.')
  if(!Number.isInteger(country)||!NAMES[country]||!['buy','sell'].includes(side)||
    !Number.isInteger(qty)||qty<1||qty>50||!Number.isInteger(limit)||limit<1||limit>3000)
    throw Error('Choose 1–50 units and a limit of 0.01–30 points.')
  if(side==='buy' && qty*limit>a.cash)throw Error('The maximum cost exceeds your free points.')
  if(side==='sell' && qty>a.lots[country].qty)throw Error('You cannot sell more units than you own.')
  a.pending={country,qty,side,limit,tick:w.tick+1}
}
export function settle(a,w,pools) {
  const o=a.pending
  if(!o||o.tick>w.tick)return
  const {country:i,side,limit,qty}=o
  const pool=pools[i], lot=a.lots[i], price=w.countries[i].price
  const buy=side==='buy', acceptable=buy?limit>=price:limit<=price
  const filled=acceptable?Math.min(qty,buy?pool.qty:Math.floor(pool.cash/price)):0
  const total=filled*price, direction=buy?1:-1
  const basis=buy?total:(lot.qty?Math.round(lot.cost*filled/lot.qty):0)
  const gain=buy?0:total-basis
  a.cash-=direction*total; pool.cash+=direction*total
  lot.qty+=direction*filled;pool.qty-=direction*filled
  lot.cost+=direction*basis;a.realized+=gain
  a.receipts.unshift({...o,price,filled,gain,reason:!acceptable?'Outside limit':filled===qty?'Filled':filled?'Partial fill':'No liquidity'})
  a.receipts.length=Math.min(60,a.receipts.length)
  a.pending=null
}
