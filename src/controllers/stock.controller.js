const supabase = require("../config/supabase");
const { asyncHandler } = require("../utils/helpers");

async function applyStockChange({ item_id, type, quantity, note, reference_borrow_id, user_id, kondisi }) {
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

  const isNoStock = kondisi === "habis" || kondisi === "rusak";
  const actualQty = isNoStock ? 0 : quantity;
  const newQty = type === "masuk"
    ? item.quantity + actualQty
    : item.quantity - actualQty;

  if (newQty < 0) {
    const err = new Error(`Stok tidak mencukupi. Sisa stok saat ini: ${item.quantity}.`);
    err.status = 400;
    throw err;
  }

  const patch = { updated_at: new Date().toISOString() };
  if (!isNoStock) patch.quantity = newQty;
  if (kondisi) patch.kondisi = kondisi;

  const { error: updErr } = await supabase
    .from("items")
    .update(patch)
    .eq("id", item_id);
  if (updErr) throw updErr;

  const logNote = isNoStock
    ? note || `Kondisi: ${kondisi}`
    : note;

  const { data: log, error: logErr } = await supabase
    .from("item_logs")
    .insert({
      item_id,
      type,
      quantity: actualQty,
      note: logNote,
      reference_borrow_id,
      user_id,
      kondisi: kondisi || "baik",
    })
    .select()
    .single();
  if (logErr) throw logErr;

  return { item: { ...item, quantity: newQty, kondisi: kondisi || item.kondisi }, log };
}

const stockIn = asyncHandler(async (req, res) => {
  const { item_id, quantity, note, kondisi } = req.body;
  const isNoStock = kondisi === "habis" || kondisi === "rusak";

  if (!item_id) {
    return res.status(400).json({ message: "item_id wajib diisi." });
  }
  if (!isNoStock && (!quantity || Number(quantity) <= 0)) {
    return res.status(400).json({ message: "quantity (>0) wajib diisi untuk kondisi baik." });
  }

  const result = await applyStockChange({
    item_id,
    type: "masuk",
    quantity: isNoStock ? 0 : Number(quantity),
    note: note || (isNoStock ? `Kondisi: ${kondisi}` : "Pendataan barang masuk"),
    user_id: req.user.id,
    kondisi: kondisi || "baik",
  });
  res.status(201).json(result);
});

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
    kondisi: "baik",
  });
  res.status(201).json(result);
});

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