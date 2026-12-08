export const config = {
  methods: ["POST", "PATCH", "PUT"],
  rule: "authenticated",
  timeoutMs: 10000,
};

/**
 * Example INSERT & UPDATE handler returning the created/updated record.
 *
 * - POST  /api/fn/insert_update -> inserts a customer and returns HTTP 201 + created row
 * - PATCH /api/fn/insert_update -> updates a customer by id, returns 404 if missing, or updated row
 *
 * @param {import('./padibase').PadiRequest} req
 * @param {import('./padibase').PadiContext} ctx
 */
export default function handler(req, ctx) {
  if (req.method === "POST") {
    const { name, phone, email } = req.body || {};
    if (!name) return ctx.error("Field 'name' is required", 400);

    const res = ctx.db.execute(
      "INSERT INTO customer (name, phone, email) VALUES (?, ?, ?)",
      [name, phone || null, email || null]
    );

    const created = ctx.db.queryOne(
      "SELECT id, name, phone, email, created_at FROM customer WHERE id = ?",
      [res.lastInsertId]
    );

    return ctx.json({ ok: true, id: res.lastInsertId, data: created }, 201);
  }

  const { id, name, phone, email } = req.body || {};
  if (!id) return ctx.error("Field 'id' is required for update", 400);

  const res = ctx.db.execute(
    "UPDATE customer SET name = ?, phone = ?, email = ? WHERE id = ?",
    [name, phone || null, email || null, id]
  );

  if (res.rowsAffected === 0) {
    return ctx.error("Customer not found", 404);
  }

  const updated = ctx.db.queryOne(
    "SELECT id, name, phone, email, updated_at FROM customer WHERE id = ?",
    [id]
  );

  return ctx.json({ ok: true, rowsAffected: res.rowsAffected, data: updated });
}
