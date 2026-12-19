# Online ordering (Phase 1)

This phase adds server-side ordering and payment primitives. Ordering is off by default for every restaurant. `migrations/009_ordering.sql` is a manual migration; it has been applied only to the isolated Neon testing branch and is not run automatically by the application.

## What is included

- Integer paise pricing, reusing the platform's current item offer calculation. Prices and availability are read from the database; client-sent prices are ignored.
- Pickup-slot generation in Asia/Kolkata, serialized daily order numbers, a four-digit pickup code, item snapshots and an order event history.
- Conditional status transitions and event writes in one transaction.
- AES-256-GCM encryption for stored gateway credentials.
- A `PaymentProvider` contract and a Razorpay adapter that accepts only `rzp_test_` key IDs.
- Order creation with an expiring slot reservation before the Razorpay network call, public order status/cancellation, checkout verification, and a Razorpay webhook endpoint.
- A guest cart, pickup details and slot selection, Razorpay Standard Checkout, server-side payment verification, and a private order tracking/cancellation page at `/r/<slug>/order/<token>`.
- A restaurant-specific policy page at `/r/<slug>/policy`, linked from the menu footer.

The kitchen UI, owner settings form, and a Cashfree adapter are separate follow-up work. The backend sweep endpoint is implemented, but it still needs a staging-only scheduled caller. Configure payment credentials through the protected owner settings API before enabling ordering; do not insert live credentials into application code or source control.

## Configuration

`ORDER_KEYS_SECRET` must be a base64 string that decodes to exactly 32 random bytes. Set it only in an isolated staging environment until ordering is reviewed for production. Generate it locally with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Set it independently in local development and the staging Worker secret store. Keep the same key available when decrypting credentials already encrypted with it. Rotating it requires decrypting and re-encrypting every stored gateway secret before replacing the old key.

`ORDER_SWEEP_SECRET` protects `POST /api/orders/sweep`. Use a separate random secret of at least 32 characters in the staging Worker and call the endpoint from a staging-only scheduled job once per minute. The sweep expires payment reservations after the restaurant pending window (10 minutes by default), queues refunds for rejected, cancelled, or unaccepted orders, and retries refunds with bounded exponential backoff. Refunds stop retrying after five provider attempts and appear in the owner dashboard and developer console for manual review. Order status polling also opportunistically sweeps that restaurant at most once per minute; configure the scheduled caller as the reliable background path.

The application also needs `DATABASE_URL`. Razorpay credentials are stored encrypted per restaurant. During this phase the adapter rejects live key IDs and will not send live-mode requests.

### Razorpay owner setup

Use three distinct Test Mode values: **Key ID**, **API Key Secret**, and **Webhook Secret**. The Key ID and API Key Secret are generated under API Keys; the Webhook Secret is set separately when configuring the webhook endpoint. Never enter the API Key Secret as the Webhook Secret. The owner must enable **automatic payment capture** in the Razorpay account: this integration marks an order paid only after Razorpay reports the payment as captured, so an account left on manual capture can leave authorized payments unfulfilled.

Configure the Test Mode webhook to point to the staging endpoint `https://<staging-host>/api/webhooks/razorpay/<restaurant-id>` and subscribe to `payment.authorized`, `payment.captured`, `payment.failed`, `refund.processed`, and `refund.failed`. The handler re-fetches payment status for authorization/capture events; it does not trust the event snapshot alone.

## API

- `GET /api/orders?slug=<restaurant>` — returns currently available pickup slots. The result is advisory; order creation checks capacity again under a restaurant lock.
- `POST /api/orders` validates a cart, re-reads current item/offer data, checks pause state and pickup capacity, limits each normalized phone to two live unpaid orders per restaurant, reserves the daily number and pickup slot, then creates the Razorpay test order outside the database transaction.
- `GET /api/orders/<public-token>` — returns the public status, item snapshot, pickup time and code. The token is a bearer secret; do not log it or include it in analytics.
- `POST /api/orders/<public-token>` — cancels a not-yet-accepted order; captured payments enter the refund flow.
- `POST /api/orders/<public-token>/verify` — validates the Checkout signature, then fetches provider status and marks the order paid only when the payment is captured and amount/currency/order match.
- `POST /api/webhooks/razorpay/<restaurant-id>` — validates the HMAC over raw request bytes and processes supported payment events.
- `GET/POST /api/orders/settings` and `POST /api/orders/settings/credentials` provide owner-only settings, refund-failure visibility, and encrypted Razorpay Test Mode credentials.
- `POST /api/orders/sweep` — bearer-secret protected scheduled cleanup and refund retry endpoint.

