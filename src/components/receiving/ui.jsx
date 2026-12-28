import React from 'react';
import { Loader2 } from 'lucide-react';
import { formatThaiDate } from '../../services/kitchenService';

/* ชิ้นส่วนหน้าจอของเมนูรับของจากผู้ขาย */

export const inputCls = 'w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500';

const BTN = {
  primary: 'bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400',
  plain: 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700',
  danger: 'text-rose-300 border border-rose-500/40 hover:bg-rose-500/10',
};
/** write = ปุ่มที่บันทึกข้อมูล — ซ่อนให้เองถ้าบัญชีนี้ดูได้อย่างเดียว (PageGate) */
export function Btn({ kind = 'plain', busy = false, write = false, icon: Icon, className = '', children, ...rest }) {
  return (
    <button type="button" {...rest} data-write={write ? '' : undefined} disabled={busy || rest.disabled}
      className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-sm whitespace-nowrap transition-colors disabled:opacity-50 ${BTN[kind]} ${className}`}>
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : Icon ? <Icon className="w-4 h-4" /> : null}{children}
    </button>
  );
}

export const Card = ({ className = '', children }) => <div className={`bg-slate-900/60 border border-slate-800 rounded-2xl ${className}`}>{children}</div>;

export const Field = ({ label, wide = false, children }) => (
  <label className={`block text-xs text-slate-400 space-y-1 ${wide ? 'sm:col-span-2' : ''}`}><span>{label}</span>{children}</label>
);

export const ErrorBox = ({ children }) => (children
  ? <p role="alert" className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-200 rounded-lg text-sm break-words">{children}</p> : null);

export const Loading = () => <div className="flex items-center justify-center gap-2 py-16 text-slate-400 text-sm"><Loader2 className="w-5 h-5 animate-spin text-amber-400" />กำลังโหลด</div>;

export function Tabs({ items, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl w-fit max-w-full">
      {items.map(([k, label]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}
          className={`px-3.5 py-1.5 rounded-lg text-sm ${value === k ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-slate-200'}`}>{label}</button>
      ))}
    </div>
  );
}

const PILL = {
  approved: ['รอรับของ', 'bg-sky-500/15 text-sky-300'], partial: ['รับบางส่วน', 'bg-violet-500/15 text-violet-300'], done: ['รับครบ', 'bg-emerald-500/15 text-emerald-300'],
  check: ['รอออฟฟิศตรวจ', 'bg-amber-500/15 text-amber-300'], ok: ['เรียบร้อย', 'bg-emerald-500/15 text-emerald-300'], void: ['ยกเลิก', 'bg-rose-500/15 text-rose-300'],
};
export const Pill = ({ status, closed = false }) => (
  <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${PILL[status]?.[1] || ''}`}>{closed ? 'ออฟฟิศปิดใบแล้ว' : PILL[status]?.[0] || status}</span>
);

export function Timeline({ log }) {
  if (!log?.length) return <p className="text-sm text-slate-500">ยังไม่มีประวัติ</p>;
  return (
    <ul className="space-y-3 border-l-2 border-slate-800 pl-4 text-sm">
      {log.map((e, i) => (
        <li key={i}><div className="font-medium text-slate-200">{e.act}</div>{e.text && <div className="text-slate-400 break-words">{e.text}</div>}
          <div className="text-xs text-slate-500">{formatThaiDate(e.at.slice(0, 10))} {e.at.slice(11, 16)}{e.by ? ` · ${e.by}` : ''}</div></li>
      ))}
    </ul>
  );
}
