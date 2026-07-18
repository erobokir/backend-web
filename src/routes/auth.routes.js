const router = require("express").Router();
const { requireAuth, requireRole } = require("../middleware/auth");
const {
  login,
  register,
  me,
  listUsers,
  updateUser,
  deleteUser,
} = require("../controllers/auth.controller");

router.post("/login", login);
router.get("/me", requireAuth, me);

// Manajemen akun -> khusus superadmin
router.post("/register", requireAuth, requireRole("superadmin"), register);

module.exports = router;

// Router terpisah untuk /api/users (superadmin)
const usersRouter = require("express").Router();
usersRouter.get("/", requireAuth, requireRole("superadmin"), listUsers);
usersRouter.patch("/:id", requireAuth, requireRole("superadmin"), updateUser);
usersRouter.delete("/:id", requireAuth, requireRole("superadmin"), deleteUser);
module.exports.usersRouter = usersRouter;
