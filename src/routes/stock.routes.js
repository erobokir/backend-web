const router = require("express").Router();
const { requireAuth, requireRole } = require("../middleware/auth");
const ctrl = require("../controllers/stock.controller");

router.get("/logs", requireAuth, ctrl.listLogs);
router.post("/masuk", requireAuth, requireRole("superadmin", "divisi"), ctrl.stockIn);
router.post("/keluar", requireAuth, requireRole("superadmin", "divisi"), ctrl.stockOut);

module.exports = router;
