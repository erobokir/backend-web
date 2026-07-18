const router = require("express").Router();
const { requireAuth, requireRole } = require("../middleware/auth");
const ctrl = require("../controllers/borrow.controller");

router.get("/", requireAuth, ctrl.listBorrowRequests);
router.get("/:id", requireAuth, ctrl.getBorrowRequest);
router.get("/:id/returns", requireAuth, ctrl.listReturnsForRequest);

// Divisi organisasi: mengajukan permohonan peminjaman barang
router.post("/", requireAuth, requireRole("divisi", "superadmin"), ctrl.createBorrowRequest);

// Ketua ekskul: ACC / tolak pengajuan barang keluar
router.patch(
  "/:id/approve",
  requireAuth,
  requireRole("ketua", "superadmin"),
  ctrl.approveBorrowRequest
);
router.patch(
  "/:id/reject",
  requireAuth,
  requireRole("ketua", "superadmin"),
  ctrl.rejectBorrowRequest
);

// Divisi organisasi: pendataan barang keluar (serah terima) & barang kembali
router.patch(
  "/:id/handover",
  requireAuth,
  requireRole("divisi", "superadmin"),
  ctrl.handoverBorrowRequest
);
router.post(
  "/:id/return",
  requireAuth,
  requireRole("divisi", "superadmin"),
  ctrl.returnBorrowRequest
);

module.exports = router;
