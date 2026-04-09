'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useEffect, useState } from 'react';
import { useAccount, useReadContract } from 'wagmi';
import { ArrowRight, CheckCircle2, Coins, Plus, Shield, Target, Trophy, Zap } from 'lucide-react';
import { ChallengeCard, type TransactionSuccessEvent } from '@/components/ChallengeCard';
import { CreateChallengeModal } from '@/components/CreateChallengeModal';
import { PayoutScreen } from '@/components/PayoutScreen';
import { CONTRACT_ADDRESS, NAIRARUSH_ABI, Challenge, ChallengeStatus } from '@/lib/contract';

export default function Home() {
  const { isConnected } = useAccount();
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState<'all' | 'open' | 'active'>('all');
  const [speedBanner, setSpeedBanner] = useState<TransactionSuccessEvent | null>(null);
  const [payoutEvent, setPayoutEvent] = useState<TransactionSuccessEvent | null>(null);

  const { data: count } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: NAIRARUSH_ABI,
    functionName: 'challengeCount',
  });

  const total = Number(count || 0);
  const offset = Math.max(0, total - 20);

  const { data: challenges, refetch } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: NAIRARUSH_ABI,
    functionName: 'getChallenges',
    args: [BigInt(offset), BigInt(20)],
  });

  const filtered = ((challenges as Challenge[]) || [])
    .filter((c) => {
      if (filter === 'open') return c.status === ChallengeStatus.Open;
      if (filter === 'active') return c.status === ChallengeStatus.Active;
      return c.status !== ChallengeStatus.Cancelled;
    })
    .reverse();

  useEffect(() => {
    if (!speedBanner) return;

    const timeout = window.setTimeout(() => {
      setSpeedBanner(null);
    }, 4000);

    return () => window.clearTimeout(timeout);
  }, [speedBanner]);

  const handleTxSuccess = (event: TransactionSuccessEvent) => {
    if (event.kind === 'resolve') {
      setPayoutEvent(event);
      return;
    }

    setSpeedBanner(event);
  };

  return (
    <div style={{ minHeight: '100vh' }}>
      {speedBanner && (
        <div className="speed-banner">
          <div className="speed-banner-content">
            <span className="speed-banner-kicker">
              <Zap size={16} />
              Monad Settlement
            </span>
            <strong>{speedBanner.txTime.toFixed(1)}s</strong>
            <span>
              Transaction settled in {speedBanner.txTime.toFixed(1)}s on Monad
            </span>
          </div>
          <button className="btn btn-ghost" onClick={() => setSpeedBanner(null)}>
            Dismiss
          </button>
        </div>
      )}

      {payoutEvent?.winner && payoutEvent.amount && (
        <PayoutScreen
          winner={payoutEvent.winner}
          amount={payoutEvent.amount}
          txTime={payoutEvent.txTime}
          onClose={() => setPayoutEvent(null)}
        />
      )}

      <header
        className="site-header"
        style={{
          borderBottom: '1px solid var(--border)',
          padding: '0 24px',
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          background: 'rgba(10,10,10,0.92)',
          backdropFilter: 'blur(12px)',
          zIndex: 100,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 32,
              height: 32,
              background: 'var(--gold)',
              borderRadius: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Zap size={18} color="#0A0A0A" fill="#0A0A0A" />
          </div>
          <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.02em' }}>
            NairaRush
          </span>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.1em',
              color: 'var(--gold)',
              fontFamily: 'var(--font-mono)',
              background: 'rgba(245,166,35,0.1)',
              padding: '2px 8px',
              borderRadius: 4,
              border: '1px solid rgba(245,166,35,0.2)',
            }}
          >
            MONAD TESTNET
          </span>
        </div>
        <ConnectButton />
      </header>

      <section
        className="hero-section"
        style={{
          padding: '64px 24px 48px',
          maxWidth: 960,
          margin: '0 auto',
          textAlign: 'center',
        }}
      >
        <div className="animate-fade-up">
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 14px',
              background: 'rgba(0,232,122,0.08)',
              border: '1px solid rgba(0,232,122,0.2)',
              borderRadius: 100,
              marginBottom: 24,
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: 'var(--green)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: 'var(--green)',
                display: 'inline-block',
              }}
            />
            LIVE ON MONAD TESTNET
          </div>
        </div>

        <h1
          className="animate-fade-up"
          style={{
            fontSize: 'clamp(34px, 7vw, 72px)',
            fontWeight: 800,
            lineHeight: 1.05,
            letterSpacing: '-0.03em',
            marginBottom: 20,
          }}
        >
          Challenge friends.<br />
          <span style={{ color: 'var(--gold)' }}>Winner takes all.</span>
        </h1>

        <p
          className="animate-fade-up"
          style={{
            fontSize: 18,
            color: 'var(--text-muted)',
            maxWidth: 560,
            margin: '0 auto 36px',
            lineHeight: 1.6,
          }}
        >
          Lock your stakes on-chain. Complete the challenge. Get paid in seconds - no
          excuses, no &quot;I&apos;ll send later.&quot;
        </p>

        <div
          className="animate-fade-up"
          style={{
            display: 'flex',
            gap: 12,
            justifyContent: 'center',
            flexWrap: 'wrap',
          }}
        >
          {isConnected ? (
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
              <Plus size={16} />
              Create Challenge
            </button>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <ConnectButton label="Connect Wallet to Play" />
              <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                Connect to create or accept challenges
              </span>
            </div>
          )}
        </div>

        <div
          className="animate-fade-up stats-grid"
          style={{
            display: 'grid',
            gap: 20,
            justifyContent: 'center',
            marginTop: 48,
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          }}
        >
          {[
            { label: 'Challenges', value: total.toString(), icon: <Target size={14} /> },
            { label: 'Avg Settlement', value: '~2s', icon: <Zap size={14} /> },
            { label: 'Parallel TPS', value: '10K', icon: <Coins size={14} /> },
            { label: 'Finality', value: '800ms', icon: <Trophy size={14} /> },
          ].map((stat) => (
            <div key={stat.label} style={{ textAlign: 'center' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  justifyContent: 'center',
                  color: 'var(--gold)',
                  fontSize: 22,
                  fontWeight: 800,
                  marginBottom: 4,
                }}
              >
                {stat.icon}
                <span className="font-mono">{stat.value}</span>
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-dim)',
                  fontFamily: 'var(--font-mono)',
                  letterSpacing: '0.06em',
                }}
              >
                {stat.label.toUpperCase()}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section style={{ maxWidth: 1040, margin: '0 auto', padding: '0 24px 56px' }}>
        <div className="card">
          <div className="section-heading">
            <span className="section-kicker">How It Works</span>
            <h2>One challenge, one escrow, one instant payout.</h2>
            <p>
              NairaRush matches the social flow people already understand, then removes
              the trust gap with on-chain enforcement and optional gas sponsorship.
            </p>
          </div>

          <div className="flow-grid">
            {[
              {
                step: '01',
                icon: <Plus size={18} />,
                title: 'Create',
                body: 'Alice posts a challenge and locks her stake on-chain.',
              },
              {
                step: '02',
                icon: <Shield size={18} />,
                title: 'Accept',
                body: 'Bob accepts, or accepts free via EIP-7702, and both stakes are locked.',
              },
              {
                step: '03',
                icon: <CheckCircle2 size={18} />,
                title: 'Win',
                body: 'Winner declared, pot paid out in about 2 seconds on Monad.',
              },
            ].map((item, index) => (
              <div key={item.step} className="flow-step">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div className="flow-step-badge">{item.step}</div>
                  <div className="flow-step-icon">{item.icon}</div>
                </div>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
                {index < 2 && (
                  <div className="flow-arrow" aria-hidden="true">
                    <ArrowRight size={18} />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="comparison-wrap">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th />
                  <th>Traditional</th>
                  <th className="nairarush-column">NairaRush</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Trust</td>
                  <td>Handshake</td>
                  <td className="nairarush-column">Smart contract</td>
                </tr>
                <tr>
                  <td>Payment</td>
                  <td>&quot;I&apos;ll send later&quot;</td>
                  <td className="nairarush-column">Instant, automatic</td>
                </tr>
                <tr>
                  <td>Gas fees</td>
                  <td>Required</td>
                  <td className="nairarush-column">Optional (EIP-7702)</td>
                </tr>
                <tr>
                  <td>Speed</td>
                  <td>Days</td>
                  <td className="nairarush-column">~2 seconds on Monad</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section style={{ maxWidth: 960, margin: '0 auto', padding: '0 24px 80px' }}>
        <div
          className="filter-bar"
          style={{
            display: 'flex',
            gap: 4,
            borderBottom: '1px solid var(--border)',
            marginBottom: 32,
          }}
        >
          <div className="filter-tabs">
            {(['all', 'open', 'active'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                style={{
                  padding: '10px 20px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  fontFamily: 'var(--font-mono)',
                  textTransform: 'uppercase',
                  color: filter === tab ? 'var(--gold)' : 'var(--text-muted)',
                  borderBottom: filter === tab ? '2px solid var(--gold)' : '2px solid transparent',
                  transition: 'all 0.15s ease',
                  marginBottom: -1,
                  whiteSpace: 'nowrap',
                }}
              >
                {tab}
              </button>
            ))}
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center' }}>
            {isConnected && (
              <button
                className="btn btn-secondary"
                onClick={() => setShowCreate(true)}
                style={{ padding: '8px 16px', fontSize: 13 }}
              >
                <Plus size={14} />
                New Challenge
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '64px 0', color: 'var(--text-dim)' }}>
            <div style={{ fontSize: 40, marginBottom: 16, color: 'var(--gold)' }}>
              <Zap size={40} style={{ margin: '0 auto' }} />
            </div>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 8 }}>
              No challenges yet
            </div>
            <div style={{ fontSize: 14 }}>
              {isConnected
                ? 'Be the first - create a challenge above'
                : 'Connect your wallet to get started'}
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {filtered.map((challenge, i) => (
              <div
                key={challenge.id.toString()}
                className="animate-fade-up"
                style={{ animationDelay: `${i * 0.04}s` }}
              >
                <ChallengeCard
                  challenge={challenge}
                  onAction={refetch}
                  onTxSuccess={handleTxSuccess}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {showCreate && (
        <CreateChallengeModal
          onClose={() => setShowCreate(false)}
          onSuccess={() => {
            setShowCreate(false);
            refetch();
          }}
        />
      )}
    </div>
  );
}
