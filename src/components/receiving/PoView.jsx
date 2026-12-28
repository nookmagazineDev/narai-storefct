import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, PackageCheck, Pencil } from 'lucide-react';
import KitchenModal from '../kitchen/KitchenModal';
import { formatThaiDate } from '../../services/kitchenService';
import { getPurchase, hasAsk, hasLeft, money, needQty, postPurchase, priceText, qtyText } from '../../services/purchaseService';
import { Btn, Card, ErrorBox, Field, Loading, Pill, Timeline, inputCls } from './ui';

/* ใบ PO ที่ออฟฟิศอนุมัติแล้ว — สโตร์ดูได้ และแก้ยอดได้ในช่องของสโตร์ (ยอดที่ออฟฟิศสั่งไม่ถูกทับ) */
export default function PoView({ id, onBack, onReceive, onReceipt, onChanged }) {
  const [data, setData] = useState(null);      // { po, log, receipts }
  const [error, setError] = useState('');
  const [adjust, setAdjust] = useState(false);
  const load = useCallback(() => getPurchase({ view: 'po', id }).then((d) => { setData(d); setError(''); }).catch((err) => setError(err.message)), [id]);
  useEffect(() => { load(); }, [load]);
  if (!data) return <div className="space-y-4"><Btn icon={ArrowLeft} onClick={onBack}>กลับ</Btn>{error ? <ErrorBox>{error}</ErrorBox> : <Loading />}</div>;

  const { po, log, receipts } = data;
  const open = ['approved', 'partial'].includes(po.status);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3"><Btn icon={ArrowLeft} onClick={onBack}>กลับ</Btn><h2 className="text-lg font-semibold text-slate-100">{po.no}</h2><Pill status={po.status} closed={po.closed} /></div>
      {open && (
        <div className="flex flex-wrap gap-2">
          {hasLeft(po) && <Btn kind="primary" write icon={PackageCheck} onClick={() => onReceive(po)}>รับของ</Btn>}
          <Btn write icon={Pencil} onClick={() => setAdjust(true)}>แก้ยอดในใบ</Btn>
        </div>
      )}
      <ErrorBox>{error}</ErrorBox>
      {open && hasAsk(po) && <p className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-sm">มียอดที่ขอเพิ่มรอออฟฟิศอนุมัติ ระหว่างนี้รับของได้ตามยอดเดิม</p>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px] items-start">
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="col-span-2"><div className="text-xs text-slate-500">ผู้ขาย</div><div className="text-slate-100 break-words">{po.vendor.name}</div><div className="text-xs text-slate-400">{[po.vendor.contact, po.vendor.phone].filter(Boolean).join(' ')}</div></div>
            <div><div className="text-xs text-slate-500">กำหนดส่ง</div>{formatThaiDate(po.due)}</div>
            <div><div className="text-xs text-slate-500">ส่งที่</div>{po.shipTo}</div>
          </div>
          <div className="divide-y divide-slate-800 border-t border-slate-800">
            {po.lines.map((l) => (
              <div key={l.key} className="py-3 grid grid-cols-3 sm:grid-cols-[minmax(0,1fr)_repeat(4,88px)] gap-x-3 gap-y-1 text-sm">
                <div className="col-span-3 sm:col-span-1 min-w-0"><div className="text-slate-100 break-words">{l.name}</div><div className="text-xs text-slate-500">{l.code}{l.conv !== 1 && ` · 1 ${l.unit} = ${qtyText(l.conv)} ${l.stockUnit}`}</div></div>
                <Cell label="ออฟฟิศสั่ง">{qtyText(l.qty)} {l.unit}</Cell>
                <Cell label="สโตร์แก้" className="text-sky-300">
                  {l.storeQty !== null && l.storeQty !== l.qty ? qtyText(l.storeQty) : l.askQty === null && '-'}
                  {l.askQty !== null && <div className="text-xs text-amber-300">ขอ {qtyText(l.askQty)}</div>}
                </Cell>
                <Cell label="รับแล้ว" className={l.got >= needQty(l) ? 'text-emerald-300' : 'text-slate-200'}>{qtyText(l.got)}</Cell>
                <Cell label={`ราคา/${l.unit}`} className="hidden sm:block">{priceText(l.price)}</Cell>
              </div>
            ))}
          </div>
          <div className="flex justify-between text-sm border-t border-slate-800 pt-3"><span className="text-slate-400">ยอดสุทธิตามที่ออฟฟิศสั่ง</span><b className="text-slate-100 tabular-nums">{money(po.total)}</b></div>
          {po.note && <p className="text-sm text-slate-400">หมายเหตุถึงผู้ขาย: {po.note}</p>}
        </Card>
        <div className="space-y-4">
          {receipts.length > 0 && (
            <Card className="p-4 space-y-2"><h3 className="font-semibold text-slate-100 text-sm">ใบรับของ</h3>
              {receipts.map((g) => <button key={g.id} type="button" onClick={() => onReceipt(g.id)} className="flex w-full justify-between gap-2 text-sm text-sky-300 hover:underline"><span>{g.no} · {formatThaiDate(g.date)}</span><Pill status={g.status} /></button>)}
            </Card>
          )}
          <Card className="p-4 space-y-3"><h3 className="font-semibold text-slate-100 text-sm">ประวัติของใบนี้</h3><Timeline log={log} /></Card>
        </div>
      </div>
      {adjust && <AdjustModal po={po} onClose={() => setAdjust(false)} onSaved={(asked) => { setAdjust(false); toast.success(asked ? 'ส่งขอเพิ่มยอดให้ออฟฟิศแล้ว' : 'บันทึกยอดสโตร์แล้ว'); load(); onChanged(); }} />}
    </div>
  );
}

