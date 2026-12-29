// ใบ PO / ใบรับของ — ฝั่งหน้าเว็บ (ฝั่ง server ดู lib/storePo.js)

async function request(url, init) {
  let res;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error('ต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || json?.status !== 'success') throw new Error(json?.message || `เกิดข้อผิดพลาด (HTTP ${res.status})`);
  return json.data;
}
const post = (url, action, body) => request(url, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, action }),
});
export const getPurchase = (query) => request(`/api/purchase?${new URLSearchParams(query)}`);
export const postPurchase = (action, body) => post('/api/purchase', action, body);
export const getWarehouse = (query) => request(`/api/warehouse_stock?${new URLSearchParams(query)}`);
export const postWarehouse = (action, body) => post('/api/warehouse_stock', action, body);

/** ใบรับใบนี้เข้าสต๊อกแล้วหรือยัง — กติกาเดียวกับ stockNote ใน naraipizzeria/lib/purchaseCalc.mjs */
export function stockNote(g) {
  if (g.status === 'void') return 'ยกเลิกแล้ว ไม่นับในสต๊อก';
  if (!['คลังกลาง', 'ครัวกลาง'].includes(g.dest)) return `เข้าที่ ${g.dest} ไม่บวกให้ เพราะสต๊อกสาขาใช้ยอดที่สาขานับเอง`;
  return g.status === 'ok' ? `เข้าสต๊อก${g.dest}แล้ว` : `ยังไม่เข้าสต๊อก${g.dest} จนกว่าออฟฟิศจะยืนยันหรือแก้ไข`;
}

/* ---- ตัวเลข — ต้องคิดตรงกับ naraipizzeria/lib/purchaseCalc.mjs (ยอดที่บันทึกจริงฝั่งนั้นคิดใหม่เสมอ) ---- */

export const toNum = (v) => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const money = (n) => toNum(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const priceText = (n) => toNum(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
export const qtyText = (n) => toNum(n).toLocaleString('th-TH', { maximumFractionDigits: 3 });

export const VAT_LABEL = { ex: 'VAT 7%', in: 'VAT 7% (รวมในราคาแล้ว)', none: '' };
export const lineAmount = (l) => round2(toNum(l.qty) * toNum(l.price) - toNum(l.disc));
/** ยอดของใบ { sub, vat, total } จาก { lines, disc, vat } */
export function calcTotal({ lines, disc = 0, vat }) {
  const sub = round2(lines.reduce((s, l) => s + lineAmount(l), 0));
  const after = Math.max(0, round2(sub - toNum(disc)));
  if (vat === 'ex') { const v = round2(after * 0.07); return { sub, vat: v, total: round2(after + v) }; }
  if (vat === 'in') return { sub, vat: round2(after - round2(after / 1.07)), total: after };
  return { sub, vat: 0, total: after };
}

/** ยอดที่ต้องรับ = ยอดที่สโตร์แก้ ถ้าไม่ได้แก้ใช้ยอดที่ออฟฟิศสั่ง */
export const needQty = (l) => (l.storeQty ?? l.qty);
export const leftQty = (l) => Math.max(0, Math.round((needQty(l) - l.got) * 1e4) / 1e4);
export const hasLeft = (po) => po.lines.some((l) => leftQty(l) > 0);
export const hasAsk = (po) => po.lines.some((l) => l.askQty !== null);

/* ---- ตัวเลือกในฟอร์มรับของ ---- */
export const OTHER = 'อื่นๆ (เขียนในหมายเหตุ)';
/** จำนวนที่รับไม่ตรงกับที่ค้าง */
export const QTY_REASONS = ['ผู้ขายส่งไม่ครบ จะส่งเพิ่ม', 'ผู้ขายของหมด ไม่ส่งแล้ว', 'ของเสียหรือไม่ได้คุณภาพ ตีกลับ', 'น้ำหนักจริงไม่ตรง', 'ผู้ขายส่งเกิน รับไว้', OTHER];
/** รับโดยไม่มีใบ PO */
export const DIRECT_REASONS = ['ของขาด ซื้อด่วน', 'ซื้อสดหน้าร้าน', 'ของมาก่อน ยังไม่ได้ออกใบ PO', 'ของแถมหรือของเปลี่ยน', OTHER];

export const newReqId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
