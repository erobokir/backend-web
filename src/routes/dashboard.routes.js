const router = require("express").Router();
const { summary } = require("../controllers/dashboard.controller");

// Publik/guest boleh melihat ringkasan monitoring ketersediaan barang
router.get("/summary", summary);

module.exports = router;
