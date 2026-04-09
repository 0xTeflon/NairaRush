// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/NairaRush.sol";

contract NairaRushTest is Test {
    NairaRush public nr;

    address alice = makeAddr("alice"); // creator
    address bob   = makeAddr("bob");   // challenger

    uint256 constant STAKE    = 0.1 ether;
    uint256 constant DURATION = 3600; // 1 hour

    function setUp() public {
        nr = new NairaRush();
        vm.deal(alice, 10 ether);
        vm.deal(bob,   10 ether);
    }

    // ─── createChallenge ─────────────────────────────────────────────────────

    function test_CreateChallenge() public {
        vm.prank(alice);
        nr.createChallenge{value: STAKE}("I bet I'm faster", DURATION);

        NairaRush.Challenge memory c = nr.getChallenge(0);
        assertEq(c.creator,          alice);
        assertEq(c.stake,            STAKE);
        assertEq(uint(c.status),     uint(NairaRush.Status.Open));
        assertEq(nr.challengeCount(), 1);
    }

    function test_RevertIf_ZeroStake() public {
        vm.prank(alice);
        vm.expectRevert(NairaRush.StakeMustBePositive.selector);
        nr.createChallenge{value: 0}("no stake", DURATION);
    }

    // ─── acceptChallenge ─────────────────────────────────────────────────────

    function test_AcceptChallenge() public {
        _createChallenge();

        uint256 bobBefore = bob.balance;

        vm.prank(bob);
        nr.acceptChallenge{value: STAKE}(0);

        NairaRush.Challenge memory c = nr.getChallenge(0);
        assertEq(c.challenger,       bob);
        assertEq(uint(c.status),     uint(NairaRush.Status.Active));
        assertEq(bob.balance,        bobBefore - STAKE);
    }

    function test_RevertIf_SelfChallenge() public {
        _createChallenge();
        vm.prank(alice);
        vm.expectRevert(NairaRush.CannotChallengeSelf.selector);
        nr.acceptChallenge{value: STAKE}(0);
    }

    function test_RevertIf_StakeMismatch() public {
        _createChallenge();
        vm.prank(bob);
        vm.expectRevert(NairaRush.StakeMismatch.selector);
        nr.acceptChallenge{value: 0.05 ether}(0);
    }

    function test_RevertIf_ChallengeExpired() public {
        _createChallenge();
        vm.warp(block.timestamp + DURATION + 1);
        vm.prank(bob);
        vm.expectRevert(NairaRush.ChallengeExpired.selector);
        nr.acceptChallenge{value: STAKE}(0);
    }

    // ─── resolveChallenge ────────────────────────────────────────────────────

    function test_ResolveChallenge_CreatorWins() public {
        _createAndAccept();

        uint256 aliceBefore = alice.balance;

        vm.prank(alice);
        nr.resolveChallenge(0, alice);

        NairaRush.Challenge memory c = nr.getChallenge(0);
        assertEq(uint(c.status),  uint(NairaRush.Status.Completed));
        assertEq(c.winner,        alice);
        assertEq(alice.balance,   aliceBefore + STAKE * 2);
    }

    function test_ResolveChallenge_ChallengerWins() public {
        _createAndAccept();

        uint256 bobBefore = bob.balance;

        vm.prank(alice);
        nr.resolveChallenge(0, bob);

        assertEq(bob.balance, bobBefore + STAKE * 2);
    }

    function test_RevertIf_NotCreatorResolves() public {
        _createAndAccept();
        vm.prank(bob);
        vm.expectRevert(NairaRush.OnlyCreatorCanResolve.selector);
        nr.resolveChallenge(0, bob);
    }

    function test_RevertIf_InvalidWinner() public {
        _createAndAccept();
        vm.prank(alice);
        vm.expectRevert(NairaRush.InvalidWinner.selector);
        nr.resolveChallenge(0, makeAddr("random"));
    }

    // ─── cancelChallenge ─────────────────────────────────────────────────────

    function test_CancelChallenge() public {
        _createChallenge();

        uint256 aliceBefore = alice.balance;

        vm.prank(alice);
        nr.cancelChallenge(0);

        NairaRush.Challenge memory c = nr.getChallenge(0);
        assertEq(uint(c.status), uint(NairaRush.Status.Cancelled));
        assertEq(alice.balance,  aliceBefore + STAKE);
    }

    function test_RevertIf_CancelActiveChallenge() public {
        _createAndAccept();
        vm.prank(alice);
        vm.expectRevert(NairaRush.ChallengeNotOpen.selector);
        nr.cancelChallenge(0);
    }

    // ─── getChallenges pagination ─────────────────────────────────────────────

    function test_GetChallengesPagination() public {
        for (uint i = 0; i < 5; i++) {
            vm.prank(alice);
            nr.createChallenge{value: STAKE}("challenge", DURATION);
        }

        NairaRush.Challenge[] memory page1 = nr.getChallenges(0, 3);
        assertEq(page1.length,   3);
        assertEq(page1[0].id,    0);
        assertEq(page1[2].id,    2);

        NairaRush.Challenge[] memory page2 = nr.getChallenges(3, 3);
        assertEq(page2.length,   2); // only 2 remaining
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    function _createChallenge() internal {
        vm.prank(alice);
        nr.createChallenge{value: STAKE}("I bet I'm faster", DURATION);
    }

    function _createAndAccept() internal {
        _createChallenge();
        vm.prank(bob);
        nr.acceptChallenge{value: STAKE}(0);
    }
}