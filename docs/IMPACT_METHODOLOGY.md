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

For every outdoor or commute item: forecast PM2.5 for the hour it starts, compared with the highest
daytime (06:00–21:00) forecast hour:

```
lessThanPeakPercent = max(0, round((peak − pm25) / peak × 100))
```

Breathed dose scales with concentration × time × breathing rate, so moving the same activity from the
peak hour to the cleaner hour cuts the dose by that percentage ([lib/routine.ts](../lib/routine.ts)).

## CO₂e for swaps

**Transport swaps are calculated, not generated.** The model only states the modes and kilometres a
week from the household's own trips; ClearAir applies:

```
kg CO₂e per week = (factor[fromMode] − factor[toMode]) × kmPerWeek
```

| Mode                | kg CO₂e/km | Source                                                      |
| ------------------- | ---------- | ----------------------------------------------------------- |
| Walking, cycling    | 0          | no direct emissions                                         |
| Bus                 | 0.102      | UK DESNZ 2024, average local bus, per passenger-km          |
| Metro or tram       | 0.029      | UK DESNZ 2024, light rail and tram, per passenger-km        |
| Auto-rickshaw (CNG) | 0.108      | India GHG Programme 2015, CNG three-wheeler, per vehicle-km |
| Motorcycle/scooter  | 0.083      | UK DESNZ 2024, small motorbike, per vehicle-km              |
| Petrol car          | 0.164      | UK DESNZ 2024, average petrol car, per vehicle-km           |
| Diesel car          | 0.168      | UK DESNZ 2024, average diesel car, per vehicle-km           |
| Electric car        | 0.107      | 0.15 kWh/km × 0.71 kg CO₂/kWh (India CEA grid average)      |

Private vehicles assume the traveller drives alone. Factors live in
[lib/emissionFactors.ts](../lib/emissionFactors.ts); the maths in [lib/impact.ts](../lib/impact.ts).

**Other swaps** (heating, cooking, waste burning, energy) depend on appliance and fuel details the
intake does not collect, so the model gives an estimate with a one-line basis. The UI badges these
**AI estimate** and the tally reports them separately from calculated savings.

## Commitment tally

```
yearly kg = round((Σ calculated + Σ estimated kg per week) × 52)
equivalent petrol-car km = round(yearly kg ÷ 0.164)
```

## Purifier sizing

AHAM guidance targets about five clean-air changes an hour:

```
CADR (m³/h) = floor area (m²) × ceiling height (m) × 5;   CFM = m³/h ÷ 1.699
```

Inputs are clamped to 4–200 m² and 2–6 m ([lib/purifier.ts](../lib/purifier.ts)).
