// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/NairaRush.sol";
import "../src/GaslessRelay.sol";

contract GaslessRelayTest is Test {
    NairaRush    public nr;
    GaslessRelay public relay;

    // Named accounts
    address public alice;      // challenge creator
    address public relayWallet;// relay operator
    address public owner;      // contract owner

    uint256 public bobPrivKey  = 0xB0B; // challenger (signs intent)
    address public bob;

    uint256 constant STAKE    = 0.1 ether;
    uint256 constant DURATION = 3600;

    // ─── Setup ───────────────────────────────────────────────────────────────

    function setUp() public {
        alice      = makeAddr("alice");
        relayWallet= makeAddr("relay");
        owner      = makeAddr("owner");
        bob        = vm.addr(bobPrivKey);

        vm.deal(alice,       10 ether);
        vm.deal(relayWallet, 10 ether);
        vm.deal(bob,         10 ether);

        // Deploy contracts
        vm.prank(owner);
        nr = new NairaRush();

        vm.prank(owner);
        relay = new GaslessRelay(address(nr), relayWallet);
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    function _createSponsoredChallenge() internal returns (uint256 id) {
        // Alice creates challenge
        vm.prank(alice);
        nr.createChallenge{value: STAKE}("Beat me at trivia", DURATION);
        id = 0;

        // Alice enables sponsorship
        vm.prank(alice);
        relay.enableSponsorship(id);
    }

function _signIntent(
        uint256 challengeId,
        address challenger,
        uint256 stake,
        uint256 deadline,
        uint256 privKey
    ) internal view returns (uint8 v, bytes32 r, bytes32 s) {
        bytes32 intentHash = keccak256(abi.encode(
            relay.INTENT_TYPEHASH(),
            challengeId,
            challenger,
            stake,
            deadline
        ));
        bytes32 digest = keccak256(abi.encodePacked(
            "\x19\x01",
            relay.DOMAIN_SEPARATOR(),
            intentHash
        ));
        // vm.sign signs the raw bytes32 without adding any prefix
        (v, r, s) = vm.sign(privKey, digest);
        
        // Foundry's vm.sign uses a different v offset in some versions
        // Normalize v to 27 or 28 for ecrecover compatibility
        if (v < 27) v += 27;
    }

    // ─── enableSponsorship ───────────────────────────────────────────────────

    function test_EnableSponsorship() public {
        vm.prank(alice);
        nr.createChallenge{value: STAKE}("Test challenge", DURATION);

        vm.prank(alice);
        relay.enableSponsorship(0);

        (bool sponsored, bool relayed) = relay.getChallengeSponsorship(0);
        assertTrue(sponsored);
        assertFalse(relayed);
    }

    function test_RevertIf_NonCreatorEnablesSponsorship() public {
        vm.prank(alice);
        nr.createChallenge{value: STAKE}("Test challenge", DURATION);

        vm.prank(bob);
        vm.expectRevert("Only creator can sponsor");
        relay.enableSponsorship(0);
    }

    // ─── relayAccept ─────────────────────────────────────────────────────────

    function test_GaslessAccept() public {
        uint256 id       = _createSponsoredChallenge();
        uint256 deadline = block.timestamp + 3600;

        (uint8 v, bytes32 r, bytes32 s) = _signIntent(
            id, bob, STAKE, deadline, bobPrivKey
        );

        uint256 bobBalBefore = bob.balance;

        // Relay submits on Bob's behalf — Bob pays NO gas
        vm.prank(relayWallet);
        relay.relayAccept{value: STAKE}(id, bob, STAKE, deadline, v, r, s);

        // Challenge should now be active
        NairaRush.Challenge memory c = nr.getChallenge(id);
        // challenger is the relay contract — it called acceptChallenge on bob's behalf
        assertEq(c.challenger,      address(relay));
        assertEq(uint(c.status),    uint(NairaRush.Status.Active));
        // Bob's balance unchanged — relay paid the stake, not bob
        assertEq(bob.balance, bobBalBefore);

        // Relay tracking updated
        (, bool relayed) = relay.getChallengeSponsorship(id);
        assertTrue(relayed);
    }

    function test_RevertIf_NotRelayWallet() public {
        uint256 id       = _createSponsoredChallenge();
        uint256 deadline = block.timestamp + 3600;

        (uint8 v, bytes32 r, bytes32 s) = _signIntent(
            id, bob, STAKE, deadline, bobPrivKey
        );

        // Random address tries to relay — should fail
        address random = makeAddr("random");
        vm.deal(random, 1 ether);
        vm.prank(random);
        vm.expectRevert(GaslessRelay.OnlyRelay.selector);
        relay.relayAccept{value: STAKE}(id, bob, STAKE, deadline, v, r, s);
    }

    function test_RevertIf_NotSponsored() public {
        // Create challenge WITHOUT enabling sponsorship
        vm.prank(alice);
        nr.createChallenge{value: STAKE}("No sponsorship", DURATION);

        uint256 id       = 0;
        uint256 deadline = block.timestamp + 3600;
        (uint8 v, bytes32 r, bytes32 s) = _signIntent(
            0, bob, STAKE, deadline, bobPrivKey
        );

        vm.prank(relayWallet);
        vm.expectRevert(GaslessRelay.NotSponsored.selector);
        relay.relayAccept{value: STAKE}(id, bob, STAKE, deadline, v, r, s);
    }

    function test_RevertIf_IntentExpired() public {
        uint256 id       = _createSponsoredChallenge();
        uint256 deadline = block.timestamp + 3600;

        (uint8 v, bytes32 r, bytes32 s) = _signIntent(
            id, bob, STAKE, deadline, bobPrivKey
        );

        // Warp past deadline
        vm.warp(deadline + 1);

        vm.prank(relayWallet);
        vm.expectRevert(GaslessRelay.IntentExpired.selector);
        relay.relayAccept{value: STAKE}(id, bob, STAKE, deadline, v, r, s);
    }

    function test_RevertIf_InvalidSignature() public {
        uint256 id       = _createSponsoredChallenge();
        uint256 deadline = block.timestamp + 3600;

        // Sign with wrong private key (not bob's)
        (uint8 v, bytes32 r, bytes32 s) = _signIntent(
            id, bob, STAKE, deadline, 0xBAD
        );

        vm.prank(relayWallet);
        vm.expectRevert(GaslessRelay.InvalidSignature.selector);
        relay.relayAccept{value: STAKE}(id, bob, STAKE, deadline, v, r, s);
    }

    function test_RevertIf_AlreadyRelayed() public {
        uint256 id       = _createSponsoredChallenge();
        uint256 deadline = block.timestamp + 3600;

        (uint8 v, bytes32 r, bytes32 s) = _signIntent(
            id, bob, STAKE, deadline, bobPrivKey
        );

        // First relay — succeeds
        vm.prank(relayWallet);
        relay.relayAccept{value: STAKE}(id, bob, STAKE, deadline, v, r, s);

        // Second relay — should fail
        vm.prank(relayWallet);
        vm.expectRevert(GaslessRelay.AlreadyRelayed.selector);
        relay.relayAccept{value: STAKE}(id, bob, STAKE, deadline, v, r, s);
    }

    function test_DebugSignature() public {
        uint256 id       = _createSponsoredChallenge();
        uint256 deadline = block.timestamp + 3600;

        bytes32 intentHash = keccak256(abi.encode(
            relay.INTENT_TYPEHASH(),
            id,
            bob,
            STAKE,
            deadline
        ));
        bytes32 digest = keccak256(abi.encodePacked(
            "\x19\x01",
            relay.DOMAIN_SEPARATOR(),
            intentHash
        ));

        (uint8 v, bytes32 r, bytes32 s) = vm.sign(bobPrivKey, digest);
        address recovered = ecrecover(digest, v, r, s);

        console.log("bob address     :", bob);
        console.log("recovered       :", recovered);
        console.log("bobPrivKey      :", bobPrivKey);
        console.log("v               :", v);
        assertEq(recovered, bob, "ecrecover mismatch");
    }

}