No convenience surcharge is added. An optional restaurant packaging charge is stored separately and defaults to zero.

## State and policy

Default restaurant settings are: ordering disabled; five-minute acceptance window; ten-minute pending-payment window, preparation time, and slot interval; capacity six orders per slot; and ordering not paused. The worker refunds an order when the restaurant rejects it or the acceptance deadline expires. Customers may cancel before acceptance; after acceptance, the default policy does not refund. Refund retry uses increasing delays and stops at five provider attempts; the owner dashboard and developer console show failed refunds and allow an authorized, audited retry while attempts remain. Refunds normally take 5-7 working days to return to the original payment account. Owners can edit these operational values and policy text before ordering launches.

Daily order numbers reset by Asia/Kolkata calendar day and use an atomic counter row. Slot capacity includes payment-pending reservations until `pending_expires_at`; the 10-minute default is configurable per restaurant. Payment setup reserves that slot and commits before calling Razorpay, then stores the provider order ID in a second transaction. If the process crashes between those steps, the protected or opportunistic sweep expires the reservation. Order creation has IP-based rate limits and a cap of two live unpaid orders per normalized phone per restaurant.

## Payment provider contract

An additional provider implements `PaymentProvider`:

1. `createOrder` creates a server-side provider order in integer minor units.
2. `verifyCheckoutSignature` authenticates the provider's browser return payload.
3. `verifyWebhook` authenticates the original raw webhook bytes.
4. `refund` starts an idempotent refund for a captured payment.
5. `fetchPaymentStatus` and `fetchRefundStatus` retrieve current provider-side states for reconciliation.

Each provider must keep credentials server-side, compare amounts/currencies/order IDs to stored values, tolerate duplicate and out-of-order notifications, and never treat a browser success callback or an `authorized` payment as captured.

## Razorpay behavior to account for

Razorpay's Orders API accepts the amount in currency subunits (paise for INR). Its Standard Checkout integration requires server-side signature verification and a trusted status check. The checkout signature and webhook signature use different inputs/secrets: checkout uses the stored Razorpay order ID and payment ID with the API key secret; webhooks use HMAC-SHA256 over the raw HTTP body with the separately configured webhook secret. Only a captured payment should mark an order paid. Refund calls apply to captured payments; refund fees/taxes on the original payment may not be returned. Configure automatic capture in the Razorpay account for the intended flow.

Current documentation: [Create an Order](https://razorpay.com/docs/api/orders/create/), [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/), [Webhook validation](https://razorpay.com/docs/webhooks/validate-test/), and [Refund APIs](https://razorpay.com/docs/api/refunds/).

## Safe test rollout

1. Create/use an isolated Neon test branch and rotate any credential that has been pasted into chat or shared elsewhere.
2. Set `DATABASE_URL` to that test branch and set `ORDER_KEYS_SECRET` locally. Do not commit either value.
3. Inspect the SQL and apply `migrations/009_ordering.sql` manually to the isolated test branch only after explicitly confirming the branch and rotated credential.
4. Configure Razorpay **Test Mode** credentials and a test webhook pointing at the staging Worker. Keep staging Worker/database/bucket/auth settings separate from production.
5. Exercise checkout success, failure, duplicate/out-of-order webhook delivery, cancellation/refund, pause behavior and concurrent orders before enabling a restaurant.
6. Do not deploy this feature branch to the production Worker. Production ordering stays disabled until the kitchen tools and timeout/refund worker are complete and reviewed.
