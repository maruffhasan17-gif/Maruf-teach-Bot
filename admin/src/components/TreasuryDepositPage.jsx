import React, { useState } from 'react';
import { Copy, Check, ExternalLink, RefreshCw, ShieldCheck, ArrowDownToLine } from 'lucide-react';
import { useTonAddress, useTonConnectUI } from '@tonconnect/ui-react';

// Preserved lightweight icon helpers for any sibling imports
export function NetworkLogo({ networkId = 'TON', size = 24 }) {
  const isTon = String(networkId).toUpperCase() === 'TON';
  return (
    <span
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.42)) }}
      className={`inline-flex items-center justify-center rounded-full font-black text-white shrink-0 ${
        isTon ? 'bg-purple-600' : 'bg-amber-500'
      }`}
    >
      {isTon ? 'TON' : 'BSC'}
    </span>
  );
}
export function AssetLogo({ symbol = 'USDT', size = 22 }) {
  const isGram = String(symbol).toUpperCase() === 'GRAM';
  return (
    <span
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.44)) }}
      className={`inline-flex items-center justify-center rounded-full font-black text-white shrink-0 ${
        isGram ? 'bg-purple-600' : 'bg-emerald-500'
      }`}
    >
      {isGram ? 'G' : '$'}
    </span>
  );
}
export function ExchangeLogo({ name = 'Binance' }) {
  return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-white/[0.07]">{name}</span>;
}

