# Impact methodology

ClearAir shows two kinds of impact: what a choice changes in the air the family **breathes**
(exposure) and what it changes in what the household **emits**. This page lists every formula and
constant behind the numbers on screen.

## Live air data

Source: [Open-Meteo](https://open-meteo.com/) Air Quality API (Copernicus CAMS models) and Forecast
API, queried for coordinates rounded to two decimals with `timezone=auto`, cached for 15 minutes per
~1 km cell ([lib/air/openMeteo.ts](../lib/air/openMeteo.ts)).

| Signal                | Rule                                                                                    | Code                                          |
| --------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------- |
| AQI category          | US EPA bands 0–50, 51–100, 101–150, 151–200, 201–300, 301+                              | [lib/aqi.ts](../lib/aqi.ts)                   |
| WHO multiple          | concentration ÷ WHO 2021 guideline (PM2.5 15, PM10 45, NO₂ 25, O₃ 100, CO 4000 µg/m³)   | [lib/air/describe.ts](../lib/air/describe.ts) |
| Main pollutant        | the pollutant with the highest WHO multiple                                             | `dominantPollutant`                           |
| Stagnant air          | wind ≤ 7 km/h and mixing-layer height ≤ 500 m (or unknown): winter inversion conditions | `isStagnant`                                  |
| Clean / smoky windows | two-hour windows starting 06:00–19:00 local, lowest and highest mean forecast PM2.5     | `outdoorWindows`                              |

## Exposure for routine items

For every outdoor or commute item: forecast PM2.5 for the hour it starts, compared with a reference
([lib/routine.ts](../lib/routine.ts)):

1. the household's **usual outing slot** when the intake names one: the mean forecast PM2.5 over that
   slot (`EXERCISE_HOURS` in [lib/constants.ts](../lib/constants.ts): early morning 05–08, morning
   08–12, afternoon 12–17, evening 17–21);
2. otherwise **the day's smokiest daytime hour** (highest forecast hour between 06:00 and 21:00).

```
lessPercent = max(0, round((reference − pm25) / reference × 100))
```

The screen says which reference was used ("27% less than your usual evening outing (220 µg/m³)").
When the item is dirtier than the reference it says so instead of showing a negative percentage. This
compares **concentrations at the start hour**; the item's duration is not modelled, so it is not a
dose in µg/m³·h.

## CO₂e for swaps

**Transport swaps are calculated, not generated.** The model only states the modes and kilometres a
week from the household's own trips; ClearAir applies:

```
kg CO₂e per week = (factor[fromMode] − factor[toMode]) × kmPerWeek
```

| Mode                | kg CO₂e/km | Source                                                      |
| ------------------- | ---------- | ----------------------------------------------------------- |
| Walking, cycling    | 0          | no direct emissions (per passenger)                         |
| Bus                 | 0.102      | UK DESNZ 2024, average local bus, per passenger-km          |
| Metro or tram       | 0.029      | UK DESNZ 2024, light rail and tram, per passenger-km        |
| Auto-rickshaw (CNG) | 0.108      | India GHG Programme 2015, CNG three-wheeler, per vehicle-km |
| Motorcycle/scooter  | 0.083      | UK DESNZ 2024, small motorbike, per vehicle-km              |
| Petrol car          | 0.164      | UK DESNZ 2024, average petrol car, per vehicle-km           |
| Diesel car          | 0.168      | UK DESNZ 2024, average diesel car, per vehicle-km           |
| Electric car        | 0.107      | 0.15 kWh/km × 0.71 kg CO₂/kWh (India CEA grid average)      |

Each factor is either **per vehicle** (petrol, diesel and electric cars, motorcycle or scooter,
auto-rickshaw: everyone aboard shares the same emissions) or **per passenger** (bus, metro, walking,
cycling: each traveller adds their own). Weekly emissions for a mode are therefore

```
per-vehicle:   factor × kmPerWeek
per-passenger: factor × kmPerWeek × travellers
```

A school run counts one adult escort plus the household's children under 12, and at least one child
when none are listed (`schoolRunTravellers` in [lib/household.ts](../lib/household.ts)); the commute
counts one traveller. Swapping a school-run car for the bus therefore compares one car with
`1 + children` bus passengers, and can be negative. Factors live in
[lib/emissionFactors.ts](../lib/emissionFactors.ts); the maths in [lib/impact.ts](../lib/impact.ts).

**Other swaps** (heating, cooking, waste burning, energy) depend on appliance and fuel details the
intake does not collect, so the model gives an estimate with a one-line basis. The UI badges these
**AI estimate** and the tally reports them separately from calculated savings.

## Commitment tally

Calculated and AI-estimated figures are **never blended**; each has its own weekly and yearly total
([lib/impact.ts](../lib/impact.ts)):

```
calculated yearly kg = round(Σ calculated kg per week × 52)
estimated yearly kg  = round(Σ estimated kg per week × 52)
equivalent petrol-car km = round(|calculated yearly kg| ÷ 0.164)
```

Figures are signed: a positive total is **avoided**, a negative one is **added**, and the screen says
which. The petrol-car equivalent uses only the calculated total.

## Purifier sizing

AHAM guidance targets about five clean-air changes an hour:

```
CADR (m³/h) = floor area (m²) × ceiling height (m) × 5;   CFM = m³/h ÷ 1.699
```

Inputs are clamped to 4–200 m² and 2–6 m ([lib/purifier.ts](../lib/purifier.ts)).
