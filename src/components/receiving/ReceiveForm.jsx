import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, X } from 'lucide-react';
import ItemPicker from '../kitchen/ItemPicker';
import { formatThaiDate, todayYmd } from '../../services/kitchenService';
import {
  DIRECT_REASONS, QTY_REASONS, VAT_LABEL, calcTotal, hasLeft, leftQty, lineAmount, money, newReqId, placeNote, postPurchase, priceText, qtyText, toNum,
} from '../../services/purchaseService';
import { Btn, Card, ErrorBox, Field, inputCls } from './ui';

const blank = { reqId: '', kind: 'direct', poId: null, poVer: null, poNo: '', vendorId: '', vendorName: '', source: '', dest: '', inv: '', invTotal: '', vat: 'none', why: '', note: '', lines: [] };
export const newDirect = (places) => ({ ...blank, reqId: newReqId(), date: todayYmd(), dest: (places.find((p) => p.isDefault) || places[0])?.name || '' });
/** เริ่มจากของที่ค้างในใบ PO — ตั้งต้นว่ามาครบ แก้เฉพาะตัวที่ไม่ตรง */
export const newFromPo = (po) => ({
  ...blank, reqId: newReqId(), date: todayYmd(), kind: 'po', poId: po.id, poVer: po.ver, poNo: po.no, vendorId: po.vendorId, vendorName: po.vendor.name, dest: po.shipTo, vat: po.vat,
  lines: po.lines.filter((l) => leftQty(l) > 0).map((l) => ({
    key: l.key, code: l.code, name: l.name, stockUnit: l.stockUnit, unit: l.unit, conv: l.conv, inPo: true, ord: l.qty, storeQty: l.storeQty,
    rem: leftQty(l), poPrice: l.price, qty: leftQty(l), price: l.price, why: '',
  })),
});

