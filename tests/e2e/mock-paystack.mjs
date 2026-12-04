/**
 * A tiny stand-in for the Paystack API, used only by the end-to-end tests.
 * Point the app at it with PAYSTACK_API_BASE=http://127.0.0.1:4545.
 *
 *   POST /transaction/initialize   → returns a checkout URL on this server
 *   GET  /checkout/:reference      → a fake hosted payment page
 *   GET  /checkout/:ref/pay|cancel → sends the shopper back to the store
 *   GET  /transaction/verify/:ref  → "success" once paid, "abandoned" otherwise
 */
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_PAYSTACK_PORT ?? 4545);
const transactions = new Map();

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  const parts = url.pathname.split("/").filter(Boolean);
  const authorised = (req.headers.authorization ?? "").startsWith("Bearer sk_test_");

  if (req.method === "POST" && url.pathname === "/transaction/initialize") {
    if (!authorised) return json(res, 401, { status: false, message: "Invalid key" });
    const body = await readBody(req);
    if (!Number.isInteger(body.amount) || body.amount <= 0 || body.currency !== "GHS") {
      return json(res, 400, { status: false, message: "Invalid amount or currency" });
    }
    transactions.set(body.reference, { ...body, status: "abandoned" });
    return json(res, 200, {
      status: true,
      message: "Authorization URL created",
      data: { authorization_url: `http://127.0.0.1:${PORT}/checkout/${encodeURIComponent(body.reference)}`, access_code: `ac_${body.reference}`, reference: body.reference },
    });
  }

  if (req.method === "GET" && parts[0] === "transaction" && parts[1] === "verify" && parts[2]) {
    if (!authorised) return json(res, 401, { status: false, message: "Invalid key" });
    const transaction = transactions.get(decodeURIComponent(parts[2]));
    if (!transaction) return json(res, 404, { status: false, message: "Transaction reference not found" });
    return json(res, 200, {
      status: true,
      message: "Verification successful",
      data: {
        id: 1,
        status: transaction.status,
        reference: transaction.reference,
        amount: transaction.amount,
        currency: transaction.currency,
        paid_at: transaction.status === "success" ? new Date().toISOString() : null,
        channel: "mobile_money",
        gateway_response: transaction.status === "success" ? "Approved" : "Abandoned",
      },
    });
  }

  if (req.method === "GET" && parts[0] === "checkout" && parts[1]) {
    const reference = decodeURIComponent(parts[1]);
    const transaction = transactions.get(reference);
    if (!transaction) return json(res, 404, { status: false, message: "Unknown transaction" });
    if (parts[2] === "pay" || parts[2] === "cancel") {
      if (parts[2] === "pay") transaction.status = "success";
      const back = new URL(transaction.callback_url);
      back.searchParams.set("reference", reference);
      back.searchParams.set("trxref", reference);
      res.writeHead(302, { Location: back.toString() });
      return res.end();
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(`<!doctype html><title>Mock Paystack</title><h1>Mock Paystack</h1>
<p data-testid="mock-amount">GHS ${(transaction.amount / 100).toFixed(2)}</p>
<a href="/checkout/${encodeURIComponent(reference)}/pay">Pay now</a>
<a href="/checkout/${encodeURIComponent(reference)}/cancel">Cancel payment</a>`);
  }

  json(res, 404, { status: false, message: "Not found" });
});

server.listen(PORT, "127.0.0.1", () => {
  process.stdout.write(`Mock Paystack listening on http://127.0.0.1:${PORT}\n`);
});
