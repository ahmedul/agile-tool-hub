# GA4 measurement for AgileToolHub

Updated: 2026-12-18

## Event definitions

| Event | Meaning | Main dimensions |
|---|---|---|
| `content_cta_click` | A tracked article, quick-link, or offer link was clicked | `surface`, `href`, `category` where available |
| `tool_used` | First deliberate interaction with a local tool per page mount | `tool`, `mode` |
| `generator_run` | A local generator or calculator ran | `tool`, `mode` |
| `output_copy` | Clipboard writing succeeded for a tool result | `tool`, `mode`, `output_length` |
| `template_copy` | Clipboard writing succeeded for a selected template section | `template_slug`, `section`, `format` |
| `session_created` | A collaboration link was created | `tool` |
| `session_joined` | A participant explicitly joined EventStorming or Story Mapping | `tool` |
| `invite_copy` | A collaboration invitation was copied | `tool` |
| `output_export` | EventStorming or Story Mapping invoked PDF export | `tool`, `format`, `card_count` |
| `output_feedback` | A user selected an output usefulness vote | `tool`, `mode`, `useful` |
| `feedback_text_submitted` | A short written feedback response was submitted | `tool`, `mode`, `text_length` |
| `starter_pack_impression` | At least half the Starter Pack link entered the viewport once per mounted link | `product`, `surface`, `placement`, `template_slug` where available |
| `starter_pack_sample_copy` | Clipboard writing succeeded for the free sample on the pack page | `label`, `text_length` |
| `checkout_start` | The starter-pack checkout link was clicked | `product`, `price`, `currency` |
| `purchase` | Stripe confirmed an eligible opted-in payment | `transaction_id`, `currency`, `value`, `items` |
| `refund` | Stripe confirmed a full or partial refund for a tracked payment | `transaction_id`, `currency`, `value` |

Usage and copy tracking covers the story-point, bug severity and capacity calculators, both interactive checklists, the three ticket generators, daily standup generation, and velocity tracking. `tool_used` excludes draft restoration and passive page views. Repeated calculations can produce several `generator_run` events but only one `tool_used` event per mounted tool. Copies remain separate events.

Do not send names, ticket text, workshop IDs, or free-text feedback as event parameters. Page URLs are still part of normal GA4 page measurement. A checkout click is not a confirmed purchase; purchase measurement requires the payment system's success signal.

## Configure the property manually

Repository changes do not change GA4 property settings. In Admin → Custom definitions, create event-scoped dimensions for `tool`, `mode`, `surface`, `template_slug`, `format`, `useful`, `product` and `placement` as needed. Allow processing time after registration; historical events may not expose newly registered custom dimensions in standard reports.

Choose key events deliberately. Successful `output_copy` and `template_copy` actions indicate useful output; `session_joined` indicates explicit participation only for the two newer boards. Keep `session_created` as a separate creation metric. Keep feedback optional rather than requiring it as the last conversion step.

## Build separate explorations

1. **Content to tool:** article `page_view` → `content_cta_click` with an appropriate tool destination → tool `tool_used` → `output_copy`. Use page-path and tool filters so events from unrelated tools are not mixed.
2. **Generator output:** tool `page_view` → `generator_run` → `output_copy`. Compare by `tool` and `mode`.
3. **Template value:** template `page_view` → `template_copy`, broken down by `template_slug` and `format`. Copying a template can be a complete successful visit.
4. **Collaboration:** landing-page `page_view` → `session_created`; separately inspect explicit `session_joined` for EventStorming and Story Mapping. A created URL does not establish that a team used it.
5. **Paid offer** — Follow `starter_pack_impression` → `content_cta_click` with `product=jira_agile_starter_pack` → `page_view` on `/packs/jira-agile-starter-pack` → `checkout_start`. Split by surface and page path. Keep `homepage_offer`, `pricing_offer`, `article_cta` and the two offers below separate. Treat `starter_pack_sample_copy` as a separate sample interaction. Direct product arrivals can skip the first two steps. Check historical clicks by destination if that parameter is available.

For `placement=after_copy`, count a session as eligible only after a successful copy on the corresponding page.

| Surface | Required copy | Offer filters for both impressions and clicks |
|---|---|---|
| Bug converter | `output_copy` on the bug converter | `surface=bug_report` |
| Complete Jira Ticket | `template_copy` with `template_slug=complete-jira-ticket-template` | `surface=template` and `template_slug=complete-jira-ticket-template` |

For Complete Jira Ticket, track the share of eligible sessions that saw the preview link and the share of exposed sessions that clicked it. Also monitor the share of all visits to that template with a successful free copy.

