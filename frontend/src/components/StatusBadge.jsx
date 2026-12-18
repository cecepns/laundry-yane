import React from 'react';

const STATUS_MAP = {
  antrian: { label: 'Antrian', cls: 'bg-slate-100 text-slate-700' },
  dicuci: { label: 'Dicuci', cls: 'bg-sky-100 text-sky-700' },
  disetrika: { label: 'Disetrika', cls: 'bg-indigo-100 text-indigo-700' },
  siap_diambil: { label: 'Siap Diambil', cls: 'bg-amber-100 text-amber-700' },
  selesai: { label: 'Selesai', cls: 'bg-emerald-100 text-emerald-700' },
  lunas: { label: 'Lunas', cls: 'bg-emerald-100 text-emerald-700' },
  dp: { label: 'DP', cls: 'bg-amber-100 text-amber-700' },
  belum_bayar: { label: 'Belum Bayar', cls: 'bg-rose-100 text-rose-700' },
  admin: { label: 'Owner / Admin', cls: 'bg-purple-100 text-purple-700' },
  pegawai: { label: 'Pegawai', cls: 'bg-sky-100 text-sky-700' },
};

export default function StatusBadge({ status }) {
  const item = STATUS_MAP[status] || { label: status, cls: 'bg-slate-100 text-slate-600' };
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${item.cls}`}>
      {item.label}
    </span>
  );
}
