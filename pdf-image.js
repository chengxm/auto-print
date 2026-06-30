/**
 * 将 JPEG 图片打包为单页 PDF（保持像素级还原屏幕样式）
 */
function jpegToPdfBase64(jpegBase64, widthPx, heightPx) {
  const jpegBytes = Uint8Array.from(atob(jpegBase64), (c) => c.charCodeAt(0));
  const enc = new TextEncoder();
  const ptW = ((widthPx * 72) / 96).toFixed(2);
  const ptH = ((heightPx * 72) / 96).toFixed(2);

  const contentStream = `q ${ptW} 0 0 ${ptH} 0 0 cm /Im1 Do Q\n`;
  const contentBytes = enc.encode(contentStream);

  const chunks = [];
  const offsets = [0];

  function append(text) {
    chunks.push(enc.encode(text));
  }

  function appendBytes(bytes) {
    chunks.push(bytes);
  }

  function offset() {
    return chunks.reduce((n, c) => n + c.length, 0);
  }

  append("%PDF-1.4\n");

  offsets.push(offset());
  append("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  offsets.push(offset());
  append("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  offsets.push(offset());
  append(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] ` +
      `/Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  offsets.push(offset());
  append(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${Math.round(widthPx)} ` +
      `/Height ${Math.round(heightPx)} /ColorSpace /DeviceRGB /BitsPerComponent 8 ` +
      `/Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  appendBytes(jpegBytes);
  append("\nendstream\nendobj\n");

  offsets.push(offset());
  append(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  appendBytes(contentBytes);
  append("endstream\nendobj\n");

  const xrefPos = offset();
  append(`xref\n0 6\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    append(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  append(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const total = chunks.reduce((n, c) => n + c.length, 0);
  const pdfBytes = new Uint8Array(total);
  let pos = 0;
  for (const chunk of chunks) {
    pdfBytes.set(chunk, pos);
    pos += chunk.length;
  }

  let binary = "";
  for (let i = 0; i < pdfBytes.length; i++) {
    binary += String.fromCharCode(pdfBytes[i]);
  }
  return btoa(binary);
}

if (typeof self !== "undefined") {
  self.jpegToPdfBase64 = jpegToPdfBase64;
}
