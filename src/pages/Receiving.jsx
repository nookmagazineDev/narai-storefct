import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PackageCheck, Plus, Search } from 'lucide-react';
import LoginNeeded from '../components/receiving/LoginNeeded';
import PoSteps from '../components/receiving/PoSteps';
import PoView from '../components/receiving/PoView';
import ReceiptView from '../components/receiving/ReceiptView';
import ReceiveForm, { newDirect, newFromPo } from '../components/receiving/ReceiveForm';
import { Btn, Card, ErrorBox, Loading, Pill, Tabs, inputCls } from '../components/receiving/ui';
import { useReadOnly } from '../components/auth/PageGate';
import { useAuth } from '../contexts/AuthContext';
import { BRANCH_MAP } from '../services/requisitionService';
import { formatThaiDate, shiftYmd, todayYmd } from '../services/kitchenService';
import { getPurchase, hasLeft, leftQty, money, qtyText } from '../services/purchaseService';

// ใบรับที่กรอกค้างไว้ — นับของไปครึ่งทางแล้วเผลอเปลี่ยนหน้า/รีเฟรช กลับมากรอกต่อได้
const DRAFT_KEY = 'poReceiveDraft';
const readDraft = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY)); } catch { return null; } };
const keepDraft = (g) => { try { if (g) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(g)); else sessionStorage.removeItem(DRAFT_KEY); } catch { /* เก็บไม่ได้ก็แค่กรอกต่อไม่ได้ */ } };

/**
 * รับของจากผู้ขาย — ตามใบ PO ที่ออฟฟิศเปิดแล้ว หรือไม่มีใบ PO ก็ได้
 * ใบ PO เปิด/แก้ที่เว็บออฟฟิศ (naraipizzeria) ที่นี่แก้ได้แค่ช่องยอดของสโตร์
 */
export default function Receiving() {
  const auth = useAuth();
  const readOnly = useReadOnly();
  const [tab, setTab] = useState('open');
  const [page, setPage] = useState({ name: 'list' });       // list | form | po (id) | receipt (id)
  const [base, setBase] = useState(null);
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [draft, setDraftState] = useState(readDraft);
  const setDraft = (g) => { setDraftState(g); keepDraft(g); };

  const loadOrders = useCallback(() => getPurchase({ view: 'open' }).then((d) => { setOrders(d.orders); setError(''); }).catch((err) => setError(err.message)), []);
  useEffect(() => {
    if (!auth.user) return;
    getPurchase({ view: 'base' }).then(setBase).catch((err) => setError(err.message));
    loadOrders();
  }, [auth.user, loadOrders]);

  if (!auth.user) return <LoginNeeded next="/receiving" />;
  if (!base || !orders) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;

  const list = () => setPage({ name: 'list' });
  const start = (g) => {
    if (draft && !window.confirm('มีใบรับที่กรอกค้างไว้ยังไม่ได้บันทึก ทิ้งใบนั้นแล้วเริ่มใหม่?')) return;
    setDraft(g); setPage({ name: 'form' });
  };
  const openPo = (id) => setPage({ name: 'po', id });
  const openReceipt = (id) => setPage({ name: 'receipt', id });
  const branches = Object.keys(BRANCH_MAP).filter((k) => k !== 'all').map((k) => k.toUpperCase());

  return (
    <div className="space-y-5 max-w-7xl mx-auto text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2"><PackageCheck className="w-5 h-5 text-amber-400" />รับของจากผู้ขาย</h1>
        {page.name === 'list' && <Btn kind="primary" write icon={Plus} onClick={() => start(newDirect())}>รับของไม่มีใบ PO</Btn>}
      </div>
      {page.name === 'form' && draft ? (
        <ReceiveForm g={draft} setG={setDraft} base={base} openOrders={orders} branches={branches} onClose={list}
          onReceivePo={(po) => { if (!draft.lines.length || window.confirm(`รายการที่กรอกไว้จะถูกแทนด้วยของในใบ ${po.no}`)) setDraft(newFromPo(po)); }}
          onSaved={(id) => { setDraft(null); openReceipt(id); loadOrders(); }} />
      ) : page.name === 'po' ? (
        <PoView key={page.id} id={page.id} onBack={list} onReceive={(po) => start(newFromPo(po))} onReceipt={openReceipt} onChanged={loadOrders} />
      ) : page.name === 'receipt' ? (
        <ReceiptView key={page.id} id={page.id} setting={base.setting} onBack={list} onPo={openPo} onChanged={loadOrders} />
      ) : (
        <>
          <ErrorBox>{error}</ErrorBox>
          {draft && !readOnly && (
            <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-sm text-amber-100"><span className="flex-1 min-w-[200px]">มีใบรับที่กรอกค้างไว้ {[draft.poNo || 'ไม่มีใบ PO', draft.vendorName || draft.source, `${draft.lines.length} รายการ`].filter(Boolean).join(' · ')}</span>
              <Btn kind="primary" onClick={() => setPage({ name: 'form' })}>กรอกต่อ</Btn><Btn onClick={() => { if (window.confirm('ทิ้งที่กรอกค้างไว้?')) setDraft(null); }}>ทิ้ง</Btn></div>
          )}
          <Tabs value={tab} onChange={setTab} items={[['open', `ใบ PO ที่รอรับ (${orders.length})`], ['receipts', 'ใบรับของ']]} />
          {tab === 'open' ? <OpenList orders={orders} onOpen={openPo} onReceive={(po) => start(newFromPo(po))} /> : <ReceiptList onOpen={openReceipt} />}
        </>
      )}
    </div>
  );
}

