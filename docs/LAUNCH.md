# Launch checklist for four participants

## Show blockchain evidence locally

Use Node 24. Run npm ci, then npm start, and open http://127.0.0.1:3000. In Activity, open any transfer. The app reads a transaction receipt from the current node, checks inclusion against the block hash and matches the signer, event and block to the dashboard entry. Download receipt details to see the chain ID, contract address, transaction hash, signer, gas used, block hash and decoded event. This JSON summary depends on the node. For independent verification on a public testnet, check the transaction through the explorer link as well.

## Deploy using a browser wallet

1. Obtain confirmation of the event's test network and chain ID. Use four distinct test accounts for the administrator, manufacturer, distributor and pharmacy. Fund them with test tokens on that chain only.
2. From the project root run npm run wallet. In Windows PowerShell use npm.cmd run wallet. Open http://127.0.0.1:3690 in your wallet-enabled browser. This process binds to loopback and never asks for a private key.
3. Connect the test administrator, enter the expected decimal chain ID and check the selected address and chain. Confirm the contract creation request in the wallet. A chain ID match alone cannot establish that a network is a testnet.
4. Save deployment.json. For hosting, copy the displayed JSON into DEPLOYMENT_JSON as one line. Never paste a private key, recovery phrase or personal wallet details into the app or chat.
5. To test the hosted configuration locally, keep deployment.json in the root, set RPC_URL to your approved testnet endpoint and run npm start again. If the configured chain ID, block range or runtime code is incompatible, startup stops.
6. Connect the administrator in the main app. Enroll the other three wallet addresses. They can now connect individually and sign their own part of the handover. Public verification requires no wallet.

## Publish when authorized

From a reviewed Git checkout, use a GitHub account authorized for the team. A private repository allows the team to review the files before granting access to judges. With GitHub CLI and an authenticated account, the command for a new private repository is gh repo create PharmaTrace --private --source=. --remote=origin --push. Skip repository creation if one already exists. Check the staged files first. Never add keys, local chain folders or environment secrets.

The included render.yaml is a proposed single-service Docker deployment. Connect the repository to Render as a Blueprint. Enter RPC_URL, DEPLOYMENT_JSON and EXPLORER (HTTPS base URL without a trailing slash). Review service availability and any costs before accepting. This demo configuration uses ephemeral disk. Alerts and scan counts may disappear after a restart or redeploy. The on-chain custody history persists. Use a persistent disk for durable alerts. For other hosts use the Dockerfile with these same environment variables.

Confirm /healthz shows network mode and the expected chain ID. Confirm the footer address, then generate new labels using the deployed HTTPS origin. Verify a label on another device and compare its transaction to the explorer. Confirm that /api/demo rejects POST requests in network mode. Rehearse a recall and record the actual deployment URL for the judges.

## Run the automated wallet test

After npm run build, install Playwright for Python and Chromium as described in the README. Run python test/wallet.py. It creates an isolated local RPC node and injects a simulated browser wallet into a test page. It tests wrong-chain handling, contract creation, hosted configuration, participant enrollment and receipt export. Ports 3690, 38601 and 38602 must be free. No public tokens are needed. A real MetaMask extension and hosted blockchain still require separate validation.
