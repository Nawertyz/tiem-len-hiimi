/**
 * VietQR (EMVCo) payload generator (minimal for bank transfer).
 * This is a pragmatic implementation for demo/MVP. Many banks accept standard VietQR payloads.
 * bankCode should be "TCB" for Techcombank.
 */
type VietQrArgs = {
  bankCode: string;
  accountNumber: string;
  accountName?: string;
  amount: number; // VND
  addInfo: string;
};

function crc16ccitt(str: string) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function tlv(id: string, value: string) {
  const len = value.length.toString().padStart(2, "0");
  return `${id}${len}${value}`;
}

/**
 * Build payload:
 * - 00: Payload Format Indicator
 * - 01: Point of Initiation Method
 * - 38: Merchant Account Information (VietQR)
 * - 53: Transaction Currency (704)
 * - 54: Amount
 * - 58: Country Code (VN)
 * - 62: Additional Data Field Template (reference/addInfo)
 * - 63: CRC
 */
export function makeVietQR({ bankCode, accountNumber, amount, addInfo }: VietQrArgs) {
  // Merchant Account Info (38) - VietQR template (AID + bank + account)
  // AID for VietQR: "A000000727"
  const guid = tlv("00", "A000000727");
  // 01 = bank code, 02 = account number (common practice among VietQR implementations)
  const bank = tlv("01", bankCode);
  const acc = tlv("02", accountNumber);
  const mai38 = tlv("38", guid + bank + acc);

  const payloadNoCrc =
    tlv("00", "01") +
    tlv("01", "12") +
    mai38 +
    tlv("53", "704") +
    tlv("54", String(amount)) +
    tlv("58", "VN") +
    tlv("62", tlv("08", addInfo)) +
    "6304";

  const crc = crc16ccitt(payloadNoCrc);
  return payloadNoCrc + crc;
}
