# How the ledger and application fit together

The server compiles Solidity 0.8.30 with the Shanghai target. One contract combines authorization, registration, custody and recall so every stock transition can check the same batch flag in one transaction. The contract uses OpenZeppelin Ownable. The account that deploys it enrolls manufacturers, distributors and pharmacies. Enrollment is a trust decision made outside the system. Organization names are labels, while addresses identify signers.

## What is authoritative

| Record | Location | Check |
| --- | --- | --- |
| Batch name, product, dates, issuer, count, recall reason | Contract storage and logs | Manufacturer issues a unique ID and can recall its own batch once |
| Pack, holder, pending recipient | Contract storage and logs | Offer reserves the pack. Receipt transfers custody |
| Event history, holder counts, open shipments | Rebuilt from logs | Replay through the latest snapshot block. Group open packs by batch, holder and recipient |
| Scan times, alert categories, reported IDs | SQLite, separate file per deployment address | Scan window uses server time. Reports have no on-chain effect |

Registration is limited to 40 packs per transaction. The batch key uses 3–20 uppercase letters, digits or hyphens. Serial numbers run from 001 to 040. The UI treats expiry as the last valid calendar day in UTC. Solidity compares the block timestamp with the start of the next day.

## Transfer rules

- The manufacturer may offer available stock to a distributor. Only a distributor can offer onward to a pharmacy.
- The current holder remains responsible while the recipient is pending. The recipient can accept a subset from the same sender and lot. The sender may cancel outstanding offers.
- A second offer on a pending pack, duplicate serial in one operation, wrong signer, wrong batch or replayed receipt reverts the entire transaction.
- Recall blocks both offers and receipts, including any already in transit. Cancelling a pending offer remains possible for cleanup. The last accepted holder stays visible. Expired stock is also blocked.
- Holder lookup counts every serialized pack in the batch. A pending recipient is distinct from a confirmed holder. The dashboard lists proposed destinations separately on a recalled lot.

## Application interface

| Method and route | Purpose |
| --- | --- |
| GET /api/state | Network, contract, organizations, batches, packs, event history and latest 100 alerts |
| POST /api/verify | JSON with id. Read inspect at the snapshot block, compare with the event projection, count scans and return pack-specific history |
| POST /api/report | JSON with id and kind. Supports damaged seal, label mismatch, possible code copy and unexpected shipment using the UI's exact labels |
| POST /api/demo | Local only. Select a synthetic actor, contract method and arguments. Executes a transaction on the embedded chain |

Unknown identifiers return a null pack. Invalid input returns HTTP 400. Ledger failures return 503 without a positive verification. The dashboard polls every 12 seconds and refreshes after writes. The scanner offers a recheck when the holder, pending receipt, expiry or recall has changed. One mined receipt is used in the demo. Production would need a network-specific finality and reorganization policy.

Four or more checks within ten minutes generate a review warning. The fourth check creates an alert. Legitimate rechecks can trigger this rule. The app stores no photos, names of patients, prescriptions or location history. Camera decoding runs in the browser. Scan rows older than ten minutes are cleaned on the next check. Alert records persist. Reports are publicly visible in this demonstration and are unverified.

## Design tradeoffs

React, esbuild and the built-in Node HTTP server make the app a single process. The operational DB is SQLite instead of a managed Postgres service. Wallet signing replaces app passwords for network writes. The local signer selector is deliberately open to a person operating the demo computer. In network mode only the browser can sign business actions. The RPC service and API remain trust dependencies for reading results.

The event projection is rebuilt on request in 1,000-block ranges. This approach suits a short demonstration. Long-lived deployments would need a checkpointed event index, reorganization handling, pagination, protected reporting, account revocation, private commercial data, physical tamper controls, verification of business licences and independent contract review. This release has no ML, cold-chain sensor integration, external messaging, clinical validation or regulatory integration.
