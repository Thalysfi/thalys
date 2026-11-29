import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import type { AssetMarketCtx } from '../data/assets';
import {
  submitLiveBasketOrders,
  type OrderLegResult,
} from '../data/hyperliquidExec';
import { THALYS_LINKS } from '../data/links';
import type { BasketDefinition } from '../data/presets';
import { planBasketOrders } from '../engine/execution';
import type { WalletState } from '../hooks/useWallet';
import { AssetChip } from './BrandMark';
import { fmtPrice, fmtUsd } from './format';

interface ExecuteBasketModalProps {
  open: boolean;
  onClose: () => void;
  basket: BasketDefinition;
  capitalUsd: number;
  contexts: Record<string, AssetMarketCtx>;
  wallet: WalletState;
}

export function ExecuteBasketModal({
  open,
  onClose,
  basket,
  capitalUsd,
  contexts,
  wallet,
}: ExecuteBasketModalProps) {
  const [slippageBps, setSlippageBps] = useState<number>(50);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [results, setResults] = useState<OrderLegResult[] | null>(null);

  const plan = useMemo(
    () =>
      planBasketOrders({
        capitalUsd,
        mode: basket.mode,
        slippageBps,
        constituents: basket.constituents,
        contexts,
        execMeta: wallet.execMeta,
        builderAddress: wallet.activeBuilderAddress,
        builderFeeTenthsBps: THALYS_LINKS.hyperliquidBuilderFeeTenthsBps,
      }),
    [
      capitalUsd,
      basket.mode,
      basket.constituents,
      slippageBps,
      contexts,
      wallet.execMeta,
      wallet.activeBuilderAddress,
    ],
  );

  async function handleExecute() {
    if (!wallet.agentKey || !plan.executable) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      const legResults = await submitLiveBasketOrders(wallet.agentKey, plan);
      setResults(legResults);
      await wallet.refreshAccount();
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Order execution failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0E1118] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#34D399]" />
                  <h3 className="text-sm font-semibold text-[#F5F3EE]">
                    Execute Basket Live · 100% Non-Custodial
                  </h3>
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-[#98A1B2]">
                  {basket.name} ({basket.ticker}) · Direct Hyperliquid &amp; HIP-3 IOC Batch Order
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#B8C0CE] transition hover:bg-white/[0.08] hover:text-[#F5F3EE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* Non-custodial guarantee + Account Equity */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.08] bg-[#090B0F] p-3.5">
                  <p className="font-mono text-[10px] uppercase text-[#98A1B2]">
                    Connected Account
                  </p>
                  {wallet.address ? (
                    <>
                      <p className="mt-1 font-mono text-xs font-semibold text-[#F5F3EE]">
                        {wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-[#34D399]">
                        Hyperliquid Equity:{' '}
                        {wallet.hlAccount ? fmtUsd(wallet.hlAccount.accountValueUsd) : 'Syncing…'}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-xs text-[#B8C0CE]">
                      Wallet not connected. Funds always stay in your own account.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#090B0F] p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[10px] uppercase text-[#98A1B2]">
                      IOC Slippage Cap
                    </p>
                    <span className="font-mono text-[10px] text-[#EAD29E]">
                      {plan.builder
                        ? `Builder Fee ${(plan.builder.f / 1000).toFixed(2)}%`
                        : '0% Builder Fee'}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono text-[11px]">
                    {[25, 50, 100].map((bps) => (
                      <button
                        key={bps}
                        type="button"
                        onClick={() => setSlippageBps(bps)}
                        className={`rounded-lg border py-1 transition ${
                          slippageBps === bps
                            ? 'border-[#D4B475]/55 bg-[#D4B475]/18 text-[#EAD29E]'
                            : 'border-white/[0.08] bg-[#0E1118] text-[#B8C0CE] hover:text-[#F5F3EE]'
                        }`}
                      >
                        {(bps / 100).toFixed(2)}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Honest Basis Mode Notice */}
              {basket.mode === 'basis' && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#D4B475]/35 bg-[#D4B475]/[0.08] p-3 text-xs text-[#F5F3EE]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#EAD29E]" />
                  <span>
                    <strong>Delta-Neutral Basis (1×):</strong> This batch executes the{' '}
                    <strong>Short Perp hedge legs (50% notional)</strong> directly on
                    Hyperliquid / HIP-3. Pair with matching Spot / kHYPE exposure to maintain a
                    hedged delta-neutral position.
                  </span>
                </div>
              )}

              {/* Blocking Validation Errors */}
              {plan.blockingErrors.length > 0 && (
                <div className="space-y-1 rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 p-3 text-xs text-[#F87171]">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider">
                    Pre-Execution Safety Check Failed
                  </p>
                  {plan.blockingErrors.map((err, i) => (
                    <p key={i}>• {err}</p>
                  ))}
                </div>
              )}

              {/* Order Legs Preview Table */}
              <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#090B0F]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.07] text-[10px] uppercase text-[#98A1B2]">
                        <th className="px-3.5 py-2.5">Asset</th>
                        <th className="px-3 py-2.5">Side</th>
                        <th className="px-3 py-2.5 text-right">Size</th>
                        <th className="px-3 py-2.5 text-right">IOC Limit Px</th>
                        <th className="px-3.5 py-2.5 text-right">Notional</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {plan.orders.map((o) => (
                        <tr key={o.ticker}>
                          <td className="px-3.5 py-2.5">
                            <div className="flex items-center gap-2">
                              <AssetChip ticker={o.ticker} size="sm" />
                              <div>
                                <span className="font-semibold text-[#F5F3EE]">{o.ticker}</span>
                                <span className="ml-1.5 text-[10px] text-[#98A1B2]">
                                  #{o.wire.a}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                o.side === 'LONG'
                                  ? 'bg-[#34D399]/15 text-[#34D399]'
                                  : 'bg-[#F87171]/15 text-[#F87171]'
                              }`}
                            >
                              {o.side}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-[#F5F3EE]">
                            {o.wire.s}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-[#B8C0CE]">
                            {fmtPrice(Number(o.wire.p))}
                          </td>
                          <td className="px-3.5 py-2.5 text-right tabular-nums text-[#F5F3EE]">
                            {fmtUsd(o.notionalUsd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between border-t border-white/[0.07] bg-[#0E1118]/70 px-3.5 py-2.5 font-mono text-[11px]">
                  <span className="text-[#98A1B2]">
                    Total Order Notional ({plan.orders.length} legs)
                  </span>
                  <span className="font-semibold tabular-nums text-[#F5F3EE]">
                    {fmtUsd(plan.totalNotionalUsd)}
                    {plan.builder && (
                      <span className="ml-2 text-[#EAD29E]">
                        (est. fee ${plan.estimatedBuilderFeeUsd.toFixed(2)})
                      </span>
                    )}
                  </span>
                </div>
              </div>

              {/* Execution Receipts */}
              {results && (
                <div className="space-y-1.5 rounded-xl border border-[#34D399]/30 bg-[#34D399]/[0.06] p-3.5 font-mono text-xs">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[#34D399]">
                    <CheckCircle2 className="h-4 w-4" />
                    Exchange Response
                  </p>
                  {results.map((r) => (
                    <div key={r.ticker} className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F5F3EE]">{r.ticker}</span>
                      <span
                        className={
                          r.status === 'filled'
                            ? 'text-[#34D399]'
                            : r.status === 'resting'
                              ? 'text-[#EAD29E]'
                              : 'text-[#F87171]'
                        }
                      >
                        {r.detail}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {(wallet.error || submitError) && (
                <div className="overflow-hidden break-words rounded-xl border border-[#F87171]/35 bg-[#F87171]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#FCA5A5]">
                  <p>{submitError || wallet.error}</p>
                  {/deposit usdc/i.test(submitError || wallet.error || '') && (
                    <a
                      href="https://app.hyperliquid.xyz/trade"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#EAD29E] underline decoration-[#D4B475]/50 underline-offset-2 hover:text-[#FFF2D1]"
                    >
                      Deposit USDC on Hyperliquid ↗
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Footer Action Bar */}
            <div className="border-t border-white/[0.08] bg-[#090B0F] px-5 py-4">
              {!wallet.address ? (
                wallet.hasInjectedWallet ? (
                  <button
                    type="button"
                    disabled={wallet.connecting}
                    onClick={() => wallet.connect()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4B475] py-3 text-sm font-semibold text-[#07080A] transition hover:bg-[#EAD29E] disabled:opacity-60"
                  >
                    {wallet.connecting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Wallet className="h-4 w-4" />
                    )}
                    {wallet.metaMaskDetected
                      ? 'Connect MetaMask to Execute'
                      : 'Connect Browser Wallet to Execute'}
                  </button>
                ) : (
                  <a
                    href="https://metamask.io/download/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4B475] py-3 text-sm font-semibold text-[#07080A] transition hover:bg-[#EAD29E]"
                  >
                    <Wallet className="h-4 w-4" />
                    Install MetaMask Extension to Execute
                  </a>
                )
              ) : !wallet.agentKey ? (
                <button
                  type="button"
                  disabled={wallet.authorizing}
                  onClick={() => wallet.authorizeSession()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4B475] py-3 text-sm font-semibold text-[#07080A] transition hover:bg-[#EAD29E] disabled:opacity-60"
                >
                  {wallet.authorizing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  Step 1: Authorize Non-Custodial Trading Session
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!plan.executable || submitting}
                  onClick={handleExecute}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#34D399] py-3 text-sm font-semibold text-[#07080A] transition hover:bg-[#6EE7B7] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Zap className="h-4 w-4" />
                  )}
                  Execute {plan.orders.length} Legs Live ({fmtUsd(plan.totalNotionalUsd)})
                </button>
              )}
              <p className="mt-2 text-center font-mono text-[10px] text-[#98A1B2]">
                Non-custodial: ephemeral session key stored in browser sessionStorage only — cannot
                withdraw or transfer funds.
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