const Cell = ({ label, className = '', children }) => <div className={`text-right tabular-nums ${className}`}><div className="text-[11px] text-slate-500">{label}</div>{children}</div>;

function AdjustModal({ po, onClose, onSaved }) {
  const [qty, setQty] = useState(() => Object.fromEntries(po.lines.map((l) => [l.seq, String(l.askQty ?? (l.storeQty !== null && l.storeQty !== l.qty ? l.storeQty : ''))])));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setError('');
    try {
      // เว้นว่าง = กลับไปใช้ยอดของออฟฟิศ
      const res = await postPurchase('setPoStoreQty', { id: po.id, ver: po.ver, note, lines: po.lines.map((l) => ({ seq: l.seq, qty: qty[l.seq] === '' ? l.qty : qty[l.seq] })) });
      onSaved(res.asked);
    } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <KitchenModal title={`แก้ยอดใน ${po.no}`} onClose={onClose}
      footer={<div className="space-y-3"><ErrorBox>{error}</ErrorBox><div className="flex justify-end gap-2"><Btn onClick={onClose}>ปิด</Btn><Btn kind="primary" busy={busy} onClick={save}>บันทึกยอดสโตร์</Btn></div></div>}>
      <div className="space-y-4">
        <p className="text-sm text-slate-400">ลดยอดมีผลทันที ถ้าเพิ่มเกินที่ออฟฟิศสั่งต้องรอออฟฟิศอนุมัติ เว้นว่างคือใช้ยอดของออฟฟิศ ใส่ 0 คือไม่รับรายการนั้น</p>
        <div className="divide-y divide-slate-800">
          {po.lines.map((l) => (
            <div key={l.seq} className="grid grid-cols-[minmax(0,1fr)_70px_90px] gap-3 items-end py-2.5 text-sm">
              <div className="min-w-0"><div className="text-slate-100 break-words">{l.name}</div><div className="text-xs text-slate-500">{l.unit}{l.got > 0 && ` · รับแล้ว ${qtyText(l.got)}`}{l.askQty !== null && ' · รออนุมัติ'}</div></div>
              <div className="text-right"><div className="text-[11px] text-slate-500">ออฟฟิศสั่ง</div><div className="py-2 tabular-nums">{qtyText(l.qty)}</div></div>
              <label className="text-[11px] text-slate-500">สโตร์แก้<input type="number" min="0" step="any" inputMode="decimal" className={`${inputCls} text-right`} placeholder={String(l.qty)} aria-label={`สโตร์แก้ ${l.name}`}
                value={qty[l.seq]} onChange={(e) => setQty({ ...qty, [l.seq]: e.target.value })} /></label>
            </div>
          ))}
        </div>
        <Field label="เหตุผลที่แก้"><input className={inputCls} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </KitchenModal>
  );
}
