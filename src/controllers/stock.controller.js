const supabase = require("../config/supabase");
const { asyncHandler } = require("../utils/helpers");

async function applyStockChange({ item_id, type, quantity, note, reference_borrow_id, user_id }) {
  const { data: item, error: itemErr } = await supabase
    .from("items")
    .select("*")
    .eq("id", item_id)
    .maybeSingle();
  if (itemErr) throw itemErr;
  if (!item) {
    const err = new Error("Barang tidak ditemukan.");
    err.status = 404;
    throw err;
  }

  const newQty = type === "masuk" ? item.quantity + quantity : item.quantity - quantity;
  if (newQty < 0) {
    const err = new Error(`Stok tidak mencukupi. Sisa stok saat ini: ${item.quantity}.`);
    err.status = 400;
    throw err;
  }

  const { error: updErr } = await supabase
    .from("items")
    .update({ quantity: newQty, updated_at: new Date().toISOString() })
    .eq("id", item_id);
  if (updErr) throw updErr;

  const { data: log, error: logErr } = await supabase
    .from("item_logs")
    .insert({ item_id, type, quantity, note, reference_borrow_id, user_id })
    .select()
    .single();
  if (logErr) throw logErr;

  return { item: { ...item, quantity: newQty }, log };
}

/**
 * POST /api/stock/masuk -- pendataan barang masuk (restock)
 * Role: superadmin, divisi organisasi
 */
const stockIn = asyncHandler(async (req, res) => {
  const { item_id, quantity, note } = req.body;
  if (!item_id || !quantity || Number(quantity) <= 0) {
    return res.status(400).json({ message: "item_id dan quantity (>0) wajib diisi." });
  }
  const result = await applyStockChange({
    item_id,
    type: "masuk",
    quantity: Number(quantity),
    note: note || "Pendataan barang masuk",
    user_id: req.user.id,
  });
  res.status(201).json(result);
});

/**
 * POST /api/stock/keluar -- pengeluaran langsung di luar alur peminjaman
 * (mis. barang habis pakai / rusak / hilang), khusus superadmin karena
 * alur normal barang keluar wajib lewat pengajuan + ACC ketua ekskul.
 * Role: superadmin
 */
const stockOut = asyncHandler(async (req, res) => {
  const { item_id, quantity, note } = req.body;
  if (!item_id || !quantity || Number(quantity) <= 0) {
    return res.status(400).json({ message: "item_id dan quantity (>0) wajib diisi." });
  }
  const result = await applyStockChange({
    item_id,
    type: "keluar",
    quantity: Number(quantity),
    note: note || "Pengeluaran langsung oleh superadmin",
    user_id: req.user.id,
  });
  res.status(201).json(result);
});

/** GET /api/stock/logs -- laporan histori seluruh transaksi masuk/keluar */
const listLogs = asyncHandler(async (req, res) => {
  const { type, from, to, item_id } = req.query;
  let query = supabase
    .from("item_logs")
    .select("*, items(name, code, unit), users(name, role)")
    .order("created_at", { ascending: false });

  if (type) query = query.eq("type", type);
  if (item_id) query = query.eq("item_id", item_id);
  if (from) query = query.gte("created_at", from);
  if (to) query = query.lte("created_at", to);

  const { data, error } = await query;
  if (error) throw error;
  res.json({ logs: data });
});

module.exports = { stockIn, stockOut, listLogs, applyStockChange };
