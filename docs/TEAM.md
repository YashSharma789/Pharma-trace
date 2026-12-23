# Team of four

Suggested responsibilities for rehearsal and future development. Each member should run the complete walkthrough and review the work before presenting.

| Member | Primary work | Demonstration |
| --- | --- | --- |
| 1 | Backend, event replay, record reconciliation and alert rules | Explain what happens on a scan and an RPC failure |
| 2 | Solidity contract, permissions, transaction tests and deployment | Explain how the transfer lock works |
| 3 | React dashboards, mobile layout, inventory and receipt workflows | Register ten packs and move five through two handovers |
| 4 | QR workflow, integration testing, recall analysis and demo production | Scan the original label before and after recall, verify holder counts |

## Before submitting

- Review the [official listing](https://unstop.com/hackathons/blockchain-hackathon-elan-nvision-2027-iit-hyderabad-1845922) and the signed-in Round 1 instructions. Registration and submission have separate deadlines. Confirm development timing, accepted protocols, AI assistance and any disclosure requirements with the organizers. This implementation was AI-assisted. Do not represent it as independently written by four participants.
- Review the contract and run the tests. Have each person explain the role of the wallet, trusted enrollment and QR cloning risk.
- Publish reviewed source from a clean folder to the team repository only if eligible. Keep local keys, the .data directory, credentials and test artifacts out of the repository. Check the repository from a signed-out browser if public access is required.
- Deploy on an approved network and a shared HTTPS host. Record the actual deployment links and one transaction from that network. The walkthrough supplied with this project demonstrates a local chain using synthetic narration. Re-record if the event requires a live network or team presentation.
- Submit the repository, working app URL, project abstract and 3–5 minute demo through the designated portal. Save the submission receipt. No submission has been made.

## Quick answers for judges

**Why a blockchain?** The sender and recipient can independently sign a handover, and an authorized recall changes the rules for every holder. Participants can inspect the same contract history. For a single trusted business, a central database would be simpler.

**Can someone copy the QR?** Yes. Serial reuse can raise an alert. The app cannot tell which physical package is genuine or whether its contents are safe.

**Why does stock remain with the sender during shipment?** Until the recipient confirms a serial, the sender is the last organization that acknowledged custody. The pending destination remains visible to the recall team.

**What if the chain is unavailable?** The app reports that it cannot confirm state. A past snapshot is insufficient for a new positive check.