Use unique users or sessions as the funnel denominator, not raw event totals. Eleven key events do not necessarily mean eleven converted users. Review source, device, and landing-page cohorts over matching periods. Keep internal/testing traffic filtered out of production reports.

## Validate after deployment

Use GA4 DebugView or a browser analytics inspector to verify one example of each event. Confirm that copied outputs produce events only after clipboard success, restored drafts do not generate `tool_used`, and a second interaction on the same mounted tool does not generate a second `tool_used` event. Register custom dimensions before comparing tool cohorts.

On `/templates/complete-jira-ticket-template`, check that the preview stays hidden on page load and when the browser blocks copying. Allow copying, copy a section and scroll the link into view. Copy another section and check for two `template_copy` events and one `starter_pack_impression`. Click the link and verify a single `content_cta_click` with `label=template_pack_preview` and a landing at the filled bug report in `#preview`.

## Scorecard rules

Use the GA4 property timezone and the same seven complete days for each source. Record impression and product-click **events**, product page views, and checkout-link clicks as counts. An impression measures viewport exposure, not attention. Calculate offer CTR separately as exposed sessions with a subsequent click divided by exposed sessions for that placement. Product-page checkout rate uses sessions with a checkout click divided by product-page sessions.

Start completion measurement with the bug converter. Filter to the same tool and count sessions with `tool_used` as eligible, and those with a later successful `output_copy` as completed. This is a conservative copy-based proxy. Keep this cohort fixed in the two tool-session columns and note any future changes. Keep collaborative outcomes separate.

## Weekly payment verification

1. Check the product, price and payment mode on the public form. Inspect the Payment Link's **After the payment** settings and any external automation. A confirmation message or redirect alone does not demonstrate delivery.
2. Run an equivalent sandbox purchase or trace a previous confirmed order through fulfillment. Confirm that the intended buyer can download and open the correct ZIP. Verify failure, delayed payment and duplicate delivery handling in test mode. Never mix test orders with live KPIs.
3. Reconcile this link's live paid Checkout Sessions against the Stripe dashboard. For a read-only check, set `STRIPE_REVIEW_KEY` (restricted live key with Payment Links and Events read access), `STRIPE_PACK_LINK_ID` (the pack's plink identifier) and `NEXT_PUBLIC_STARTER_PACK_CHECKOUT_URL` (exact public Stripe URL) in the local environment. Keep keys out of Git and browser code. Use the actual GA4 offset at each boundary. For example, if the property uses Berlin time, run:

   ```sh
   node scripts/review-starter-pack.mjs 2026-12-04T00:00:00+01:00 2026-12-11T00:00:00+01:00
   ```

4. The end is exclusive. The script reads Stripe's [last 30 days of events](https://docs.stripe.com/api/events/list) and counts each paid single-payment Checkout Session once within the window, using the paid completion or delayed success event time. Gross EUR sums actual charged totals including any tax, before refunds and fees. Reconcile refunds, test activity and currency exceptions separately. For older weeks use provider reports. Record confirmed delivery for the same orders only with fulfillment evidence. Leave unknown cells blank on errors or missing access.
5. Check any external GA4 `purchase` integration against provider totals by unique transaction and amount. Never trigger a sale from a browser click or thank-you page load. The local script sends no analytics and delivers no files. See [Stripe's post-payment guidance](https://docs.stripe.com/payment-links/post-payment).

## Check reported GA4 purchases

The optional [Stripe webhook](docs/stripe-ga4.md) reports eligible purchases and refunds separately from outbound clicks. Verify the configured integration using the Events report filtered to the exact event name `purchase`. Compare its transaction IDs and amounts privately with paid Stripe orders. If a paid test is missing, check consent, internal traffic filters and any external event sender before concluding why.

For a read-only [GA4 Data API report](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport), set `GA4_PROPERTY_ID` to the numeric property ID and `GA4_READ_TOKEN` to a short-lived OAuth token with `analytics.readonly` scope in your local shell. Keep both out of version control and public environment variables. Run the following for a full week.

```sh
node scripts/review-ga4-purchases.mjs 2026-12-18 2026-12-24
```

Both GA4 dates are inclusive in the property timezone. For Stripe use the start of December 25 as the exclusive end in the same timezone. This property-wide report includes every product. It counts visible purchase events, unique transaction IDs, missing IDs, repeated IDs and gross EUR before refunds. GA4 may already have deduplicated events. The script prints no transaction IDs. Matching totals alone cannot verify individual orders. Keep the Stripe figures as the sales record and investigate discrepancies. No reported events means tracking remains unproven until a known paid order matches.
