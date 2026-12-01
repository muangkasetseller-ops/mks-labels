/* สร้างไฟล์ PDF และ ZIP เองในเบราว์เซอร์ ไม่ต้องใช้ไลบรารีภายนอก ไม่ต้องต่อเน็ต
   - makePdf(pages)  pages = [{jpeg: Uint8Array, w: กว้างมม., h: สูงมม., px, py}] -> Blob
   - makeZip(files)  files = [{name, data: Uint8Array}] -> Blob
*/
(function (root) {
  'use strict';

  // ---------- PDF (ฝังภาพ JPEG หน้าละ 1 รูป) ----------
  const enc = s => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 0xff; return a; };

  function makePdf(pages) {
    const parts = [];      // Uint8Array ต่อๆ กัน
    const offsets = [];    // ตำแหน่งเริ่มของแต่ละ object
    let len = 0;
    const push = u8 => { parts.push(u8); len += u8.length; };
    const put = s => push(enc(s));

    const nPage = pages.length;
    // objects: 1=catalog 2=pages  แล้วหน้าละ 3 objects (page, content, image)
    const objCount = 2 + nPage * 3;
    const obj = n => { offsets[n] = len; put(n + ' 0 obj\n'); };

    put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');

    obj(1);
    put('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    obj(2);
    const kids = pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ');
    put('<< /Type /Pages /Count ' + nPage + ' /Kids [' + kids + '] >>\nendobj\n');

    pages.forEach((pg, i) => {
      const idPage = 3 + i * 3, idCont = idPage + 1, idImg = idPage + 2;
      const W = (pg.w * 72 / 25.4), H = (pg.h * 72 / 25.4);   // มม. -> point
      const stream = 'q ' + W.toFixed(2) + ' 0 0 ' + H.toFixed(2) + ' 0 0 cm /Im0 Do Q\n';

      obj(idPage);
      put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W.toFixed(2) + ' ' + H.toFixed(2) + ']' +
        ' /Resources << /XObject << /Im0 ' + idImg + ' 0 R >> >> /Contents ' + idCont + ' 0 R >>\nendobj\n');

      obj(idCont);
      put('<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream\nendobj\n');

      obj(idImg);
      put('<< /Type /XObject /Subtype /Image /Width ' + pg.px + ' /Height ' + pg.py +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.jpeg.length + ' >>\nstream\n');
      push(pg.jpeg);
      put('\nendstream\nendobj\n');
    });

    const xref = len;
    put('xref\n0 ' + (objCount + 1) + '\n0000000000 65535 f \n');
    for (let n = 1; n <= objCount; n++) put(('0000000000' + offsets[n]).slice(-10) + ' 00000 n \n');
    put('trailer\n<< /Size ' + (objCount + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');

    return new Blob(parts, { type: 'application/pdf' });
  }

  // ---------- ZIP (เก็บแบบไม่บีบอัด เพราะข้างในเป็น PDF/JPEG ที่บีบมาแล้ว) ----------
  let CRC = null;
  function crc32(u8) {
    if (!CRC) {
      CRC = new Int32Array(256);
      for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c; }
    }
    let c = -1;
    for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  }

  function makeZip(files) {
    const utf8 = new TextEncoder();
    const chunks = [], central = [];
    let off = 0;
    const now = new Date();
    const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() / 2)) & 0xffff;
    const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;

    files.forEach(f => {
      const name = utf8.encode(f.name);
      const data = f.data;
      const crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true);
      h.setUint16(6, 0x0800, true);                 // บอกว่าชื่อไฟล์เป็น UTF-8 (ภาษาไทยอ่านออก)
      h.setUint16(8, 0, true);                      // store
      h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      chunks.push(new Uint8Array(h.buffer), name, data);

      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true);
      c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });

    let cSize = 0;
    central.forEach(x => { cSize += x.length; });
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cSize, true); end.setUint32(16, off, true);

    return new Blob(chunks.concat(central, [new Uint8Array(end.buffer)]), { type: 'application/zip' });
  }

  // ---------- ตัวช่วย ----------
  function canvasToJpeg(canvas, quality) {
    return new Promise(res => canvas.toBlob(b => b.arrayBuffer().then(ab => res(new Uint8Array(ab))), 'image/jpeg', quality || 0.92));
  }
  const blobBytes = b => b.arrayBuffer().then(ab => new Uint8Array(ab));

  function saveBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  }

  root.PdfKit = { makePdf, makeZip, canvasToJpeg, blobBytes, saveBlob };
})(typeof window !== 'undefined' ? window : globalThis);
