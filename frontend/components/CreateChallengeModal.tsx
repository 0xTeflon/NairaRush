"use client";

import { useState, useEffect } from "react";
import {
  useWriteContract,
  useWaitForTransactionReceipt,
  useReadContract,
} from "wagmi";
import { parseEther } from "viem";
import {
  CONTRACT_ADDRESS,
  NAIRARUSH_ABI,
  RELAY_ADDRESS,
  GASLESS_RELAY_ABI,
} from "@/lib/contract";
import { X, Zap, Shield } from "lucide-react";

interface Props {
  onClose: () => void;
  onSuccess: () => void;
}

const DURATION_OPTIONS = [
  { label: "30 min", seconds: 1800 },
  { label: "1 hour", seconds: 3600 },
  { label: "3 hours", seconds: 10800 },
  { label: "24 hours", seconds: 86400 },
];

type Step = "form" | "sponsoring" | "done";

export function CreateChallengeModal({ onClose, onSuccess }: Props) {
  const [description, setDescription] = useState("");
  const [stakeStr, setStakeStr] = useState("");
  const [duration, setDuration] = useState(3600);
  const [gasless, setGasless] = useState(false);
  const [step, setStep] = useState<Step>("form");
  const [challengeId, setChallengeId] = useState<bigint | null>(null);

  const {
    writeContract: writeCreate,
    data: createHash,
    isPending: isCreatePending,
  } = useWriteContract();

  const { isLoading: isCreateConfirming, isSuccess: isCreateSuccess } =
    useWaitForTransactionReceipt({ hash: createHash });

  const {
    writeContract: writeSponsorship,
    data: sponsorHash,
    isPending: isSponsorPending,
  } = useWriteContract();

  const { isLoading: isSponsorConfirming, isSuccess: isSponsorSuccess } =
    useWaitForTransactionReceipt({ hash: sponsorHash });

  const { data: challengeCount, refetch: refetchCount } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: NAIRARUSH_ABI,
    functionName: "challengeCount",
  });

  useEffect(() => {
    if (isCreateSuccess && gasless && challengeId !== null && step === "form") {
      setStep("sponsoring");
      writeSponsorship({
        address: RELAY_ADDRESS,
        abi: GASLESS_RELAY_ABI,
        functionName: "enableSponsorship",
        args: [challengeId],
      });
    }

    if (isCreateSuccess && !gasless && step === "form") {
      setTimeout(onSuccess, 800);
    }
  }, [challengeId, gasless, isCreateSuccess, onSuccess, step, writeSponsorship]);

  useEffect(() => {
    if (isSponsorSuccess && step === "sponsoring") {
      setTimeout(onSuccess, 800);
    }
  }, [isSponsorSuccess, onSuccess, step]);

  const handleCreate = async () => {
    if (!description || !stakeStr) return;

    await refetchCount();
    const newId = BigInt(challengeCount?.toString() || "0");
    setChallengeId(newId);
    writeCreate({
      address: CONTRACT_ADDRESS,
      abi: NAIRARUSH_ABI,
      functionName: "createChallenge",
      args: [description, BigInt(duration)],
      value: parseEther(stakeStr),
    });
  };

  const isLoading =
    isCreatePending ||
    isCreateConfirming ||
    isSponsorPending ||
    isSponsorConfirming;

  const potPreview =
    stakeStr && !isNaN(parseFloat(stakeStr))
      ? (parseFloat(stakeStr) * 2).toFixed(4)
      : null;

  const statusText = () => {
    if (isCreatePending) return "Confirm in wallet...";
    if (isCreateConfirming) return "Creating challenge...";
    if (isSponsorPending) return "Confirm sponsorship...";
    if (isSponsorConfirming) return "Enabling gasless mode...";
    if (isSponsorSuccess) return "Gasless Challenge Live!";
    if (isCreateSuccess && !gasless) return "Challenge Live!";
    return null;
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 200,
        background: "rgba(0,0,0,0.8)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
      onClick={onClose}
    >
      <div
        className="animate-fade-up modal-panel"
        style={{
          background: "var(--bg-card)",
          border: `1px solid ${gasless ? "rgba(0,232,122,0.4)" : "var(--border-bright)"}`,
          borderRadius: 16,
          padding: 32,
          width: "100%",
          maxWidth: 520,
          position: "relative",
          transition: "border-color 0.3s ease",
          maxHeight: "90vh",
          overflowY: "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: gasless ? "var(--green)" : "var(--gold)",
            borderRadius: "16px 16px 0 0",
            transition: "background 0.3s ease",
          }}
        />

        <div
          className="modal-header"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 28,
            gap: 16,
          }}
        >
          <div>
            <h2
              style={{
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: "-0.02em",
              }}
            >
              Create a Challenge
            </h2>
            <p style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 4 }}>
              {gasless
                ? "Challenger pays no gas - you sponsor via EIP-7702"
                : "Your stake locks on-chain. Winner takes the pot."}
            </p>
          </div>
          <button className="btn btn-ghost" onClick={onClose} style={{ padding: 8 }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <label className="input-label">Challenge Description</label>
            <textarea
              className="input"
              rows={3}
              placeholder="e.g. I bet I can solve this coding problem faster than you."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ resize: "vertical" }}
            />
          </div>

          <div>
            <label className="input-label">
              Your Stake (ETH)
              {gasless && (
                <span
                  style={{
                    marginLeft: 8,
                    fontSize: 10,
                    color: "var(--green)",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  + you cover challenger gas
                </span>
              )}
            </label>
            <input
              className="input"
              type="number"
              step="0.001"
              min="0.001"
              placeholder="0.1"
              value={stakeStr}
              onChange={(e) => setStakeStr(e.target.value)}
            />
            {potPreview && (
              <p
                style={{
                  fontSize: 12,
                  color: "var(--text-muted)",
                  marginTop: 6,
                  fontFamily: "var(--font-mono)",
                }}
              >
                Pot = <span style={{ color: "var(--gold)", fontWeight: 700 }}>{potPreview} ETH</span> - challenger matches your stake
              </p>
            )}
          </div>

          <div>
            <label className="input-label">Challenge Expires In</label>
            <div className="duration-grid" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.seconds}
                  onClick={() => setDuration(opt.seconds)}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 8,
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: 700,
                    fontFamily: "var(--font-mono)",
                    transition: "all 0.15s ease",
                    background:
                      duration === opt.seconds
                        ? "rgba(245,166,35,0.15)"
                        : "var(--bg-raised)",
                    border:
                      duration === opt.seconds
                        ? "1px solid var(--gold)"
                        : "1px solid var(--border)",
                    color:
                      duration === opt.seconds
                        ? "var(--gold)"
                        : "var(--text-muted)",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div
            onClick={() => setGasless((g) => !g)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              padding: "16px 20px",
              borderRadius: 12,
              cursor: "pointer",
              background: gasless ? "rgba(0,232,122,0.06)" : "var(--bg-raised)",
              border: gasless
                ? "1px solid rgba(0,232,122,0.25)"
                : "1px solid var(--border)",
              transition: "all 0.2s ease",
            }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                flexShrink: 0,
                background: gasless
                  ? "rgba(0,232,122,0.15)"
                  : "rgba(245,166,35,0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.2s ease",
              }}
            >
              <Shield size={20} color={gasless ? "var(--green)" : "var(--gold)"} />
            </div>
            <div style={{ flex: 1 }}>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: gasless ? "var(--green)" : "var(--text)",
                  marginBottom: 4,
                }}
              >
                {gasless ? "Gasless Mode ON" : "Enable Gasless Mode"}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "var(--text-muted)",
                  lineHeight: 1.5,
                }}
              >
                {gasless
                  ? "Challenger signs intent off-chain - relay pays gas via EIP-7702"
                  : "Challenger needs gas to accept. Toggle to sponsor it for them."}
              </div>
            </div>
            <div
              style={{
                width: 44,
                height: 24,
                borderRadius: 12,
                flexShrink: 0,
                background: gasless ? "var(--green)" : "var(--border-bright)",
                position: "relative",
                transition: "background 0.2s ease",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 3,
                  left: gasless ? 23 : 3,
                  width: 18,
                  height: 18,
                  borderRadius: "50%",
                  background: "white",
                  transition: "left 0.2s ease",
                }}
              />
            </div>
          </div>

          {gasless && (
            <div
              className="animate-fade-up"
              style={{
                padding: "14px 16px",
                background: "rgba(0,232,122,0.04)",
                border: "1px solid rgba(0,232,122,0.15)",
                borderRadius: 10,
                fontSize: 12,
                color: "var(--text-muted)",
                lineHeight: 1.7,
              }}
            >
              <div
                style={{
                  fontWeight: 700,
                  color: "var(--green)",
                  fontFamily: "var(--font-mono)",
                  fontSize: 10,
                  letterSpacing: "0.08em",
                  marginBottom: 6,
                }}
              >
                HOW EIP-7702 GASLESS WORKS
              </div>
              <div>
                1. You create + sponsor this challenge (2 txs)<br />
                2. Challenger receives a link - no wallet needed<br />
                3. They sign an intent message off-chain (free)<br />
                4. Your relay submits it on-chain and pays gas<br />
                5. Challenge accepted - challenger paid nothing
              </div>
            </div>
          )}

          <button
            className="btn btn-primary"
            onClick={handleCreate}
            disabled={!description || !stakeStr || isLoading}
            style={{
              width: "100%",
              height: 48,
              fontSize: 15,
              background: gasless ? "var(--green)" : "var(--gold)",
              color: "#0A0A0A",
              transition: "background 0.2s ease",
            }}
          >
            {isLoading ? (
              <>
                <div
                  className="spinner"
                  style={{
                    width: 16,
                    height: 16,
                    border: "2px solid rgba(0,0,0,0.3)",
                    borderTopColor: "#0A0A0A",
                  }}
                />
                {statusText()}
              </>
            ) : (
              <>
                {gasless ? <Shield size={16} /> : <Zap size={16} />}
                {gasless ? "Create Gasless Challenge" : "Lock Stake & Go Live"}
              </>
            )}
          </button>

          {gasless &&
            (isCreatePending ||
              isCreateConfirming ||
              isSponsorPending ||
              isSponsorConfirming ||
              isSponsorSuccess) && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {[
                  {
                    label: "Create challenge on-chain",
                    done:
                      isCreateSuccess ||
                      isSponsorPending ||
                      isSponsorConfirming ||
                      isSponsorSuccess,
                    active: isCreatePending || isCreateConfirming,
                  },
                  {
                    label: "Enable EIP-7702 gas sponsorship",
                    done: isSponsorSuccess,
                    active: isSponsorPending || isSponsorConfirming,
                  },
                ].map((s, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      fontSize: 12,
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    <div
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: "50%",
                        flexShrink: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: s.done
                          ? "var(--green)"
                          : s.active
                            ? "rgba(245,166,35,0.2)"
                            : "var(--bg-raised)",
                        border: s.active ? "2px solid var(--gold)" : "none",
                        fontSize: 10,
                        color: s.done ? "#0A0A0A" : "var(--text-muted)",
                      }}
                    >
                      {s.done ? "OK" : i + 1}
                    </div>
                    <span
                      style={{
                        color: s.done
                          ? "var(--green)"
                          : s.active
                            ? "var(--gold)"
                            : "var(--text-dim)",
                      }}
                    >
                      {s.label}
                    </span>
                  </div>
                ))}
              </div>
            )}

          {(isSponsorSuccess || (isCreateSuccess && !gasless)) && (
            <div
              style={{
                textAlign: "center",
                padding: "12px",
                background: "rgba(0,232,122,0.08)",
                border: "1px solid rgba(0,232,122,0.2)",
                borderRadius: 8,
              }}
            >
              <div style={{ color: "var(--green)", fontWeight: 700, marginBottom: 4 }}>
                {gasless ? "Gasless Challenge is live!" : "Challenge is live!"}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {gasless
                  ? "Share the link - challenger needs no wallet or gas"
                  : "Share it with someone to accept your challenge"}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
