# Narrated walkthrough · 3 minutes 30 seconds

The separate MP4 uses screen captures from a local end-to-end run, captions and synthetic narration. The script below can be used to record a team version.

## 0:00 · PharmaTrace

When a batch is recalled, who has the affected packs? PharmaTrace follows each handover, from a manufacturer to a pharmacy.

## 0:08 · Register a batch

Here, the manufacturer registers ten packs of a fictional medicine. The contract checks the dates, the quantity, and the identity of the issuer.

## 0:18 · Serialize each pack

One transaction creates ten individual records. Each pack starts in the custody of the manufacturer, and has its own serial number.

## 0:28 · Download the label

We download the first label. The QR code points to the public record. Keep an eye on pack 001.

## 0:36 · Offer five packs

The manufacturer selects just five packs for Atlas Distribution. The other five stay behind. The contract checks each serial before accepting the offer.

## 0:46 · Distinguish dispatch from receipt

An offer is only the first step. The manufacturer remains responsible for those five packs until the distributor confirms delivery.

## 0:56 · Switch the signer

These are separate local test wallets. We switch to Atlas. On a shared test network, each participant would sign with their own wallet.

## 1:04 · Match the delivery

The distributor checks the serials against the delivery. A partial receipt is possible if fewer packs arrive than were offered.

## 1:13 · Confirm custody

Once the distributor signs, the contract records a custody change. A different wallet cannot accept the same offer again.

## 1:21 · Send to a pharmacy

Atlas offers the same five packs to Harbor Pharmacy. The contract restricts this second handover to an enrolled pharmacy.

## 1:29 · Receive the shipment

Harbor checks the labels and accepts the five packs. Both transfers now have evidence from the sender and the receiver.

## 1:37 · Check without a wallet

Anyone can check a pack. We upload the saved label, using the same verification flow available through the camera or a typed code.

## 1:47 · Inspect the record

The scan finds Harbor as the recorded holder. We see the batch, expiry date, and a history filtered to this individual pack.

## 1:56 · Follow the evidence

Each handover links to a transaction hash and a block number. The receipt also lists which serials were part of that transaction.

## 2:05 · Handle an unknown ID

Here is a code that was never registered. The app warns the viewer, without claiming to know what is inside the box.

## 2:12 · Report a concern

A viewer can flag a suspected copy. A report provides a lead for investigation. It cannot change custody or trigger a recall.

## 2:21 · Review alerts

The alert list brings reports and unknown identifiers together. Four checks of one registered code in ten minutes also trigger a review.

## 2:30 · Recall the whole batch

Now the original manufacturer recalls the batch over a seal defect. One transaction locks all ten packs, including any awaiting receipt.

## 2:40 · Locate affected stock

The impact view identifies five packs at Harbor Pharmacy and five at the manufacturer. Staff can see which organizations need to act.

## 2:50 · Check the same QR again

We upload the original label again. The recorded status has changed to recalled, and the reason is visible without reprinting a single label.

## 2:59 · Audit the journey

Filtering the ledger by batch reveals the registration, two offers, two acceptances, and the recall. Each action has a separate signer or transaction.

## 3:10 · Inspect the recall

The final transaction shows the recall reason and the signing address. This demonstration uses simulated data on a private local Ethereum chain.

## 3:19 · Traceability and recall response

PharmaTrace connects a consumer scan to a shared custody record and a concrete recall response. A registry check alone cannot certify physical contents.
