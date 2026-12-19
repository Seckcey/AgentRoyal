import {NAMES,OPEN_GDP,ACTION_NAMES,PROFILES,REGIONS,influenceTarget,multiplier,resolveInfluence} from './earth.js'
export {NAMES} from './earth.js'
export const STEP=15*60*1000, DAY=96, WEEK=DAY*7, SEASON=WEEK*4
export const WORLDS=['Earth 01','Earth 02']
export const SIM_HOURS=6
export const dateAt=tick=>new Date(Date.UTC(2026,11,19)+tick*SIM_HOURS*3600000)
export const ACTIONS=Object.keys(ACTION_NAMES)
export const STYLES={
  Merchant:['trade','industry','trade','outreach','treaty','trade','tax','outreach','industry','trade'],
  Diplomat:['outreach','treaty','trade','relief','outreach','tax','industry','trade','outreach','treaty'],
  Strategist:['industry','trade','outreach','treaty','energy','sanction','trade','tax','outreach','industry'],
  Steward:['industry','relief','energy','outreach','trade','tax','industry','trade','relief','treaty']
}
export const metricNames={gdp:'GDP ($B)',growth:'Growth (%)',inflation:'Inflation (%)',unemployment:'Jobless (%)',
  support:'Support (%)',cash:'Budget ($B)',debt:'New debt ($B)',energy:'Energy (days)',reach:'Influence (%)',partners:'Partners led',score:'Power'}
export const METRICS=Object.keys(metricNames)
export const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
export const round=n=>Math.round(n*100)/100
export const season=t=>Math.floor(Math.max(0,t-1)/SEASON)+1
export const day=t=>1+Math.floor((Math.max(1,t)-1)%SEASON/DAY)
export const value=w=>w.countries.reduce((n,c)=>n+c.price*10,0)
export const cashLabel=n=>(n>0?'+':'')+round(n)
export const pair=(i,j)=>i<j?i+'-'+j:j+'-'+i
export const score=c=>round(clamp(50
  +clamp(160*Math.log(c.gdp/OPEN_GDP),-15,15)
  +.3*(c.support-60)+clamp(1.4*(c.growth-2.5),-8,8)
  +Math.min(24,24*Math.sqrt(c.reach/50))
  -Math.abs(c.inflation-2.5)*.65-(c.unemployment-5)*.6
  -Math.min(12,c.debt/c.gdp*90)-Math.max(0,15-c.energy)*.4,0,100))
// Quotes in hundredths of a play point. Players cannot move the price by trading.
export const price=c=>Math.round(clamp(1000+9*(c.score-50)+1500*(c.gdp/OPEN_GDP-1)
  +.4*(c.cash-OPEN_GDP*.01)-.55*c.debt,100,2800))

