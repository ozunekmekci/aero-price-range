# Aero Price Range

Open-source Chromium extension and native UX proposal for **Aero** (`app.aero.xyz`). On concentrated-liquidity deposit overviews, it shows the **current pool price**, exact **Min / Max bounds** in **`USDC / token`**, an **unrolled 3-ring Aero range bar**, and the **move needed to enter range**.

The main goal of this repository is to propose adding these controls natively to Aero's Deposit Overview. Read the full report in [**UX-PROPOSAL.md**](UX-PROPOSAL.md).

![Deposit Overview comparison on Base NVDAc / USDC position #7258950](assets/before-after.png)

## What it adds

- **Consistent `USDC / token` quote:** Shows live spot price and tick-exact `Min` / `Max` bounds in the same unit (for example `136.16` against `136.34–137.57 USDC / NVDAc`).
- **Directional status:** Labels `In Range`, `Below Range`, `Above Range`, or `Stale` in Aero's existing status colors (`text-green-50`, `text-red-50`, `text-accent-50`).
- **Unrolled 3-ring bar & adaptive price ruler:** Plots the active range and live spot price proportionally on three parallel ribbons using Aero's official logo colors (`#154AFA`, `#8C9FFF`, `#FF1100`), anchored over a light-gray caliper ruler that picks clean round steps (`1, 2, 5 × 10ⁿ`, such as `135–139` or `125–140`).
- **Structured distance row:** When out of range, adds a `To enter range` summary row showing exact direction, USDC delta, and percent (e.g. `↑ +0.18 USDC (+0.13%)`). Hidden when `In Range`.
- **Native Aero theme support:** Reads Aero's live CSS custom properties (`--color-background`, `--color-accent-*`, `--color-green-50`, `--color-red-50`) and `ShadowCard` bottom lip, adapting automatically to both dark and light themes.

![Position states and adaptive price ruler: Below Range, In Range, Above Range, Stale](assets/states-grid.png)

## Proposed native integration for Aero

Aero already ships a `Flip price direction` control on create-deposit (`DepositPriceRange`), and `DepositSummary` already has `tickLower`, `tickUpper`, and live `pool` state — so native support requires zero extra RPC calls. See [**UX-PROPOSAL.md**](UX-PROPOSAL.md).

![Proposed native Deposit Overview layout](assets/native-aero-proposal.png)

## Install (Chrome / Brave / Edge / Chromium)

1. Download and extract the ZIP from the [**latest release**](https://github.com/ozunekmekci/aero-price-range/releases/latest) (or clone this repo).
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Reload `https://app.aero.xyz` and open a concentrated-liquidity position's **Overview**.

## Data source & permissions

| Aspect | Detail |
| :--- | :--- |
| **Scope** | Runs only on `https://app.aero.xyz/*` and mounts only on deposit overview pages (`/deposits/...`). Unmounts cleanly on `/increase`, `/withdraw`, `/upgrade`, and other routes. |
| **Live Base pricing** | On supported Base native-USDC concentrated-liquidity pools (Slipstream v1 and v2/MetaDEX), the background service worker makes read-only `eth_call` requests (`token0`, `token1`, `nft`, `tickSpacing`, `positions`, `decimals`, `slot0`) to `https://mainnet.base.org/`. Refreshes every ~15s while the tab is visible. |
| **Full-range & tight ranges** | Detects min/max usable ticks on Base to display `0` / `∞` and hide the proportional bar while keeping live spot price visible. Expands decimal precision automatically if rounded bounds collide. |
| **Other networks** | Falls back to Aero's visible `Min price` / `Max price` rows (including subscript zeros like `0.0₄198` and `0`–`∞`) and labels bounds `Approx.` (`≈`). |
| **Stale handling** | If Base RPC fails, keeps the last known price, dims the range bar, labels `Stale` with the last check time, and retries automatically. |
| **Privacy** | No wallet integration, no transaction signing, no analytics, no build step or third-party dependencies. Only public contract addresses and the public position NFT ID from the URL are sent to Base RPC. |

## Files

```text
aero-price-range/
├── manifest.json          # Chrome Manifest V3 config
├── pool-price.js          # Background service worker (read-only Base eth_call)
├── price-range.js         # Content script (DOM observer, formatting, range & delta math)
├── price-range.css        # Aero CSS token styles & 3-ring range bar (dark + light)
├── UX-PROPOSAL.md         # Illustrated UX proposal for Aero
├── README.md              # Overview & install instructions
├── LICENSE                # MIT License
└── assets/                # Visual examples
    ├── before-after.png
    ├── states-grid.png
    └── native-aero-proposal.png
```

## License

[MIT](LICENSE). The Aero team is welcome to reuse or adapt any part of the UI or logic directly in `app.aero.xyz`.