const wordsOf = (s) => s.trim().toLowerCase().split(/\s+/).filter(Boolean);
const SearchBox = ({ value, onChange, placeholder }) => (
  <div className="relative flex-1 min-w-[220px]"><Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" /><input type="search" className={`${inputCls} pl-9`} placeholder={placeholder} aria-label="ค้นหา" value={value} onChange={(e) => onChange(e.target.value)} /></div>
);

function OpenList({ orders, onOpen, onReceive }) {
  const [search, setSearch] = useState('');
  const today = todayYmd();
  const list = useMemo(() => {
    const w = wordsOf(search);
    return orders.filter((p) => { const t = [p.no, p.vendor.name, p.shipTo, ...p.lines.map((l) => `${l.code} ${l.name}`)].join(' ').toLowerCase(); return w.every((x) => t.includes(x)); })
      .sort((a, b) => a.due.localeCompare(b.due));
  }, [orders, search]);
  return (
    <div className="space-y-3">
      <SearchBox value={search} onChange={setSearch} placeholder="ค้นหาเลขใบ PO บริษัท หรือสินค้าที่มาส่ง" />
      {list.map((p) => (
        <Card key={p.id} className="p-4 grid gap-3 sm:grid-cols-[110px_minmax(0,1fr)_auto] items-start text-sm">
          <div><div className="text-xs text-slate-500">กำหนดส่ง</div><b className={p.due < today ? 'text-rose-300' : 'text-slate-100'}>{formatThaiDate(p.due)}</b>
            {p.due < today ? <div className="text-xs text-rose-300">เลยกำหนด</div> : p.due === today && <div className="text-xs text-emerald-300">วันนี้</div>}</div>
          <div className="min-w-0 space-y-1"><div className="text-slate-100 break-words">{p.vendor.name}</div>
            <button type="button" onClick={() => onOpen(p.id)} className="text-sky-300 hover:underline">{p.no}</button> <Pill status={p.status} /> <span className="text-xs text-slate-500">ส่งที่ {p.shipTo}</span>
            <ul className="text-xs text-slate-400 space-y-0.5 pt-1">{p.lines.filter((l) => leftQty(l) > 0).map((l) => <li key={l.key} className="break-words">{l.name} <b className="text-slate-300 whitespace-nowrap">{qtyText(leftQty(l))} {l.unit}</b></li>)}</ul>
          </div>
          {hasLeft(p) && <Btn kind="primary" write onClick={() => onReceive(p)}>รับของ</Btn>}
          <div className="sm:col-span-3 border-t border-slate-800 pt-3"><PoSteps po={p} /></div>
        </Card>
      ))}
      {!list.length && <Card className="p-10 text-center text-sm text-slate-500">{orders.length ? 'ไม่พบใบ PO ตามคำค้นนี้ ถ้าของมาโดยไม่มีใบ ให้กด "รับของไม่มีใบ PO"' : 'ไม่มีใบ PO ที่รอจัดส่ง'}</Card>}
    </div>
  );
}

function ReceiptList({ onOpen }) {
  const [range, setRange] = useState(() => ({ from: shiftYmd(todayYmd(), -30), to: todayYmd() }));
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    if (!range.from || !range.to) return undefined;
    let live = true;
    setError('');
    getPurchase({ view: 'receipts', ...range }).then((d) => { if (live) setRows(d.receipts); }).catch((err) => { if (live) { setError(err.message); setRows([]); } });
    return () => { live = false; };
  }, [range]);
  const list = useMemo(() => {
    const w = wordsOf(search);
    return (rows || []).filter((g) => { const t = [g.no, g.poNo, g.inv, g.vendorName, ...g.lines.map((l) => `${l.code} ${l.name}`)].join(' ').toLowerCase(); return w.every((x) => t.includes(x)); });
  }, [rows, search]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2"><SearchBox value={search} onChange={setSearch} placeholder="ค้นหาเลขใบรับ ใบ PO ใบส่งของ บริษัท หรือสินค้า" />
        <div className="flex items-center gap-1.5 text-sm text-slate-400"><input type="date" aria-label="รับตั้งแต่วันที่" className={`${inputCls} !w-36`} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />ถึง<input type="date" aria-label="รับถึงวันที่" className={`${inputCls} !w-36`} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div></div>
      <ErrorBox>{error}</ErrorBox>
      {!rows ? <Loading /> : (
        <Card className="divide-y divide-slate-800">
          {list.map((g) => (
            <button key={g.id} type="button" onClick={() => onOpen(g.id)} className="w-full p-4 grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-left text-sm hover:bg-slate-800/40">
              <span className="min-w-0"><b className="text-sky-300">{g.no}</b> <span className="text-xs text-slate-500">{formatThaiDate(g.date)}</span><span className="block break-words">{g.vendorName}</span><span className="block text-xs text-slate-500">{g.poNo || 'ไม่มีใบ PO'}{g.inv && ` · ใบส่งของ ${g.inv}`} · {g.lines.length} รายการ · {g.dest}</span></span>
              <span className="text-right"><b className="block tabular-nums text-slate-100">{money(g.total)}</b><Pill status={g.status} /></span>
            </button>
          ))}
          {!list.length && <p className="p-10 text-center text-sm text-slate-500">ไม่มีใบรับของตามเงื่อนไขนี้</p>}
        </Card>
      )}
    </div>
  );
}
