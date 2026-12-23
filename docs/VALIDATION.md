# Validation record

Ran with Node.js 24 and Chromium on Linux. A separate dependency installation using the lockfile completed, the React build succeeded and all 10 Node test entries passed. That count includes the parent EVM suite, eight scenarios and a separate JSON-RPC service test.

| Check | Observed result |
| --- | --- |
| Participant permissions | Only the administrator could enroll a role. Repeated enrollment failed |
| Issuance | Unauthorized, duplicate, oversized, invalid and expired registrations failed |
| Pack lookup | Contract state and log replay agreed. Missing ID returned no pack |
| Transfer constraints | Wrong signer, skipped stage, mixed lot and duplicate pack offers failed |
| Pending receipt | The seller retained custody until the recipient signed |
| Partial delivery | Selected packs moved. Replays failed and the sender could cancel the remainder |
| Batch recall | The original maker blocked open receipts and new offers. Unrelated stock remained separate |
| Expiry | Advancing EVM time prevented acceptance |
| RPC and API | Separate local node, independent signing, disabled demo endpoint, scan counts, reports, unknown codes and recall lookup passed |
| Browser | 23 checkpoints passed including registration, label generation, PNG download and decoding, two handovers, report, recall, QR recheck, activity and mobile-width layout |

No real medicine data was used. The replay exercised upload and deep links. The physical camera, Windows launcher, hosted HTTPS endpoint, external wallet extension and Docker image need verification in their target environments. This is functional validation, not an independent security audit.

## Deployment update

The revised build passed all 10 Node entries including the RPC receipt assertions. The separate Chromium wallet test rejected an incorrect chain ID, deployed to an ephemeral EVM, loaded network mode from DEPLOYMENT_JSON, enrolled a manufacturer through the injected test provider, and verified the downloaded receipt fields. Ganache used its JavaScript fallback and emitted a listener-count warning during the isolated wallet test. The full 23-checkpoint walkthrough above refers to the preceding local build. A real extension, Render and public test chain remain unverified.
