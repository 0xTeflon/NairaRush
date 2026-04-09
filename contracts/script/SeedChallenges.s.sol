// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/NairaRush.sol";
import "../src/GaslessRelay.sol";

contract SeedChallenges is Script {
    function run() external {
        uint256 deployerPrivateKey =
            0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80;

        address nairaRushAddr = 0x5FbDB2315678afecb367f032d93F642f64180aa3;
        address relayAddr     = 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512;

        NairaRush    nr    = NairaRush(nairaRushAddr);
        GaslessRelay relay = GaslessRelay(payable(relayAddr));

        vm.startBroadcast(deployerPrivateKey);

        // ── Standard challenges ───────────────────────────────────────────

        // Football
        nr.createChallenge{value: 0.05 ether}(
            "Football: I bet Man City finish above Arsenal this season. Prove me wrong.",
            86400 * 7  // 7 days
        );

        // Coding
        nr.createChallenge{value: 0.1 ether}(
            "Coding: First to build a working todo app in under 30 mins wins. Screen record as proof.",
            86400 * 2  // 2 days
        );

        // Crypto
        nr.createChallenge{value: 0.08 ether}(
            "Crypto: BTC will hit $120k before June 2026. Accept if you think it won't.",
            86400 * 30 // 30 days
        );

        // Trivia
        nr.createChallenge{value: 0.02 ether}(
            "Trivia: Name all 5 permanent UN Security Council members without googling. DM me your answer.",
            86400 * 1  // 1 day
        );

        // Monad specific
        nr.createChallenge{value: 0.15 ether}(
            "Monad: I bet Monad hits 5000 TPS sustained on mainnet before end of 2026.",
            86400 * 60 // 60 days
        );

        // ── Gasless challenges ────────────────────────────────────────────

        // Gasless #1
        uint256 gaslessId1 = nr.challengeCount();
        nr.createChallenge{value: 0.03 ether}(
            "Gasless Demo: Accept this challenge for FREE - no gas needed. Powered by EIP-7702 on Monad.",
            86400 * 3  // 3 days
        );
        relay.enableSponsorship(gaslessId1);

        // Gasless #2
        uint256 gaslessId2 = nr.challengeCount();
        nr.createChallenge{value: 0.05 ether}(
            "Nollywood: Guess the highest grossing Nollywood film of 2025. No wallet? No problem - accept free.",
            86400 * 2  // 2 days
        );
        relay.enableSponsorship(gaslessId2);

        vm.stopBroadcast();

        console.log("Seeded 7 challenges (5 standard + 2 gasless)");
        console.log("NairaRush:", nairaRushAddr);
    }
}