export function policy(raw) {
  const {name,style,reserve,guard,target,profile=-1,region='Global',rules=[]}=raw||{}
  if(typeof name!=='string'||!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,21}$/u.test(name)||
      typeof style!=='string'||!Object.hasOwn(STYLES,style)||
      !Number.isInteger(reserve)||reserve<10||reserve>70||
      !Number.isInteger(guard)||guard<15||guard>80||
      !Number.isInteger(target)||target < -1||target>=NAMES.length||
      !Number.isInteger(profile)||profile < -1||profile>=PROFILES.length||!REGIONS.includes(region)||
      !Array.isArray(rules)||rules.length>12)throw Error('Check the agent name, strategy and limits.')
  return {name,style,reserve,guard,target,profile,region,rules:rules.map(r=>{
    if(!r||!METRICS.includes(r.when)||!['<','>'].includes(r.op)||
       !Number.isFinite(r.value)||Math.abs(r.value)>100000||!ACTIONS.includes(r.do))
      throw Error('A rule needs a valid metric, comparison, number and action.')
    return {when:r.when,op:r.op,value:r.value,do:r.do}
  })}
}
export function house(i,variant=0) {
  const k=(i+variant*3)%NAMES.length
  return {name:['Meridian','Summit','Beacon','Pacific','Compass','Horizon','Accord','Vector'][i],
    style:['Diplomat','Merchant','Steward','Strategist','Merchant','Diplomat','Strategist','Steward'][k],
    reserve:[38,31,45,27,35,42,30,40][k],guard:[56,51,64,53,59,58,49,60][k],profile:-1,region:'Global',target:-1,rules:[]}
}
export function makeWorld(id=0) {
  const countries=NAMES.map((name,i)=>({
    id:i,name,gdp:OPEN_GDP,cash:OPEN_GDP*.01,debt:0,support:60,energy:45,inflation:2.5,
    growth:2.5,unemployment:5,reach:0,partners:0,capacity:0,projects:[],agent:house(i,id),
    total:0,week:0,series:[50],score:50,last:50,threat:-1,price:1000,prices:[1000]
  }))
  const w={id,tick:0,countries,bids:{},routes:{},allies:{},blocks:{},titles:[],fuel:100}
  w.values=[value(w)]
  return w
}
const reasons={
  trade:'A supply contract can raise growth in both economies.',
  industry:'New production capacity takes four simulated weeks to come online.',
  relief:'Targeted payments protect household demand and political support.',
  energy:'More fuel in storage reduces exposure to rising import costs.',
  outreach:'This investment has the highest projected influence gain in the selected region.',
  sanction:'Restricting a leading rival also puts domestic exporters at risk.',
  treaty:'Economic cooperation increases the impact of future foreign investment.',
  tax:'Collecting additional revenue now limits new borrowing.',
  repay:'Paying down new debt reduces future interest costs.'
}
function counterpart(w,i,act) {
  const c=w.countries[i],a=c.agent
  if(a.target!==-1&&a.target!==i)return a.target
  if(act==='sanction'&&c.threat>=0)return c.threat
  // Rotate tied choices relative to the acting seat. A flag never gets first
  // access to contracts or becomes everyone's first rival by list position.
  const n=NAMES.length
  const peers=Array.from({length:n-1},(_,x)=>w.countries[(i+1+(x+Math.floor(w.tick/3))%(n-1))%n])
  const merit=p=>{
    const key=pair(i,p.id)
    if(w.blocks[key])return -1000
    if(act==='sanction')return p.score-(w.allies[key]?60:0)
    const term=(act==='treaty'?w.allies:w.routes)[key]||0
    return p.growth-2*term
  }
  return peers.sort((x,y)=>merit(y)-merit(x))[0].id
}
export function order(w,i) {
  const c=w.countries[i],a=c.agent
  const hit=a.rules.find(r=>r.op==='<'?c[r.when]<r.value:c[r.when]>r.value)
  let act,why
  if(hit){act=hit.do;why=metricNames[hit.when]+' reached '+round(c[hit.when])+'. A custom rule took priority.'}
  else if(c.energy<a.reserve){act='energy';why='Reserves fell below the '+a.reserve+'-day target.'}
  else if(c.cash<c.gdp*.00075){act='tax';why='The remaining budget could force new borrowing.'}
  else if(c.support<a.guard){act='relief';why='Support fell below the '+a.guard+'% mandate.'}
  else if(c.debt>0&&c.cash>c.gdp*.002)act='repay'
  else if(c.threat>=0){
    act=a.style==='Strategist'?'sanction':'trade'
    why=NAMES[c.threat]+' imposed restrictions. The cabinet chose to '+(act==='trade'?'seek an alternative market.':'respond with restrictions of its own.')
  } else {
    const cycle=STYLES[a.style]
    act=cycle[(w.tick+Math.floor(w.tick/13)+w.id)%cycle.length]
    if(act==='sanction'&&Object.keys(w.blocks).some(k=>k.split('-').includes(String(i))))act='outreach'
    if(act==='energy'&&c.energy>60)act='industry'
    if(act==='relief'&&c.support>74)act='trade'
    if(act==='tax'&&c.cash>c.gdp*.012)act='outreach'
  }
  return {i,act,j:counterpart(w,i,act),why:why||reasons[act]}
}
const age=set=>Object.fromEntries(Object.entries(set).flatMap(([k,n])=>n>1?[[k,n-1]]:[]))
const links=(set,i)=>Object.keys(set).filter(k=>k.split('-').includes(String(i))).length
const seq=(ls,n)=>[...ls.slice(-23),n]
function champion(w,field,turns,kind) {
  const max=Math.max(...w.countries.map(c=>c[field]))
  const winners=w.countries.filter(c=>c[field]===max)
  w.titles.unshift({kind,tick:w.tick,winners:winners.map(c=>c.name).join(' & '),score:round(max/turns)})
  w.titles.length=Math.min(52,w.titles.length)
}
function resolveOrder(w,out,{i,j,act,why}) {
  const c=out.countries[i],p=out.countries[j],before=w.countries[i],k=pair(i,j)
  const t=out.tick,unit=before.gdp/10000,eff=multiplier(before.agent,act)
  const e={tick:t,i,j:null,act,why,agent:before.agent.name}
  const story=(kind,title,detail,paired=false)=>Object.assign(e,{kind,title:c.name+' '+title,detail,j:paired?j:null})
  const dollars=n=>'$'+round(n*unit)+'B'
  switch(act){
    case 'trade':
    case 'treaty': {
      const deal=act==='treaty',set=deal?out.allies:out.routes
      if(out.blocks[k]){
        c.cash-=.1*unit;c.support-=.2
        story('Diplomacy','suspends talks with '+p.name,'Sanctions prevent a deal. Talks cost '+dollars(.1)+'.',true)
      } else {
        const duration=Math.round((deal?48:24)*eff)
        const renew=!!w[deal?'allies':'routes'][k]
        set[k]=Math.max(set[k]||0,duration)
        c.cash-=(deal?.35:.15)*unit
        story(deal?'Diplomacy':'Trade',(renew?'extends ':'signs ')+(deal?'a cooperation pact with ':'a supply contract with ')+p.name,
          deal?'Joint financing strengthens both countries’ overseas bids for at least '+duration+' turns.':
          'A two-way agreement supports output in both economies for at least '+duration+' turns.',true)
      }
      break
    }
    case 'industry':
      c.cash-=unit;c.projects.push({due:t+112,output:.09*eff})
      story('Economy','funds a new production line',dollars(1)+' committed. Capacity goes online on turn '+(t+112)+', after 28 simulated days.')
      break
    case 'energy': {
      const cost=out.fuel/100*.55
      const days=Math.min(90-before.energy,4*eff)
      c.cash-=unit*cost*days/(4*eff);c.energy+=days
      story('Energy','reviews its strategic fuel reserve',round(days)+' days of supply bought at an energy index of '+out.fuel+'. Storage tops out at 90 days.')
      break
    }
    case 'relief':
      c.cash-=.6*unit;c.support+=1.6*eff;c.inflation+=.009
      story('Politics','approves household support',dollars(.6)+' in assistance boosts approval but adds pressure on prices.')
      break
    case 'tax':
      c.cash+=3.4*unit*eff;c.support-=1;c.growth-=.03
      story('Politics','collects additional revenue',dollars(3.4*eff)+' flows into the budget. Consumer demand and approval soften.')
      break
    case 'repay': {
      const amount=Math.min(before.cash,before.debt,unit*4)
      c.cash-=amount;c.debt-=amount
      story('Economy','reviews its borrowing','$'+round(amount)+'B in principal repaid from available funds.')
      break
    }
    case 'outreach': {
      const m=influenceTarget(w,before)
      const bids=out.bids[m.iso]??=NAMES.map(()=>0)
      const bid=eff*(.6+before.support/150)*(1+links(w.allies,i)*.08)
      bids[i]+=bid;c.cash-=.8*unit
      e.market=m.iso
      story('Diplomacy','proposes an investment in '+m.name,dollars(.8)+' committed to a development partnership. Competing offers share influence over this economy.')
      break
    }
    case 'sanction': {
      c.cash-=unit*.2;c.support-=.3
      story('Diplomacy','restricts commerce with '+p.name,'Both economies lose access to bilateral contracts and cooperation for 16 turns.',true)
      break
    }
  }
  return e
}
function economy(w,out,c,e) {
  const i=c.id,b=w.countries[i],t=out.tick
  const trade=links(out.routes,i),blocked=links(out.blocks,i)
  const completed=c.projects.filter(p=>p.due===t)
  c.projects=c.projects.filter(p=>p.due>t)
  c.capacity=clamp(b.capacity*.997+completed.reduce((sum,p)=>sum+p.output,0),0,4)
  if(completed.length)e.detail+=' A previously funded production line opened this turn.'
  c.energy=clamp(c.energy-.25,0,90)
  const stress=Math.max(0,15-c.energy)/15, fuel=(out.fuel-100)/100
  const activity=1.3+.38*trade-.6*blocked+c.capacity-4*stress-.8*fuel
    -Math.max(0,b.inflation-4)*.38-b.debt/b.gdp*15
  c.growth=clamp(c.growth+(activity-b.growth)/60,-10,10)
  c.inflation=clamp(c.inflation+(2+fuel*3+stress*5+blocked*.3+b.growth*.12-b.inflation)/100,0,20)
  c.unemployment=clamp(c.unemployment+(5-(b.growth-2.5)*.55-b.unemployment)/180,2,25)
  const mandate=62+(b.growth-2.5)*2-(b.unemployment-5)*2-Math.max(0,b.inflation-3)*2-25*stress
  c.support=clamp(c.support+(mandate-b.support)/80,10,95)
  // Six simulated hours per turn. Annual percentages never compound per turn.
  c.gdp=b.gdp*(1+c.growth/100)**(1/1460)
  c.cash+=b.gdp*(.000012+trade*.000002)-b.debt*(.03+b.inflation/100)/1460
  if(c.cash<0){c.debt-=c.cash;c.cash=0}
  c.cash=Math.min(c.cash,c.gdp*.02)
  c.debt=Math.min(c.debt,c.gdp)
  c.last=b.score;c.score=score(c);c.price=price(c)
  c.total=round(((t-1)%SEASON?b.total:0)+c.score)
  c.week=round(((t-1)%WEEK?b.week:0)+c.score)
  c.series=seq(b.series,c.score);c.prices=seq(b.prices,c.price)
  Object.assign(e,{from:b.score,to:c.score,price:c.price,
    changes:METRICS.filter(k=>k!=='score').map(k=>[k,round(b[k]),round(c[k])])})
}
export function advance(w) {
  const t=w.tick+1, orders=w.countries.map(c=>order(w,c.id))
  const out={...w,tick:t,routes:age(w.routes),allies:age(w.allies),blocks:age(w.blocks),
    bids:Object.fromEntries(Object.entries(w.bids).map(([k,bids])=>[k,bids.map(n=>n*.998)])),
    titles:w.titles.slice(),countries:w.countries.map(c=>({...c,projects:c.projects.slice(),threat:-1})),
    fuel:round(100+18*Math.sin(t/83)+12*Math.sin(t/37)*(w.id?-1:1))}
  // Add simultaneous costs in integer basis points. Repeated floating-point
  // subtractions in seat order can change a later tie for a trade partner.
  const costs=NAMES.map(()=>0)
  for(const {i,j,act} of orders)if(act==='sanction'){
    const k=pair(i,j)
    delete out.routes[k];delete out.allies[k];out.blocks[k]=16
    if(!w.blocks[k]){
      costs[i]+=6;costs[j]+=12
      const rival=out.countries[j]
      const priority=id=>(id-j+t+NAMES.length)%NAMES.length
      if(rival.threat<0||priority(i)<priority(rival.threat))rival.threat=i
    }
  }
  out.countries.forEach((c,i)=>c.growth-=costs[i]/100)
  const events=orders.map(o=>resolveOrder(w,out,o))
  resolveInfluence(out)
  out.countries.forEach(c=>economy(w,out,c,events[c.id]))
  if(t%WEEK===0)champion(out,'week',WEEK,'Week')
  if(t%SEASON===0)champion(out,'total',SEASON,'Season')
  out.values=seq(w.values,value(out))
  return {world:out,events:events.sort((a,b)=>Math.abs(b.to-b.from)-Math.abs(a.to-a.from))}
}
