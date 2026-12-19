import data from './earth.json' with {type:'json'}

// Historical observations only provide scale and context. Neither geography nor
// a country's real economy enters the competitive rules as a seat advantage.
export const REFERENCE=data.economies
export const MARKETS=data.markets
export const REGIONS=['Global',...new Set(MARKETS.map(m=>m.region))]
export const NAMES=REFERENCE.map(e=>e.name)
export const OPEN_GDP=REFERENCE.reduce((s,e)=>s+e.gdp,0)/NAMES.length
export const MARKET_GDP=MARKETS.reduce((s,e)=>s+e.gdp,0)
export const worldGDP=w=>data.world+w.countries.reduce((s,c)=>s+c.gdp-OPEN_GDP,0)
export const ACTION_NAMES={
  trade:'Trade',industry:'Industry',relief:'Household aid',energy:'Energy purchases',
  outreach:'Overseas investment',sanction:'Sanctions',treaty:'Diplomacy',tax:'Revenue',repay:'Debt repayment'
}
// Every builder can choose any of these stylized policy tradeoffs on any seat.
// The WDI indicator motivates the choice. It is never a gameplay coefficient.
export const PROFILES=[
  ['Home market','relief','trade','trade','Trade as % of GDP'],
  ['Industrial scale','industry','relief','growth','GDP growth'],
  ['Export network','trade','energy','trade','Trade as % of GDP'],
  ['Capital efficiency','industry','energy','imports','Net energy imports'],
  ['Commercial diplomacy','treaty','industry','trade','Trade as % of GDP'],
  ['Growth corridor','outreach','relief','growth','GDP growth'],
  ['Social investment','relief','tax','unemployment','Unemployment'],
  ['Energy exporter','energy','trade','imports','Net energy imports']
].map(([name,boost,cost,key,indicator],i)=>({name,boost,cost,indicator,observed:REFERENCE[i][key]}))
export function multiplier(a,action) {
  const profile=PROFILES[a.profile]
  return profile?.boost===action?1.25:profile?.cost===action?.8:1
}

export function influenceTarget(w,c) {
  let best,priority=-1
  for(const m of MARKETS) {
    if(c.agent.region!=='Global'&&c.agent.region!==m.region)continue
    const bids=w.bids[m.iso]||[]
    const sum=bids.reduce((s,b)=>s+b,0)
    const own=bids[c.id]||0
    // Maximise the incremental share of output won by the next delegation.
    const resistance=2+Math.sqrt(m.gdp/100)
    const gain=m.gdp*(resistance+sum-own)/((resistance+sum)*(resistance+sum+1))
    if(gain>priority){priority=gain;best=m}
  }
  return best
}
export function standings(m,bids) {
  const total=2+Math.sqrt(m.gdp/100)+bids.reduce((s,n)=>s+n,0)
  const shares=bids.map(n=>n/total)
  const lead=Math.max(...shares)
  const leader=lead>0&&shares.indexOf(lead)===shares.lastIndexOf(lead)?shares.indexOf(lead):-1
  return {shares,leader}
}
// Apply all bids before assigning any influence. Ties share the economic
// benefit equally and never transfer control based on array position.
export function resolveInfluence(w) {
  const totals=NAMES.map(()=>0)
  for(const c of w.countries)c.partners=0
  for(const m of MARKETS) {
    const bids=w.bids[m.iso]
    if(!bids)continue
    const {shares,leader}=standings(m,bids)
    if(leader>=0)w.countries[leader].partners++
    shares.forEach((v,i)=>totals[i]+=m.gdp*v)
  }
  w.countries.forEach((c,i)=>c.reach=Math.round(totals[i]/MARKET_GDP*10000)/100)
}
