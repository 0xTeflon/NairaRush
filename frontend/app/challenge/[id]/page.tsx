"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useReadContract } from "wagmi";
import { ArrowLeft, Copy, ExternalLink, Shield, Zap } from "lucide-react";
import {
  Challenge,
  CONTRACT_ADDRESS,
  NAIRARUSH_ABI,
} from "@/lib/contract";
import {
  ChallengeCard,
  type TransactionSuccessEvent,
} from "@/components/ChallengeCard";
import { PayoutScreen } from "@/components/PayoutScreen";

interface ChallengeDetailPageProps {
  params: {
    id: string;
  };
}

export default function ChallengeDetailPage({
  params,
}: ChallengeDetailPageProps) {
  const [copied, setCopied] = useState(false);
  const [speedBanner, setSpeedBanner] = useState<TransactionSuccessEvent | null>(null);
  const [payoutEvent, setPayoutEvent] = useState<TransactionSuccessEvent | null>(null);

  const parsedId = useMemo(() => {
    if (!/^\d+$/.test(params.id)) return null;

    try {
      return BigInt(params.id);
    } catch {
      return null;
    }
  }, [params.id]);

  const { data: challengeCount } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: NAIRARUSH_ABI,
    functionName: "challengeCount",
  });

  const shouldFetchChallenge =
    parsedId !== null &&
    challengeCount !== undefined &&
    parsedId < (challengeCount as bigint);

  const {
    data: challengeData,
    isLoading,
    isError,
    refetch,
  } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: NAIRARUSH_ABI,
    functionName: "getChallenge",
    args: parsedId !== null ? [parsedId] : undefined,
    query: {
      enabled: shouldFetchChallenge,
    },
  });

  useEffect(() => {
    if (!speedBanner) return;

    const timeout = window.setTimeout(() => {
      setSpeedBanner(null);
    }, 4000);

    return () => window.clearTimeout(timeout);
  }, [speedBanner]);

  useEffect(() => {
    if (!copied) return;

    const timeout = window.setTimeout(() => {
      setCopied(false);
    }, 2000);

    return () => window.clearTimeout(timeout);
  }, [copied]);

  const handleShare = async () => {
    if (typeof window === "undefined") return;

    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
  };

  const handleTxSuccess = (event: TransactionSuccessEvent) => {
    if (event.kind === "resolve") {
      setPayoutEvent(event);
      return;
    }

    setSpeedBanner(event);
  };

  const invalidId =
    parsedId === null ||
    (challengeCount !== undefined && parsedId >= (challengeCount as bigint));

  const challenge = challengeData as Challenge | undefined;

  return (
    <div className="detail-page-shell">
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

      <main className="detail-page-main">
        <div className="detail-page-header">
          <Link href="/" className="btn btn-ghost detail-page-back">
            <ArrowLeft size={16} />
            Back to Feed
          </Link>

          <div className="detail-page-share-wrap">
            <button className="btn btn-secondary" onClick={handleShare}>
              <Copy size={14} />
              Share This Challenge
            </button>
            {copied && <span className="copied-pill">Copied!</span>}
          </div>
        </div>

        <section className="detail-page-hero card">
          <div className="detail-page-badges">
            <span className="badge badge-open">LIVE LINK</span>
            <span className="detail-page-chip">
              <Shield size={12} />
              Gasless via EIP-7702 supported
            </span>
          </div>

          <h1>Challenge #{params.id}</h1>
          <p>
            Send this page to the other player. They can review the wager, accept
            on-chain, or accept gas-free when sponsorship is enabled.
          </p>
        </section>

        {isLoading || (challengeCount === undefined && parsedId !== null) ? (
          <div className="card detail-skeleton">
            <div className="skeleton-line skeleton-line-title" />
            <div className="skeleton-line skeleton-line-body" />
            <div className="skeleton-line skeleton-line-body short" />
            <div className="detail-skeleton-grid">
              <div className="skeleton-box" />
              <div className="skeleton-box" />
            </div>
          </div>
        ) : invalidId || isError || !challenge ? (
          <div className="card detail-page-error">
            <div className="detail-page-error-icon">
              <Zap size={20} />
            </div>
            <h2>Challenge not found</h2>
            <p>
              This link does not point to a live NairaRush challenge. It may have
              been mistyped or the challenge may not exist on the current chain.
            </p>
            <Link href="/" className="btn btn-primary">
              View All Challenges
            </Link>
          </div>
        ) : (
          <ChallengeCard
            challenge={challenge}
            onAction={() => {
              refetch();
            }}
            onTxSuccess={handleTxSuccess}
          />
        )}

        <section className="card detail-page-footer">
          <div>
            <span className="detail-page-footer-kicker">Why Monad here?</span>
            <h2>Fast enough for live bets, clean enough for first-time users.</h2>
            <p>
              Parallel execution, sub-second finality, and native EIP-7702 support
              make the accept-and-settle moment feel instant in front of a crowd.
            </p>
          </div>

          <div className="detail-page-footer-actions">
            <Link href="/" className="btn btn-primary">
              View All Challenges
            </Link>
            <a
              href="https://testnet.monadexplorer.com"
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary"
            >
              <ExternalLink size={14} />
              Monad Explorer
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
