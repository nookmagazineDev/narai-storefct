import React, { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, Printer, Trash2 } from 'lucide-react';
import KitchenModal from '../kitchen/KitchenModal';
import { formatThaiDate } from '../../services/kitchenService';
import { VAT_LABEL, calcTotal, getPurchase, lineAmount, money, postPurchase, priceText, qtyText, stockNote } from '../../services/purchaseService';
import { Btn, Card, ErrorBox, Field, Loading, Pill, Timeline, inputCls } from './ui';

/* ใบรับของ — ดู พิมพ์ และยกเลิก (ยกเลิกแล้วใบ PO กลับไปรอรับของ) */
export default function ReceiptView({ id, setting, onBack, onPo, onChanged }) {
  const [data, setData] = useState(null);     // { receipt, log }
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const paper = useRef(null);
  const load = useCallback(() => getPurchase({ view: 'receipt', id }).then(setData).catch((err) => setError(err.message)), [id]);
  useEffect(() => { load(); }, [load]);
  if (!data) return <div className="space-y-4"><Btn icon={ArrowLeft} onClick={onBack}>กลับ</Btn>{error ? <ErrorBox>{error}</ErrorBox> : <Loading />}</div>;
  const { receipt: g, log } = data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3"><Btn icon={ArrowLeft} onClick={onBack}>กลับ</Btn><h2 className="text-lg font-semibold text-slate-100">{g.no}</h2><Pill status={g.status} /></div>
      <div className="flex flex-wrap gap-2">
        <Btn icon={Printer} onClick={() => printPaper(paper.current, `${g.no} ${g.vendorName}`)}>พิมพ์ / บันทึก PDF</Btn>
        {g.poId && <Btn onClick={() => onPo(g.poId)}>ดูใบ {g.poNo}</Btn>}
        {g.status !== 'void' && <Btn kind="danger" write icon={Trash2} onClick={() => setAsking(true)}>ยกเลิกใบรับ</Btn>}
      </div>
      <ErrorBox>{error}</ErrorBox>
      {g.status === 'check' && <p className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-sm">รอออฟฟิศยืนยันหรือแก้ไข เพราะ{g.kind === 'direct' ? 'รับโดยไม่มีใบ PO' : 'จำนวน ราคา หรือรายการไม่ตรงกับใบ PO'}</p>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px] items-start">
        <div className="overflow-x-auto rounded-lg bg-white max-w-[820px]"><Paper ref={paper} g={g} setting={setting} /></div>
        <div className="space-y-4">
          <Card className={`p-4 text-sm ${g.status === 'ok' ? 'text-emerald-300' : 'text-slate-300'}`}>{stockNote(g)}</Card>
          <Card className="p-4 space-y-3"><h3 className="font-semibold text-slate-100 text-sm">ประวัติของใบนี้</h3><Timeline log={log} /></Card>
        </div>
      </div>
      {asking && <VoidModal g={g} onClose={() => setAsking(false)} onDone={() => { setAsking(false); toast.success(`ยกเลิก ${g.no} แล้ว`); load(); onChanged(); }} />}
    </div>
  );
}

function VoidModal({ g, onClose, onDone }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setError('');
    try { await postPurchase('voidReceipt', { id: g.id, ver: g.ver, note }); onDone(); } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <KitchenModal title={`ยกเลิกใบรับ ${g.no}`} onClose={onClose}
      footer={<div className="space-y-3"><ErrorBox>{error}</ErrorBox><div className="flex justify-end gap-2"><Btn onClick={onClose}>ยังไม่ทำ</Btn><Btn kind="primary" busy={busy} disabled={!note.trim()} onClick={save}>ยกเลิกใบรับ</Btn></div></div>}>
      <div className="space-y-3"><p className="text-sm text-slate-400">ใบยังอยู่ในประวัติแต่กลับมาใช้ไม่ได้{g.poNo && ` และใบ ${g.poNo} จะกลับไปรอรับของ`}</p>
        <Field label="เหตุผลที่ยกเลิก"><textarea autoFocus rows={3} maxLength={500} className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>
    </KitchenModal>
  );
}

