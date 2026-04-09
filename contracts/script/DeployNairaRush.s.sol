// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/NairaRush.sol";
import "../src/GaslessRelay.sol";

contract DeployNairaRush is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        // Relay wallet is the second Anvil account for local testing
        // On Monad testnet, replace with your actual relay wallet address
        address relayWallet = vm.envOr(
            "RELAY_WALLET",
            address(0x70997970C51812dc3A010C7d01b50e0d17dc79C8)
        );

        console.log("=====================================");
        console.log("  NairaRush Deploy - Monad Testnet");
        console.log("=====================================");
        console.log("Deployer    :", deployer);
        console.log("Relay Wallet:", relayWallet);
        console.log("Balance     :", deployer.balance / 1e18, "MON");

        vm.startBroadcast(deployerPrivateKey);

        // Deploy NairaRush core contract
        NairaRush nairaRush = new NairaRush();
        console.log("NairaRush deployed   :", address(nairaRush));

        // Deploy GaslessRelay pointing to NairaRush
        GaslessRelay gaslessRelay = new GaslessRelay(
            address(nairaRush),
            relayWallet
        );
        console.log("GaslessRelay deployed:", address(gaslessRelay));

        vm.stopBroadcast();

        console.log("");
        console.log(">> Add to frontend/.env.local:");
        console.log("   NEXT_PUBLIC_CONTRACT_ADDRESS=", address(nairaRush));
        console.log("   NEXT_PUBLIC_RELAY_ADDRESS=", address(gaslessRelay));
        console.log("   NEXT_PUBLIC_RELAY_WALLET=", relayWallet);
        console.log("   NEXT_PUBLIC_CHAIN_ID=10143");
    }
}