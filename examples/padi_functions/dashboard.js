export const config = {
  methods: ["GET"],
  rule: "authenticated",
  timeoutMs: 10000,
};

/**
 * Multi-query dashboard endpoint combining summary KPIs, daily chart series,
 * and recent orders into a single JSON payload.
 *
 * Endpoint: GET /api/fn/dashboard
 *
 * @param {import('./padibase').PadiRequest} req
 * @param {import('./padibase').PadiContext} ctx
 */
export default function handler(req, ctx) {
  const summary = ctx.db.queryOne(
    "SELECT COUNT(*) AS total_orders, COALESCE(SUM(total), 0) AS revenue FROM orders"
  );
  const daily_chart = ctx.db.query(
    "SELECT DATE(created_at) AS day, COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue FROM orders GROUP BY DATE(created_at) ORDER BY day DESC LIMIT 30"
  );
  const recent_orders = ctx.db.query(
    "SELECT id, user_id, total, status, created_at FROM orders ORDER BY id DESC LIMIT 10"
  );

  return ctx.json({ summary, daily_chart, recent_orders });
}
