# Quote Direction & Live Range Context on Aero Deposit Overview

Aero already has a **Flip price direction** control when creating a deposit (`DepositPriceRange`), while the **Deposit Overview** (`DepositSummary`) still shows fixed inverted bounds on pools where `USDC` is `token0` (such as `0.007269–0.007335 NVDAc / USDC`) and a binary `Out of Range` label with no current pool price.

This proposal outlines a small native addition to `DepositSummary` using data Aero's frontend already loads:

- Reuse the existing quote-direction flip (defaulting stablecoin pairs to `USDC / token`).
- Show `Below Range`, `In Range`, or `Above Range` in Aero's existing status text style.
- Plot the live pool price and active band proportionally on an unrolled 3-ring range bar (`#154AFA`, `#8C9FFF`, `#FF1100`) over an adaptive round-step price ruler (`1, 2, 5 × 10ⁿ`).
- When out of range, add a summary row for distance to the nearer bound (`↑ +0.18 USDC (+0.13%)`).

## 1. Current friction

On a real Base `NVDAc / USDC` position (`#7258950`, ticks `-3190` to `-3100`), the Deposit Overview shows:

- `Status`: `Out of Range`
- `Min price`: `0.007269 NVDAc / USDC`
- `Max price`: `0.007335 NVDAc / USDC`

To check the position in USD per share, an LP currently has to:

1. Invert both bounds (`1 / 0.007335`, `1 / 0.007269`) and swap their order to get `136.34–137.57 USDC / NVDAc`.
2. Look up the live `USDC / NVDAc` price elsewhere to see which side of the range the market is on.
3. Calculate how far the price is from re-entering to decide whether to wait or rebalance.

![Deposit Overview comparison on Base NVDAc / USDC position #7258950](assets/before-after.png)

## 2. Comparison

| Check | Current Deposit Overview | Proposed |
| :--- | :--- | :--- |
| Range in USD | Manual `1 / Max` and `1 / Min` | `136.34–137.57 USDC / NVDAc` |
| Current pool price | Not shown | `136.16 USDC / NVDAc` on the range bar |
| Out-of-range direction | `Out of Range` | `Below Range` or `Above Range` |
| Distance to entry | Not shown | `To enter range: ↑ +0.18 USDC (+0.13%)` |
| Boundary accuracy | Inverting rounded UI text drifts (`136.33` vs `136.34`) | Computed directly from position ticks |

## 3. States

The card uses Aero's existing typography, `ShadowCard` geometry, and `text-green-50` / `text-red-50` / `text-accent-50` status classes without extra chrome. Underneath the 3-ring bar, a subtle gray caliper ruler adapts to round intervals (`135–139` when spot is near the range; `125–140` in steps of 5 as price moves further away). When `In Range`, the distance row is omitted. When RPC refreshes fail, the range bar dims and the row marks `Base · Stale` with the last successful timestamp.

![Position states and adaptive price ruler: Below Range, In Range, Above Range, Stale](assets/states-grid.png)

## 4. Proposed native integration

![Proposed native Deposit Overview layout](assets/native-aero-proposal.png)

### Implementation notes

- **No extra RPC calls natively:** `DepositSummary` already receives `position` (`tickLower`, `tickUpper`), `token0`, `token1`, and `pool` state from `DepositContext`. Quote inversion, spot placement, and distance to entry are pure client-side calculations on existing state.
- **Tick-exact status:** Compute `Below Range` / `In Range` / `Above Range` from exact tick comparison (`currentTick < tickLower` and `currentTick >= tickUpper`, mapped to the active quote direction) and round only for display.
- **Avoid double-rounding:** Derive inverted bounds directly from `tickLower` and `tickUpper` rather than inverting the rounded `Min price` / `Max price` display strings.
- **Edge cases:** Hide the proportional bar on full-range positions (`0` to `∞` where `tickLower <= minUsableTick` or `tickUpper >= maxUsableTick`) while keeping the quote unit and live spot price visible. Expand decimal precision automatically when rounded bounds would otherwise collide with each other or with spot price.

## 5. Reference extension

This repository includes a dependency-free Chromium extension (**Aero Price Range**) that implements the card on `app.aero.xyz` using read-only `eth_call` requests to Base mainnet and Aero's live CSS custom properties (supporting both dark and light themes).

- Source & install: [README.md](README.md)
- License: [MIT](LICENSE) — free for Aero to adopt or adapt directly.