/* กระดาษ — สไตล์อยู่ในตัวทั้งหมด เพราะตอนพิมพ์ยกไปวางในกรอบเปล่า (หน้าตาเดียวกับใบรับของฝั่งออฟฟิศ) */
const CSS = `
.gr-paper{position:relative;min-width:560px;padding:32px 34px;background:#fff;color:#111;font:13px/1.5 'Noto Sans Thai','Prompt','Segoe UI',Tahoma,sans-serif;overflow-wrap:anywhere}
.gr-paper *{box-sizing:border-box}
.gr-paper h2{margin:0;font-size:21px;font-weight:700;text-align:right}.gr-paper h3{margin:0;font-size:15.5px;font-weight:700}
.gr-paper .two{display:grid;grid-template-columns:1.35fr 1fr;gap:20px;padding:13px 0}.gr-paper .hd{border-bottom:2px solid #111;padding-top:0}
.gr-paper dl{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;margin:0;align-content:start}.gr-paper dt{color:#555}.gr-paper dd{margin:0;text-align:right}
.gr-paper table{width:100%;border-collapse:collapse;font:inherit}.gr-paper th{background:#eee;padding:6px 7px;font-size:12.5px;font-weight:600;border:1px solid #bbb;text-align:center;white-space:nowrap}
.gr-paper td{padding:6px 7px;border:1px solid #ccc;vertical-align:top}.gr-paper tr{break-inside:avoid}
.gr-paper .r{text-align:right}.gr-paper .c{text-align:center}.gr-paper .n{white-space:nowrap}.gr-paper .keep{break-inside:avoid}
.gr-paper .sum{display:grid;grid-template-columns:1fr auto;gap:3px 12px;align-content:start}.gr-paper .sum b{font-size:15.5px;border-top:1px solid #111;border-bottom:3px double #111;padding:3px 0}
.gr-paper .sig{display:grid;grid-template-columns:repeat(3,1fr);gap:26px;padding-top:56px;text-align:center}.gr-paper .sig div{border-top:1px dotted #555;padding-top:5px}
.gr-paper .stamp{position:absolute;top:44%;left:50%;transform:translate(-50%,-50%) rotate(-16deg);font-size:52px;font-weight:700;color:#b91c1c;opacity:.17;border:5px solid;padding:0 24px;border-radius:12px}
`;
function Paper({ g, setting, ref }) {
  const c = calcTotal(g);
  const po = g.kind === 'po';
  return (
    <div ref={ref}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="gr-paper">
        {g.status === 'void' && <div className="stamp">ยกเลิก</div>}
        <div className="two hd"><div><h3>{setting.name}</h3>{setting.address}</div><div><h2>ใบรับของ</h2><div className="r">Goods Receipt</div></div></div>
        <div className="two">
          <div><b>รับจาก</b><div><b>{g.vendorName}</b></div>{g.why && <div><b>ไม่มีใบ PO</b> {g.why}</div>}</div>
          <dl><dt>เลขที่</dt><dd><b>{g.no}</b></dd><dt>วันที่รับ</dt><dd>{formatThaiDate(g.date)}</dd><dt>ใบ PO</dt><dd>{g.poNo || '-'}</dd><dt>ใบส่งของ</dt><dd>{g.inv || '-'}</dd><dt>เข้าที่</dt><dd>{g.dest}</dd></dl>
        </div>
        <table>
          <thead><tr><th>#</th><th>รหัส</th><th>รายการ</th>{po && <th>ค้าง</th>}<th>รับจริง</th><th>หน่วย</th><th>หน่วยสต๊อก</th><th>ราคา</th><th>รวม</th></tr></thead>
          <tbody>{g.lines.map((l) => (
            <tr key={l.seq}><td className="c">{l.seq}</td><td className="n">{l.code}</td><td>{l.name}{po && !l.inPo && <div><b>ไม่มีในใบ PO</b></div>}{l.why && <div><b>{l.why}</b></div>}</td>
              {po && <td className="r n">{l.inPo ? qtyText(l.remQty) : '-'}</td>}<td className="r n"><b>{qtyText(l.qty)}</b></td><td className="c">{l.unit}</td>
              <td className="r">{qtyText(l.qty * l.conv)} {l.stockUnit}</td><td className="r n">{l.price ? priceText(l.price) : '-'}</td><td className="r n">{money(lineAmount(l))}</td></tr>
          ))}</tbody>
        </table>
        <div className="keep">
          <div className="two"><div>{g.note && <><b>หมายเหตุ</b> {g.note}</>}</div>
            <div className="sum"><span>รวมเงิน</span><span className="r">{money(c.sub)}</span>{g.disc > 0 && <><span>ส่วนลดท้ายใบ</span><span className="r">{money(g.disc)}</span></>}
              {g.vat !== 'none' && <><span>{VAT_LABEL[g.vat]}</span><span className="r">{money(c.vat)}</span></>}<b>ยอดสุทธิ</b><b className="r">{money(c.total)}</b>
              {g.invTotal !== null && <><span>ยอดตามใบกำกับ</span><span className="r">{money(g.invTotal)}</span></>}</div></div>
          <div className="sig"><div>ผู้ส่งของ</div><div>ผู้รับของ{g.createdBy && <><br />{g.createdBy}</>}</div><div>ผู้ตรวจ{g.checkedBy && <><br />{g.checkedBy}</>}</div></div>
        </div>
      </div>
    </div>
  );
}

async function printPaper(el, title) {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;left:-9999px;top:0;width:794px;height:1123px;border:0';
  frame.setAttribute('aria-hidden', 'true');
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  doc.open();
  doc.write(`<!doctype html><html lang="th"><head><meta charset="utf-8">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700&display=swap">
    <style>@page{size:A4 portrait;margin:12mm}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}body .gr-paper{min-width:0;padding:0 1px}</style></head><body>${el.innerHTML}</body></html>`);
  doc.close();
  // รอฟอนต์ไทย แต่ไม่เกิน 3 วิ — โหลดไม่ได้ก็พิมพ์ด้วยฟอนต์ในเครื่อง
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  await Promise.race([new Promise((r) => { if (doc.readyState === 'complete') r(); else frame.contentWindow.addEventListener('load', r, { once: true }); }), wait(3000)]);
  await Promise.race([doc.fonts?.ready, wait(3000)]);
  const was = document.title;
  doc.title = title;
  document.title = title;      // เบราว์เซอร์บางตัวตั้งชื่อไฟล์ PDF จากชื่อหน้าหลัก
  frame.contentWindow.focus();
  frame.contentWindow.print();
  document.title = was;
  setTimeout(() => frame.remove(), 60000);
}