export default function TreasuryDepositPage({ useBotDataHook, useThemeHook, apiBase }) {
  const { data, refreshing, refresh } = useBotDataHook();
  const { theme } = useThemeHook();
  const isDark = theme === 'dark';
  const userTonAddress = useTonAddress();
  const [tonConnectUI] = useTonConnectUI();

  // ONLY TrustPay's 2 Real Active Networks: TON Network & BEP-20 (BSC)
  const [selectedNet, setSelectedNet] = useState('TON');
  const [copied, setCopied] = useState(false);
  const [tkAsset, setTkAsset] = useState('GRAM');
  const [tkAmt, setTkAmt] = useState('');
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(''), 3000); };

  const isTon = selectedNet === 'TON';
  const activeAddress = isTon ? (data.tonAddress || '') : (data.evmAddress || '');
  const explorerUrl = isTon
    ? `https://tonviewer.com/${activeAddress}`
    : `https://bscscan.com/address/${activeAddress}`;

  const gramBal = parseFloat(data.gramBalance || data.tonNativeBalance || data.tonBalance || 0) || 0;
  const tonUsdt = parseFloat(data.tonUsdtBalance || 0) || 0;
  const bepUsdt = parseFloat(data.bep20UsdtBalance || 0) || 0;
  const bnbBal = parseFloat(data.evmBalance || data.networkBalances?.BEP20?.native || 0) || 0;

  const handleCopy = () => {
    if (!activeAddress) return;
    navigator.clipboard?.writeText(activeAddress).catch(() => {});
    setCopied(true);
    showToast(`${isTon ? 'TON' : 'BEP-20'} deposit address copied!`);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleTonkeeperSend = async () => {
    const amt = parseFloat(tkAmt);
    if (!amt || amt <= 0) return showToast('Enter a valid amount');
    if (!userTonAddress) return showToast('Connect Tonkeeper wallet in sidebar first');
    setSending(true);
    try {
      let tx;
      if (tkAsset === 'GRAM') {
        tx = {
          validUntil: Math.floor(Date.now() / 1000) + 300,
          messages: [{ address: data.tonAddress, amount: Math.floor(amt * 1e9).toString() }]
        };
      } else {
        const r = await fetch(`${apiBase}/api/admin/build-deposit-tx`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ asset: 'USDT', amount: amt, userAddress: userTonAddress })
        });
        const j = await r.json();
        tx = j.tx || j;
      }
      await tonConnectUI.sendTransaction(tx);
      setTkAmt('');
      showToast('Deposit sent via Tonkeeper!');
      setTimeout(() => refresh(), 3000);
    } catch (e) {
      showToast(e.message || 'Cancelled');
    } finally {
      setSending(false);
    }
  };

  const divider = isDark ? 'border-white/[0.08]' : 'border-slate-200/80';
  const softBox = isDark ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-slate-50/80 border-slate-200/80';

  return (
    <div className="space-y-7 pb-6">
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-purple-600 text-white text-xs font-extrabold shadow-xl">
          {toast}
        </div>
      )}

      {/* CLEAN EDITORIAL HEADER */}
      <div className={`pb-5 border-b flex items-end justify-between gap-4 ${divider}`}>
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-purple-600 dark:text-purple-400">
            Treasury Deposit · 2 Active Networks
          </p>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-0.5">
            Deposit Crypto
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            শুধুমাত্র TrustPay-র আসল ২টি নেটওয়ার্ক — TON Network ও BEP-20 (BSC)।
          </p>
        </div>

        <button
          type="button"
          onClick={() => refresh()}
          className={`h-9 px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${softBox}`}
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin text-purple-500' : ''} /> Refresh
        </button>
      </div>

      {/* CLEAN 2-NETWORK SEGMENTED SWITCHER */}
      <div className={`flex items-center gap-6 border-b ${divider}`}>
        {[
          { id: 'TON', title: 'TON Network', sub: 'GRAM & USDT' },
          { id: 'BEP20', title: 'BEP-20 (BNB Smart Chain)', sub: 'USDT & BNB Gas' }
        ].map((n) => {
          const active = selectedNet === n.id;
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => setSelectedNet(n.id)}
              className={`pb-3.5 text-left border-b-2 transition-all cursor-pointer ${
                active ? 'border-purple-600 text-purple-600 dark:text-purple-400' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <div className="text-sm font-black">{n.title}</div>
              <div className="text-[11px] font-semibold opacity-75">{n.sub}</div>
            </button>
          );
        })}
      </div>

      {/* OPEN 2-COLUMN DEPOSIT STUDIO (ZERO HIJIBIJI!) */}
      <div key={selectedNet} className="tp-tab-in grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT: QR & COPY ADDRESS */}
        <div className="lg:col-span-5 flex flex-col items-center lg:items-start space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(activeAddress || 'TrustPay')}`}
              alt="Deposit QR"
              className="w-48 h-48 block"
            />
          </div>

          <div className="w-full space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isTon ? 'TON Mainnet Address (No Memo Required)' : 'BEP-20 (BSC) Deposit Address'}
            </div>
            <div className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${softBox}`}>
              <span className="text-xs font-mono break-all select-all">{activeAddress || 'Loading...'}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-black inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <a
            href={explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-extrabold text-purple-600 dark:text-purple-400 inline-flex items-center gap-1 hover:underline"
          >
            View on {isTon ? 'Tonviewer' : 'BscScan'} <ExternalLink size={12} />
          </a>
        </div>

        {/* RIGHT: LIVE BALANCES & DIRECT TONKEEPER TOP-UP */}
        <div className={`lg:col-span-7 lg:pl-8 lg:border-l space-y-6 ${divider}`}>
          <div className={`grid grid-cols-2 gap-6 pb-5 border-b ${divider}`}>
            {isTon ? (
              <>
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">Current GRAM Balance</div>
                  <div className="text-2xl font-black tabular-nums mt-1">{gramBal.toFixed(3)} <span className="text-xs text-purple-600">GRAM</span></div>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">Current TON USDT</div>
                  <div className="text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">${tonUsdt.toFixed(2)}</div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">Current BEP-20 USDT</div>
                  <div className="text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">${bepUsdt.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">BNB Gas Reserve</div>
                  <div className="text-2xl font-black tabular-nums mt-1">{bnbBal.toFixed(4)} <span className="text-xs text-amber-500">BNB</span></div>
                </div>
              </>
            )}
          </div>

          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div className="flex items-center gap-2 font-black text-slate-900 dark:text-white">
              <ShieldCheck size={15} className="text-emerald-500" />
              <span>Supported Deposits ({isTon ? 'TON Network' : 'BNB Smart Chain BEP-20'})</span>
            </div>
            {isTon ? (
              <p>একই TON অ্যাড্রেসে <b>GRAM</b> এবং <b>USDT (TON)</b> দুটোই রিসিভ হবে — Binance, Bybit, OKX, বা Tonkeeper থেকে সরাসরি পাঠান (মেমো লাগবে না)।</p>
            ) : (
              <p>একই BEP-20 অ্যাড্রেসে <b>USDT (BEP-20)</b> এবং গ্যাস ফির জন্য <b>BNB (BEP-20)</b> রিসিভ হবে — Binance / Bybit / Trust Wallet থেকে BEP-20 সিলেক্ট করে পাঠান।</p>
            )}
          </div>

          {isTon && (
            <div className={`pt-5 border-t space-y-3 ${divider}`}>
              <div className="text-xs font-black flex items-center gap-1.5">
                <ArrowDownToLine size={14} className="text-purple-600" /> Instant Deposit via Connected Tonkeeper
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {['GRAM', 'USDT'].map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setTkAsset(a)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-black cursor-pointer ${
                      tkAsset === a ? 'border-purple-600 bg-purple-600/12 text-purple-600 dark:text-purple-300' : softBox
                    }`}
                  >
                    {a}
                  </button>
                ))}
                <input
                  type="number"
                  step="any"
                  value={tkAmt}
                  onChange={(e) => setTkAmt(e.target.value)}
                  placeholder={`Amount (${tkAsset})`}
                  className={`flex-1 min-w-[140px] px-3.5 py-2 rounded-xl border text-xs font-bold outline-none ${softBox}`}
                />
                <button
                  type="button"
                  disabled={sending || !tkAmt}
                  onClick={handleTonkeeperSend}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  {sending ? 'Sending...' : 'Send Now'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
