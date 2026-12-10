# UX Proposal: Readable Quote Direction & Live Range Context on Aero Deposit Overview

> **TL;DR** — Aero already includes a **Flip price direction** control when *creating* a deposit (`DepositPriceRange`), yet the **Deposit Overview** (`DepositSummary`) still shows fixed inverted prices like `0.007269–0.007335 NVDAc / USDC` and a binary `Out of Range` label without the current pool price. Bringing the same quote-direction flip (defaulting stablecoin pairs to `USDC per token`), **live spot price on a compact range bar**, **directional status** (`Below range` / `In range` / `Above range`), and **distance to entry** to the Deposit Overview turns a slow mental-math check into an instant decision — using data Aero's frontend already loads.

---

## 1. The Problem

When reviewing a concentrated-liquidity deposit on `app.aero.xyz` — for example, the live Base `NVDAc / USDC` position (`#7258950`, ticks `-3190` to `-3100`) — the Deposit Overview currently displays:

- **Status:** `Out of Range`
- **Min price:** `0.007269 NVDAc / USDC`
- **Max price:** `0.007335 NVDAc / USDC`

For a liquidity provider who thinks in **USD per share** (how stocks, tokens, and virtually all market charts are priced), this creates three unnecessary points of friction:

1. **Inverted mental math:** To understand the actual price range, the LP has to invert both numbers (`1 ÷ 0.007335` and `1 ÷ 0.007269`) *and* swap their order (`Min` becomes the upper USD bound, `Max` becomes the lower USD bound) to arrive at **`136.34–137.57 USDC per NVDAc`**.
2. **No directional context:** `Out of Range` tells the LP that fees have stopped, but not whether the market moved *below* or *above* their range.
3. **No live spot price or distance to entry:** Without the current pool price next to the bounds, the LP cannot tell whether the position is `0.13%` away from re-entering (wait) or `15%` away (rebalance) without opening another tab or calculator.

![Before vs. After comparison on a real Base NVDAc / USDC position](assets/before-after.png)

---

## 2. Why This UX Is Better

| LP Question | Current Aero Deposit Overview | Proposed UX |
| :--- | :--- | :--- |
| **What is my range in USD?** | Must calculate `1 / Max` and `1 / Min` manually | Shown directly as **`136.34–137.57 USDC per NVDAc`** |
| **Where is the market right now?** | Not shown on the summary card | Live pool price (**`136.16`**) plotted on a visual range bar |
| **Which side am I out on?** | Generic `Out of Range` | Explicit **`Below range`**, **`In range`**, or **`Above range`** |
| **How close am I to earning fees again?** | Must compare against external chart | Exact delta in both USDC & % (**`+0.18 USDC / 0.13%`**) |
| **Can I trust boundary accuracy?** | Inverting rounded UI prices drifts slightly (`136.33` vs `136.34`) | Derived from exact on-chain ticks; rounded only for display |

### Four UX Principles Behind This Design

1. **Human-native pricing unit:** On stablecoin pairs, LPs evaluate risk and entry/exit prices in `USDC per token`. Keeping the current price and both bounds in the same unit removes translation errors.
2. **Scan-first hierarchy:** Placing the current price above a proportional range bar lets an LP see margin to either boundary in under a second — without reading dense tables.
3. **Actionable distance, zero clutter when active:** When a position is `In range`, the card stays quiet and clean. When `Below range` or `Above range`, it surfaces the exact move needed to reach the nearer bound.
4. **Honest freshness:** If price data fails to refresh, the UI explicitly labels `Stale price` with the last successful check timestamp instead of showing outdated numbers as live.

![All four position states rendered in Aero's native design language](assets/states-grid.png)

---

## 3. Proposed Native Experience for Aero

Rather than requiring users to install a browser extension, this UX fits directly into Aero's existing **Deposit Overview** using Aero's own design tokens (`--color-accent-*`, `--color-brand-*`, `--color-green-*`, `--color-amber-*`, `ShadowCard` geometry, and `90°` brand-to-lavender sweep):

![Suggested native integration concept for Aero Deposit Overview](assets/native-aero-proposal.png)

### Four Small Native Additions

1. **Reuse Aero's existing quote-direction toggle:** Bring the `Flip price direction` pill control already built in `DepositPriceRange` into `DepositSummary`, defaulting stablecoin pairs to `USDC per token`. Flipping automatically inverts the bounds and swaps `Min` / `Max`.
2. **Directional range status:** Upgrade `Out of Range` to **`Below range`** or **`Above range`** so the status badge itself carries actionable meaning.
3. **Compact current-price range bar:** Display the current pool price and plot its marker against the active `[min, max]` band.
4. **Distance to nearest bound:** When out of range, show the exact quote-currency delta and percentage move required to re-enter the range.

---

## 4. Implementation Notes for Aero Engineers

- **Zero extra RPC calls required natively:** Aero's `DepositSummary` component already receives `position` (`tickLower`, `tickUpper`), `token0`, `token1`, and `pool` state from `DepositContext`. Computing the inverted bounds, live spot price, marker position, and distance to entry is purely client-side math on data already loaded.
- **Keep tick-exact boundary status:** Determine `Below range` / `In range` / `Above range` from exact tick comparison (`currentTick < tickLower`, `currentTick >= tickUpper`, mapped to the active quote orientation), and round prices only at render time.
- **Avoid double-rounding drift:** Derive inverted bounds directly from `position.tickLower` and `position.tickUpper` rather than inverting the already-rounded `Min price` / `Max price` strings (`1 / 0.007335 = 136.33` vs. exact tick `-3100` = `136.34`).
- **Handle edge cases cleanly:** Full-range positions (`0` to `∞`, where `tickLower <= minUsableTick` or `tickUpper >= maxUsableTick`) hide the proportional bar while still showing the readable quote unit and live pool price; very tight ranges expand decimal precision automatically when rounded bounds would otherwise collide.

---

## 5. Open-Source Reference Implementation

To validate the UX on real positions, this repository includes a lightweight, dependency-free Chrome/Chromium extension (**Aero Price Range**) styled with Aero's own CSS custom properties (supporting both Aero dark and light themes) that renders the card directly on `app.aero.xyz` deposit overviews using read-only `eth_call` queries to Base mainnet.

- **Repository:** [ozunekmekci/aero-price-range](https://github.com/ozunekmekci/aero-price-range)
- **Installation & Source:** [README.md](README.md)
- **License:** [MIT](LICENSE) — the Aero team is welcome to adopt, adapt, or reuse any part of this design or implementation directly in the app.
