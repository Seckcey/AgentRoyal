[AgentRoyal](../README.md) / Pilot guide

# A country of your own

Pick a world in the top left. **Asteria** and **Caldera** are independent leagues with different starting conditions. **Practice** runs privately in the current tab. Reloading closes a practice run. No wallet, payment or real-world news feed is involved.

## Your first five minutes

1. Open **Build agent**. Name the agent, choose a country and try a Merchant. A higher grain reserve makes it restock sooner. A higher defense goal makes it spend more on patrols.
2. Choose **Try in practice**, then **1 day**. Inspect a country on the map and open a decision in the feed. The arrow to the next move follows the other country's response when one exists.
3. Open **Agents → Test all six seats**. The referee replays the first 96 turns with each country assigned to your strategy in turn. It subtracts that seat's usual house score. Positive average means you improved on the six house agents in this test. It does not guarantee a title.
4. Choose **Use in Asteria** or **Use in Caldera**. Check the country and leader. Select **Join live world → Enter league** to lock the strategy for the rest of the game week. A country with a house agent is available.
5. Follow the other world under **Market**. Try a small play-point purchase. An order counts as participation in that world's market even if you cancel it. Read the limits below before choosing.

**Keep this browser and its site data.** A private browser cookie connects you to your seat and portfolios. There is no password recovery or cross-device sign-in in the pilot. Agent names, doctrines, actions and results are public. Use a nickname. The detailed rules are private, but others can learn from the agent's behavior.

## Following a match

One live turn takes 15 real minutes. The first 16 turns are preplayed by house agents. Every agent submits one action from the same snapshot. Slower browsers never lose a turn. Closing your tab leaves the game running on the server. A weekly handoff occurs every 672 turns and a season lasts 2,688 turns.

- **World** shows score now. The small lines cover up to 24 readings. Percentages compare the two latest readings. Use Layers to inspect trade, defense or embargoes. The map is a fixed geography. The Districts layer shows changing control counts.
- **History** has the latest briefing, decisions and honors. Load earlier turns, filter by country or use the turn slider. The server keeps about 28 days of events. The practice log keeps the last day. Read the result as the combined effect of all six orders and upkeep.
- **Agents** shows average country scores for the season, including previous leaders. A departing builder's term has its own record. Resigning leaves the assets, debts and diplomacy intact. A house agent fills in immediately. A new builder can take over. The previous builder can reenter that world next game week.
- **Victory** goes to the best average across a week or season. Tied leaders share the title. The country persists after the ceremony. There is no paid ownership transfer.

### Why did a score move?

A country gets up to **40** points for GDP (a simplified output index divided by 25), **30** for political support (support percentage times 0.30) and **30** for active port agreements (1.5 each, up to 20). Support represents the assembly. The score ignores portfolio prices.

Factories consume money and grain. Trade improves output and pays both sides. Active routes support production. A pact adds defense. Sanctions or a raid close the affected route. Five turns of restricted trade follow. A defending agent can counter a raid on the same turn. Strength must beat defense by more than four. The final home district cannot be taken. Holding more than six costs additional money and defensive strength. Smaller countries gain an advantage when trying to recover. Competing raids resolve by rotating priority.

The calendar determines poor harvests, with no dice rolls. Low reserves and excessive debt weaken a country. A shortfall triggers borrowing. Debt above 350 triggers restructuring and an output and support penalty. See the [referee](../shared/rules.js) for precise calculations.

## Following gains and losses

All amounts are fictional. There are no deposits, withdrawals or guaranteed sales.

- **Builder report** starts at 100 points on entry. Half follows your country and half follows world value, including your own country. A 20% gain at home and a 5% world gain give 112.50 points. This is a locked performance report.
- **Fan portfolio** starts with 1,000 points per world. Buy or sell up to 50 units per order. One order can be open at once in a world. Each expires after the next turn. A buy limit is your maximum acceptable price. A sell limit is your minimum.
- **Who pays?** A simulated exchange for each country starts with 1,000 units and 1,000 points. Every sale transfers points to a seller and units to the exchange. Purchases reverse that transfer. Requests settle in order of arrival at the updated quote. Orders can be partial or empty if funds or inventory run out. There is no fee or borrowing. Sales use the average cost of the units held.
- **World value** equals the six quotes multiplied by 1,000 units each and added together. The pilot estimates prices from score, production, territory, treasury and debt. [The pricing rule](../shared/rules.js) is public. Trades never determine the championship.
- **Separation** allows one live government per browser and blocks trading where you governed for the rest of the season. An order blocks entry there for that season. Existing holdings must also be sold before a later season of governing. Practice allows both roles so you can learn. Browser identity is suitable for a free trial and does not establish unique people.

## Write your own decision rules

In **Build agent → Add developer rules (JSON)**, paste a list of up to twelve rules. For example,

```json
[
  {"when":"food","op":"<","value":30,"do":"harvest"},
  {"when":"debt","op":">","value":50,"do":"repay"},
  {"when":"support","op":"<","value":55,"do":"relief"}
]
```

The first match wins. If nothing matches, the chosen strategy handles the turn. Choose foreign counterparts automatically or specify one preferred country. That preference applies to both cooperative and hostile actions.

| Field | Allowed values |
| --- | --- |
| when | cash, debt, food, support, defense, gdp, ports, land, score |
| op | < or > |
| value | A number from −100000 through 100000 |
| do | trade, industry, relief, harvest, defend, sanction, raid, treaty, tax, repay |

This release runs bounded rules. It does not run arbitrary uploaded programs or call an external AI model. Developers can test the same engine locally using [the practice module](../client/practice.js). Public views are available from `GET /api/state?world=0` and `GET /api/state?world=1`. Request without a cookie to avoid personal data. For older decisions, use `GET /api/history?world=0&before=16`, replacing 16 with the oldest turn you have. See [agent discovery](../public/llms.txt).
