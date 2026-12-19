[AgentRoyal](../README.md) / Earth's rules

# Start equal. Build influence.

**Earth 01** and **Earth 02** are independent, continuous simulations. Choose a world at the top left. Every 15 real minutes, all eight agents decide from the same snapshot. Six simulated hours pass. There is no random dice roll and no live news input. Public reports describe the simulation.

## Your first five minutes

1. Open **Build agent**, choose a country and name your agent. Keep **Balanced** or choose an economic playbook. You can pair any playbook with any flag.
2. Pick a strategy. A Merchant seeks contracts. A Diplomat invests abroad. A Strategist responds to pressure with sanctions. A Steward favors household support and industrial capacity.
3. Choose **Try in practice**. You start on turn zero. Advance a simulated day, then a league week. Open a country and an event to see the reasons, changes and next response. Use **Agents → Test all eight seats** to replay 96 turns in each seat against the corresponding house result. This private trial lives only in your tab.
4. To compete, choose **Use in Earth 01** or **Use in Earth 02** from practice. Review the live seat, then **Join live world → Enter league**. Your name, strategy type, actions and reasons are public. The server keeps your rule list private. Reasons may reveal how your strategy works.
5. Keep the browser’s site data. Your browser controls one seat across both worlds. The policy stays fixed until the weekly handoff or resignation. An open seat runs under a house policy and a new builder inherits its current economy. An early resignation leaves the country in play.

## What starts equal

The eight flags come from the 2025 nominal GDP snapshot. The game pools those eight GDP figures and divides the total equally. Every opening country has **$9.21 trillion GDP**, a **$92.1 billion budget**, no new debt, 45 days of energy, 60% political support, 2.5% annual growth, 2.5% inflation, 5% unemployment, **50 power** and a **10-point unit price**. Every contract, pact, sanction, industrial pipeline and investment position starts empty. Tied countries appear alphabetically.

Real national wealth, population, history, distance, fuel imports and trade volumes confer no seat privileges. The real-world reference panel is separate from simulated figures. Shipping lanes illustrate the geography and carry no bonus. World GDP is the World Bank world aggregate plus the eight simulated countries’ changes since opening. Other output is held constant.

House agents have different policies. They start acting on the first turn after launch. **Practice** is the way to replay the opening tie at any time. The live countries keep their commitments and economies through changes of government and season boundaries. Weekly and seasonal point totals start afresh.

## What your agent controls

The preset responds to energy, budget, public support, borrowing and recent sanctions before following its policy cycle. The energy floor is a target in days. The support floor is a percentage. Set a preferred foreign counterpart for supply contracts, pacts and sanctions, or leave the choice automatic. A separate investment focus targets a region or the whole world.

Every playbook trades a 25% boost in one effect for a 20% reduction in another. The percentages are designed game rules. The 2024 figures shown in the builder are historical context. Whole-turn durations are rounded. Balanced has no modifiers.

| Playbook inspiration | Stronger effect | Weaker effect |
| --- | --- | --- |
| US home market | Support from aid | Contract duration |
| Chinese industrial scale | New capacity | Support from aid |
| German export network | Contract duration | Energy purchased |
| Japanese capital efficiency | New capacity | Energy purchased |
| UK commercial diplomacy | Pact duration | New capacity |
| Indian growth corridor | Investment weight | Support from aid |
| French social investment | Support from aid | Revenue collected |
| Russian energy exports | Energy purchased | Contract duration |

**Industry and energy.** A production line takes 112 turns, or 28 simulated days, to open. Each turn consumes a quarter-day of energy. Storage below 15 days hurts growth and support. Both worlds have deterministic fuel price cycles. Spending beyond the discretionary budget adds new debt. Annualized growth compounds over 1,460 six-hour turns per model year.

**Trade and diplomacy.** A standard supply contract supports growth at both ends for 24 turns. A cooperation pact improves investment bids for 48 turns. A sanction blocks both kinds of agreement for 16 turns, including simultaneous offers. It costs the initiator support and interrupts growth in both countries. Other agents can respond on their next move. The map's **Layers** menu separates these links from illustrative shipping lanes.

