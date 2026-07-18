const supabase = require("../config/supabase");
const { asyncHandler } = require("../utils/helpers");
const { applyStockChange } = require("./stock.controller");

const SELECT_FULL = `*, items(id,name,code,unit,quantity), requester:requested_by(name,role,division), approver:approved_by(name), handler:handed_out_by(name)`;

/**
 * POST /api/borrow -- divisi organisasi mengajukan permohonan peminjaman barang (barang keluar)
 */
const createBorrowRequest = asyncHandler(async (req, res) => {
  const { item_id, quantity, division, purpose } = req.body;
  if (!item_id || !quantity || Number(quantity) <= 0 || !division || !purpose) {
    return res.status(400).json({
      message: "item_id, quantity (>0), division, dan purpose wajib diisi.",
    });
  }

  const { data: item, error: itemErr } = await supabase
    .from("items")
    .select("id, quantity")
    .eq("id", item_id)
    .maybeSingle();
  if (itemErr) throw itemErr;
  if (!item) return res.status(404).json({ message: "Barang tidak ditemukan." });
  if (item.quantity < Number(quantity)) {
    return res.status(400).json({
      message: `Stok tidak mencukupi. Sisa stok saat ini: ${item.quantity}.`,
    });
  }

  const { data, error } = await supabase
    .from("borrow_requests")
    .insert({
      item_id,
      quantity: Number(quantity),
      division,
      purpose,
      requested_by: req.user.id,
      status: "pending",
    })
    .select(SELECT_FULL)
    .single();
  if (error) throw error;

  res.status(201).json({ request: data });
});

/** GET /api/borrow?status= -- daftar pengajuan (difilter sesuai role) */
const listBorrowRequests = asyncHandler(async (req, res) => {
  const { status } = req.query;
  let query = supabase.from("borrow_requests").select(SELECT_FULL).order("created_at", {
    ascending: false,
  });

  if (status) query = query.eq("status", status);

  // Divisi organisasi hanya melihat pengajuan miliknya sendiri
  if (req.user.role === "divisi") {
    query = query.eq("requested_by", req.user.id);
  }

  const { data, error } = await query;
  if (error) throw error;
  res.json({ requests: data });
});

/** GET /api/borrow/:id */
const getBorrowRequest = asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from("borrow_requests")
    .select(SELECT_FULL)
    .eq("id", req.params.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ message: "Pengajuan tidak ditemukan." });
  res.json({ request: data });
});

/** PATCH /api/borrow/:id/approve -- ketua ekskul / superadmin ACC pengajuan */
const approveBorrowRequest = asyncHandler(async (req, res) => {
  const { data: reqRow, error: findErr } = await supabase
    .from("borrow_requests")
    .select("*")
    .eq("id", req.params.id)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!reqRow) return res.status(404).json({ message: "Pengajuan tidak ditemukan." });
  if (reqRow.status !== "pending") {
    return res.status(400).json({ message: "Pengajuan ini sudah diproses sebelumnya." });
  }

  const { data, error } = await supabase
    .from("borrow_requests")
    .update({
      status: "approved",
      approved_by: req.user.id,
      approved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", req.params.id)
    .select(SELECT_FULL)
    .single();
  if (error) throw error;

  res.json({ request: data, message: "Pengajuan disetujui." });
});

/** PATCH /api/borrow/:id/reject -- ketua ekskul / superadmin tolak pengajuan */
const rejectBorrowRequest = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const { data: reqRow, error: findErr } = await supabase
    .from("borrow_requests")
    .select("*")
    .eq("id", req.params.id)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!reqRow) return res.status(404).json({ message: "Pengajuan tidak ditemukan." });
  if (reqRow.status !== "pending") {
    return res.status(400).json({ message: "Pengajuan ini sudah diproses sebelumnya." });
  }

  const { data, error } = await supabase
    .from("borrow_requests")
    .update({
      status: "rejected",
      approved_by: req.user.id,
      approved_at: new Date().toISOString(),
      rejection_reason: reason || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", req.params.id)
    .select(SELECT_FULL)
    .single();
  if (error) throw error;

  res.json({ request: data, message: "Pengajuan ditolak." });
});

