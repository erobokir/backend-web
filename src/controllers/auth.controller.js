const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const supabase = require("../config/supabase");
const { asyncHandler } = require("../utils/helpers");

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      division: user.division,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

function sanitize(user) {
  const { password_hash, ...rest } = user;
  return rest;
}

/** POST /api/auth/login */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: "Email dan password wajib diisi." });
  }

  const { data: user, error } = await supabase
    .from("users")
    .select("*")
    .eq("email", email.toLowerCase().trim())
    .maybeSingle();

  if (error) throw error;
  if (!user || !user.is_active) {
    return res.status(401).json({ message: "Email atau password salah." });
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ message: "Email atau password salah." });
  }

  const token = signToken(user);
  res.json({ token, user: sanitize(user) });
});

/**
 * POST /api/auth/register
 * Hanya superadmin yang boleh membuat akun baru (ketua ekskul / divisi organisasi).
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, division } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ message: "Nama, email, password, dan role wajib diisi." });
  }
  if (!["superadmin", "ketua", "divisi", "guest"].includes(role)) {
    return res.status(400).json({ message: "Role tidak valid." });
  }

  const password_hash = await bcrypt.hash(password, 10);

  const { data, error } = await supabase
    .from("users")
    .insert({
      name,
      email: email.toLowerCase().trim(),
      password_hash,
      role,
      division: division || null,
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return res.status(409).json({ message: "Email sudah terdaftar." });
    }
    throw error;
  }

  res.status(201).json({ user: sanitize(data) });
});

/** GET /api/auth/me */
const me = asyncHandler(async (req, res) => {
  if (!req.user?.id) {
    return res.status(401).json({ message: "Belum login." });
  }
  const { data, error } = await supabase
    .from("users")
    .select("id,name,email,role,division,is_active,created_at")
    .eq("id", req.user.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ message: "Akun tidak ditemukan." });
  res.json({ user: data });
});

/** GET /api/users (superadmin) */
const listUsers = asyncHandler(async (_req, res) => {
  const { data, error } = await supabase
    .from("users")
    .select("id,name,email,role,division,is_active,created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  res.json({ users: data });
});

/** PATCH /api/users/:id (superadmin) */
const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, role, division, is_active, password } = req.body;

  const patch = { updated_at: new Date().toISOString() };
  if (name !== undefined) patch.name = name;
  if (role !== undefined) patch.role = role;
  if (division !== undefined) patch.division = division;
  if (is_active !== undefined) patch.is_active = is_active;
  if (password) patch.password_hash = await bcrypt.hash(password, 10);

  const { data, error } = await supabase
    .from("users")
    .update(patch)
    .eq("id", id)
    .select("id,name,email,role,division,is_active,created_at")
    .single();

  if (error) throw error;
  res.json({ user: data });
});

/** DELETE /api/users/:id (superadmin) */
const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (id === req.user.id) {
    return res.status(400).json({ message: "Tidak bisa menghapus akun sendiri." });
  }
  const { error } = await supabase.from("users").delete().eq("id", id);
  if (error) throw error;
  res.json({ message: "Akun berhasil dihapus." });
});

module.exports = { login, register, me, listUsers, updateUser, deleteUser };
