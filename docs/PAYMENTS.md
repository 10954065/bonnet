# Payments (Paystack)

Customers pay in **Ghana cedis** with card or mobile money on Paystack's secure page. The
store never sees card details.

## How a payment works

1. At checkout the server works out the total itself — prices, personalisation fees, delivery,
   discount and tax — from the database. Nothing the browser sends is trusted for money.
2. The order is created as **Pending payment** and its stock is reserved for 45 minutes.
3. The server asks Paystack for a payment page for exactly that amount, and the customer is
   sent there.
4. After paying, Paystack returns the customer to `/api/payments/paystack/callback`. The server
   then **calls Paystack's verify API** and only marks the order paid if the reference, the
   amount (to the pesewa) and the currency all match what was requested.
5. Paystack also sends a signed **webhook** to `/api/webhooks/paystack`. Its signature is checked
   with your secret key, and it runs the same verification. Whichever arrives first marks the order paid;
   the other is a harmless no-op, so a customer who closes the tab after paying is still
   recorded.
6. When paid: stock is committed, the bag is emptied, the customer gets a confirmation email
   and you get a new-order alert.

If anything doesn't match (for example a tampered amount), the payment is marked failed and
a note is added to the order for you to review in Paystack.

Unpaid orders can be retried from the order page within the reservation window. After that
they are cancelled automatically and the stock returns.

## Set up

1. Create or sign in to your Paystack business account and complete **compliance** (needed
   for live payments).
2. **Settings → API Keys & Webhooks**:
   - Copy the **Test Secret Key** (`sk_test_…`) into `PAYSTACK_SECRET_KEY` on Vercel.
   - **Test Callback URL**: `https://your-domain/api/payments/paystack/callback`
   - **Test Webhook URL**: `https://your-domain/api/webhooks/paystack`
3. Redeploy so the new key is picked up.
4. Place a test order. Paystack's test page offers success and failure options for card and
   mobile money — try both. The paid order should appear in **Admin → Orders**.

Only the **secret** key is needed; the public key is not used because payment happens on
Paystack's hosted page.

## Going live

1. In Paystack, switch to **Live** mode and copy the **Live Secret Key** (`sk_live_…`).
2. Enter the same callback and webhook URLs in the **Live** section.
3. Replace `PAYSTACK_SECRET_KEY` on Vercel with the live key and redeploy.
4. Make one small real purchase and refund it to confirm everything end to end.

Never put a live key in `.env` on a laptop or in a test environment.

## Refunds and cancellations

Refunds are issued in the **Paystack dashboard** (Transactions → the payment → Refund). Then
in **Admin → Orders → the order**, click **Mark as refunded** so your records match.

To cancel an order that hasn't shipped, use **Cancel order** on the order page. Stock and any
discount use are returned. If it was paid, refund it in Paystack and then mark it refunded.

Personalised pieces are made to order. Your returns page states they can only be returned if
faulty or if the name doesn't match the order.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| "Online payment is not configured yet" at checkout | `PAYSTACK_SECRET_KEY` is missing on Vercel, or you haven't redeployed since adding it. |
| Customer paid but the order is still pending | The webhook URL in Paystack, and that `NEXT_PUBLIC_SITE_URL` is the real `https://` domain. The order page also re-checks with Paystack automatically for about two minutes. |
| Payment marked failed with "Verification mismatch" | Compare the amounts in Paystack and on the order. Contact Paystack support if they differ. |
| Webhook shows 401 in Paystack's logs | The webhook was signed with a different key — make sure test and live keys aren't mixed. |
