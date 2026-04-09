import {
  createWalletClient,
  http,
  keccak256,
  encodeAbiParameters,
  encodePacked,
  parseAbiParameters,
} from "viem";
import { localAnvil, monadTestnet } from "./wagmi";
import { RELAY_ADDRESS } from "./contract";

// ─── Build EIP-712 intent hash ────────────────────────────────────────────────

export function buildIntentDigest(
  intentTypehash: `0x${string}`,
  domainSeparator: `0x${string}`,
  challengeId: bigint,
  challenger: `0x${string}`,
  stake: bigint,
  deadline: bigint,
): `0x${string}` {
  const intentHash = keccak256(
    encodeAbiParameters(
      parseAbiParameters("bytes32, uint256, address, uint256, uint256"),
      [intentTypehash, challengeId, challenger, stake, deadline],
    ),
  );

  const digest = keccak256(
    encodePacked(
      ["string", "bytes32", "bytes32"],
      ["\x19\x01", domainSeparator, intentHash],
    ),
  );

  return digest;
}

// ─── Deadline helper ──────────────────────────────────────────────────────────

export function getDeadline(minutesFromNow = 60): bigint {
  return BigInt(Math.floor(Date.now() / 1000) + minutesFromNow * 60);
}
