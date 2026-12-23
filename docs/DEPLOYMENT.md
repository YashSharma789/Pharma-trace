# Deployment guide

Default mode is a single-computer demonstration. A shared deployment requires a compatible EVM test network, a reachable RPC service and a Node host with persistent disk. Confirm the event permits the chosen network and development method before submitting. The repository includes no hosted URL, server account, funded wallet or network credentials.

## 1. Deploy the contract once

For wallet-based deployment follow [the launch checklist](LAUNCH.md). The following CLI path is an alternative. Use only one of these paths per deployment.

Use a new test-only wallet and test tokens. The wallet becomes the registry administrator. Confirm the RPC URL and decimal chain ID independently. Keep the key out of Git and shell history. Inject DEPLOYER_KEY with a local secret manager for this step only.

~~~powershell
npm.cmd ci
$env:RPC_URL = Read-Host "HTTPS RPC URL"
$env:CHAIN_ID = Read-Host "Decimal test chain ID"
# DEPLOYER_KEY must already be present in this deployment shell.
npm.cmd run deploy
Remove-Item Env:DEPLOYER_KEY
~~~

The script checks the network ID, waits for the contract receipt and writes deployment.json with the contract address, starting block and chain ID. It refuses to replace an existing deployment file. Back up this file. A deployment costs test gas. Never reuse a local demo wallet on a public network.

## 2. Run the web service

Use a fresh server environment without DEPLOYER_KEY. Copy the deployment file separately. Provide the following values through the host's environment settings. The .env.example file documents options and is not automatically loaded.

| Variable | Value |
| --- | --- |
| RPC_URL | Required to enable network mode, pointed at the deployed chain |
| DEPLOYMENT | Absolute path to the saved deployment JSON or deployment.json in the project root |
| HOST | 0.0.0.0 behind your HTTPS proxy, otherwise loopback |
| PORT | Host's assigned port or 3000 |
| DATA_DIR | Writable persistent directory for the SQLite alert database |
| EXPLORER | Optional HTTPS explorer base URL with a /tx/ route, without a trailing slash |

Install with `npm ci`. Build with `npm run build`. Start with `node src/server.js`. The server only serves assets from dist. Front the Node process with HTTPS. Preserve the request Host header through the proxy so same-origin checks work. Use a single instance, persistent storage and an RPC that supports contract log queries and recent block reads. The default in-process request limit is shared by clients behind the same proxy IP. Tune it before a large public event.

A Dockerfile is included for network-mode hosts. Build with `docker build -t pharmatrace .`. Supply the RPC URL via the host and mount a writable directory at /data containing deployment.json. The container runs under the node account and listens on port 3000. The local-only simulator binds to loopback when RPC_URL is absent. Never publish the local signer endpoint through a proxy.

## 3. Set up four test wallets and rehearse

Connect a browser wallet to the selected network. Use the deployer account to enroll a manufacturer, distributor and pharmacy at three distinct addresses. Supply test gas to all signers. A fresh external deployment starts empty. Switch wallet accounts, reconnect and repeat the README walkthrough with synthetic data.

Verify the contract address in the footer, open a transaction on the explorer, check that /api/demo returns 404 in network mode and scan a newly generated label from the final HTTPS origin. QR labels generated on localhost cannot point to the shared deployment. Validate camera permission on the actual phone. Anonymous verification requires no wallet.

The network implementation was exercised against a separate local JSON-RPC node. Public hosting, browser extension signing on an external chain, Docker execution and physical phone-camera tests are outstanding.
