"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Trophy, X, Zap } from "lucide-react";

interface PayoutScreenProps {
  winner: string;
  amount: string;
  txTime: number;
  onClose: () => void;
}

function shortAddress(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function PayoutScreen({
  winner,
  amount,
  txTime,
  onClose,
}: PayoutScreenProps) {
  const [displayTime, setDisplayTime] = useState(0);
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    const durationMs = 800;
    const intervalMs = 16;
    const steps = Math.max(1, Math.round(durationMs / intervalMs));
    let step = 0;

    const timer = window.setInterval(() => {
      step += 1;
      const progress = Math.min(step / steps, 1);
      setDisplayTime(Number((txTime * progress).toFixed(1)));

      if (progress >= 1) {
        window.clearInterval(timer);
        setIsComplete(true);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [txTime]);

  return (
    <div className="payout-screen">
      <button className="btn btn-ghost payout-screen-close" onClick={onClose}>
        <X size={18} />
      </button>

      <div className="payout-screen-panel animate-fade-up">
        <div className="payout-screen-badge">
          <CheckCircle2 size={14} />
          ESCROW SETTLED
        </div>

        <div
          className={`payout-screen-time ${isComplete ? "animate-pulse-gold" : ""}`}
        >
          <Zap size={36} />
          <span>{displayTime.toFixed(1)}s</span>
        </div>

        <h2 className="payout-screen-headline">Settled on Monad</h2>

        <p className="payout-screen-tagline">
          Parallel execution. Only on Monad.
        </p>

        <div className="payout-screen-summary">
          <div className="payout-screen-stat">
            <span>Winner</span>
            <strong>
              <Trophy size={14} />
              {shortAddress(winner)}
            </strong>
          </div>
          <div className="payout-screen-stat">
            <span>Payout</span>
            <strong>{amount} ETH</strong>
          </div>
        </div>

        <button className="btn btn-primary payout-screen-button" onClick={onClose}>
          Back to Challenges
        </button>
      </div>
    </div>
  );
}
