// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title NairaRush
 * @notice Peer-to-peer payment challenge escrow on Monad
 * @dev Two parties lock equal stakes. Creator resolves winner. Instant payout.
 */
contract NairaRush {
    // ─── Types ────────────────────────────────────────────────────────────────

    enum Status { Open, Active, Completed, Cancelled }

    struct Challenge {
        uint256 id;
        address creator;
        address challenger;
        uint256 stake;
        string  description;
        uint256 expiresAt;
        Status  status;
        address winner;
        uint256 createdAt;
    }

    // ─── Storage ──────────────────────────────────────────────────────────────

    uint256 public challengeCount;
    mapping(uint256 => Challenge)  public challenges;
    mapping(address => uint256[])  public userChallenges;

    // ─── Events ───────────────────────────────────────────────────────────────

    event ChallengeCreated(
        uint256 indexed id,
        address indexed creator,
        uint256 stake,
        string  description,
        uint256 expiresAt
    );
    event ChallengeAccepted(uint256 indexed id, address indexed challenger);
    event ChallengeResolved(uint256 indexed id, address indexed winner, uint256 payout);
    event ChallengeCancelled(uint256 indexed id);

    // ─── Errors ───────────────────────────────────────────────────────────────

    error StakeMustBePositive();
    error ChallengeNotOpen();
    error CannotChallengeSelf();
    error StakeMismatch();
    error ChallengeExpired();
    error ChallengeNotActive();
    error OnlyCreatorCanResolve();
    error InvalidWinner();
    error OnlyCreatorCanCancel();

    // ─── Functions ────────────────────────────────────────────────────────────

    /// @notice Create a new challenge and lock your stake
    function createChallenge(
        string calldata description,
        uint256 durationSeconds
    ) external payable {
        if (msg.value == 0) revert StakeMustBePositive();

        uint256 id = challengeCount++;

        challenges[id] = Challenge({
            id:          id,
            creator:     msg.sender,
            challenger:  address(0),
            stake:       msg.value,
            description: description,
            expiresAt:   block.timestamp + durationSeconds,
            status:      Status.Open,
            winner:      address(0),
            createdAt:   block.timestamp
        });

        userChallenges[msg.sender].push(id);

        emit ChallengeCreated(
            id,
            msg.sender,
            msg.value,
            description,
            block.timestamp + durationSeconds
        );
    }

    /// @notice Accept an open challenge — must match stake exactly
    function acceptChallenge(uint256 id) external payable {
        Challenge storage c = challenges[id];
        if (c.status != Status.Open)         revert ChallengeNotOpen();
        if (msg.sender == c.creator)         revert CannotChallengeSelf();
        if (msg.value != c.stake)            revert StakeMismatch();
        if (block.timestamp >= c.expiresAt)  revert ChallengeExpired();

        c.challenger = msg.sender;
        c.status     = Status.Active;

        userChallenges[msg.sender].push(id);

        emit ChallengeAccepted(id, msg.sender);
    }

    /// @notice Creator declares winner — full pot paid out instantly
    function resolveChallenge(uint256 id, address winner) external {
        Challenge storage c = challenges[id];
        if (c.status != Status.Active)                      revert ChallengeNotActive();
        if (msg.sender != c.creator)                        revert OnlyCreatorCanResolve();
        if (winner != c.creator && winner != c.challenger)  revert InvalidWinner();

        c.winner = winner;
        c.status = Status.Completed;

        uint256 payout = c.stake * 2;
        payable(winner).transfer(payout);

        emit ChallengeResolved(id, winner, payout);
    }

    /// @notice Cancel an open challenge — refunds creator stake
    function cancelChallenge(uint256 id) external {
        Challenge storage c = challenges[id];
        if (c.status != Status.Open)    revert ChallengeNotOpen();
        if (msg.sender != c.creator)    revert OnlyCreatorCanCancel();

        c.status = Status.Cancelled;
        payable(c.creator).transfer(c.stake);

        emit ChallengeCancelled(id);
    }

    // ─── Views ────────────────────────────────────────────────────────────────

    /// @notice Get a single challenge by ID
    function getChallenge(uint256 id) external view returns (Challenge memory) {
        return challenges[id];
    }

    /// @notice Get all challenge IDs created or accepted by a user
    function getUserChallenges(address user) external view returns (uint256[] memory) {
        return userChallenges[user];
    }

    /// @notice Paginated challenge feed for the frontend
    function getChallenges(uint256 offset, uint256 limit)
        external
        view
        returns (Challenge[] memory result)
    {
        uint256 total = challengeCount;
        if (offset >= total) return new Challenge[](0);

        uint256 end = offset + limit;
        if (end > total) end = total;

        result = new Challenge[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            result[i - offset] = challenges[i];
        }
    }
}