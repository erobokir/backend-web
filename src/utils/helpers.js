/** Membungkus async controller supaya error otomatis dilempar ke errorHandler */
function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

/** Membuat kode unik barang, contoh: KIR-7F3A9B */
function generateItemCode() {
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `KIR-${random}`;
}

module.exports = { asyncHandler, generateItemCode };
