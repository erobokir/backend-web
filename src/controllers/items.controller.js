const supabase = require("../config/supabase");
const { asyncHandler, generateItemCode } = require("../utils/helpers");
const { generateItemQrCode } = require("../utils/qrcode");

/** GET /api/items?q=&category= -- semua role (termasuk guest) boleh monitoring */
const listItems = asyncHandler(async (req, res) => {
  const { q, category, low_stock } = req.query;

  let query = supabase.from("items").select("*").order("name", { ascending: true });

  if (q) query = query.ilike("name", `%${q}%`);
  if (category) query = query.eq("category", category);

  const { data, error } = await query;
  if (error) throw error;

  let items = data;
  if (low_stock === "true") {
    items = items.filter((i) => i.quantity <= i.min_stock);
  }

  res.json({ items });
});

/** GET /api/items/:id */
const getItem = asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from("items")
    .select("*")
    .eq("id", req.params.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ message: "Barang tidak ditemukan." });
  res.json({ item: data });
});

/** GET /api/items/code/:code -- dipakai fitur scan QR untuk cari barang */
const getItemByCode = asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from("items")
    .select("*")
    .eq("code", req.params.code)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    return res.status(404).json({ message: "QR tidak dikenali / barang tidak ditemukan." });
  }
  res.json({ item: data });
});

/** GET /api/items/:id/qrcode -- gambar QR (data URL) untuk dicetak sbg stiker */
const getItemQrCode = asyncHandler(async (req, res) => {
  const { data: item, error } = await supabase
    .from("items")
    .select("id, code, name")
    .eq("id", req.params.id)
    .maybeSingle();
  if (error) throw error;
  if (!item) return res.status(404).json({ message: "Barang tidak ditemukan." });

  const qrDataUrl = await generateItemQrCode(item.code);
  res.json({ code: item.code, qrDataUrl });
});

/** POST /api/items -- superadmin: tambah barang baru (menerbitkan kode + QR) */
const createItem = asyncHandler(async (req, res) => {
  const { name, category, unit, quantity, min_stock, location, description, image_url } = req.body;
  if (!name) return res.status(400).json({ message: "Nama barang wajib diisi." });

  const code = generateItemCode();

  const { data, error } = await supabase
    .from("items")
    .insert({
      code,
      name,
      category: category || null,
      unit: unit || "pcs",
      quantity: Number(quantity) || 0,
      min_stock: Number(min_stock) || 1,
      kondisi: "baik",
      location: location || null,
      description: description || null,
      image_url: image_url || null,
      created_by: req.user.id,
    })
    .select()
    .single();

  if (error) throw error;

  if (data.quantity > 0) {
    await supabase.from("item_logs").insert({
      item_id: data.id,
      type: "masuk",
      quantity: data.quantity,
      note: "Stok awal saat barang didaftarkan",
      user_id: req.user.id,
      kondisi: "baik",
    });
  }

  const qrDataUrl = await generateItemQrCode(code);
  res.status(201).json({ item: data, qrDataUrl });
});

/** PATCH /api/items/:id -- superadmin: edit data barang (bukan stok) */
const updateItem = asyncHandler(async (req, res) => {
  const { name, category, unit, min_stock, location, description, image_url, kondisi } = req.body;
  const patch = { updated_at: new Date().toISOString() };
  if (name !== undefined) patch.name = name;
  if (category !== undefined) patch.category = category;
  if (unit !== undefined) patch.unit = unit;
  if (min_stock !== undefined) patch.min_stock = Number(min_stock);
  if (location !== undefined) patch.location = location;
  if (description !== undefined) patch.description = description;
  if (image_url !== undefined) patch.image_url = image_url;
  if (kondisi !== undefined && ["baik", "habis", "rusak"].includes(kondisi)) patch.kondisi = kondisi;

  const { data, error } = await supabase
    .from("items")
    .update(patch)
    .eq("id", req.params.id)
    .select()
    .single();
  if (error) throw error;
  res.json({ item: data });
});

/** DELETE /api/items/:id -- superadmin */
const deleteItem = asyncHandler(async (req, res) => {
  const { error } = await supabase.from("items").delete().eq("id", req.params.id);
  if (error) throw error;
  res.json({ message: "Barang berhasil dihapus." });
});

/** GET /api/items/:id/logs -- histori masuk/keluar barang tertentu */
const getItemLogs = asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from("item_logs")
    .select("*, users(name, role)")
    .eq("item_id", req.params.id)
    .order("created_at", { ascending: false });
  if (error) throw error;
  res.json({ logs: data });
});

module.exports = {
  listItems,
  getItem,
  getItemByCode,
  getItemQrCode,
  createItem,
  updateItem,
  deleteItem,
  getItemLogs,
};