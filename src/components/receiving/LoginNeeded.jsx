import React from 'react';
import { Link } from 'react-router-dom';
import { LogIn } from 'lucide-react';

/** หน้าที่มีราคาซื้อ — ต้องล็อกอินเสมอ ถึงแอปจะยังไม่ได้ตั้ง AUTH_REQUIRED ก็ตาม (server ตอบ 403 เหมือนกัน) */
export default function LoginNeeded({ next }) {
  return (
    <div className="max-w-md mx-auto mt-24 text-center bg-slate-900/60 border border-slate-800 rounded-2xl p-8 space-y-4">
      <p className="text-slate-200">หน้านี้มีราคาซื้อ และต้องบันทึกว่าใครรับของ จึงต้องเข้าสู่ระบบก่อน</p>
      <Link to={`/login?next=${encodeURIComponent(next)}`} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold"><LogIn className="w-4 h-4" />เข้าสู่ระบบ</Link>
    </div>
  );
}
