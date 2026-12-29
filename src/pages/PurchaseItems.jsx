import React, { useEffect, useMemo, useState } from 'react';
import { Search, Tags } from 'lucide-react';
import LoginNeeded from '../components/receiving/LoginNeeded';
import { Btn, Card, ErrorBox, Loading, inputCls } from '../components/receiving/ui';
import { useAuth } from '../contexts/AuthContext';
import { getPurchase, priceText, qtyText } from '../services/purchaseService';

const PAGE = 100;

/* รหัสสินค้าและราคาที่แต่ละบริษัทขายให้เรา — ดูอย่างเดียว แก้ที่เว็บออฟฟิศ › จัดซื้อ › ใบสั่งซื้อ (PO) › รหัสสินค้า */
export default function PurchaseItems() {
  const auth = useAuth();
  const [base, setBase] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [vendor, setVendor] = useState('');
  const [onlyPriced, setOnlyPriced] = useState(true);
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => { if (auth.user) getPurchase({ view: 'base' }).then(setBase).catch((err) => setError(err.message)); }, [auth.user]);
  useEffect(() => setLimit(PAGE), [search, vendor, onlyPriced]);
  const byItem = useMemo(() => {
    const m = new Map();
    for (const s of base?.sources || []) { if (!m.has(s.key)) m.set(s.key, []); m.get(s.key).push(s); }
    return m;
  }, [base]);
  const vendorName = useMemo(() => new Map((base?.vendors || []).map((v) => [v.id, v.name])), [base]);
  const list = useMemo(() => {
    const w = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (base?.items || []).filter((i) => {
      const src = byItem.get(i.key);
      if (vendor ? !src?.some((s) => s.vendorId === Number(vendor)) : onlyPriced && !src) return false;
      const t = `${i.code} ${i.name}`.toLowerCase();
      return w.every((x) => t.includes(x));
    });
  }, [base, byItem, search, vendor, onlyPriced]);

  if (!auth.user) return <LoginNeeded next="/purchase-items" />;
  if (!base) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  return (
    <div className="space-y-4 max-w-5xl mx-auto text-slate-200">
      <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2"><Tags className="w-5 h-5 text-amber-400" />รหัสสินค้าและราคาซื้อ</h1>
      <p className="text-sm text-slate-400">ราคาที่แต่ละบริษัทขายให้เรา ถ้าราคาไม่ตรงแจ้งออฟฟิศให้แก้</p>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]"><Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" /><input type="search" className={`${inputCls} pl-9`} placeholder="ค้นหารหัสหรือชื่อ" aria-label="ค้นหาสินค้า" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <select className={`${inputCls} sm:!w-64`} aria-label="บริษัท" value={vendor} onChange={(e) => setVendor(e.target.value)}><option value="">ทุกบริษัท</option>{base.vendors.filter((v) => base.sources.some((s) => s.vendorId === v.id)).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
        <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={onlyPriced} disabled={Boolean(vendor)} onChange={(e) => setOnlyPriced(e.target.checked)} />เฉพาะที่มีราคา</label>
      </div>
      <Card className="divide-y divide-slate-800">
        {list.slice(0, limit).map((i) => (
          <div key={i.key} className="p-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] text-sm">
            <div className="min-w-0"><div className="text-slate-100 break-words">{i.name}</div><div className="text-xs text-slate-500">{i.code}{i.group && ` · ${i.group}`} · หน่วย {i.unit}</div></div>
            <div className="space-y-1.5">
              {(byItem.get(i.key) || []).map((s) => (
                <div key={s.vendorId} className="flex justify-between gap-3"><span className="min-w-0 break-words text-slate-300">{vendorName.get(s.vendorId)}{s.main && <span className="text-xs text-slate-500"> · หลัก</span>}</span>
                  <span className="text-right whitespace-nowrap tabular-nums"><b className="text-slate-100">{priceText(s.price)}</b>/{s.unit}{s.conv !== 1 && <span className="block text-xs text-slate-500">{priceText(s.price / s.conv)}/{i.unit} · 1 {s.unit} = {qtyText(s.conv)} {i.unit}</span>}</span></div>
              ))}
              {!byItem.has(i.key) && <span className="text-slate-500">ยังไม่มีราคา</span>}
            </div>
          </div>
        ))}
        {!list.length && <p className="p-10 text-center text-sm text-slate-500">ไม่พบรหัสสินค้าตามเงื่อนไขนี้</p>}
        {list.length > limit && <div className="p-3 text-center"><Btn onClick={() => setLimit(limit + PAGE)}>แสดงเพิ่ม (เหลือ {(list.length - limit).toLocaleString()})</Btn></div>}
      </Card>
    </div>
  );
}
