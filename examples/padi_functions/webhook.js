export const config = {
  methods: ["POST"],
  rule: "public",
  timeoutMs: 10000,
};

/**
 * Webhook handler with HMAC-SHA256 signature verification.
 *
 * Endpoint: POST /api/fn/webhook
 *
 * @param {import('./padibase').PadiRequest} req
 * @param {import('./padibase').PadiContext} ctx
 */
export default function handler(req, ctx) {
  const signature = req.headers["x-signature"] || "";
  const secret = ctx.env("WEBHOOK_SECRET", "dev-secret");
  const expected = ctx.crypto.hmacSha256(secret, JSON.stringify(req.body || {}));

  if (signature !== expected) {
    return ctx.error("Invalid webhook signature", 401);
  }

  const { order_id, status } = req.body || {};
  if (order_id && status) {
    ctx.db.execute("UPDATE orders SET status = ? WHERE id = ?", [status, order_id]);
    ctx.log("Updated order", order_id, "to", status);
  }

  return ctx.json({ received: true });
}
