const supabase = require("../config/supabase");
const { asyncHandler } = require("../utils/helpers");

/** GET /api/dashboard/summary -- ringkasan untuk halaman monitoring (semua role) */
const summary = asyncHandler(async (req, res) => {
  const [{ data: items, error: itemsErr }, { count: pendingCount, error: pendingErr }] =
    await Promise.all([
      supabase.from("items").select("id, quantity, min_stock"),
      supabase
        .from("borrow_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
    ]);
  if (itemsErr) throw itemsErr;
  if (pendingErr) throw pendingErr;

  const totalItems = items.length;
  const totalStock = items.reduce((sum, i) => sum + i.quantity, 0);
  const lowStockCount = items.filter((i) => i.quantity <= i.min_stock).length;

  let extra = {};
  if (req.user?.role && req.user.role !== "guest") {
    const { count: handedOutCount } = await supabase
      .from("borrow_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "handed_out");
    extra = { sedangDipinjam: handedOutCount || 0 };
  }

  res.json({
    totalItems,
    totalStock,
    lowStockCount,
    pendingRequests: pendingCount || 0,
    ...extra,
  });
});

module.exports = { summary };
