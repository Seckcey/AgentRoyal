import React,{useState} from 'react'
import {Coins,Receipt,Clock,ChartNoAxesCombined} from 'lucide-react'
import {NAMES,WORLDS,value} from '../shared/rules'
import {portfolio} from '../shared/exchange'
import {Flag,Line,Panel,Dialog,Delta,pts,percent,number,useGame} from './ui'

export function Ticket({i}){
  const {world:w,book,pool,act,busy}=useGame()
  const c=w.countries[i],lot=book.lots[i]
  const [side,choose]=useState('buy'),[qty,count]=useState('5'),[limit,at]=useState((c.price/100).toFixed(2))
  const buy=side==='buy',cents=Math.round(Number(limit)*100),cost=cents*Number(qty)
  const valid=Number.isInteger(+qty)&&+qty>0&&+qty<=50&&cents>=1&&cents<=3000&&
    (buy?cost<=book.cash:+qty<=lot.qty)
  function submit(e){
    e.preventDefault()
    if(valid)act({type:'order',country:i,side,qty:Number(qty),limit:cents},'Order queued for the next turn.')
  }
  return <Dialog title={c.name+' market'} flag={i}>
    <div className="metrics"><div>Quote<b>{pts(c.price)} pts</b></div><div>You hold<b>{lot.qty} units</b></div><div>Available<b>{pts(book.cash)} pts</b></div></div>
    <Line values={c.prices} title="Recent quotes" wide/>
    <form onSubmit={submit}>
      <div className="segments">{['buy','sell'].map(x=><button type="button" key={x} aria-pressed={side===x} onClick={()=>choose(x)}>{x==='buy'?'Buy':'Sell'}</button>)}</div>
      <div className="fields"><label>Units<input required type="number" min="1" max="50" value={qty} onChange={e=>count(e.target.value)}/></label>
      <label>{buy?'Max':'Min'} price per unit<input type="number" required min=".01" max="30" step=".01" value={limit} onChange={e=>at(e.target.value)}/></label></div>
      <p>{buy?'Maximum spend':'Minimum proceeds if fully sold'} · <b>{pts(cost)} pts</b></p>
      <p>Your order expires after the next turn. It fills only if the quote is {buy?'at or below':'at or above'} your limit. The exchange has {number(pool[i].qty)} units and {pts(pool[i].cash)} points left. You may receive a partial fill.</p>
      {!valid&&<p className="error">Choose 1–50 units within your {buy?'balance':'holdings'} and a limit between 0.01 and 30.</p>}
      <div className="actions"><button type="submit" className="primary" disabled={busy||!valid}>Queue {side} order</button></div>
    </form>
  </Dialog>
}
export function Market(){
  const {open,world:w,book,canTrade,act,busy,practice,chooseWorld}=useGame(),o=book.pending
  const total=portfolio(book,w)
  return <>
    <Panel title="Your portfolio" icon={Coins} tools={<span className="gold">Play points only</span>}>
      <div className="metrics four"><div>Total value<b>{pts(total)} pts</b></div><div>Free points<b>{pts(book.cash)}</b></div>
        <div>Gain on holdings<b><Delta n={(total-100000-book.realized)/100}/></b></div><div>Gain on sales<b><Delta n={book.realized/100}/></b></div></div>
      {!canTrade?<p>You governed here this season. <button className="text" onClick={()=>chooseWorld(1-w.id,'Market')}>Trade in {WORLDS[1-w.id]}</button></p>:
        <p>Start with 1,000 points in each world. {practice?'Advance one practice turn to settle.':'Orders settle at the next 15-minute turn. Trading here closes builder entry in this world for the season.'} No deposits or withdrawals.</p>}
      {o&&<div className="pending"><Clock size={20}/><span>Pending · {o.side} {o.qty} {NAMES[o.country]} at a limit of {pts(o.limit)} · Turn {o.tick}</span>
        <button className="minor" disabled={busy} onClick={()=>act({type:'cancel'},'Order canceled.')}>Cancel order</button></div>}
    </Panel>
    <Panel title="Country market" icon={ChartNoAxesCombined} tools={<span className="muted">{number(value(w))} pts</span>}>
      <div className="tableWrap marketTable"><table><thead><tr><th>Country</th><th>Quote</th><th>Last turn</th><th>Trend</th><th>Owned</th><th>Gain</th><th>Order</th></tr></thead>
        <tbody>{w.countries.map(c=>{
          const lot=book.lots[c.id]
          return <tr key={c.id}><td><button className="withFlag" onClick={()=>open('country',c.id)}><Flag i={c.id}/>{c.name}</button></td>
          <td>{pts(c.price)}</td><td><Delta n={percent(c.price,c.prices.at(-2))} digits={1} suffix="%"/></td>
          <td><Line values={c.prices} title={c.name+' price history'}/></td><td>{lot.qty}</td><td><Delta n={(c.price*lot.qty-lot.cost)/100}/></td>
          <td><button className="minor" disabled={!canTrade||!!o} onClick={()=>open('order',c.id)}>Trade</button></td></tr>
        })}</tbody></table></div>
      <details><summary>Who sets prices and pays sellers?</summary><p>The league estimates each unit from production, score, land, treasury and debt. The world value is the sum of all six quotes times 1,000 units each. Buying does not move the score or quote.</p><p>A simulated exchange starts with 1,000 units and 1,000 points per country. Orders settle in submission order. When the exchange runs out of points or units it can fill only part of an order, or none. A displayed gain becomes final only after a sale.</p></details>
    </Panel>
    <Panel title="Order history" icon={Receipt}>
      {book.receipts.length?book.receipts.map(r=><div className="record" key={r.tick}><Flag i={r.country}/><span>Turn {r.tick} · {r.side} {NAMES[r.country]}</span><span>{r.filled}/{r.qty} at {pts(r.price)}</span><b>{r.reason}</b>{r.side==='sell'&&<Delta n={r.gain/100} suffix=" pts"/>}</div>):<p>Your next completed or expired order will appear here.</p>}
    </Panel>
  </>
}
