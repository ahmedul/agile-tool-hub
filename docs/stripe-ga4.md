# Measure Starter Pack purchases and refunds

The webhook is optional. Checkout, ZIP delivery and the existing `checkout_start` click event work independently. Keep Stripe as the sales record. GA4 only covers opted-in orders that can be linked to a browser. This integration does not fulfill orders or backfill earlier payments.

## Set up an isolated sandbox first

1. Deploy the branch to a test environment with an HTTPS address Stripe can reach directly. Use a separate Supabase project, GA4 test property and Stripe sandbox. Keep preview access controls in place and use a dedicated test host if Stripe cannot reach the preview.
2. Run [the table migration](../supabase/migrations/20261217000000_stripe_ga4_events.sql) once in that project's Supabase SQL Editor. Only the server service role should access the records.
3. In the Stripe sandbox, use a one-time, fixed-quantity EUR Payment Link for one pack. Copy the public `buy.stripe.com` URL and the separate `plink_…` identifier from its dashboard details. Keep the existing delivery flow. Leave `client_reference_id` free for the site.
4. In [GA4 Admin](https://analytics.google.com/), open **Data streams → Web → your test stream → Measurement Protocol API secrets**. Create a secret for this integration. Use the measurement ID from that same stream.
5. In [Stripe Workbench → Webhooks](https://dashboard.stripe.com/webhooks), check the sandbox selection and choose **Add destination → Your account**. Select snapshot events and a webhook endpoint. Subscribe only to the four events below. Use the deployed test origin followed by `/api/stripe/webhook`, with no trailing slash or redirects. Reveal the destination's signing secret.
6. Set the following variables in the corresponding Vercel environment and redeploy. Keep secrets in the environment manager. No Stripe API key is required. Never share secret values in chat, tickets or screenshots.

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_STARTER_PACK_CHECKOUT_URL` | Sandbox Payment Link URL |
| `NEXT_PUBLIC_GA_ID` | Test web stream measurement ID starting with `G-` |
| `NEXT_PUBLIC_SUPABASE_URL` | Test project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server credential for that project |
| `STRIPE_ANALYTICS_MODE` | `test` for sandbox events |
| `STRIPE_WEBHOOK_SECRET` | This destination's signing secret starting with `whsec_` |
| `STRIPE_ANALYTICS_REFERENCE_SECRET` | Independently generated secret from `openssl rand -hex 32`. Keep it stable through delayed settlement |
| `STRIPE_ANALYTICS_PRODUCTS` | JSON such as `{"plink_REPLACE":"jira_agile_starter_pack"}`. Replace the key with the exact Payment Link ID |
| `GA4_API_SECRET` | Measurement Protocol secret |
| `NEXT_PUBLIC_PACK_ANALYTICS` | `true` enables the optional checkbox at build time |
| `CRON_SECRET` | Existing server secret for the scheduled daily cleanup |

### Stripe event selection

- `checkout.session.completed` records a paid, one-time EUR order on an approved link.
- `checkout.session.async_payment_succeeded` covers delayed settlement.
- `refund.created` and `refund.updated` count only successful refunds. Each distinct partial refund uses its own hashed refund ID.

Other links, currencies, Connect accounts, unpaid checkouts and events from the wrong mode are ignored. Additional single-item EUR links can use additional product map entries and the same reference flow on their checkout pages. Keep the amount and product copy on each page consistent with Stripe.

## Validate before enabling production

1. Open the pack page on the test host with analytics available. Select the optional checkbox. Wait for the checkout link to include an encrypted `client_reference_id` before using a [Stripe sandbox payment method](https://docs.stripe.com/testing). Confirm the correct ZIP independently. A generic dashboard event fixture lacks this browser reference.
2. Check webhook deliveries in Stripe and the matching row in Supabase. Look for a single `purchase` with the correct amount and currency in the test GA4 property. Test mode adds `debug_mode` and **still sends data**. Use only a separate test property. A 204 response can also mean the event was intentionally ignored. A GA4 HTTP success indicates receipt and does not guarantee processing.
3. Resend the same Stripe event. Verify one purchase. Issue a partial sandbox refund and verify one `refund` with the same transaction ID and the refunded amount. Repeat with the remaining balance. Replay each refund and verify totals. Partial refunds omit item quantity.
4. Also check a declined payment, delayed settlement and a checkout with the box unchecked. Only a paid session with a valid reference qualifies. Ad blockers, privacy signals, clicking before the reference is ready, or creating checkout more than 30 minutes after opting in can leave an order unmeasured.
5. After verification, repeat setup with production credentials, the existing live Payment Link and **live** destination `https://agiletoolhub.com/api/stripe/webhook`. Set `STRIPE_ANALYTICS_MODE=live`. Confirm no other integration sends the same events. Redeploy and reconcile the next eligible order using the [weekly checks](../GA4_FUNNEL_SETUP.md). Disable new opt-ins by setting `NEXT_PUBLIC_PACK_ANALYTICS=false` and rebuilding. Keep the webhook running for existing orders and refunds.

## Delivery and recovery

The transaction ID is the lowercase SHA-256 hex digest of `live:` or `test:` followed by the exact Stripe PaymentIntent ID. Compare privately. The server verifies Stripe's signature on the original payload, reads amounts in cents and only releases refunds for matching opted-in purchases. Supabase retains hashed IDs, timing, amounts, product and the browser analytics IDs needed for reconciliation. The existing daily Vercel cleanup removes pending refunds after three days and other records after 180 days. Verify cleanup on each host, including any test host without scheduled jobs. Refunds after purchase retention cannot be attributed.

- HTTP 400 indicates an invalid signature or request. Check the endpoint secret and raw payload.
- HTTP 503 indicates unavailable configuration, storage failure, a competing sender or a delivery requiring review. Inspect Stripe deliveries and the private table. Stripe can retry failures before the database claim.
- `pending` refunds may await their purchase. `sending` means the row has been claimed. `sent` means GA4 accepted the HTTP request. `review` or a persistent `sending` state requires manual reconciliation. Automatic retries avoid sending an uncertain charge or refund twice.
- If the event was received, mark only its specific row `sent`. If confirmed missing, fix the cause, reset just that row to `pending` and resend the original event in Stripe within 72 hours. Recheck any remaining refunds. When unsure, avoid replay and reconcile against Stripe. Events older than 72 hours are skipped to avoid incorrect attribution.

See [Stripe webhook delivery](https://docs.stripe.com/webhooks), [Payment Link references](https://docs.stripe.com/payment-links/url-parameters), [GA4 Measurement Protocol](https://developers.google.com/analytics/devguides/collection/protocol/ga4/sending-events) and [GA4 event definitions](https://developers.google.com/analytics/devguides/collection/ga4/reference/events).
