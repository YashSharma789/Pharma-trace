// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @notice Public demo registry. Use synthetic data only. All event fields are public.
contract PharmaTrace is Ownable {
    enum Role { None, Manufacturer, Distributor, Pharmacy }
    struct Batch {
        address maker;
        string product;
        uint64 made;
        uint64 until; // first invalid second, UTC
        uint16 count;
        bool recalled;
        string reason;
    }
    struct Pack { string batch; address holder; address pending; }

    mapping(address => Role) public roles;
    mapping(string => Batch) private batches;
    mapping(string => Pack) private packs;

    event Enrolled(address indexed actor, address indexed account, uint8 role, string org, uint256 time);
    event Registered(address indexed actor, string batch, string product, uint64 made, uint64 until, uint16 count, uint256 time);
    event Offered(address indexed actor, address indexed recipient, string batch, string[] ids, uint256 time);
    event Accepted(address indexed actor, address indexed sender, string batch, string[] ids, uint256 time);
    event Cancelled(address indexed actor, string batch, string[] ids, uint256 time);
    event Recalled(address indexed actor, string batch, string reason, uint256 time);

    constructor() Ownable(msg.sender) {}

    function enroll(address account, Role role, string calldata org) external onlyOwner {
        require(account != address(0) && roles[account] == Role.None && role != Role.None, "Invalid participant");
        require(bytes(org).length > 0 && bytes(org).length <= 60, "Invalid organization");
        roles[account] = role;
        emit Enrolled(msg.sender, account, uint8(role), org, block.timestamp);
    }

    function register(string calldata batch, string calldata product, uint64 made, uint64 until, uint16 count) external {
        require(roles[msg.sender] == Role.Manufacturer, "Manufacturer only");
        require(batches[batch].maker == address(0), "Duplicate batch");
        bytes memory key = bytes(batch);
        require(key.length >= 3 && key.length <= 20, "Batch length");
        for (uint256 i; i < key.length; ++i) {
            bytes1 c = key[i];
            require((c >= "A" && c <= "Z") || (c >= "0" && c <= "9") || c == "-", "Batch format");
        }
        require(bytes(product).length > 0 && bytes(product).length <= 64, "Product length");
        require(made <= block.timestamp && until > block.timestamp && until <= 253402300800, "Invalid dates");
        require(count > 0 && count <= 40, "Use 1 to 40 packs");
        batches[batch] = Batch(msg.sender, product, made, until, count, false, "");
        for (uint256 n = 1; n <= count; ++n) {
            string memory id = string.concat(batch, n < 10 ? "-00" : "-0", Strings.toString(n));
            packs[id] = Pack(batch, msg.sender, address(0));
        }
        emit Registered(msg.sender, batch, product, made, until, count, block.timestamp);
    }

    function _stock(string calldata batch, uint256 size) private view {
        Batch storage b = batches[batch];
        require(!b.recalled && block.timestamp < b.until, "Stock locked");
        require(size > 0 && size <= b.count, "Invalid selection");
    }

    function offer(string calldata batch, string[] calldata ids, address to) external {
        _stock(batch, ids.length);
        Role r = roles[msg.sender];
        require((r == Role.Manufacturer && roles[to] == Role.Distributor) ||
                (r == Role.Distributor && roles[to] == Role.Pharmacy), "Invalid route");
        for (uint256 i; i < ids.length; ++i) {
            Pack storage p = packs[ids[i]];
            require(Strings.equal(p.batch, batch) && p.holder == msg.sender && p.pending == address(0), "Unavailable pack");
            p.pending = to;
        }
        emit Offered(msg.sender, to, batch, ids, block.timestamp);
    }

    // Recipient may accept only the packs physically received.
    function accept(string calldata batch, string[] calldata ids) external {
        _stock(batch, ids.length);
        address from = packs[ids[0]].holder;
        for (uint256 i; i < ids.length; ++i) {
            Pack storage p = packs[ids[i]];
            require(Strings.equal(p.batch, batch) && p.holder == from && p.pending == msg.sender, "No matching offer");
            p.holder = msg.sender;
            p.pending = address(0);
        }
        emit Accepted(msg.sender, from, batch, ids, block.timestamp);
    }

    function cancel(string calldata batch, string[] calldata ids) external {
        require(ids.length > 0 && ids.length <= 40, "Invalid selection");
        for (uint256 i; i < ids.length; ++i) {
            Pack storage p = packs[ids[i]];
            require(Strings.equal(p.batch, batch) && p.holder == msg.sender && p.pending != address(0), "No outgoing offer");
            p.pending = address(0);
        }
        emit Cancelled(msg.sender, batch, ids, block.timestamp);
    }

    function recall(string calldata batch, string calldata reason) external {
        Batch storage b = batches[batch];
        require(b.maker == msg.sender && !b.recalled, "Only original maker, once");
        require(bytes(reason).length > 0 && bytes(reason).length <= 160, "Reason required");
        b.recalled = true;
        b.reason = reason;
        emit Recalled(msg.sender, batch, reason, block.timestamp);
    }

    function inspect(string calldata id) external view returns (Pack memory pack, Batch memory details, bool expired) {
        pack = packs[id];
        details = batches[pack.batch];
        expired = details.maker != address(0) && block.timestamp >= details.until;
    }
}
