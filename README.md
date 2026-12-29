# PharmaTrace

See [the launch checklist](docs/LAUNCH.md) for browser-wallet deployment, receipt inspection, team setup and hosted configuration.

**Which organizations hold the affected packs when a manufacturer issues a recall?** PharmaTrace answers that question with serialized labels, signed custody transfers and a batch-level lock. A viewer can check a label without a wallet.

This is a working hackathon prototype using fictional medicines. The local experience includes five seeded batches, 104 packs, two open shipments, one recall and separate test signers. The embedded EVM executes the same Solidity contract as the network deployment. Every new installation gets new test keys and transaction hashes.



## Problem statement

Medicine supply chains involve manufacturers, distributors and pharmacies that maintain separate records of shipments and receipts. When a batch is recalled, tracing individual packs and identifying their last recorded holders can take time. Consumers also have limited access to batch history and recall information.

PharmaTrace addresses this gap by recording serialized packs and signed handovers on a blockchain. Role-based dashboards help participants manage their own stock, while public QR verification shows the recorded status of a pack. A matching QR record cannot establish the physical contents or authenticity of a package.

## Start on Windows

1. Clone the repository or extract the downloaded ZIP completely. Open the folder containing this README and package.json.
2. Install Node.js 24 with npm if needed. Double-click **start-windows.cmd**. Alternatively run the commands below in PowerShell from this folder.
3. Wait for the terminal to print **PharmaTrace ready**. Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Keep the terminal open. Use Ctrl+C to stop.

~~~powershell
npm.cmd ci
npm.cmd start
~~~

On macOS or Linux use `npm ci` and `npm start`. The first install needs internet. The local app then needs no RPC account, wallet extension, API key or paid service. Allow time for the initial deployment and seeding. The local chain may print a µWS compatibility warning before using the JavaScript fallback. A Node SQLite experimental notice can also appear.

Start in the **MediSure Labs** account. Click the avatar at the top right to switch organizations. The bell opens scan alerts. Each dashboard shows records relevant to the selected role. The administrator can view the network and enroll participants.

| Try this in Scan or enter ID | Expected result in a fresh demo |
| --- | --- |
| MS-411-001 | Registered at Harbor Pharmacy |
| MS-414-001 | Offered to Atlas Distribution |
| MS-410-001 | Recalled due to a packaging seal review |
| UNKNOWN-001 | No registration and a warning |
| Check the same registered ID four times in ten minutes | Review warning for frequent scans |

All sample names and dates are illustrative. Expiries are calculated when the demo is seeded. QR codes point to the installation that generated them. For a single laptop, download the PNG from a pack and use **Upload QR** in the same browser origin. A phone cannot reach another computer via its loopback address. A shared phone demonstration requires an HTTPS deployment. Camera access requires permission and a secure browser context.

## Use the hosted Sepolia app

Open [PharmaTrace](https://pharmatrace-pfzo.onrender.com). The public page supports pack verification without a wallet.

1. Install MetaMask from its official website and select Ethereum Sepolia (chain ID 11155111).
2. Select your enrolled test wallet, click **Connect wallet**, and sign the readable PharmaTrace login message. Signing in costs no gas.
3. As administrator, open **Enroll participant** and enter each organization's public wallet address and role. Enrollment is permanent for this contract. Each enrollment requires a Sepolia transaction.
4. Switch accounts in MetaMask and reconnect. The manufacturer can register batches and offer packs. The distributor accepts and offers packs to a pharmacy. The pharmacy confirms receipt.
5. Use **Scan or enter ID** to check a pack. The manufacturer can recall its own batch. Verify the same ID again to see the updated status.

Each account that submits transactions needs free Sepolia test ETH from a faucet. Faucet eligibility varies. Do not send real ETH or share private keys. The hosted contract persists across sessions, so choose a new batch ID for each demonstration. Blockchain records are public.

## Reproduce the demonstration

1. Register **Lumera 50 mg**, batch **PT-801**, quantity **10**. Choose today's manufacturing date and a future expiry. Dates use UTC. Open the first QR icon and save the PNG for **PT-801-001**.
2. Open PT-801 in Inventory. Select **Transfer packs**. Offer serials 001 through 005 to Atlas Distribution. While pending, MediSure remains the recorded holder.
3. Switch to **Atlas Distribution**. In Transfers, review the PT-801 receipt, confirm the checked packs, and accept custody. Inventory now lets Atlas offer those five packs to **Harbor Pharmacy**.
4. Switch to **Harbor Pharmacy**. Accept that shipment. Upload the original QR and inspect a history entry. A transaction shows its signer address and hash. Try an unknown ID and report a possible copy.
5. Switch back to **MediSure Labs**. In Recalls select PT-801, enter a public reason, acknowledge the permanent lock and confirm. Expect five packs at each of two holders. Scan the same PNG again. The result now shows the recall.
6. In Activity search for PT-801 to see the six transactions. Repeat with a new batch ID or a fresh local data folder. A recall cannot be undone in this prototype.

## Working on the project

| Path | Responsibility |
| --- | --- |
| contracts/PharmaTrace.sol | OpenZeppelin owner enrollment, batch and pack state, two-step custody, recall |
| src/chain.js and src/compile.js | Local deployment, synthetic fixtures, RPC connection, event replay, state checks |
| src/server.js | Node HTTP server, verification, alerts and local-only signing |
| web/app.jsx and web/style.css | React dashboards, wallet connection, scanner, reports and labels |
| test/ | EVM, HTTP and optional browser integration tests |
| docs/ | Architecture, deployment, abstract and four-person team handoff |

Edits to the web UI require restarting `npm start` to rebuild. If the contract changes, deploy afresh and use a new data directory. The test keys, chain database and alert database live under **.data**. Keep the folder private. Avoid sharing even test mnemonics. For another fresh run in PowerShell, stop the app, run `$env:DATA_DIR=".data/second-run"`, then `npm.cmd start`. Use a different folder instead of deleting prior work. Set PORT if 3000 is busy.


## Verification

- `npm run build` bundles the UI and local fonts. Solidity is compiled when the app or tests run.
- `npm test` runs the ledger and public API integration tests. They create isolated chains and do not modify the demo. The RPC test uses a temporary local endpoint and requires no external keys.
- Optional browser replay requires Python 3.10+, Playwright and Chromium. Start a **fresh** local instance on port 3000. In a second terminal in this folder, run `python -m pip install playwright`, `python -m playwright install chromium`, then `python test/browser.py`. Use CHROME_BIN to override the browser executable. This test writes the PT-801 example to the running local demo.
- The GitHub Actions workflow runs build and Node tests when pushed. The deployment steps are separate from the tests.

Read [deployment](docs/DEPLOYMENT.md) for network mode, [technical notes](docs/ARCHITECTURE.md) for boundaries and [team handoff](docs/TEAM.md) for the four contributors. The [project abstract](docs/ABSTRACT.md) and [walkthrough script](docs/DEMO.md) are drafts for review.

**Scope.** Use simulated data only. A matching code establishes a registered identifier. It cannot establish chemical composition, safety, authenticity of the package or real-world receipt. Do not use this prototype for dispensing decisions.
