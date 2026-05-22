// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title  SupplyChainMVP
 * @notice Nepal supply chain tracking — single-contract MVP
 * @dev    Designed for Quorum (private EVM). No token, no public gas fees.
 *         Deploy once, verify actors via owner wallet, then hand off governance.
 *
 *  Actor lifecycle:   registerActor() → verifyActor() (owner) → can transact
 *  Product lifecycle: createProduct() → addCheckpoint()* → issueCertificate()
 */
contract SupplyChainMVP {

    // ─────────────────────────────────────────────────────────────
    // ENUMS
    // ─────────────────────────────────────────────────────────────

    enum ActorRole {
        FARMER,       // 0 – creates products
        PROCESSOR,    // 1 – creates processed products
        DISTRIBUTOR,  // 2 – logs transit checkpoints
        RETAILER,     // 3 – logs received / sold checkpoints
        CUSTOMS,      // 4 – logs customs clearance
        AUDITOR       // 5 – issues quality certificates
    }

    enum ProductCategory {
        AGRICULTURE,  // 0
        LIVESTOCK,    // 1
        TEXTILE,      // 2
        HANDICRAFT,   // 3
        MEDICINE      // 4
    }

    enum TrackingStatus {
        HARVESTED,        // 0
        PROCESSED,        // 1
        IN_TRANSIT,       // 2
        AT_WAREHOUSE,     // 3
        CUSTOMS_CLEARED,  // 4
        AT_RETAILER,      // 5
        SOLD              // 6
    }

    enum CertType {
        ORGANIC,           // 0
        FOOD_SAFETY,       // 1
        CUSTOMS_CLEARANCE, // 2
        COLD_CHAIN,        // 3
        FAIR_TRADE         // 4
    }

    // ─────────────────────────────────────────────────────────────
    // STRUCTS
    // ─────────────────────────────────────────────────────────────

    struct Actor {
        bytes32   actorId;
        address   wallet;
        string    name;
        string    location;      // e.g. "Dhading, Bagmati Province"
        ActorRole role;
        bool      isVerified;
        uint256   registeredAt;
    }

    struct Product {
        bytes32         productId;
        string          name;
        ProductCategory category;
        string          origin;      // district/province of origin
        bytes32         createdBy;   // actorId
        uint256         quantity;
        string          unit;        // "kg", "litre", "pcs"
        uint256         createdAt;
        bytes32         metaHash;    // IPFS CID of full details (images, description)
        bool            exists;      // guard for productExists modifier
    }

    struct Checkpoint {
        bytes32        checkpointId;
        bytes32        productId;
        bytes32        actorId;
        TrackingStatus status;
        string         location;    // GPS coords or place name
        uint256        timestamp;
        string         notes;
    }

    struct Certificate {
        bytes32  certId;
        bytes32  productId;
        bytes32  issuedBy;   // actorId — must have AUDITOR role
        CertType certType;
        uint256  issuedAt;
        uint256  expiresAt;  // unix timestamp; 0 = never expires
        bool     isValid;
        bytes32  docHash;    // IPFS CID of the certificate PDF
    }

    // ─────────────────────────────────────────────────────────────
    // STATE VARIABLES
    // ─────────────────────────────────────────────────────────────

    address public owner;

    // Actors
    mapping(bytes32 => Actor)   public actors;
    mapping(address => bytes32) public walletToActor;

    // Products
    mapping(bytes32 => Product) public products;

    // Checkpoints
    mapping(bytes32 => Checkpoint) public checkpoints;
    mapping(bytes32 => bytes32[])  public productHistory;      // productId → checkpointId[]
    mapping(bytes32 => bytes32)    public latestCheckpoint;    // productId → checkpointId

    // Certificates
    mapping(bytes32 => Certificate) public certificates;
    mapping(bytes32 => bytes32[])   public productCertificates; // productId → certId[]

    // ─────────────────────────────────────────────────────────────
    // EVENTS
    // ─────────────────────────────────────────────────────────────

    event ActorRegistered(
        bytes32 indexed actorId,
        address indexed wallet,
        ActorRole       role,
        string          name
    );
    event ActorVerified(bytes32 indexed actorId, address verifiedBy);

    event ProductCreated(
        bytes32 indexed         productId,
        bytes32 indexed         createdBy,
        string                  name,
        ProductCategory         category
    );

    event CheckpointAdded(
        bytes32 indexed        checkpointId,
        bytes32 indexed        productId,
        bytes32 indexed        actorId,
        TrackingStatus         status,
        string                 location
    );

    event CertificateIssued(
        bytes32 indexed certId,
        bytes32 indexed productId,
        bytes32 indexed issuedBy,
        CertType        certType
    );
    event CertificateRevoked(bytes32 indexed certId, bytes32 revokedBy);

    // ─────────────────────────────────────────────────────────────
    // MODIFIERS
    // ─────────────────────────────────────────────────────────────

    modifier onlyOwner() {
        require(msg.sender == owner, "SC: not owner");
        _;
    }

    modifier onlyVerifiedActor() {
        bytes32 aid = walletToActor[msg.sender];
        require(aid != bytes32(0),         "SC: not registered");
        require(actors[aid].isVerified,    "SC: not verified");
        _;
    }

    modifier onlyRole(ActorRole role) {
        bytes32 aid = walletToActor[msg.sender];
        require(aid != bytes32(0),         "SC: not registered");
        require(actors[aid].isVerified,    "SC: not verified");
        require(actors[aid].role == role,  "SC: wrong role");
        _;
    }

    modifier productExists(bytes32 productId) {
        require(products[productId].exists, "SC: product not found");
        _;
    }

    // ─────────────────────────────────────────────────────────────
    // CONSTRUCTOR
    // ─────────────────────────────────────────────────────────────

    constructor() {
        owner = msg.sender;
    }

    // ─────────────────────────────────────────────────────────────
    // ACTOR MANAGEMENT
    // ─────────────────────────────────────────────────────────────

    /**
     * @notice Register your wallet as a supply chain participant.
     * @dev    Actors start unverified. Owner must call verifyActor() before
     *         the actor can transact. In production, replace onlyOwner
     *         with a multi-sig or DAO governance contract.
     * @param  name     Full name or company name (stored in Nepali or English)
     * @param  location District, Province — e.g. "Jumla, Karnali Province"
     * @param  role     ActorRole enum (0–5)
     * @return actorId  Unique bytes32 ID for this actor
     */
    function registerActor(
        string   calldata name,
        string   calldata location,
        ActorRole         role
    ) external returns (bytes32 actorId) {
        require(walletToActor[msg.sender] == bytes32(0), "SC: already registered");
        require(bytes(name).length > 0,                  "SC: name required");

        actorId = keccak256(abi.encodePacked(msg.sender, name, block.timestamp));

        actors[actorId] = Actor({
            actorId:      actorId,
            wallet:       msg.sender,
            name:         name,
            location:     location,
            role:         role,
            isVerified:   false,
            registeredAt: block.timestamp
        });

        walletToActor[msg.sender] = actorId;

        emit ActorRegistered(actorId, msg.sender, role, name);
    }

    /**
     * @notice Approve an actor so they can start transacting.
     * @dev    MVP: owner-only. Next step: replace with multi-sig approval.
     */
    function verifyActor(bytes32 actorId) external onlyOwner {
        require(actors[actorId].actorId == actorId, "SC: actor not found");
        actors[actorId].isVerified = true;
        emit ActorVerified(actorId, msg.sender);
    }

    // ─────────────────────────────────────────────────────────────
    // PRODUCT MANAGEMENT
    // ─────────────────────────────────────────────────────────────

    /**
     * @notice Create a new product and emit its first HARVESTED checkpoint.
     * @dev    Only FARMER or PROCESSOR roles can create products.
     * @param  name      Human-readable product name e.g. "Jumla Apple"
     * @param  category  ProductCategory enum (0–4)
     * @param  origin    Origin location e.g. "Jumla, Karnali Province"
     * @param  quantity  Numeric quantity
     * @param  unit      Unit string: "kg", "litre", "pcs", "dozen"
     * @param  metaHash  IPFS CID (bytes32) for off-chain metadata JSON/images
     * @return productId Unique bytes32 ID for this product
     */
    function createProduct(
        string          calldata name,
        ProductCategory          category,
        string          calldata origin,
        uint256                  quantity,
        string          calldata unit,
        bytes32                  metaHash
    ) external onlyVerifiedActor returns (bytes32 productId) {
        bytes32   aid  = walletToActor[msg.sender];
        ActorRole role = actors[aid].role;

        require(
            role == ActorRole.FARMER || role == ActorRole.PROCESSOR,
            "SC: only farmers/processors create products"
        );
        require(bytes(name).length > 0, "SC: name required");
        require(quantity > 0,           "SC: quantity must be > 0");

        productId = keccak256(abi.encodePacked(aid, name, origin, block.timestamp));

        products[productId] = Product({
            productId: productId,
            name:      name,
            category:  category,
            origin:    origin,
            createdBy: aid,
            quantity:  quantity,
            unit:      unit,
            createdAt: block.timestamp,
            metaHash:  metaHash,
            exists:    true
        });

        // Automatically log the first checkpoint
        _writeCheckpoint(productId, aid, TrackingStatus.HARVESTED, origin, "Product created");

        emit ProductCreated(productId, aid, name, category);
    }

    // ─────────────────────────────────────────────────────────────
    // TRACKING
    // ─────────────────────────────────────────────────────────────

    /**
     * @notice Add a tracking checkpoint for a product.
     * @dev    Any verified actor can log a checkpoint. Front-end should
     *         enforce sensible status transitions (e.g. no SOLD → HARVESTED).
     * @param  productId  Target product
     * @param  status     New TrackingStatus enum (0–6)
     * @param  location   Current location string or GPS coords
     * @param  notes      Optional free-text notes (can be empty string)
     * @return checkpointId Unique bytes32 ID for this checkpoint
     */
    function addCheckpoint(
        bytes32        productId,
        TrackingStatus status,
        string calldata location,
        string calldata notes
    ) external onlyVerifiedActor productExists(productId) returns (bytes32 checkpointId) {
        bytes32 aid = walletToActor[msg.sender];
        return _writeCheckpoint(productId, aid, status, location, notes);
    }

    function _writeCheckpoint(
        bytes32        productId,
        bytes32        actorId,
        TrackingStatus status,
        string memory  location,
        string memory  notes
    ) internal returns (bytes32 checkpointId) {
        checkpointId = keccak256(
            abi.encodePacked(productId, actorId, uint8(status), block.timestamp)
        );

        checkpoints[checkpointId] = Checkpoint({
            checkpointId: checkpointId,
            productId:    productId,
            actorId:      actorId,
            status:       status,
            location:     location,
            timestamp:    block.timestamp,
            notes:        notes
        });

        productHistory[productId].push(checkpointId);
        latestCheckpoint[productId] = checkpointId;

        emit CheckpointAdded(checkpointId, productId, actorId, status, location);
    }

    // ─────────────────────────────────────────────────────────────
    // CERTIFICATES
    // ─────────────────────────────────────────────────────────────

    /**
     * @notice Issue a quality certificate for a product.
     * @dev    Caller must have the AUDITOR role.
     * @param  productId  Product to certify
     * @param  certType   CertType enum (0–4)
     * @param  expiresAt  Unix timestamp for expiry; 0 = never expires
     * @param  docHash    IPFS CID (bytes32) of the certificate PDF
     * @return certId     Unique bytes32 ID for this certificate
     */
    function issueCertificate(
        bytes32  productId,
        CertType certType,
        uint256  expiresAt,
        bytes32  docHash
    ) external onlyRole(ActorRole.AUDITOR) productExists(productId) returns (bytes32 certId) {
        require(
            expiresAt == 0 || expiresAt > block.timestamp,
            "SC: expiry must be in the future"
        );

        bytes32 aid = walletToActor[msg.sender];
        certId = keccak256(abi.encodePacked(productId, aid, uint8(certType), block.timestamp));

        certificates[certId] = Certificate({
            certId:    certId,
            productId: productId,
            issuedBy:  aid,
            certType:  certType,
            issuedAt:  block.timestamp,
            expiresAt: expiresAt,
            isValid:   true,
            docHash:   docHash
        });

        productCertificates[productId].push(certId);

        emit CertificateIssued(certId, productId, aid, certType);
    }

    /**
     * @notice Revoke a certificate (issuer or contract owner only).
     */
    function revokeCertificate(bytes32 certId) external {
        Certificate storage cert = certificates[certId];
        require(cert.certId == certId, "SC: certificate not found");

        bytes32 aid = walletToActor[msg.sender];
        require(
            msg.sender == owner || cert.issuedBy == aid,
            "SC: not authorized to revoke"
        );

        cert.isValid = false;
        emit CertificateRevoked(certId, aid);
    }

    // ─────────────────────────────────────────────────────────────
    // VIEW / QUERY FUNCTIONS
    // ─────────────────────────────────────────────────────────────

    /**
     * @notice Return full tracking history array for a product.
     *         Call from your Node.js API to build the timeline UI.
     */
    function getProductHistory(bytes32 productId)
        external view
        returns (Checkpoint[] memory history)
    {
        bytes32[] memory ids = productHistory[productId];
        history = new Checkpoint[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            history[i] = checkpoints[ids[i]];
        }
    }

    /**
     * @notice Return all certificates for a product.
     */
    function getProductCertificates(bytes32 productId)
        external view
        returns (Certificate[] memory certs)
    {
        bytes32[] memory ids = productCertificates[productId];
        certs = new Certificate[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            certs[i] = certificates[ids[i]];
        }
    }

    /**
     * @notice Convenience: look up an actor by their Ethereum wallet address.
     */
    function getActorByWallet(address wallet)
        external view
        returns (Actor memory)
    {
        return actors[walletToActor[wallet]];
    }

    /**
     * @notice Check whether a certificate is currently valid (not revoked, not expired).
     */
    function isCertificateValid(bytes32 certId) external view returns (bool) {
        Certificate memory cert = certificates[certId];
        if (!cert.isValid)                                     return false;
        if (cert.expiresAt != 0 && block.timestamp > cert.expiresAt) return false;
        return true;
    }

    /**
     * @notice Transfer contract ownership (for governance migration).
     */
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "SC: zero address");
        owner = newOwner;
    }
}
