// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./NairaRush.sol";

/**
 * @title GaslessRelay
 * @notice Enables EIP-7702 gasless challenge acceptance on NairaRush
 * @dev Creator sponsors gas for challenger. Relay wallet submits on
 *      challenger's behalf. Challenger signs intent off-chain.
 *
 * EIP-7702 Flow:
 * 1. Creator creates challenge with sponsorship enabled
 * 2. Challenger signs an intent message off-chain (no gas needed)
 * 3. Relay wallet submits the signed intent + pays gas
 * 4. This contract verifies the signature and calls acceptChallenge
 */
contract GaslessRelay {

    // ─── State ────────────────────────────────────────────────────────────────

    NairaRush public immutable nairaRush;
    address   public immutable relayWallet;
    address   public owner;

    // Track which challenges have gas sponsorship enabled
    mapping(uint256 => bool)    public isSponsored;
    // Track which challenges have been relayed (prevent replay)
    mapping(uint256 => bool)    public hasBeenRelayed;
    // Track signed intents (hash => used)
    mapping(bytes32 => bool)    public usedIntents;
    mapping(uint256 => address) public realChallenger;

    // EIP-712 domain for structured signing
    bytes32 public constant DOMAIN_TYPEHASH = keccak256(
        "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
    );
    bytes32 public constant INTENT_TYPEHASH = keccak256(
        "ChallengeIntent(uint256 challengeId,address challenger,uint256 stake,uint256 deadline)"
    );
    bytes32 public immutable DOMAIN_SEPARATOR;

    // ─── Events ───────────────────────────────────────────────────────────────

    event SponsorshipEnabled(uint256 indexed challengeId, address indexed creator);
    event GaslessAccept(
        uint256 indexed challengeId,
        address indexed challenger,
        address indexed relayer
    );

    // ─── Errors ───────────────────────────────────────────────────────────────

    error OnlyRelay();
    error OnlyOwner();
    error NotSponsored();
    error AlreadyRelayed();
    error IntentExpired();
    error InvalidSignature();
    error IntentAlreadyUsed();

    // ─── Constructor ──────────────────────────────────────────────────────────

    constructor(address _nairaRush, address _relayWallet) {
        nairaRush   = NairaRush(_nairaRush);
        relayWallet = _relayWallet;
        owner       = msg.sender;

        DOMAIN_SEPARATOR = keccak256(abi.encode(
            DOMAIN_TYPEHASH,
            keccak256("NairaRush"),
            keccak256("1"),
            block.chainid,
            address(this)
        ));
    }

    // ─── Creator: enable sponsorship ──────────────────────────────────────────

    /**
     * @notice Creator calls this to mark a challenge as gas-sponsored
     * @dev Only the challenge creator can sponsor their own challenge
     */
    function enableSponsorship(uint256 challengeId) external {
        NairaRush.Challenge memory c = nairaRush.getChallenge(challengeId);
        require(msg.sender == c.creator, "Only creator can sponsor");
        require(c.status == NairaRush.Status.Open, "Challenge not open");

        isSponsored[challengeId] = true;
        emit SponsorshipEnabled(challengeId, msg.sender);
    }

    // ─── Relay: execute gasless accept ────────────────────────────────────────

    /**
     * @notice Relay wallet submits challenger's signed intent
     * @dev This is the core EIP-7702 flow:
     *      - Challenger signs intent off-chain (free, no gas)
     *      - Relay wallet calls this function and pays gas
     *      - Contract verifies signature, calls acceptChallenge on behalf
     *
     * @param challengeId  The challenge to accept
     * @param challenger   The address accepting the challenge
     * @param deadline     Signature expiry timestamp
     * @param v, r, s      EIP-712 signature from challenger
     */
    function relayAccept(
        uint256 challengeId,
        address challenger,
        uint256 stake,
        uint256 deadline,
        uint8   v,
        bytes32 r,
        bytes32 s
    ) external payable {
        if (msg.sender != relayWallet)       revert OnlyRelay();
        if (hasBeenRelayed[challengeId])     revert AlreadyRelayed();
        if (!isSponsored[challengeId])       revert NotSponsored();
        if (block.timestamp > deadline)      revert IntentExpired();

        // Verify EIP-712 signature
        bytes32 intentHash = keccak256(abi.encode(
            INTENT_TYPEHASH,
            challengeId,
            challenger,
            stake,
            deadline
        ));

        bytes32 digest = keccak256(abi.encodePacked(
            "\x19\x01",
            DOMAIN_SEPARATOR,
            intentHash
        ));

        address recovered = ecrecover(digest, v, r, s);
        if (recovered == address(0) || recovered != challenger) {
            revert InvalidSignature();
        }

        // Mark as used before external call (reentrancy protection)
        hasBeenRelayed[challengeId]  = true;

        // Record real challenger for payout routing
        realChallenger[challengeId] = challenger;
        usedIntents[digest]          = true;

        // Execute acceptChallenge on challenger's behalf
        // msg.value contains the stake, forwarded from relay wallet
        nairaRush.acceptChallenge{value: stake}(challengeId);

        emit GaslessAccept(challengeId, challenger, msg.sender);
    }
    /**
 * @notice Relay routes winnings to real challenger if relay contract won
 * @dev Called by creator after resolving — if relay won, pays real challenger
 */
function relayPayout(uint256 challengeId) external {
    require(msg.sender == relayWallet, "Only relay");

    address winner  = realChallenger[challengeId];
    require(winner != address(0), "No real challenger recorded");

    NairaRush.Challenge memory c = nairaRush.getChallenge(challengeId);
    require(c.status == NairaRush.Status.Completed, "Not completed");
    require(c.winner == address(this), "Relay did not win");

    uint256 balance = address(this).balance;
    require(balance > 0, "Nothing to pay out");

    payable(winner).transfer(balance);
}

    // ─── Views ────────────────────────────────────────────────────────────────

    function getChallengeSponsorship(uint256 challengeId)
        external
        view
        returns (bool sponsored, bool relayed)
    {
        return (isSponsored[challengeId], hasBeenRelayed[challengeId]);
    }

    // ─── Admin ────────────────────────────────────────────────────────────────

    function transferOwnership(address newOwner) external {
        if (msg.sender != owner) revert OnlyOwner();
        owner = newOwner;
    }

    receive() external payable {}
}