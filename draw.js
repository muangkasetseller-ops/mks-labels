/* วาดใบปะหน้าและใบเสร็จลง canvas เพื่อเอาไปทำ PDF
   ใช้ฟอนต์ของเครื่อง ไม่ต้องโหลดอะไรจากเน็ต */
(function (root) {
  'use strict';

  const DPI = 200;                       // ความละเอียดของไฟล์ PDF ที่ได้
  const mm = v => v * DPI / 25.4;        // มิลลิเมตร -> พิกเซล
  const pt = v => v * DPI / 72;           // พอยต์ -> พิกเซล
  const FONT = '"Tahoma","Sarabun","Leelawadee UI","Noto Sans Thai",sans-serif';

  const SHOP = {
    name: 'บริษัท เมืองเกษตร จำกัด ขายส่ง ปุ๋ย ยา เคมีเกษตร จัดส่งฟรีทั่วประเทศ',
    web: 'ดูสินค้าเพิ่มเติมได้ที่ muangkaset-online.page365.net',
    fb: 'ติดตามข่าวสารได้ที่ facebook.com/muangkaset.online',
    tel: 'ติดต่อ 0651615252',
    shortName: 'บริษัท เมืองเกษตร จำกัด ขายส่ง ปุ๋ย ยา เคมีเกษตร...',
    addr: '1/130 ร้านเมืองเกษตร, โครงการประตูกรุงเทพพลาซ่า (โกดังริมสุด ฝั่งติดตลาดต้นไม้ และอยู่ข้างสนามบาสสบายใจ) ซอยพหลโยธิน54/2 แขวงสายไหม เขตสายไหม กรุงเทพมหานคร 10220',
  };

  function newCanvas(wmm, hmm) {
    const c = document.createElement('canvas');
    c.width = Math.round(mm(wmm)); c.height = Math.round(mm(hmm));
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#000'; x.textBaseline = 'top';
    c._wmm = wmm; c._hmm = hmm;
    return c;
  }
  const setFont = (x, sizePt, bold) => { x.font = (bold ? 'bold ' : '') + Math.round(pt(sizePt)) + 'px ' + FONT; };

  // ตัดบรรทัดให้พอดีความกว้าง (ไทยไม่มีช่องว่าง จึงตัดทีละตัวอักษรถ้าจำเป็น)
  function wrap(x, text, maxW) {
    const out = [];
    String(text == null ? '' : text).split('\n').forEach(para => {
      let line = '';
      const flush = () => { if (line) { out.push(line); line = ''; } };
      para.split(/(\s+)/).forEach(tok => {
        if (!tok) return;
        if (x.measureText(line + tok).width <= maxW) { line += tok; return; }
        if (/^\s+$/.test(tok)) { flush(); return; }
        flush();
        let cur = '';
        for (const ch of tok) {
          if (x.measureText(cur + ch).width > maxW && cur) { out.push(cur); cur = ''; }
          cur += ch;
        }
        line = cur;
      });
      flush();
      if (!para) out.push('');
    });
    return out.length ? out : [''];
  }

  function text(x, s, X, Y, opt) {
    opt = opt || {};
    x.textAlign = opt.align || 'left';
    x.fillStyle = opt.color || '#000';
    x.fillText(String(s == null ? '' : s), X, Y);
    return Y + (opt.lh || x.measureText('M').width * 2.2);
  }

  function block(x, s, X, Y, maxW, lh, opt) {
    const lines = wrap(x, s, maxW);
    lines.forEach(l => { text(x, l, X, Y, opt); Y += lh; });
    return Y;
  }

  // ---------- ใบปะหน้า A5 แนวนอน ----------
  function drawLabel(o, head, pieces) {
    const c = newCanvas(210, 148), x = c.getContext('2d');
    const L = mm(16), R = mm(210 - 14), W = R - L;
    let y = mm(12);

    setFont(x, 28, false);
    const hl = wrap(x, head + '  ' + pieces, W);
    hl.forEach(l => { text(x, l, mm(105), y, { align: 'center' }); y += pt(28) * 1.35; });
    y += mm(4);

    setFont(x, 20, false);
    const lh = pt(20) * 1.35 + mm(1.2);
    const lines = [];
    if (!o.nosender) lines.push('ผู้ส่ง ก้อย (MKS)  โทร 0651899955');
    lines.push(o.name, 'เบอร์ติดต่อ', o.phone, 'ที่อยู่จัดส่ง');
    lines.forEach(t => { y = block(x, t, L, y, W, lh); });
    block(x, o.address, L, y, W, lh);
    return c;
  }

  // ---------- ใบเสร็จ A4 แนวตั้ง ----------
  const baht = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' บาท';

  function drawReceipt(o) {
    const c = newCanvas(210, 297), x = c.getContext('2d');
    const L = mm(14), R = mm(194), W = R - L, MID = mm(106), PAD = mm(4);
    let y = mm(14);

    // หัวใบ
    setFont(x, 12, false);
    text(x, 'ใบเสร็จรับเงิน (Receipt)', mm(96), y, { align: 'right' });
    setFont(x, 13, true);
    const noTxt = '#' + o.no, bw = x.measureText(noTxt).width + mm(8), bh = pt(13) * 1.9;
    x.fillStyle = '#000'; x.fillRect(mm(104), y - mm(1.5), bw, bh);
    text(x, noTxt, mm(104) + bw / 2, y + mm(1), { align: 'center', color: '#fff' });
    y += mm(14);

    // สองคอลัมน์บน
    setFont(x, 13, false);
    text(x, 'ร้านค้าผู้ให้บริการ', L, y);
    text(x, 'รายละเอียดลูกค้า', MID, y);
    y += mm(9);

    const lh = pt(9.5) * 1.6;
    setFont(x, 9.5, false);
    let ly = y;
    [SHOP.name, SHOP.web, SHOP.fb, SHOP.tel].forEach(t => { ly = block(x, t, L, ly, MID - L - mm(6), lh); });
    let ry = y;
    ry = block(x, o.name, MID, ry, R - MID, lh);
    ry = block(x, 'ติดต่อ ' + o.phone, MID, ry, R - MID, lh);
    ry = block(x, 'วันที่ ' + o.dateTH, MID, ry, R - MID, lh);
    y = Math.max(ly, ry) + mm(8);

    // ตารางสินค้า
    const cQty = mm(128), cPrice = mm(157), cSum = R;
    setFont(x, 9, false);
    text(x, 'รายการสินค้า', L + mm(6), y);
    text(x, 'จำนวน', cQty, y, { align: 'right' });
    text(x, 'ราคาต่อหน่วย', cPrice, y, { align: 'right' });
    text(x, 'จำนวนเงิน', cSum, y, { align: 'right' });
    y += mm(6);
    x.fillStyle = '#000'; x.fillRect(L, y, W, mm(0.6)); y += mm(3);

    const fs = o.items.length > 10 ? 8 : 9.5;
    setFont(x, fs, false);
    o.items.forEach((it, i) => {
      setFont(x, fs, false);
      const nm = it.name + (it.variant ? ' - ' + it.variant : '');
      const top = y;
      text(x, (i + 1) + '.', L, y + mm(1));
      const ny = block(x, nm, L + mm(8), y, cQty - L - mm(22), lh);
      text(x, it.qty, cQty, top, { align: 'right' });
      text(x, it.price ? baht(it.price) : '', cPrice, top, { align: 'right' });
      text(x, baht(it.sub), cSum, top, { align: 'right' });
      y = Math.max(ny, top + lh) + mm(2.5);
    });
    y += mm(2);
    x.fillStyle = '#000'; x.fillRect(L, y, W, mm(0.6)); y += mm(5);

    // หมายเหตุ + ยอดรวม
    const sumTop = y, boxW = mm(76);
    let sy = y;
    const sumLine = (label, val, strong) => {
      setFont(x, 9.5, !!strong);
      text(x, label, MID, sy);
      text(x, val, R, sy, { align: 'right' });
      sy += mm(7);
    };
    sumLine('ทั้งหมด', baht(o.subtotal));
    sumLine('ส่วนลด', baht(o.discount));
    setFont(x, 9.5, false);
    text(x, 'ค่าจัดส่ง', MID, sy);
    const shipW = R - MID - mm(30);
    const sh = o.shipOption ? wrap(x, '(' + o.shipOption + ')', shipW) : [];
    let shy = sy;
    sh.forEach(l => { text(x, l, MID + mm(16), shy); shy += mm(5); });
    text(x, baht(o.shipCost), R, sy, { align: 'right' });
    sy = Math.max(sy + mm(7), shy + mm(2));
    x.fillStyle = '#f0f0f0'; x.fillRect(MID - mm(4), sy - mm(2), R - MID + mm(4), mm(10));
    sumLine('รวมราคาสุทธิ', baht(o.total), true);
    sy += mm(2);

    if (o.note) {
      const nTop = sumTop;
      setFont(x, 9.5, false);
      const nl = wrap(x, o.note, boxW - mm(10));
      const nh = mm(14) + nl.length * lh;
      x.fillStyle = '#f0f0f0'; x.fillRect(L, nTop - mm(2), boxW, nh);
      let ny = nTop + mm(2);
      ny = block(x, 'หมายเหตุ', L + mm(5), ny, boxW - mm(10), lh);
      ny += mm(3);
      nl.forEach(l => { text(x, l, L + mm(5), ny); ny += lh; });
      y = Math.max(sy, nTop + nh);
    } else y = sy;

    y += mm(8);
    setFont(x, 9, false);
    text(x, 'ขอบคุณที่ใช้บริการ (Thank you)', mm(105), y, { align: 'center' });
    y = Math.max(y + mm(12), mm(168));

    // เส้นประ + ส่วนที่อยู่สำหรับตัด
    x.strokeStyle = '#000'; x.lineWidth = Math.max(1, mm(0.4)); x.setLineDash([mm(2.5), mm(2)]);
    x.beginPath(); x.moveTo(L, y); x.lineTo(R, y); x.stroke();
    const cutTop = y;
    y += mm(6);

    const AL = L + PAD, AR = R - PAD, BL = MID + PAD;
    setFont(x, 9, false);
    text(x, SHOP.tel, MID - mm(8), y, { align: 'right' });
    text(x, 'ติดต่อ ' + o.phone, AR, y, { align: 'right' });
    setFont(x, 13, true);
    const b2 = x.measureText(noTxt).width + mm(8);
    x.fillStyle = '#000'; x.fillRect(BL, y - mm(2), b2, pt(13) * 1.9);
    text(x, noTxt, BL + b2 / 2, y + mm(0.5), { align: 'center', color: '#fff' });
    y += mm(10);

    setFont(x, 11, false);
    let ay = block(x, SHOP.shortName, AL, y, MID - AL - mm(10), pt(11) * 1.5);
    setFont(x, 9, false);
    ay = block(x, SHOP.addr, AL, ay + mm(2), MID - AL - mm(10), lh);

    setFont(x, 11, false);
    let by = block(x, o.name, BL, y, AR - BL, pt(11) * 1.5);
    setFont(x, 9, false);
    by = block(x, o.address, BL, by + mm(2), AR - BL, lh);
    if (o.shipOption) by = block(x, '(' + o.shipOption + ')', BL, by + mm(1), AR - BL, lh);

    const bot = Math.max(ay, by) + mm(5);
    x.beginPath(); x.moveTo(L, cutTop); x.lineTo(L, bot); x.moveTo(R, cutTop); x.lineTo(R, bot);
    x.moveTo(MID, cutTop); x.lineTo(MID, bot);
    x.moveTo(L, bot); x.lineTo(R, bot); x.stroke();
    x.setLineDash([]);
    return c;
  }

  root.Draw = { drawLabel, drawReceipt, newCanvas, DPI, mm };
})(typeof window !== 'undefined' ? window : globalThis);
