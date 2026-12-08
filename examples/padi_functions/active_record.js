export const config = {
  methods: ["GET", "POST", "PATCH", "DELETE"],
  rule: "authenticated",
  timeoutMs: 10000,
};

/**
 * Active Record CRUD example using `ctx.collection("customer")`.
 *
 * Returns the exact same JSON response shape as PadiBase's built-in REST API:
 * - GET    /api/fn/active_record?page=1&perPage=30  -> { page, perPage, totalItems, totalPages, items }
 * - GET    /api/fn/active_record?id=1               -> full Record JSON (or 404)
 * - POST   /api/fn/active_record                    -> HTTP 201 + created Record JSON
 * - PATCH  /api/fn/active_record                    -> updated Record JSON
 * - DELETE /api/fn/active_record?id=1               -> { deleted: true, id: "1" }
 *
 * @param {import('./padibase').PadiRequest} req
 * @param {import('./padibase').PadiContext} ctx
 */
export default function handler(req, ctx) {
  const customers = ctx.collection("customer");

  if (req.method === "GET") {
    if (req.query.id) {
      const row = customers.getOne(req.query.id, { expand: req.query.expand });
      return row || ctx.error("Customer not found", 404);
    }

    let query = customers
      .sort(req.query.sort || "-id")
      .page(req.query.page || 1)
      .perPage(req.query.perPage || 30);

    if (req.query.status) {
      query = query.where(`status = '${req.query.status}'`);
    }
    if (req.query.expand) {
      query = query.expand(req.query.expand);
    }

    // Native PadiBase paginated response: { page, perPage, totalItems, totalPages, items }
    return query.list();
  }

  if (req.method === "POST") {
    const { name } = req.body || {};
    if (!name) return ctx.error("Field 'name' is required", 400);

    // Native PadiBase created record response
    const created = customers.create(req.body);
    return ctx.json(created, 201);

    // Or customize response whenever you want:
    // return ctx.json({ ok: true, customer: created }, 201);
  }

  if (req.method === "PATCH") {
    const id = req.body?.id ?? req.query.id;
    if (!id) return ctx.error("Field 'id' is required for update", 400);

    // Native PadiBase updated record response
    return customers.update(id, req.body);
  }

  // DELETE
  const id = req.body?.id ?? req.query.id;
  if (!id) return ctx.error("Field 'id' is required for delete", 400);

  const res = customers.delete(id);
  if (!res.deleted) {
    return ctx.error("Customer not found", 404);
  }
  return res;
}
