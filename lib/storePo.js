// ใบสั่งซื้อ (PO) และใบรับของ — ข้อมูลอยู่ที่โปรเจค naraipizzeria (dbo.po_* ในฐาน InventoryNarai)
//
//   เบราว์เซอร์ -> /api/purchase (แอปนี้) -> host-server ของ naraipizzeria /sheets/store-po -> SQL Server
//
// ออฟฟิศเป็นคนออกและอนุมัติใบ PO ในเว็บ naraipizzeria · แอปนี้ดูใบที่อนุมัติแล้ว รับของ และแก้ยอดในช่องของสโตร์
// กติกาทั้งหมด (ยอดค้างรับ สถานะ เลขใบ GR) อยู่ที่ naraipizzeria/lib/purchaseSql.mjs + receiptSql.mjs ที่นี่เป็นแค่ฝั่งเรียก
//
// ตั้งค่าใน .env
//   STORE_PO_KEY    ต้องตรงกับไฟล์ host-server\store-po.key ของ naraipizzeria (host-server สร้างให้เองตอนเปิดครั้งแรก)
//   QCRD_API_BASE   ที่อยู่ host-server (ตัวเดียวกับที่หน้าครัวใช้) เว้นว่าง = https://api.khanoykorshabu.com

const env = (k) => String(process.env[k] || '').trim();
const apiBase = () => (env('QCRD_API_BASE') || 'https://api.khanoykorshabu.com').replace(/\/+$/, '');
const TIMEOUT_MS = 25000;

// แยกสองชุดตาม route — สต๊อกคลังไม่มีราคาซื้อ จึงให้สิทธิ์แยกจากหน้ารับของได้ (ดู ROUTE_RULES ใน lib/pages.js)
const API = {
  purchase: { views: ['base', 'open', 'po', 'receipts', 'receipt'], actions: ['saveReceipt', 'voidReceipt', 'setPoStoreQty'] },
  warehouse: { views: ['stock', 'stockItem'], actions: ['saveStockCount'] },
};

const fail = (message, status) => Object.assign(new Error(message), { status });

async function call(path, init = {}) {
  const key = env('STORE_PO_KEY');
  if (!key) throw fail('ยังไม่ได้ตั้ง STORE_PO_KEY ใน .env ของเว็บสโตร์ — ดูวิธีตั้งใน docs/receiving.md', 503);
  let res;
  try {
    res = await fetch(`${apiBase()}/sheets/store-po${path}`, {
      ...init,
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'x-store-key': key, 'ngrok-skip-browser-warning': 'true' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw fail(err?.name === 'TimeoutError'
      ? 'เครื่องออฟฟิศไม่ตอบกลับภายในเวลาที่กำหนด ตรวจก่อนว่ารายการบันทึกไปแล้วหรือยัง แล้วค่อยลองใหม่'
      : 'ต่อเครื่องออฟฟิศไม่ได้ (NaraiAPI อาจไม่ได้รันอยู่) ลองใหม่อีกครั้ง', 502);
  }
  const json = await res.json().catch(() => null);
  if (!json) {
    throw fail(res.status === 404
      ? 'เครื่องออฟฟิศยังเป็นรุ่นเก่า — รัน update-api.bat ของ naraipizzeria ก่อน'
      : `เครื่องออฟฟิศตอบกลับมาไม่ใช่ JSON (HTTP ${res.status})`, 502);
  }
  if (!res.ok || json.status !== 'success') throw fail(json.message || `เครื่องออฟฟิศตอบ HTTP ${res.status}`, res.status === 400 ? 400 : 502);
  return json.data;
}

/** อ่าน — area = 'purchase' | 'warehouse' · query = { view, id?, from?, to?, code? } */
export function readPurchase(area, query) {
  const view = String(query?.view || '');
  if (!API[area].views.includes(view)) throw fail('ไม่รู้จัก view นี้', 400);
  const q = new URLSearchParams({ view });
  for (const k of ['id', 'from', 'to', 'code']) if (typeof query[k] === 'string') q.set(k, query[k]);
  return call(`?${q}`);
}

/** เขียน — ไม่ลองใหม่เอง (คำสั่งอาจถึงปลายทางแล้ว) · กดซ้ำได้ปลอดภัยเพราะมี reqId / ver กันอยู่ */
export function writePurchase(area, action, payload, by) {
  if (!API[area].actions.includes(action)) throw fail('ไม่รู้จักคำสั่งนี้', 400);
  return call('', { method: 'POST', body: JSON.stringify({ ...payload, action, by }) });
}
