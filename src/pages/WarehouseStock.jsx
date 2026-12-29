import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, ClipboardCheck, Search, Warehouse, X } from 'lucide-react';
import ItemPicker from '../components/kitchen/ItemPicker';
import KitchenModal from '../components/kitchen/KitchenModal';
import LoginNeeded from '../components/receiving/LoginNeeded';
import { Btn, Card, ErrorBox, Field, Loading, inputCls } from '../components/receiving/ui';
import { useReadOnly } from '../components/auth/PageGate';
import { useAuth } from '../contexts/AuthContext';
import { formatThaiDate, shiftYmd, todayYmd } from '../services/kitchenService';
import { getWarehouse, postWarehouse, qtyText } from '../services/purchaseService';

/**
 * สต๊อกคลังกลาง — คงเหลือ = ยอดนับล่าสุด + รับเข้าจากใบรับที่ยืนยันแล้ว − ของที่จัดส่งให้สาขา
 * คำนวณสดที่ naraipizzeria/lib/warehouseSql.mjs ที่นี่ดูและบันทึกยอดนับ
 */
export default function WarehouseStock() {
  const auth = useAuth();
  const readOnly = useReadOnly();
  const [data, setData] = useState(null);       // { items, registry, lastOut }
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [card, setCard] = useState(null);
  const [counting, setCounting] = useState(null);   // รายการตั้งต้นของฟอร์มนับ
  const load = useCallback(() => getWarehouse({ view: 'stock' }).then((d) => { setData(d); setError(''); }).catch((err) => setError(err.message)), []);
  useEffect(() => { if (auth.user) load(); }, [auth.user, load]);
  const list = useMemo(() => {
    const w = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (data?.items || []).filter((i) => { const t = `${i.code} ${i.name} ${i.group}`.toLowerCase(); return w.every((x) => t.includes(x)); });
  }, [data, search]);

  if (!auth.user) return <LoginNeeded next="/warehouse-stock" />;
  if (!data) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  const uncounted = data.items.filter((i) => i.count === null).length;
  return (
    <div className="space-y-4 max-w-6xl mx-auto text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2"><Warehouse className="w-5 h-5 text-amber-400" />สต๊อกคลังกลาง</h1>
        <Btn kind="primary" write icon={ClipboardCheck} onClick={() => setCounting([])}>นับสต๊อก</Btn>
      </div>
      <p className="text-sm text-slate-400">คงเหลือ = ยอดนับล่าสุด + รับเข้าจากใบรับที่ยืนยันแล้ว − ของที่จัดส่งให้สาขา</p>
      <ErrorBox>{error}</ErrorBox>
      {data.items.length > 0 && data.lastOut < shiftYmd(todayYmd(), -7) && (
        <Warn>{data.lastOut ? `ข้อมูลจัดส่งล่าสุดในฐานคือ ${formatThaiDate(data.lastOut)}` : 'ยังไม่มีข้อมูลจัดส่งในฐาน'} ยอดจ่ายออกอาจไม่ครบ คงเหลือจึงอาจสูงกว่าจริง</Warn>
      )}
      {uncounted > 0 && <Warn>มี {uncounted} รายการที่ยังไม่เคยนับ ยอดของรายการนั้นเริ่มนับจากใบรับใบแรก จึงยังไม่รวมของที่มีอยู่ก่อนหน้า</Warn>}
      <div className="relative max-w-xl"><Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" /><input type="search" className={`${inputCls} pl-9`} placeholder="ค้นหารหัส ชื่อ หรือหมวด" aria-label="ค้นหาสต๊อก" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <Card className="divide-y divide-slate-800">
        {list.map((i) => (
          <button key={i.key} type="button" onClick={() => setCard(i)} className="w-full p-4 grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_110px_90px_90px_130px] gap-3 text-left text-sm hover:bg-slate-800/40">
            <span className="min-w-0"><span className="block text-slate-100 break-words">{i.name}</span><span className="text-xs text-slate-500">{i.code}{i.group && ` · ${i.group}`}</span></span>
            <Num label="นับล่าสุด">{i.count === null ? <span className="text-amber-300">ยังไม่เคยนับ</span> : <>{qtyText(i.count)}<span className="block text-xs text-slate-500">{formatThaiDate(i.countDate)}</span></>}</Num>
            <Num label="รับเข้า">{i.in ? <span className="text-emerald-300">+{qtyText(i.in)}</span> : '-'}</Num>
            <Num label="จ่ายออก">{i.out ? <span className="text-rose-300">−{qtyText(i.out)}</span> : '-'}</Num>
            <span className="text-right tabular-nums"><span className="block text-[11px] text-slate-500">คงเหลือ</span><b className={`text-base ${i.balance < 0 ? 'text-rose-300' : 'text-slate-100'}`}>{qtyText(i.balance)}</b> {i.unit}{i.count === null && <span className="block text-xs text-amber-300 sm:hidden">ยังไม่เคยนับ</span>}</span>
          </button>
        ))}
        {!list.length && <p className="p-10 text-center text-sm text-slate-500">{data.items.length ? 'ไม่พบสินค้าตามคำค้นนี้' : 'ยังไม่มีของในคลังกลาง กด "นับสต๊อก" เพื่อตั้งยอดเริ่มต้น หรือรอใบรับของที่ยืนยันแล้ว'}</p>}
      </Card>
      {card && <CardModal item={card} canCount={!readOnly} onClose={() => setCard(null)} onCount={() => { setCard(null); setCounting([card]); }} />}
      {counting && <CountModal start={counting} data={data} onClose={() => setCounting(null)} onSaved={(n) => { setCounting(null); toast.success(`บันทึกยอดนับ ${n} รายการแล้ว`); load(); }} />}
    </div>
  );
}

