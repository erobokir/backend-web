const router = require("express").Router();
const { requireAuth, requireRole } = require("../middleware/auth");
const ctrl = require("../controllers/items.controller");

// Monitoring ketersediaan barang -> boleh diakses guest / publik (tanpa login)
router.get("/", ctrl.listItems);
router.get("/code/:code", ctrl.getItemByCode); // hasil scan QR
router.get("/:id", ctrl.getItem);
router.get("/:id/qrcode", requireAuth, requireRole("superadmin", "divisi"), ctrl.getItemQrCode);
router.get("/:id/logs", requireAuth, ctrl.getItemLogs);

// Wewenang penuh kelola katalog barang -> superadmin
router.post("/", requireAuth, requireRole("superadmin", "divisi"), ctrl.createItem);
router.patch("/:id", requireAuth, requireRole("superadmin", "divisi"), ctrl.updateItem);
router.delete("/:id", requireAuth, requireRole("superadmin", "divisi"), ctrl.deleteItem);

module.exports = router;