/**
 * PATCH /api/borrow/:id/handover -- divisi organisasi mencatat serah terima barang
 * (barang benar-benar keluar dari sekretariat). Stok dikurangi di sini.
 */
const handoverBorrowRequest = asyncHandler(async (req, res) => {
  const { data: reqRow, error: findErr } = await supabase
    .from("borrow_requests")
    .select("*")
    .eq("id", req.params.id)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!reqRow) return res.status(404).json({ message: "Pengajuan tidak ditemukan." });
  if (reqRow.status !== "approved") {
    return res.status(400).json({
      message: "Pengajuan harus berstatus 'approved' sebelum barang bisa diserahkan.",
    });
  }

  await applyStockChange({
    item_id: reqRow.item_id,
    type: "keluar",
    quantity: reqRow.quantity,
    note: `Serah terima peminjaman #${reqRow.id.slice(0, 8)} - ${reqRow.division}`,
    reference_borrow_id: reqRow.id,
    user_id: req.user.id,
  });

  const { data, error } = await supabase
    .from("borrow_requests")
    .update({
      status: "handed_out",
      handed_out_by: req.user.id,
      handed_out_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", req.params.id)
    .select(SELECT_FULL)
    .single();
  if (error) throw error;

  res.json({ request: data, message: "Barang keluar berhasil dicatat (serah terima)." });
});

/**
 * POST /api/borrow/:id/return -- laporan barang kembali (divisi organisasi).
 * Stok ditambah kembali sesuai jumlah yang dikembalikan.
 */
const returnBorrowRequest = asyncHandler(async (req, res) => {
  const { quantity_returned, condition, note } = req.body;
  if (!quantity_returned || Number(quantity_returned) <= 0) {
    return res.status(400).json({ message: "quantity_returned (>0) wajib diisi." });
  }

  const { data: reqRow, error: findErr } = await supabase
    .from("borrow_requests")
    .select("*")
    .eq("id", req.params.id)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!reqRow) return res.status(404).json({ message: "Pengajuan tidak ditemukan." });
  if (!["handed_out", "partial_returned"].includes(reqRow.status)) {
    return res.status(400).json({
      message: "Barang harus berstatus 'handed_out' sebelum bisa dilaporkan kembali.",
    });
  }
  if (Number(quantity_returned) > reqRow.quantity) {
    return res.status(400).json({
      message: `Jumlah pengembalian melebihi jumlah yang dipinjam (${reqRow.quantity}).`,
    });
  }

  // Barang rusak/hilang tetap tercatat dikembalikan secara administratif,
  // tapi hanya kondisi "baik" yang benar-benar menambah stok pakai.
  const restock = condition === "baik" || !condition;

  if (restock) {
    await applyStockChange({
      item_id: reqRow.item_id,
      type: "masuk",
      quantity: Number(quantity_returned),
      note: `Pengembalian peminjaman #${reqRow.id.slice(0, 8)} - kondisi: ${condition || "baik"}`,
      reference_borrow_id: reqRow.id,
      user_id: req.user.id,
    });
  }

  const { error: returnErr } = await supabase.from("returns").insert({
    borrow_request_id: reqRow.id,
    quantity_returned: Number(quantity_returned),
    condition: condition || "baik",
    note: note || null,
    received_by: req.user.id,
  });
  if (returnErr) throw returnErr;

  const newStatus =
    Number(quantity_returned) >= reqRow.quantity ? "returned" : "partial_returned";

  const { data, error } = await supabase
    .from("borrow_requests")
    .update({ status: newStatus, updated_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .select(SELECT_FULL)
    .single();
  if (error) throw error;

  res.json({ request: data, message: "Laporan barang kembali berhasil dicatat." });
});

/** GET /api/borrow/:id/returns -- histori pengembalian utk 1 pengajuan */
const listReturnsForRequest = asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from("returns")
    .select("*, receiver:received_by(name)")
    .eq("borrow_request_id", req.params.id)
    .order("created_at", { ascending: false });
  if (error) throw error;
  res.json({ returns: data });
});

module.exports = {
  createBorrowRequest,
  listBorrowRequests,
  getBorrowRequest,
  approveBorrowRequest,
  rejectBorrowRequest,
  handoverBorrowRequest,
  returnBorrowRequest,
  listReturnsForRequest,
};
