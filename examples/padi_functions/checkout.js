export const config = {
  methods: ["POST"],
  rule: "authenticated",
  timeoutMs: 10000,
};

/**
 * Atomic multi-table checkout: validates product stock, inserts order + N order_items,
 * and decrements product stock inside a single SQL transaction.
 *
 * Endpoint: POST /api/fn/checkout
 *
 * @param {import('./padibase').PadiRequest} req
 * @param {import('./padibase').PadiContext} ctx
 */
export default function handler(req, ctx) {
  const { items } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return ctx.error("Cart items are required", 400);
  }

  const order = ctx.db.transaction((tx) => {
    let total = 0;

    for (const item of items) {
      const prod = tx.queryOne(
        "SELECT id, price, stock FROM products WHERE id = ?",
        [item.product_id]
      );
      if (!prod || prod.stock < item.qty) {
        throw new Error("Insufficient stock for product #" + item.product_id);
      }
      total += prod.price * item.qty;
    }

    const res = tx.execute(
      "INSERT INTO orders (user_id, total, status) VALUES (?, ?, 'pending')",
      [ctx.auth.id, total]
    );
    const orderId = res.lastInsertId;

    for (const item of items) {
      tx.execute(
        "INSERT INTO order_items (order_id, product_id, qty) VALUES (?, ?, ?)",
        [orderId, item.product_id, item.qty]
      );
      tx.execute(
        "UPDATE products SET stock = stock - ? WHERE id = ?",
        [item.qty, item.product_id]
      );
    }

    return { orderId, total };
  });

  ctx.log("Order created:", order.orderId);
  return ctx.json(order, 201);
}