const Num = ({ label, children }) => <span className="hidden sm:block text-right tabular-nums"><span className="block text-[11px] text-slate-500">{label}</span>{children}</span>;
const Warn = ({ children }) => <p className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-sm flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>{children}</span></p>;

/* สต๊อกการ์ด — เข้า/ออกตั้งแต่นับล่าสุด */
function CardModal({ item, canCount, onClose, onCount }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { getWarehouse({ view: 'stockItem', code: item.code }).then(setData).catch((err) => setError(err.message)); }, [item.code]);
  return (
    <KitchenModal title={`${item.code} ${item.name}`} onClose={onClose} footer={canCount ? <div className="flex justify-end"><Btn icon={ClipboardCheck} onClick={onCount}>นับรายการนี้</Btn></div> : null}>
      <div className="space-y-5 text-sm">
        <p>คงเหลือ <b className="text-lg text-slate-100">{qtyText(item.balance)}</b> {item.unit}</p>
        <ErrorBox>{error}</ErrorBox>
        {!data ? !error && <Loading /> : (
          <>
            <div><h3 className="font-semibold text-slate-100 mb-2">เข้า–ออก{item.count === null ? '' : `หลังนับ ${formatThaiDate(item.countDate)}`}</h3>
              <div className="divide-y divide-slate-800">{data.moves.map((m, i) => (
                <div key={i} className="py-2 grid grid-cols-[90px_minmax(0,1fr)_auto] gap-3"><span className="text-slate-400">{formatThaiDate(m.date)}</span><span className="min-w-0 break-words">{m.kind === 'in' ? 'รับเข้า' : 'จัดส่ง'} {m.ref}<span className="block text-xs text-slate-500">{m.who}</span></span>
                  <b className={`tabular-nums ${m.kind === 'in' ? 'text-emerald-300' : 'text-rose-300'}`}>{m.kind === 'in' ? '+' : '−'}{qtyText(m.qty)}</b></div>
              ))}</div>{!data.moves.length && <p className="text-slate-500">ยังไม่มีรายการ</p>}</div>
            {data.counts.length > 0 && <div><h3 className="font-semibold text-slate-100 mb-2">ประวัติการนับ</h3>
              {data.counts.map((c, i) => <div key={i} className="flex justify-between gap-3 py-1"><span>{formatThaiDate(c.date)} <span className="text-xs text-slate-500">{[c.by, c.note].filter(Boolean).join(' · ')}</span></span><b className="tabular-nums">{qtyText(c.qty)}</b></div>)}</div>}
          </>
        )}
      </div>
    </KitchenModal>
  );
}

