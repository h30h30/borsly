import { SOLANA_BASE_MINTS } from '../src/data/registry.js';
import { setCors } from './_coingecko.js';

export default async function handler(req, res) {
  setCors(res);
  const inputMint = (req.query?.inputMint || SOLANA_BASE_MINTS.USDC).trim();
  const outputMint = (req.query?.outputMint || '').trim();
  const amountUsd = Number(req.query?.amountUsd || 100);
  const inputDecimals = Number(req.query?.inputDecimals || 6);
  const rawAmount = req.query?.amount
    ? String(req.query.amount)
    : String(Math.max(1, Math.round(amountUsd * 10 ** inputDecimals)));

  if (!outputMint) {
    return res.status(400).json({ error: 'outputMint is required' });
  }

  const base = process.env.JUPITER_QUOTE_API || 'https://lite-api.jup.ag/swap/v1/quote';
  const url = `${base}?inputMint=${encodeURIComponent(inputMint)}&outputMint=${encodeURIComponent(outputMint)}&amount=${encodeURIComponent(rawAmount)}&slippageBps=50`;

  try {
    const resp = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(6500),
    });
    if (!resp.ok) {
      return res.status(200).json({
        ok: false,
        dataMode: 'estimate',
        reason: `Jupiter HTTP ${resp.status}`,
      });
    }
    const q = await resp.json();
    const impactPct = q.priceImpactPct != null ? Math.abs(Number(q.priceImpactPct) * 100) : null;
    const routes = Array.isArray(q.routePlan)
      ? q.routePlan.map((r) => r?.swapInfo?.label).filter(Boolean)
      : [];

    return res.status(200).json({
      ok: true,
      dataMode: 'live',
      fetchedAt: new Date().toISOString(),
      inAmount: q.inAmount,
      outAmount: q.outAmount,
      priceImpactPct: impactPct,
      routeLabels: [...new Set(routes)],
      jupUrl: `https://jup.ag/swap/${inputMint}-${outputMint}`,
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      dataMode: 'estimate',
      reason: err.message || 'JUPITER_UNREACHABLE',
      jupUrl: `https://jup.ag/swap/${inputMint}-${outputMint}`,
    });
  }
}
