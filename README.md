<p align="center"><img src="./public/logo-full.png" alt="Borsly Logo" width="180" /></p>

# Borsly — 24/7 Solana Stocks, Dollar Savings & Real Stock Guard

**Live App:** [https://borsly.vercel.app/](https://borsly.vercel.app/)<br>
**Demo Video (2m 05s):** [Watch on Google Drive](https://drive.google.com/file/d/13VTspXh66ZoABg2QwbSDkY3etYKg4Urr/view)<br>
**Hackathon Track:** CoinGecko × Superteam Long Tail Hackathon — **Consumer Track**<br>
**Build Timeline:** Built from scratch starting **December 1, 2026** specifically for this hackathon.

**Borsly** is a beginner-friendly Solana consumer web app that helps everyday users worldwide check real onchain liquidity and estimated price impact *before* buying tokenized stocks (`NVDAx`, `TSLAx`, `AAPLx`, `SPYx`, `QQQx`, etc.) or US Treasury dollar savings (`USDY`), lock crypto profits from their Solana wallet into equities, and verify official RWA mint contracts against fake tickers and Stonk memecoins.

> Market and onchain data powered by [CoinGecko API](https://www.coingecko.com/en/api) • Non-custodial Solana interface routing quotes via Jupiter.

---

## Screenshots

| 24/7 Stock Desk & 4-Step Slippage Curve | Live Jupiter Quote Modal |
| :---: | :---: |
| ![24/7 Stock Desk](./public/screenshots/stock-desk.png) | ![Live Jupiter Quote](./public/screenshots/jupiter-quote.png) |

| Crypto-to-Stock Profit Locker (Live Wallet Balances) | Stock Guard & Live Stonks Radar |
| :---: | :---: |
| ![Lock Profit](./public/screenshots/lock-profit.png) | ![Stock Guard & Stonks Radar](./public/screenshots/stock-guard2.png) |

---

## Key Features

1. **24/7 Stock Desk & Dollar Savings (`USDY`):**
   - Enter any order size in **14 global currencies** (`USD`, `EUR`, `GBP`, `CAD`, `AUD`, `INR`, `TRY`, `JPY`, `CNY`, `AED`, `BRL`, `ARS`, `NGN`, `ZAR`) using live CoinGecko FX rates.
   - Plain-English execution verdict (**Clean Fill `< 0.5%`** / **Split Order `0.5%–2%`** / **Too Thin `> 2%`**), a clickable **4-tier slippage curve** (`$100`, `$500`, `$2.5K`, `$10K`), and 7-day price sparklines.
   - One-click **Weekend Stress Preview** (`-45%` pool depth — clearly marked as an *illustrative what-if scenario, not a forecast*) so users can see how thinner off-hours liquidity impacts larger orders.
   - Transparent per-card DEX pool venue (`Raydium CLMM`, `Orca Whirlpool`, `Meteora DLMM`), timestamp, `Live` vs. `Snapshot` status badge, and GeckoTerminal pool link.

2. **Crypto-to-Stock Profit Locker:**
   - Connect any browser **Solana wallet** extension — or paste any Solana address in **Read-Only Watch** mode — to load real holdings via CoinGecko's Solana Wallet Balances API.
   - Drag a simple slider to allocate a slice of `SOL`, `USDC`, or other tokens into verified stocks (`TSLAx` default) or `USDY`, inspect combined two-leg price impact, fetch a live Jupiter route quote, or copy a shareable **Solana Blink** URL.

3. **Real Stock Guard & Live Stonks Radar:**
   - Character-by-character verification against **13 verified Solana SPL / Token-2022 RWA mint addresses** (Backed xStocks, Ondo `USDY`, PreStocks `OPENAI` & `SPACEX`) with Solscan links and custody-aware holder notes.
   - Paste any Solana mint address to inspect live onchain pool liquidity, top-10 holder concentration, and GT Score.
   - Live **Stonks Radar** powered by CoinGecko's Analyst-only `quote_token_preset=rwa_stock` megafilter, flagging memecoin pools paired against tokenized stocks (e.g., `MEME / NVDAx`) so newcomers never buy them thinking they are real equities.

---

## How We Estimate Slippage (and Live Jupiter Verification)

Solana tokenized stock pools primarily use concentrated liquidity (**Raydium CLMM**, **Orca Whirlpool**, **Meteora DLMM**), where liquidity is denser near spot than in a classic constant-product AMM (`x * y = k`).

- **Fast Card Preview (`Est. Price Impact` & 4-Tier Curve):** To display instant multi-tier impact curves across all 13 assets without hammering swap routers, Borsly estimates active spot liquidity as `35%` of total pool reserve depth (`reserve_in_usd` from CoinGecko) and computes `orderUsd / (activeDepth + orderUsd)`. Every card explicitly labels this number as an **Estimate (`Est.`)**.
- **Exact Live Route Verification (`/api/quote`):** Clicking **Get Quote on Jupiter** on any card calls our server-side Jupiter Quote proxy (`lite-api.jup.ag/swap/v1/quote`) for the exact live CLMM output amount, real price impact, and pool route, then hands off non-custodial execution directly to `jup.ag/swap/...`.
- **Weekend Stress Toggle:** Applies an illustrative `-45%` depth reduction across pool depth and the 4-tier slippage curve to help beginners visualize off-hours liquidity risk. It is a stress-test preview, not a market prediction.

---

## Verified RWA Registry Provenance

The 13 verified Solana mint addresses in `src/data/registry.js` (10 Backed xStocks equities/ETFs, Ondo `USDY`, and PreStocks `OPENAI` & `SPACEX`) were verified character-by-character against official Backed Finance xStocks, Ondo Finance, and PreStocks documentation and cross-checked on Solscan and CoinGecko on **December 10, 2026**.

---

## How CoinGecko API is Used

All CoinGecko calls run **strictly server-side** inside `/api/*` serverless routes (zero API keys exposed in the browser) with `Cache-Control: s-maxage=45, stale-while-revalidate=90` edge caching and short in-memory caching. Every endpoint below is actively called in `/api/*` and inspectable inside the app's **API X-Ray** modal:

| Endpoint | Purpose in Borsly |
| :--- | :--- |
| `GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` | Live USD prices, 24h volume, 24h change, primary DEX venue, pool creation age, and reserve depth |
| `GET /onchain/networks/solana/pools/{pool_address}/ohlcv/day?aggregate=1&limit=7` | 7-day price sparklines on every Stock Desk card |
| `GET /rwas/markets?vs_currency=usd&per_page=250` | Reference pricing to compute live Solana DEX vs. reference spreads (displays `—` when no live reference feed matches) |
| `GET /onchain/pools/megafilter?networks=solana&quote_token_preset=rwa_stock` | Live **Stonks Radar** detecting memecoin pools paired against tokenized stocks |
| `GET /onchain/networks/solana/tokens/{address}/info` | Live Top-10 holder concentration and GT Score for registry cards and custom mint checks |
| `GET /onchain/wallets/{address}/balances?networks=solana&per_page=50` | Live Solana wallet balances in **Lock Profit** (connected wallet or read-only address watch) |
| `GET /simple/price?ids=usd-coin&vs_currencies=usd,eur,gbp,...` | Live FX conversion across 14 global currencies |

---

## How Solana is Used

- **Verified SPL & Token-2022 Registry:** Exact Base58 verification of official Solana RWA mints with direct Solscan and GeckoTerminal links.
- **Solana Wallet Connection & Read-Only Watch:** Native browser Solana wallet connection plus read-only lookup for any Solana public key.
- **Live Jupiter Quote Routing:** Server-side `/api/quote` proxy fetches real Jupiter CLMM routes and opens non-custodial swaps directly on Jupiter.
- **Solana Blinks:** One-click copyable Solana Action / Blink link for any Profit Locker swap route.

---

## Local Setup (Windows PowerShell / macOS / Linux)

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Copy `.env.example` to `.env.local` and add your CoinGecko Analyst API key:
   ```powershell
   Copy-Item .env.example .env.local
   ```
   Edit `.env.local`:
   ```env
   COINGECKO_API_KEY=your-analyst-key-here
   COINGECKO_API_TIER=pro
   ```
3. Run the app (Vite serves both the React frontend and `/api/*` routes on `http://localhost:5173`):
   ```powershell
   npm run dev
   ```

> **Snapshot Fallback & Post-Hackathon Continuity:** If `COINGECKO_API_KEY` is omitted or expires (e.g., after the Dec 31 hackathon Analyst window), Borsly automatically falls back to a clearly labeled `Cached Snapshot (Baseline: Dec 10, 2026)` mode rather than failing or displaying unlabeled data.

---

## Deploying to Vercel

1. Push this repository to GitHub (`.env.local` is gitignored — never commit API keys).
2. Deploy via the Vercel dashboard or CLI (`npx vercel`), selecting framework **Vite**.
3. Add `COINGECKO_API_KEY` and `COINGECKO_API_TIER=pro` in **Project Settings → Environment Variables**.
4. Run `npx vercel --prod` (or trigger a production deploy).

---

## Disclaimer & Regional Eligibility

- **Not Financial Advice:** Borsly is an informational and non-custodial routing interface. It does not custody funds, issue securities, or provide investment advice.
- **Regional & Transfer Restrictions:** Tokenized equities (`xStocks`), US Treasury tokens (`USDY`), and pre-IPO SPV tokens (`OPENAI`, `SPACEX`) are subject to issuer terms, transfer restrictions, and jurisdictional limits (including restrictions for US persons). Always verify eligibility before trading.
