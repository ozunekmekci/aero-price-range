# Aero Price Range

A lightweight open-source browser extension — and native UX proposal — for **Aero** (`app.aero.xyz`) that displays concentrated-liquidity deposit bounds, the **current pool price**, a **visual range bar**, and the **distance to re-enter range** in **USDC per token**.

> **Main Goal:** This project was built as a working proof of concept to encourage the Aero team to add a native quote-direction toggle and live range bar directly to the Deposit Overview.
>
> **Read the illustrated UX report:** [**UX-PROPOSAL.md**](UX-PROPOSAL.md)

![Before vs. After comparison on a real Base NVDAc / USDC position](assets/before-after.png)

---

## Why This Exists

On concentrated-liquidity pairs where `USDC` is `token0` (for example, tokenized equities like `NVDAc / USDC`), Aero displays bounds such as `0.007269–0.007335 NVDAc / USDC` and a binary `Out of Range` label without showing the current spot price.

**Aero Price Range** solves this right inside the Deposit Overview card:

- **Consistent human-readable unit:** Shows `Lower bound`, `Current pool price`, and `Upper bound` in **`USDC per token`** (e.g. `136.34` – `136.16` – `137.57 USDC per NVDAc`).
- **Instant range visibility:** Plots the current spot price against the active band and labels the state **`Below range`**, **`In range`**, or **`Above range`**.
- **Actionable distance to entry:** When out of range, calculates the exact USDC and percentage move needed to reach the nearer boundary.
- **Exact on-chain precision:** Reads position ticks and live `slot0` price directly from Base contracts so boundaries never drift from rounded UI numbers.

![All four position states rendered by Aero Price Range](assets/states-grid.png)

---

## Proposed Native Feature for Aero

Instead of relying on an extension, Aero's `DepositSummary` already has access to `tickLower`, `tickUpper`, and live `pool` state — meaning a native quote toggle and compact range bar require **zero extra RPC calls**.

See [**UX-PROPOSAL.md**](UX-PROPOSAL.md) for the full visual breakdown, before/after comparison, and engineering notes.

![Suggested native integration concept for Aero Deposit Overview](assets/native-aero-proposal.png)

---

## Install the Extension (Chrome / Brave / Edge / Chromium)

1. Download and extract the ZIP from the [**latest release**](https://github.com/ozunekmekci/aero-price-range/releases/latest) (or clone this repository).
2. Open `chrome://extensions` in your Chromium browser and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Reload `https://app.aero.xyz` and open any concentrated-liquidity deposit's **Overview**.

To update an unpacked installation, replace the folder contents with the latest release files, click **Reload** on `chrome://extensions`, and refresh Aero.

---

## How It Works, Security & Permissions

| Aspect | Detail |
| :--- | :--- |
| **Supported pages** | Content script runs only on `https://app.aero.xyz/*` and mounts only on deposit overview pages (`/deposits/...`). |
| **Live pricing (Base)** | On supported Base native-USDC concentrated-liquidity pools, the background service worker makes read-only `eth_call` requests (`token0`, `token1`, `nft`, `tickSpacing`, `positions`, `decimals`, `slot0`) to `https://mainnet.base.org/`. Refreshes every ~15 seconds while the tab is visible. |
| **Other networks** | Falls back to inverting the visible Aero `Min price` / `Max price` rows and marks bounds as approximate (`≈`). |
| **Stale data safety** | If RPC requests fail, the card preserves the last known price, marks it **`Stale price`**, shows the last successful timestamp, and retries automatically. |
| **Privacy & trust** | Zero wallet integration, zero transaction signing, zero analytics, zero third-party scripts or build dependencies. Only public contract addresses and the public position NFT ID from the URL are sent to Base RPC. |

---

## Repository Structure

```text
aero-price-range/
├── manifest.json          # Chrome Manifest V3 configuration
├── pool-price.js          # Background service worker (read-only Base RPC eth_call)
├── price-range.js         # Content script (DOM observer, formatting, state & distance math)
├── price-range.css        # Theme-adaptive card styles (light & dark compatible)
├── UX-PROPOSAL.md         # Illustrated UX report & native feature request for Aero
├── README.md              # Project overview & install guide
├── LICENSE                # MIT License
└── assets/                # High-DPI visual examples for GitHub & Aero feedback
    ├── before-after.png
    ├── states-grid.png
    └── native-aero-proposal.png
```

---

## License

Released under the [**MIT License**](LICENSE). Contributions are welcome, and the Aero team is explicitly welcome to reuse any part of the UI or logic natively in `app.aero.xyz`.