/* ฟอร์มรับของ — g อยู่ที่หน้าแม่ (เก็บสำรองไว้ในเบราว์เซอร์ กันหายตอนเผลอเปลี่ยนหน้า) */
export default function ReceiveForm({ g, setG, base, openOrders, places, onClose, onSaved, onReceivePo }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState(null);
  const po = g.kind === 'po';
  const set = (patch) => setG({ ...g, ...patch });
  const setLine = (key, patch) => set({ lines: g.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) });
  const vendorId = Number(g.vendorId) || null;
  const mine = useMemo(() => base.sources.filter((s) => s.vendorId === vendorId), [base.sources, vendorId]);
  const itemMap = useMemo(() => new Map(base.items.map((i) => [i.key, i])), [base.items]);
  const pickItems = useMemo(() => base.items.map((i) => ({ item_key: i.key, item_code: i.code, item_name: i.name, unit: i.unit })), [base.items]);
  const vendorPicks = useMemo(() => base.vendors.filter((v) => v.active).map((v) => ({ item_key: v.id, item_code: '', item_name: v.name })), [base.vendors]);
  const dests = [...new Set([...places.map((p) => p.name), g.dest])].filter(Boolean);
  // ที่ที่ไม่อยู่ในรายการแล้ว (ถูกลบ/เปลี่ยนชื่อหลังเปิดใบ) ให้ฝั่งออฟฟิศตัดสินตอนบันทึก
  const place = places.find((p) => p.name === g.dest);
  const destNote = place ? placeNote(place, g.dest) : '';
  const sameVendor = !po && vendorId ? openOrders.filter((o) => o.vendorId === vendorId && hasLeft(o)) : [];

  const add = (key) => {
    const i = itemMap.get(key);
    if (!i || g.lines.some((l) => l.key === key)) return;
    const s = mine.find((x) => x.key === key);
    set({ lines: [...g.lines, { key, code: i.code, name: i.name, stockUnit: i.unit, unit: s?.unit || i.unit, conv: s?.conv ?? 1, fixed: Boolean(s), refPrice: s?.price, inPo: false, qty: '', price: s?.price ?? '', why: '' }] });
  };
  const pickVendor = (id) => {
    const v = base.vendors.find((x) => x.id === Number(id));
    const src = base.sources.filter((s) => s.vendorId === v?.id);
    set({
      vendorId: v?.id || '', vat: v?.vat || 'none',
      lines: g.lines.map((l) => { const s = src.find((x) => x.key === l.key); return s ? { ...l, unit: s.unit, conv: s.conv, price: s.price, refPrice: s.price, fixed: true } : { ...l, fixed: false, refPrice: undefined }; }),
    });
  };

  const on = g.lines.filter((l) => toNum(l.qty) > 0);
  const sum = calcTotal({ lines: on, vat: g.vat });
  const diff = toNum(g.invTotal) - sum.total;
  const save = async (dupOk = false) => {
    const missing = on.find((l) => l.inPo && toNum(l.qty) !== l.rem && !l.why);
    if (missing) { setError(`เลือกเหตุผลที่ ${missing.name} จำนวนไม่ตรงกับที่ค้างรับ`); return; }
    setBusy(true); setError('');
    try {
      const res = await postPurchase('saveReceipt', {
        reqId: g.reqId, kind: g.kind, poId: g.poId, poVer: g.poVer, vendorId, source: g.source, date: g.date, dest: g.dest, inv: g.inv, invTotal: g.invTotal, why: g.why, note: g.note, dupOk,
        lines: g.lines.map(({ code, name, stockUnit, unit, conv, qty, price, why }) => ({ code, name, stockUnit, unit, conv, qty, price, why })),
      });
      if (res.dup) { setDup(res.dup); setBusy(false); return; }
      toast.success(`บันทึกรับของ ${res.no} แล้ว`);
      onSaved(res.id);
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3"><Btn icon={ArrowLeft} onClick={onClose}>กลับ</Btn><h2 className="text-lg font-semibold text-slate-100">{po ? `รับของตาม ${g.poNo}` : 'รับของไม่มีใบ PO'}</h2></div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px] items-start">
        <div className="space-y-4 min-w-0">
          <Card className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {po ? <div className="sm:col-span-2"><div className="text-xs text-slate-500">รับจาก</div><div className="text-slate-100">{g.vendorName}</div></div> : (
              <>
                <div className="space-y-1"><div className="text-xs text-slate-400">รับจากบริษัท</div>
                  {vendorId ? <div className="flex items-center gap-2"><span className="flex-1 min-w-0 break-words text-slate-100">{base.vendors.find((v) => v.id === vendorId)?.name}</span><Btn onClick={() => pickVendor('')}>เปลี่ยน</Btn></div>
                    : <ItemPicker items={vendorPicks} onSelect={(v) => pickVendor(v.item_key)} placeholder="พิมพ์ชื่อบริษัท" emptyText="ไม่มีในรายชื่อ ใส่ชื่อร้านในช่องถัดไป:" />}</div>
                {vendorId ? <span className="hidden sm:block" /> : <Field label="ไม่มีในรายชื่อ / ซื้อสด ใส่ชื่อร้าน"><input className={inputCls} maxLength={200} value={g.source} onChange={(e) => set({ source: e.target.value })} /></Field>}
                {sameVendor.length > 0 && (
                  <div className="sm:col-span-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-sm space-y-2"><p>บริษัทนี้มีใบ PO ที่ยังไม่ครบ ถ้าเป็นของชุดเดียวกันให้รับตามใบ</p>
                    <div className="flex flex-wrap gap-2">{sameVendor.map((o) => <Btn key={o.id} onClick={() => onReceivePo(o)}>รับตาม {o.no}</Btn>)}</div></div>
                )}
                <Field label="ทำไมไม่มีใบ PO" wide><select className={inputCls} value={g.why} onChange={(e) => set({ why: e.target.value })}><option value="">เลือกเหตุผล</option>{DIRECT_REASONS.map((w) => <option key={w}>{w}</option>)}</select></Field>
              </>
            )}
            <Field label="วันที่รับ"><input type="date" max={todayYmd()} className={inputCls} value={g.date} onChange={(e) => set({ date: e.target.value })} /></Field>
            <Field label="ของเข้าที่"><select className={inputCls} value={g.dest} onChange={(e) => set({ dest: e.target.value })}>{dests.map((d) => <option key={d}>{d}</option>)}</select></Field>
            <Field label="เลขที่ใบส่งของ / ใบกำกับ"><input className={inputCls} maxLength={50} value={g.inv} onChange={(e) => { set({ inv: e.target.value }); setDup(null); }} /></Field>
            <Field label="ยอดตามใบกำกับ (บาท) ถ้ามี"><input type="number" min="0" step="any" inputMode="decimal" className={inputCls} value={g.invTotal} onChange={(e) => set({ invTotal: e.target.value })} /></Field>
          </Card>

          <Card className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-slate-100">{po ? 'นับของที่มาส่ง' : 'ของที่รับ'}</h3>
              {po && <div className="flex gap-2"><Btn onClick={() => set({ lines: g.lines.map((l) => (l.inPo ? { ...l, qty: l.rem, why: '' } : l)) })}>ครบตามใบ</Btn><Btn onClick={() => set({ lines: g.lines.map((l) => ({ ...l, qty: '' })) })}>ล้างไว้นับเอง</Btn></div>}
            </div>
            <div className="divide-y divide-slate-800">
              {g.lines.map((l) => <Line key={l.key} l={l} po={po} onChange={(p) => setLine(l.key, p)} onRemove={l.inPo ? null : () => set({ lines: g.lines.filter((x) => x.key !== l.key) })} />)}
              {!g.lines.length && <p className="py-6 text-center text-sm text-slate-500">ยังไม่มีรายการ เพิ่มจากช่องด้านล่าง</p>}
            </div>
            {!po && mine.length > 0 && (
              <div className="space-y-2"><p className="text-xs text-slate-400">สินค้าของบริษัทนี้ กดเพื่อเพิ่ม</p>
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">{mine.filter((s) => itemMap.has(s.key)).map((s) => (
                  <button key={s.key} type="button" disabled={g.lines.some((l) => l.key === s.key)} onClick={() => add(s.key)} className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 text-left hover:border-amber-500 disabled:opacity-40">{itemMap.get(s.key).name}</button>
                ))}</div></div>
            )}
            <ItemPicker items={pickItems} excludeKeys={new Set(g.lines.map((l) => l.key))} onSelect={(i) => add(i.item_key)} placeholder={po ? 'มีของที่ไม่อยู่ในใบ PO มาด้วย พิมพ์รหัสหรือชื่อ' : 'พิมพ์รหัสหรือชื่อวัตถุดิบที่รับ'} />
          </Card>
          <Card className="p-4 sm:p-5"><Field label="หมายเหตุ"><textarea rows={2} maxLength={500} className={inputCls} value={g.note} onChange={(e) => set({ note: e.target.value })} /></Field></Card>
        </div>

        <Card className="p-4 sm:p-5 space-y-3 xl:sticky xl:top-0 text-sm">
          <h3 className="font-semibold text-slate-100">รับเข้า {g.dest}</h3>
          {destNote && <p className="text-xs text-slate-400">{destNote}</p>}
          {on.map((l) => <div key={l.key} className="flex justify-between gap-3"><span className="min-w-0 break-words text-slate-300">{l.name}</span><b className="text-emerald-300 whitespace-nowrap tabular-nums">{qtyText(toNum(l.qty) * toNum(l.conv))} {l.stockUnit}</b></div>)}
          {!on.length && <p className="text-slate-500">ยังไม่ได้ใส่จำนวน</p>}
          <div className="border-t border-slate-800 pt-3 space-y-1">
            {sum.vat > 0 && <div className="flex justify-between text-slate-400"><span>{VAT_LABEL[g.vat]}</span><span className="tabular-nums">{money(sum.vat)}</span></div>}
            <div className="flex justify-between font-semibold text-slate-100"><span>มูลค่าที่รับ</span><span className="tabular-nums">{money(sum.total)}</span></div>
            {toNum(g.invTotal) > 0 && Math.abs(diff) >= 1 && <p className="text-amber-300">ใบกำกับ{diff > 0 ? 'มากกว่า' : 'น้อยกว่า'}ของที่รับ {money(Math.abs(diff))} บาท</p>}
          </div>
          {dup && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 space-y-2"><p>ใบส่งของเลขนี้เคยรับแล้วใน {dup.no} วันที่ {formatThaiDate(dup.date)} ตรวจก่อนว่าไม่ได้รับซ้ำ</p>
              <Btn write busy={busy} onClick={() => save(true)}>ไม่ซ้ำ บันทึกเลย</Btn></div>
          )}
          <ErrorBox>{error}</ErrorBox>
          <Btn kind="primary" write busy={busy} disabled={!on.length} className="w-full" onClick={() => save(false)}>บันทึกรับของ</Btn>
        </Card>
      </div>
    </div>
  );
}

