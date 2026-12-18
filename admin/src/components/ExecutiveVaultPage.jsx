import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowUpRight,
  RefreshCw,
  Copy,
  Check,
  QrCode,
  ExternalLink,
  ShieldCheck,
  X,
  Wallet
} from 'lucide-react';
import { useTonAddress, useTonConnectUI } from '@tonconnect/ui-react';

function fmtTime(ts) {
  if (!ts) return '—';
  const ms = ts?._seconds ? ts._seconds * 1000 : (typeof ts === 'number' ? ts : new Date(ts).getTime());
  if (!ms || Number.isNaN(ms)) return '—';
  return new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function ExecutiveVaultPage({ useBotDataHook, useOrdersDataHook, useThemeHook, apiBase }) {
  const navigate = useNavigate();
  const { data, refreshing, refresh } = useBotDataHook();
  const { orders, refreshing: ordersRefreshing, refreshOrders } = useOrdersDataHook();
  const { theme } = useThemeHook();
  const isDark = theme === 'dark';
  const userTonAddress = useTonAddress();
  const [tonConnectUI] = useTonConnectUI();

  const [activityTab, setActivityTab] = useState('all'); // 'all' | 'deposits' | 'withdrawals'
  const [copiedKey, setCopiedKey] = useState('');
  const [toast, setToast] = useState({ msg: '', err: false });

  // Modals (Zero Auto-Swap, ONLY 2 Real Networks: TON & BEP-20!)
  const [depositModal, setDepositModal] = useState({ open: false, net: 'TON', asset: 'GRAM', amount: '' });
  const [withdrawModal, setWithdrawModal] = useState({ open: false, net: 'TON', asset: 'GRAM', amount: '', totp: '' });
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const showToast = (msg, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast({ msg: '', err: false }), 3500);
  };

  const copyAddr = (txt, key, label) => {
    if (!txt) return;
    navigator.clipboard?.writeText(String(txt)).catch(() => {});
    setCopiedKey(key);
    showToast(`${label} copied`);
    setTimeout(() => setCopiedKey(''), 1600);
  };

  const gramBal = parseFloat(data.gramBalance || data.tonNativeBalance || data.tonBalance || 0) || 0;
  const tonUsdt = parseFloat(data.tonUsdtBalance || 0) || 0;
  const bepUsdt = parseFloat(data.bep20UsdtBalance || 0) || 0;
  const bnbBal = parseFloat(data.evmBalance || data.networkBalances?.BEP20?.native || 0) || 0;
  const liveGramBdt = parseFloat(data.gramBuyRateBdt || data.gramRateBdt || 135) || 135;
  const liveUsdtBdt = parseFloat(data.usdtBuyRateBdt || data.usdtRateBdt || 130) || 130;
  const gramBdt = gramBal * liveGramBdt;
  const usdtBdt = (tonUsdt + bepUsdt) * liveUsdtBdt;
  const totalBdt = gramBdt + usdtBdt;
  const gramPct = totalBdt > 0 ? Math.round((gramBdt / totalBdt) * 100) : 50;

  // Unified Modern Deposit & Withdraw Ledger (replaces old boring history!)
  const ledgerRows = useMemo(() => {
    const getMs = (ts) => (ts?._seconds ? ts._seconds * 1000 : (typeof ts === 'number' ? ts : (ts ? new Date(ts).getTime() : 0)));
    const deposits = (orders.sells || []).map((s, i) => ({
      id: s.id || `dep_${i}`,
      kind: 'DEPOSIT',
      asset: (s.asset || 'GRAM').toUpperCase(),
      network: (s.network || 'TON').toUpperCase(),
      amount: Number(s.cryptoAmount || s.amount || 0),
      bdt: Number(s.bdtAmount || 0),
      status: s.status || 'completed',
      hash: s.txHash || s.sellCode || s.id || '',
      ts: getMs(s.timestamp)
    }));
    const payouts = (orders.buys || []).filter(b => b.type !== 'add_money').map((b, i) => ({
      id: b.id || `wth_${i}`,
      kind: 'WITHDRAW',
      asset: (b.asset || 'GRAM').toUpperCase(),
      network: (b.network || 'TON').toUpperCase(),
      amount: Number(b.cryptoAmount || b.amount || 0),
      bdt: Number(b.bdtAmount || 0),
      status: b.status || 'pending',
      hash: b.txHash || b.trxId || b.id || '',
      ts: getMs(b.timestamp)
    }));
    const merged = [...deposits, ...payouts].sort((a, b) => b.ts - a.ts);
    if (activityTab === 'deposits') return merged.filter(r => r.kind === 'DEPOSIT').slice(0, 35);
    if (activityTab === 'withdrawals') return merged.filter(r => r.kind === 'WITHDRAW').slice(0, 35);
    return merged.slice(0, 40);
  }, [orders.sells, orders.buys, activityTab]);

  const executeTonkeeperDeposit = async () => {
    const amt = parseFloat(depositModal.amount);
    if (!amt || amt <= 0) return showToast('Enter a valid amount', true);
    if (!userTonAddress) return showToast('Connect Tonkeeper wallet in the sidebar first.', true);
    setBusy(true);
    try {
      let tx;
      if (depositModal.asset === 'GRAM' || depositModal.asset === 'TON') {
        tx = {
          validUntil: Math.floor(Date.now() / 1000) + 300,
          messages: [{ address: data.tonAddress, amount: Math.floor(amt * 1e9).toString() }]
        };
      } else {
        const r = await fetch(`${apiBase}/api/admin/build-deposit-tx`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ asset: depositModal.asset, amount: amt, userAddress: userTonAddress })
        });
        const j = await r.json();
        if (!j.success && !j.tx) throw new Error(j.error || 'Failed to build transaction');
        tx = j.tx || j;
      }
      await tonConnectUI.sendTransaction(tx);
      setDepositModal({ ...depositModal, open: false, amount: '' });
      showToast('Deposit sent via Tonkeeper!');
      setTimeout(() => refresh(), 3000);
    } catch (e) {
      showToast(e.message || 'Deposit cancelled', true);
    } finally {
      setBusy(false);
    }
  };

  const executeWithdraw = async () => {
    const amt = parseFloat(withdrawModal.amount);
    const code = String(withdrawModal.totp || '').replace(/\D/g, '').trim();
    if (!amt || amt <= 0) return showToast('সঠিক Amount লিখুন।', true);
    if (code.length !== 6) return showToast('৬-ডিজিট Google Authenticator 2FA কোড দিন।', true);
    setBusy(true);
    try {
      const r = await fetch(`${apiBase}/api/withdraw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          network: withdrawModal.net,
          asset: withdrawModal.asset,
          amount: amt,
          totpCode: code
        })
      });
      const j = await r.json();
      if (j.success) {
        setWithdrawModal({ open: false, net: 'TON', asset: 'GRAM', amount: '', totp: '' });
        showToast(j.message || 'Withdraw confirmed to Permanent Master Address!');
        setTimeout(() => { refresh(); refreshOrders(); }, 2500);
      } else {
        showToast(j.error || 'Withdrawal failed', true);
      }
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  const divider = isDark ? 'border-white/[0.08]' : 'border-slate-200/80';
  const softBg = isDark ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-slate-50/80 border-slate-200/80';

  return (
    <div className="space-y-7 pb-6">
      {toast.msg && (
        <div className={`fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full text-xs font-extrabold text-white shadow-xl ${toast.err ? 'bg-rose-600' : 'bg-purple-600'}`}>
          {toast.msg}
        </div>
      )}

      {/* 1. OPEN EDITORIAL TREASURY BALANCE HEADER (ZERO AUTO-SWAP, ZERO CARD-SOUP!) */}
      <div className={`pb-6 border-b flex flex-col lg:flex-row lg:items-end justify-between gap-5 ${divider}`}>
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-purple-600 dark:text-purple-400">
            Treasury Vault · Direct Reserve
          </p>
          <div className="mt-1.5 flex items-baseline gap-2.5 flex-wrap">
            <span className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums">
              ৳{totalBdt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="text-sm font-extrabold text-purple-600 dark:text-purple-400">BDT</span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              ≈ ${(totalBdt / liveUsdtBdt).toFixed(2)} USD
            </span>
          </div>
          {/* Crisp slim allocation bar */}
          <div className="mt-3 max-w-md flex items-center gap-3">
            <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden flex">
              <div style={{ width: `${Math.max(4, Math.min(96, gramPct))}%` }} className="h-full bg-purple-600" />
              <div style={{ width: `${Math.max(4, Math.min(96, 100 - gramPct))}%` }} className="h-full bg-emerald-500" />
            </div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {gramPct}% GRAM · {100 - gramPct}% USDT
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDepositModal({ open: true, net: 'TON', asset: 'GRAM', amount: '' })}
            className="h-10 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
          >
            <ArrowDownToLine size={14} /> Deposit
          </button>
          <button
            type="button"
            onClick={() => setWithdrawModal({ open: true, net: 'TON', asset: 'GRAM', amount: '', totp: '' })}
            className={`h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 ${
              isDark ? 'bg-white text-slate-950 hover:bg-slate-200' : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            <ArrowUpRight size={14} /> Withdraw (2FA)
          </button>
          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className={`h-10 px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${softBg}`}
          >
            <QrCode size={14} /> QR
          </button>
          <button
            type="button"
            onClick={() => { refresh(); refreshOrders(); }}
            disabled={refreshing || ordersRefreshing}
            className={`h-10 w-10 rounded-xl border inline-flex items-center justify-center cursor-pointer ${softBg}`}
          >
            <RefreshCw size={14} className={(refreshing || ordersRefreshing) ? 'animate-spin text-purple-500' : ''} />
          </button>
        </div>
      </div>

      {/* 2. ONLY 2 ACTIVE NETWORKS STRIP (TON NETWORK + BEP-20 BSC — ZERO CLUTTER!) */}
      <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 pb-6 border-b ${divider}`}>
        {/* NETWORK 1: TON NETWORK */}
        <div className={`md:pr-6 md:border-r ${divider} space-y-3`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-600" />
              <span className="text-sm font-black">TON Network</span>
              <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">GRAM &amp; USDT</span>
            </div>
            <a
              href={`https://tonviewer.com/${data.tonAddress || ''}`}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-bold text-purple-600 dark:text-purple-400 inline-flex items-center gap-1 hover:underline"
            >
              Tonviewer <ExternalLink size={11} />
            </a>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">GRAM / Gas</div>
              <div className="text-xl font-black tabular-nums mt-0.5">{gramBal.toFixed(3)}</div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">TON USDT</div>
              <div className="text-xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">${tonUsdt.toFixed(2)}</div>
            </div>
          </div>

          <div className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${softBg}`}>
            <span className="text-[11px] font-mono truncate opacity-85">{data.tonAddress || 'Loading...'}</span>
            <button
              type="button"
              onClick={() => copyAddr(data.tonAddress, 'ton', 'TON Address')}
              className="text-xs font-extrabold text-purple-600 dark:text-purple-400 inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              {copiedKey === 'ton' ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />} Copy
            </button>
          </div>
        </div>

        {/* NETWORK 2: BNB SMART CHAIN (BEP-20) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="text-sm font-black">BNB Smart Chain (BEP-20)</span>
              <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">USDT &amp; BNB</span>
            </div>
            <a
              href={`https://bscscan.com/address/${data.evmAddress || ''}`}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-bold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1 hover:underline"
            >
              BscScan <ExternalLink size={11} />
            </a>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">BEP-20 USDT</div>
              <div className="text-xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">${bepUsdt.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">BNB Gas</div>
              <div className="text-xl font-black tabular-nums mt-0.5">{bnbBal.toFixed(4)}</div>
            </div>
          </div>

          <div className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${softBg}`}>
            <span className="text-[11px] font-mono truncate opacity-85">{data.evmAddress || 'Loading...'}</span>
            <button
              type="button"
              onClick={() => copyAddr(data.evmAddress, 'evm', 'BEP-20 Address')}
              className="text-xs font-extrabold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              {copiedKey === 'evm' ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />} Copy
            </button>
          </div>
        </div>
      </div>

      {/* 3. BRAND-NEW DEPOSIT & WITHDRAW ACTIVITY LEDGER (SLEEK & MODERN!) */}
      <div>
        <div className={`flex items-center justify-between gap-3 border-b ${divider}`}>
          <div className="flex items-center gap-5">
            {[
              { id: 'all', label: 'All Activity' },
              { id: 'deposits', label: 'Deposits' },
              { id: 'withdrawals', label: 'Withdrawals' }
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActivityTab(t.id)}
                className={`pb-3 text-xs font-extrabold border-b-2 transition-all cursor-pointer ${
                  activityTab === t.id
                    ? 'border-purple-600 text-purple-600 dark:text-purple-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => navigate('/usdt-vault')}
            className="pb-3 text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
          >
            USDT Sweep Vault →
          </button>
        </div>

        <div key={activityTab} className={`tp-tab-in divide-y mt-1 ${isDark ? 'divide-white/[0.06]' : 'divide-slate-100'}`}>
          {ledgerRows.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">No recent deposit or withdrawal activity.</div>
          ) : ledgerRows.map((row) => (
            <div key={row.id} className="py-3.5 px-2 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02] rounded-xl transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  row.kind === 'DEPOSIT'
                    ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                    : 'bg-purple-600/12 text-purple-600 dark:text-purple-400'
                }`}>
                  {row.kind === 'DEPOSIT' ? <ArrowDownToLine size={14} /> : <ArrowUpRight size={14} />}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black">{row.kind === 'DEPOSIT' ? 'Deposit' : 'Dispatch'} · {row.asset}</span>
                    <span className="px-1.5 py-0.5 rounded text-[9.5px] font-extrabold bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-300">
                      {row.network}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    <span className="font-mono truncate max-w-[140px]">{row.hash || '—'}</span>
                    {row.hash && (
                      <button type="button" onClick={() => copyAddr(row.hash, row.id, 'Hash')} className="hover:text-purple-600 cursor-pointer">
                        {copiedKey === row.id ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                      </button>
                    )}
                    <span>· {fmtTime(row.ts)}</span>
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className={`text-xs font-black tabular-nums ${row.kind === 'DEPOSIT' ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                  {row.kind === 'DEPOSIT' ? '+' : '-'}{row.amount.toFixed(4)} {row.asset}
                </div>
                <div className={`text-[10px] font-extrabold uppercase ${
                  row.status === 'completed' || row.status === 'paid' ? 'text-emerald-500'
                    : row.status === 'rejected' ? 'text-rose-500' : 'text-amber-500'
                }`}>
                  {row.status}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* DEPOSIT POPUP (ONLY 2 NETWORKS: TON & BEP-20) */}
      {depositModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setDepositModal({ ...depositModal, open: false })}>
          <div className={`tp-modal-in w-full max-w-md rounded-2xl border p-5 space-y-4 ${isDark ? 'bg-[#0e111d] border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">Deposit to Master Vault</h3>
              <button onClick={() => setDepositModal({ ...depositModal, open: false })} className="p-1 cursor-pointer"><X size={16} /></button>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06]">
              {['TON', 'BEP20'].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDepositModal({ ...depositModal, net: n, asset: n === 'TON' ? 'GRAM' : 'USDT' })}
                  className={`py-2 rounded-lg text-xs font-black cursor-pointer transition-all ${
                    depositModal.net === n ? 'bg-white dark:bg-purple-600 text-purple-700 dark:text-white shadow-xs' : 'text-slate-500'
                  }`}
                >
                  {n === 'TON' ? 'TON Network' : 'BEP-20 (BSC)'}
                </button>
              ))}
            </div>

            <div className="text-center space-y-3">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(depositModal.net === 'TON' ? (data.tonAddress || '') : (data.evmAddress || ''))}`}
                alt="Deposit QR"
                className="w-44 h-44 mx-auto rounded-xl border border-slate-200 p-2 bg-white"
              />
              <div className={`px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${softBg}`}>
                <span className="text-[11px] font-mono truncate">{depositModal.net === 'TON' ? data.tonAddress : data.evmAddress}</span>
                <button
                  type="button"
                  onClick={() => copyAddr(depositModal.net === 'TON' ? data.tonAddress : data.evmAddress, 'dep_copy', 'Address')}
                  className="text-xs font-black text-purple-600 dark:text-purple-400 cursor-pointer shrink-0"
                >
                  {copiedKey === 'dep_copy' ? 'Copied ✓' : 'Copy'}
                </button>
              </div>
            </div>

            {depositModal.net === 'TON' && (
              <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 space-y-2.5">
                <div className="flex items-center gap-2">
                  {['GRAM', 'USDT'].map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setDepositModal({ ...depositModal, asset: a })}
                      className={`flex-1 py-1.5 rounded-lg border text-xs font-black cursor-pointer ${
                        depositModal.asset === a ? 'border-purple-600 bg-purple-600/10 text-purple-600 dark:text-purple-300' : softBg
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="any"
                    placeholder={`Tonkeeper ${depositModal.asset} amount`}
                    value={depositModal.amount}
                    onChange={(e) => setDepositModal({ ...depositModal, amount: e.target.value })}
                    className={`flex-1 px-3 py-2 rounded-xl border text-xs font-bold outline-none ${softBg}`}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={executeTonkeeperDeposit}
                    className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    {busy ? '...' : 'Send'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* DIRECT 2FA WITHDRAW POPUP (AMOUNT + 6-DIGIT 2FA -> PERMANENT SERVER 1 MASTER WALLET) */}
      {withdrawModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setWithdrawModal({ ...withdrawModal, open: false })}>
          <div className={`tp-modal-in w-full max-w-md rounded-2xl border p-5 space-y-4 ${isDark ? 'bg-[#0e111d] border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">Withdraw to Permanent Master Wallet</h3>
              <button onClick={() => setWithdrawModal({ ...withdrawModal, open: false })} className="p-1 cursor-pointer"><X size={16} /></button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { net: 'TON', asset: 'GRAM', label: `GRAM (${gramBal.toFixed(2)})` },
                { net: 'TON', asset: 'USDT', label: `TON USDT ($${tonUsdt.toFixed(2)})` },
                { net: 'BEP20', asset: 'USDT', label: `BEP20 ($${bepUsdt.toFixed(2)})` }
              ].map((opt) => {
                const active = withdrawModal.net === opt.net && withdrawModal.asset === opt.asset;
                return (
                  <button
                    key={opt.net + opt.asset}
                    type="button"
                    onClick={() => setWithdrawModal({ ...withdrawModal, net: opt.net, asset: opt.asset })}
                    className={`py-2 px-1.5 rounded-xl border text-[11px] font-black cursor-pointer transition-all ${
                      active ? 'border-purple-600 bg-purple-600/12 text-purple-600 dark:text-purple-300' : softBg
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-extrabold text-slate-500 uppercase">Amount ({withdrawModal.asset})</label>
                <input
                  type="number"
                  step="any"
                  value={withdrawModal.amount}
                  onChange={(e) => setWithdrawModal({ ...withdrawModal, amount: e.target.value })}
                  placeholder="0.00"
                  className={`mt-1 w-full px-3.5 py-3 rounded-xl border text-lg font-black font-mono outline-none focus:border-purple-600 ${softBg}`}
                />
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-purple-600 dark:text-purple-400 uppercase">6-Digit Google Authenticator 2FA</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={withdrawModal.totp}
                  onChange={(e) => setWithdrawModal({ ...withdrawModal, totp: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                  placeholder="000000"
                  className={`mt-1 w-full px-3.5 py-3 rounded-xl border text-center text-2xl font-black tracking-[0.35em] font-mono outline-none focus:border-purple-600 ${softBg}`}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
              <ShieldCheck size={15} className="shrink-0" />
              <span>Dispatches strictly to your permanent Master Address on Server 1.</span>
            </div>

            <button
              type="button"
              disabled={busy || !withdrawModal.amount || withdrawModal.totp.length !== 6}
              onClick={executeWithdraw}
              className="w-full h-11 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Sending...' : 'Confirm Withdraw with 2FA'}
            </button>
          </div>
        </div>
      )}

      {/* QR POPUP */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setQrModalOpen(false)}>
          <div className={`tp-modal-in w-full max-w-md rounded-2xl border p-5 space-y-4 ${isDark ? 'bg-[#0e111d] border-white/10 text-white' : 'bg-white border-slate-200 text-slate-900'}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">Official Vault Addresses (2 Networks)</h3>
              <button onClick={() => setQrModalOpen(false)} className="p-1 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              {[
                { label: 'TON Network (GRAM & USDT)', addr: data.tonAddress, key: 'q_ton' },
                { label: 'BNB Smart Chain BEP-20 (USDT & BNB)', addr: data.evmAddress, key: 'q_evm' }
              ].map((item) => (
                <div key={item.key} className={`p-3 rounded-xl border space-y-2 ${softBg}`}>
                  <div className="text-xs font-black">{item.label}</div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono truncate">{item.addr || '—'}</span>
                    <button type="button" onClick={() => copyAddr(item.addr, item.key, item.label)} className="text-xs font-black text-purple-600 cursor-pointer shrink-0">
                      {copiedKey === item.key ? 'Copied ✓' : 'Copy'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
