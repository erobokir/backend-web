const QRCode = require("qrcode");

/**
 * Membuat QR code berisi kode unik barang, dikembalikan sebagai data URL (base64 PNG)
 * supaya bisa langsung dipakai <img src="..."> di frontend atau dicetak sebagai stiker.
 */
async function generateItemQrCode(itemCode) {
  return QRCode.toDataURL(itemCode, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 320,
  });
}

module.exports = { generateItemQrCode };