function Line({ l, po, onChange, onRemove }) {
  const qty = toNum(l.qty);
  const d = l.inPo ? Math.round((qty - l.rem) * 1e4) / 1e4 : 0;
  const ref = l.inPo ? l.poPrice : l.refPrice;
  const num = `${inputCls} text-right tabular-nums`;
  return (
    <div className="py-3 space-y-2">
      <div className="flex items-start gap-2 text-sm"><div className="flex-1 min-w-0"><div className="text-slate-100 break-words">{l.name}</div>
        <div className="text-xs text-slate-500">{l.code}
          {l.inPo && <> · สั่ง {qtyText(l.ord)}{l.storeQty !== null && l.storeQty !== l.ord && <span className="text-sky-300"> สโตร์แก้ {qtyText(l.storeQty)}</span>} · ค้างรับ {qtyText(l.rem)} {l.unit}</>}
          {po && !l.inPo && <span className="text-amber-300"> · ไม่มีในใบ PO</span>}
          {(l.inPo || l.fixed) && toNum(l.conv) !== 1 && ` · 1 ${l.unit} = ${qtyText(l.conv)} ${l.stockUnit}`}</div></div>
        {onRemove && <button type="button" onClick={onRemove} aria-label={`ลบ ${l.name}`} className="p-1 text-slate-500 hover:text-rose-300"><X className="w-4 h-4" /></button>}</div>
      {!l.inPo && !l.fixed && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400"><span>รับเป็น</span><input className={`${inputCls} !w-24 !py-1`} maxLength={50} aria-label={`หน่วยของ ${l.name}`} value={l.unit} onChange={(e) => onChange({ unit: e.target.value })} />
          <span>1 {l.unit || 'หน่วย'} =</span><input type="number" min="0" step="any" className={`${inputCls} !w-20 !py-1 text-right`} aria-label={`1 หน่วยเท่ากับกี่${l.stockUnit}`} value={l.conv} onChange={(e) => onChange({ conv: e.target.value })} /><span>{l.stockUnit}</span></div>
      )}
      <div className="grid grid-cols-3 gap-2 max-w-md">
        <label className="text-[11px] text-slate-500">รับจริง ({l.unit})<input type="number" min="0" step="any" inputMode="decimal" className={num} aria-label={`รับจริง ${l.name}`} value={l.qty} onChange={(e) => onChange({ qty: e.target.value })} /></label>
        <label className="text-[11px] text-slate-500">ราคา/{l.unit}<input type="number" min="0" step="any" inputMode="decimal" className={num} aria-label={`ราคา ${l.name}`} value={l.price} onChange={(e) => onChange({ price: e.target.value })} /></label>
        <div className="text-[11px] text-slate-500 text-right">รวม<div className="py-2 text-sm text-slate-200 tabular-nums">{money(lineAmount({ ...l, disc: 0 }))}</div></div>
      </div>
      {l.inPo && d !== 0 && (qty > 0 ? (
        <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-amber-300">{d < 0 ? 'ขาด' : 'เกิน'} {qtyText(Math.abs(d))} {l.unit}</span>
          <select className={`${inputCls} !w-auto max-w-full !py-1.5`} aria-label={`เหตุผลที่จำนวนไม่ตรง ${l.name}`} value={l.why} onChange={(e) => onChange({ why: e.target.value })}><option value="">เลือกเหตุผล</option>{QTY_REASONS.map((w) => <option key={w}>{w}</option>)}</select></div>
      ) : <p className="text-xs text-slate-500">ยังไม่มา รอรับรอบหน้า</p>)}
      {toNum(l.price) > 0 && ref > 0 && toNum(l.price) !== ref && <p className="text-xs text-amber-300">{l.inPo ? 'ราคาในใบ PO' : 'ราคาที่ตั้งไว้'} {priceText(ref)}</p>}
    </div>
  );
}