/* นับสต๊อก — ใส่ได้หลายรายการต่อครั้ง ยอดที่นับเป็นตัวตั้งใหม่ของคงเหลือ */
function CountModal({ start, data, onClose, onSaved }) {
  const [date, setDate] = useState(todayYmd);
  const [note, setNote] = useState('');
  const [rows, setRows] = useState(() => start.map((i) => ({ ...i, qty: '' })));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const known = useMemo(() => new Map([...data.registry, ...data.items].map((i) => [i.key, i])), [data]);
  const picks = useMemo(() => [...known.values()].map((i) => ({ item_key: i.key, item_code: i.code, item_name: i.name, unit: i.unit })), [known]);
  const add = (key) => { if (!rows.some((r) => r.key === key)) setRows([...rows, { ...known.get(key), qty: '' }]); };
  const save = async () => {
    setBusy(true); setError('');
    try {
      const res = await postWarehouse('saveStockCount', { date, note, items: rows.map(({ code, name, unit, qty }) => ({ code, name, unit, qty })) });
      onSaved(res.saved);
    } catch (err) { setError(err.message); setBusy(false); }
  };
  // กดพื้นหลัง/Esc แล้วที่กรอกไว้หายทั้งชุด — ถามก่อน
  const close = () => { if (!rows.some((r) => r.qty !== '') || window.confirm('ทิ้งยอดที่กรอกไว้?')) onClose(); };
  return (
    <KitchenModal title="นับสต๊อกคลังกลาง" onClose={close}
      footer={<div className="space-y-3"><ErrorBox>{error}</ErrorBox><div className="flex justify-end gap-2"><Btn onClick={close}>ยกเลิก</Btn><Btn kind="primary" write busy={busy} disabled={!rows.length} onClick={save}>บันทึกยอดนับ</Btn></div></div>}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="ยอด ณ สิ้นวันที่"><input type="date" max={todayYmd()} className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="หมายเหตุ"><input className={inputCls} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
        <p className="text-xs text-slate-400">ของที่รับเข้าและจัดส่งในวันนั้นถือว่ารวมอยู่ในยอดที่นับแล้ว ถ้านับตอนเช้าก่อนรับของ ให้เลือกเป็นเมื่อวาน</p>
        <div className="divide-y divide-slate-800">
          {rows.map((r) => (
            <div key={r.key} className="py-2.5 grid grid-cols-[minmax(0,1fr)_130px_28px] gap-3 items-center text-sm">
              <div className="min-w-0"><div className="text-slate-100 break-words">{r.name}</div><div className="text-xs text-slate-500">{r.code}{r.balance !== undefined && ` · ระบบมี ${qtyText(r.balance)} ${r.unit}`}</div></div>
              <label className="flex items-center gap-2 text-xs text-slate-400"><input type="number" min="0" step="any" inputMode="decimal" className={`${inputCls} text-right`} aria-label={`นับได้ ${r.name}`} value={r.qty} onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, qty: e.target.value } : x)))} />{r.unit}</label>
              <button type="button" aria-label={`ลบ ${r.name}`} className="p-1 text-slate-500 hover:text-rose-300" onClick={() => setRows(rows.filter((x) => x.key !== r.key))}><X className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
        <ItemPicker items={picks} excludeKeys={new Set(rows.map((r) => r.key))} onSelect={(i) => add(i.item_key)} placeholder="พิมพ์รหัสหรือชื่อที่นับ" />
        {data.items.length > 0 && <Btn onClick={() => setRows([...rows, ...data.items.filter((i) => !rows.some((r) => r.key === i.key)).map((i) => ({ ...i, qty: '' }))])}>เพิ่มทุกรายการในคลัง ({data.items.length})</Btn>}
      </div>
    </KitchenModal>
  );
}
