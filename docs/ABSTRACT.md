# PharmaTrace | Medicine traceability and recall response

When a batch is recalled, manufacturers need to know who received each pack and which shipments remain in transit. PharmaTrace gives manufacturers, distributors and pharmacies a shared record of those handovers.

An approved manufacturer registers a batch and generates a QR label for each pack. The current holder offers selected packs to the next organization. Custody changes only when that recipient signs for the received serials. A manufacturer can recall its own batch in one transaction. The contract then blocks new transfers and outstanding receipts. The dashboard identifies affected holders and pending destinations.

Anyone can check a label without a wallet. The verifier compares the pack's on-chain state with its recorded history and shows expiry and recall information. Unknown identifiers and unusually frequent checks can prompt review. These checks cannot certify the contents of a physical package.

The prototype uses React, Node.js, SQLite and Solidity. In a local EVM demonstration, five of ten simulated packs reached a pharmacy. A single recall locked the entire batch, identified both holders and changed the result for the original QR label.
