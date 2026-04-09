"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatEther } from "viem";
import {
  useAccount,
  useReadContract,
  useSignTypedData,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import {
  ArrowUpRight,
  Clock,
  Copy,
  Shield,
  Trophy,
  User,
  X,
  Zap,
} from "lucide-react";
import {
  Challenge,
  ChallengeStatus,
  CONTRACT_ADDRESS,
  GASLESS_RELAY_ABI,
  NAIRARUSH_ABI,
  RELAY_ADDRESS,
} from "@/lib/contract";

interface Props {
  challenge: Challenge;
  onAction: () => void;
  onTxSuccess?: (event: TransactionSuccessEvent) => void;
}

export interface TransactionSuccessEvent {
  kind: "accept" | "cancel" | "resolve";
  txTime: number;
  challengeId: string;
  winner?: string;
  amount?: string;
}

function shortAddress(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function timeLeft(expiresAt: bigint) {
  const now = Math.floor(Date.now() / 1000);
  const diff = Number(expiresAt) - now;

  if (diff <= 0) return "Expired";

  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);

  if (h > 0) return `${h}h ${m}m left`;
  return `${m}m left`;
}

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export function ChallengeCard({
  challenge,
  onAction,
  onTxSuccess,
}: Props) {
  const { address } = useAccount();
  const [copied, setCopied] = useState(false);
  const [isSigning, setIsSigning] = useState(false);
  const [currentAction, setCurrentAction] = useState<
    "accept" | "cancel" | "resolve" | null
  >(null);
  const [txStartedAt, setTxStartedAt] = useState<number | null>(null);
  const [resolveWinner, setResolveWinner] = useState<string | null>(null);
  const [resolveNeedsRelayPayout, setResolveNeedsRelayPayout] = useState(false);
  const [relayPayoutTriggered, setRelayPayoutTriggered] = useState(false);

  const isCreator = address?.toLowerCase() === challenge.creator.toLowerCase();
  const isOpen = challenge.status === ChallengeStatus.Open;
  const isActive = challenge.status === ChallengeStatus.Active;
  const isCompleted = challenge.status === ChallengeStatus.Completed;
  const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID || "31337");

  const { data: sponsorshipData } = useReadContract({
    address: RELAY_ADDRESS,
    abi: GASLESS_RELAY_ABI,
    functionName: "getChallengeSponsorship",
    args: [challenge.id],
  });

  const { data: realChallenger } = useReadContract({
    address: RELAY_ADDRESS,
    abi: GASLESS_RELAY_ABI,
    functionName: "realChallenger",
    args: [challenge.id],
  });

  const isSponsored = sponsorshipData?.[0] ?? false;
  const isRelayed = sponsorshipData?.[1] ?? false;

  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const {
    signTypedData,
    data: signature,
    isPending: isSignPending,
  } = useSignTypedData();

  const {
    writeContract: writeRelayAccept,
    data: relayAcceptHash,
    isPending: isRelayAcceptPending,
  } = useWriteContract();
  const {
    isLoading: isRelayAcceptConfirming,
    isSuccess: isRelayAcceptSuccess,
  } = useWaitForTransactionReceipt({
    hash: relayAcceptHash,
  });

  const {
    writeContract: writeRelayPayout,
    data: relayPayoutHash,
    isPending: isRelayPayoutPending,
  } = useWriteContract();
  const {
    isLoading: isRelayPayoutConfirming,
    isSuccess: isRelayPayoutSuccess,
  } = useWaitForTransactionReceipt({
    hash: relayPayoutHash,
  });

  const pot = parseFloat(formatEther(challenge.stake * BigInt(2))).toFixed(4);
  const stake = parseFloat(formatEther(challenge.stake)).toFixed(4);

  const displayChallenger =
    challenge.challenger !== ZERO_ADDRESS
      ? realChallenger && realChallenger !== ZERO_ADDRESS
        ? (realChallenger as string)
        : challenge.challenger
      : null;

  const displayWinner =
    challenge.winner === RELAY_ADDRESS &&
    realChallenger &&
    realChallenger !== ZERO_ADDRESS
      ? (realChallenger as string)
      : challenge.winner;

  const isChallenger =
    displayChallenger?.toLowerCase() === address?.toLowerCase();

  const isLoading =
    isSigning ||
    isPending ||
    isConfirming ||
    isSignPending ||
    isRelayAcceptPending ||
    isRelayAcceptConfirming ||
    isRelayPayoutPending ||
    isRelayPayoutConfirming;

  useEffect(() => {
    if (!copied) return;

    const timeout = window.setTimeout(() => {
      setCopied(false);
    }, 2000);

    return () => window.clearTimeout(timeout);
  }, [copied]);

  useEffect(() => {
    if (!signature || !address) return;

    const sig = signature as `0x${string}`;
    const r = `0x${sig.slice(2, 66)}` as `0x${string}`;
    const s = `0x${sig.slice(66, 130)}` as `0x${string}`;
    const v = parseInt(sig.slice(130, 132), 16);
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);

    setIsSigning(false);
    setTxStartedAt(Date.now());

    writeRelayAccept({
      address: RELAY_ADDRESS,
      abi: GASLESS_RELAY_ABI,
      functionName: "relayAccept",
      args: [challenge.id, address, challenge.stake, deadline, v, r, s],
      value: challenge.stake,
    });
  }, [address, challenge.id, challenge.stake, signature, writeRelayAccept]);

  useEffect(() => {
    if (
      currentAction === "resolve" &&
      isSuccess &&
      resolveNeedsRelayPayout &&
      !relayPayoutTriggered
    ) {
      setRelayPayoutTriggered(true);
      writeRelayPayout({
        address: RELAY_ADDRESS,
        abi: GASLESS_RELAY_ABI,
        functionName: "relayPayout",
        args: [challenge.id],
      });
    }
  }, [
    challenge.id,
    currentAction,
    isSuccess,
    relayPayoutTriggered,
    resolveNeedsRelayPayout,
    writeRelayPayout,
  ]);

  useEffect(() => {
    if (!currentAction || !txStartedAt) return;

    const actionComplete =
      (currentAction === "accept" && (isSuccess || isRelayAcceptSuccess)) ||
      (currentAction === "cancel" && isSuccess) ||
      (currentAction === "resolve" &&
        ((!resolveNeedsRelayPayout && isSuccess) ||
          (resolveNeedsRelayPayout && isRelayPayoutSuccess)));

    if (!actionComplete) return;

    const elapsed = parseFloat(((Date.now() - txStartedAt) / 1000).toFixed(1));

    onAction();
    onTxSuccess?.({
      kind: currentAction,
      txTime: elapsed,
      challengeId: challenge.id.toString(),
      winner: currentAction === "resolve" ? resolveWinner ?? undefined : undefined,
      amount: currentAction === "resolve" ? pot : undefined,
    });

    setCurrentAction(null);
    setTxStartedAt(null);
    setResolveWinner(null);
    setResolveNeedsRelayPayout(false);
    setRelayPayoutTriggered(false);
    setIsSigning(false);
  }, [
    challenge.id,
    currentAction,
    isRelayAcceptSuccess,
    isRelayPayoutSuccess,
    isSuccess,
    onAction,
    onTxSuccess,
    pot,
    resolveNeedsRelayPayout,
    resolveWinner,
    txStartedAt,
  ]);

  const handleAccept = () => {
    setCurrentAction("accept");
    setTxStartedAt(Date.now());
    writeContract({
      address: CONTRACT_ADDRESS,
      abi: NAIRARUSH_ABI,
      functionName: "acceptChallenge",
      args: [challenge.id],
      value: challenge.stake,
    });
  };

  const handleGaslessAccept = () => {
    if (!address) return;

    const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);

    setCurrentAction("accept");
    setIsSigning(true);

    signTypedData({
      domain: {
        name: "NairaRush",
        version: "1",
        chainId,
        verifyingContract: RELAY_ADDRESS,
      },
      primaryType: "ChallengeIntent",
      types: {
        ChallengeIntent: [
          { name: "challengeId", type: "uint256" },
          { name: "challenger", type: "address" },
          { name: "stake", type: "uint256" },
          { name: "deadline", type: "uint256" },
        ],
      },
      message: {
        challengeId: challenge.id,
        challenger: address,
        stake: challenge.stake,
        deadline,
      },
    });
  };

  const handleResolve = (winner: `0x${string}`) => {
    const challengerWon =
      displayChallenger?.toLowerCase() === winner.toLowerCase();
    const needsRelayPayout =
      Boolean(isSponsored) &&
      Boolean(realChallenger) &&
      realChallenger !== ZERO_ADDRESS &&
      challengerWon;
    const contractWinner = needsRelayPayout ? RELAY_ADDRESS : winner;

    setCurrentAction("resolve");
    setResolveWinner(winner);
    setResolveNeedsRelayPayout(needsRelayPayout);
    setRelayPayoutTriggered(false);
    setTxStartedAt(Date.now());

    writeContract({
      address: CONTRACT_ADDRESS,
      abi: NAIRARUSH_ABI,
      functionName: "resolveChallenge",
      args: [challenge.id, contractWinner],
    });
  };

  const handleCancel = () => {
    setCurrentAction("cancel");
    setTxStartedAt(Date.now());
    writeContract({
      address: CONTRACT_ADDRESS,
      abi: NAIRARUSH_ABI,
      functionName: "cancelChallenge",
      args: [challenge.id],
    });
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;

    await navigator.clipboard.writeText(
      `${window.location.origin}/challenge/${challenge.id.toString()}`,
    );
    setCopied(true);
  };

  const statusConfig: Record<number, { label: string; cls: string }> = {
    [ChallengeStatus.Open]: { label: "OPEN", cls: "badge-open" },
    [ChallengeStatus.Active]: { label: "ACTIVE", cls: "badge-active" },
    [ChallengeStatus.Completed]: { label: "DONE", cls: "badge-completed" },
    [ChallengeStatus.Cancelled]: { label: "CANCELLED", cls: "badge-cancelled" },
  };

  const loadingLabel =
    isSigning || isSignPending
      ? "SIGN INTENT..."
      : isRelayAcceptPending || isRelayAcceptConfirming
        ? "RELAYING..."
        : isRelayPayoutPending || isRelayPayoutConfirming
          ? "ROUTING PAYOUT..."
          : isPending
            ? "CONFIRM IN WALLET"
            : "SETTLING...";

  const s = statusConfig[challenge.status];

  return (
    <div className="card" style={{ position: "relative", overflow: "hidden" }}>
      {isActive && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: isSponsored ? "var(--green)" : "var(--gold)",
          }}
        />
      )}

      <div className="challenge-card-layout">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginBottom: 12,
              flexWrap: "wrap",
            }}
          >
            <span className={`badge ${s.cls}`}>{s.label}</span>

            {isSponsored && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "3px 8px",
                  borderRadius: 4,
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  fontFamily: "var(--font-mono)",
                  background: "rgba(0,232,122,0.1)",
                  color: "var(--green)",
                  border: "1px solid rgba(0,232,122,0.2)",
                }}
              >
                <Shield size={9} />
                EIP-7702 GASLESS
              </span>
            )}

            <span
              style={{
                fontSize: 11,
                color: "var(--text-dim)",
                fontFamily: "var(--font-mono)",
              }}
            >
              #{challenge.id.toString()}
            </span>

            {isOpen && (
              <span
                style={{
                  fontSize: 11,
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-mono)",
                  marginLeft: "auto",
                }}
              >
                <Clock
                  size={10}
                  style={{ display: "inline", marginRight: 4 }}
                />
                {timeLeft(challenge.expiresAt)}
              </span>
            )}
          </div>

          <p
            style={{
              fontSize: 16,
              fontWeight: 600,
              lineHeight: 1.5,
              marginBottom: 16,
            }}
          >
            {challenge.description}
          </p>

          <div className="challenge-card-links">
            <div className="challenge-share-wrap">
              <button className="btn btn-ghost challenge-link-btn" onClick={handleShare}>
                <Copy size={12} />
                Share
              </button>
              {copied && <span className="copied-pill">Copied!</span>}
            </div>
            <Link
              href={`/challenge/${challenge.id.toString()}`}
              className="btn btn-ghost challenge-link-btn"
            >
              <ArrowUpRight size={12} />
              Open
            </Link>
          </div>

          <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
            <div>
              <div
                style={{
                  fontSize: 10,
                  color: "var(--text-dim)",
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.08em",
                  marginBottom: 2,
                }}
              >
                POT
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "var(--gold)",
                  fontFamily: "var(--font-mono)",
                }}
              >
                {pot} <span style={{ fontSize: 12 }}>ETH</span>
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: 10,
                  color: "var(--text-dim)",
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.08em",
                  marginBottom: 2,
                }}
              >
                STAKE
              </div>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  fontFamily: "var(--font-mono)",
                  color: "var(--text-muted)",
                }}
              >
                {isSponsored ? (
                  <span style={{ color: "var(--green)" }}>FREE (gasless)</span>
                ) : (
                  `${stake} ETH each`
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="challenge-card-right">
          <div className="challenge-card-addresses">
            <div style={{ marginBottom: 4 }}>
              <User size={10} style={{ display: "inline", marginRight: 4 }} />
              {shortAddress(challenge.creator)}
              {isCreator && (
                <span style={{ color: "var(--gold)", marginLeft: 4 }}>(you)</span>
              )}
            </div>

            {displayChallenger && (
              <div>
                <span style={{ color: "var(--text-dim)", marginRight: 4 }}>vs</span>
                {shortAddress(displayChallenger)}
                {isChallenger && (
                  <span style={{ color: "var(--gold)", marginLeft: 4 }}>(you)</span>
                )}
              </div>
            )}
          </div>

          {isCompleted && (
            <div style={{ textAlign: "right" }}>
              <div
                style={{
                  fontSize: 10,
                  color: "var(--text-dim)",
                  fontFamily: "var(--font-mono)",
                  marginBottom: 2,
                }}
              >
                WINNER
              </div>
              <div
                style={{
                  fontSize: 12,
                  fontFamily: "var(--font-mono)",
                  color: "var(--green)",
                  fontWeight: 700,
                }}
              >
                <Trophy
                  size={12}
                  style={{ display: "inline", marginRight: 4 }}
                />
                {shortAddress(displayWinner)}
              </div>
            </div>
          )}

          {!isLoading && (
            <div className="challenge-card-actions">
              {isOpen && !isCreator && address && !isSponsored && (
                <button
                  className="btn btn-primary"
                  style={{ width: "100%" }}
                  onClick={handleAccept}
                >
                  <Zap size={14} />
                  Accept - {stake} ETH
                </button>
              )}

              {isOpen && !isCreator && address && isSponsored && !isRelayed && (
                <button
                  className="btn btn-primary"
                  style={{
                    width: "100%",
                    background: "var(--green)",
                    color: "#0A0A0A",
                  }}
                  onClick={handleGaslessAccept}
                >
                  <Shield size={14} />
                  Accept Free (EIP-7702)
                </button>
              )}

              {isActive && isCreator && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    width: "100%",
                  }}
                >
                  <div
                    style={{
                      fontSize: 10,
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-mono)",
                      textAlign: "center",
                      marginBottom: 2,
                    }}
                  >
                    WHO WON?
                  </div>
                  <button
                    className="btn btn-primary"
                    style={{ width: "100%", fontSize: 12 }}
                    onClick={() => handleResolve(challenge.creator)}
                  >
                    <Trophy size={12} />
                    I Won
                  </button>
                  {displayChallenger && (
                    <button
                      className="btn btn-secondary"
                      style={{ width: "100%", fontSize: 12 }}
                      onClick={() => handleResolve(displayChallenger as `0x${string}`)}
                    >
                      They Won
                    </button>
                  )}
                </div>
              )}

              {isOpen && isCreator && (
                <button
                  className="btn btn-danger"
                  style={{ fontSize: 12, padding: "8px 14px", width: "100%" }}
                  onClick={handleCancel}
                >
                  <X size={12} />
                  Cancel
                </button>
              )}
            </div>
          )}

          {isLoading && (
            <div style={{ textAlign: "center", padding: "8px 0" }}>
              <div
                className="spinner"
                style={{
                  width: 20,
                  height: 20,
                  margin: "0 auto 8px",
                  border: "2px solid var(--border)",
                  borderTopColor: isSigning ? "var(--green)" : "var(--gold)",
                }}
              />
              <div
                style={{
                  fontSize: 11,
                  color: isSigning ? "var(--green)" : "var(--gold)",
                  fontFamily: "var(--font-mono)",
                }}
              >
                {loadingLabel}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