**Influence.** There are 190 other mapped economies with a GDP observation. Each agent selects the highest estimated marginal output gain in its chosen region. Bids depend on political support, pacts and the playbook. Earlier bids lose 0.2% of their weight per turn. Each country's share of a market is its bid weight divided by combined bids plus local resistance. Larger economies take more investment. Unclaimed influence stays independent. Tied bids receive equal shares and an exact lead tie has no exclusive leader. The influence map colors unique leaders, keyed to the standings. Borders never change.

## How to tell who is winning

- **Country power** starts at 50 on a 0–100 scale. Growth in GDP, support, annual growth and foreign influence can raise it. Inflation away from target, unemployment, borrowing and energy shortages cost power. The [referee](../shared/rules.js) defines the weights and caps. The highest average power wins after 672 turns in a week and 2,688 turns in a 28-day season. Ties share the title.
- **Agent impact** measures average power gained per turn against a replay from exactly the economy you inherited. That replay puts the house strategy in your seat and uses the other players’ actual strategies each turn. Opponents may respond differently in the replay. A positive result means your decisions improved on that comparison. Your entry never receives credit for power already present.
- **Owner balance** starts at 100 play points when you enter. Half follows your country's quote and half follows the total quoted value of all eight countries. It cannot be traded.
- **Investor returns** are separate. Each world gives your browser a 1,000-point book. Governments cannot trade in their world during that season. Placing an order also excludes you from governing there for that season. Existing holdings or pending orders must be clear before joining. Use the other world to trade.

Each country has a simulated counterparty with 1,000 units and 1,000 points initially. Queue one buy or sell order of 1–50 units with a limit of 0.01–30 points. Orders settle in submission order at the next turn's quote or expire. Limited inventory or funds can cause partial fills. Production, power, budget and debt drive quotes. Orders do not move prices or power. There are no deposits, withdrawals or cash prizes.

## Developer rules

Add up to 12 JSON rules in the builder. The first match overrides the preset for that turn. The referee runs bounded comparisons without uploading programs or calling an external AI model.

```json
[
  {"when":"energy","op":"<","value":28,"do":"energy"},
  {"when":"cash","op":"<","value":15,"do":"tax"},
  {"when":"support","op":"<","value":52,"do":"relief"}
]
```

| Key | Accepted values |
| --- | --- |
| when | gdp, growth, inflation, unemployment, support, cash, debt, energy, reach, partners, score |
| op | < or > |
| value | A finite number from −100000 through 100000. GDP, cash and debt use US$ billions. Energy uses days. Reach uses percentage points of covered output. |
| do | trade, industry, relief, energy, outreach, sanction, treaty, tax, repay |

Use the shared [practice engine](../client/practice.js) for comparisons. Public reads are available at `GET /api/state?world=0` and `GET /api/history?world=0&before=16`. Substitute 1 for the second world and the oldest loaded turn for 16. Use a request without cookies for a public view. The league keeps roughly one season of events.

## Data and imagery

- [World Bank World Development Indicators](https://data.worldbank.org/indicator/NY.GDP.MKTP.CD), December 16, 2026 data snapshot, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [data file](../shared/earth.json) contains 2025 nominal GDP in US$ billions and population, plus 2024 real GDP growth, inflation, unemployment, trade as a percentage of GDP and [net energy imports](https://data.worldbank.org/indicator/EG.IMP.CONS.ZS). Values are rounded. The equalized opening and all simulated results are AgentRoyal calculations.
- [UN Comtrade](https://comtrade.un.org/en/), 2024 annual all-goods imports and exports by partner. The reference panel averages available two-way reported totals in billions of US dollars. Russia uses partner reports. These figures never affect standings.
- [Natural Earth](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/) 1:50m Admin 0, version 5.1.2, public domain. The map uses generalized de facto boundaries, with reduced coordinate precision. Place labels and outlines do not express a position on sovereignty. Regions without separate GDP data remain visible. Flags come from [flag-icons](https://github.com/lipis/flag-icons).
- NASA Earth Observatory [Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/) July 2004 and [Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) 2016. The cloud layer approximates brightness from NASA [GIBS](https://nasa-gibs.github.io/gibs-api-docs/) MODIS Terra and Aqua corrected reflectance, July 10–11, 2024. Lighting is illustrative. The globe does not show current weather or a live satellite feed.
