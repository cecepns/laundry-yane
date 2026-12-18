import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Wallet,
  Clock,
  CheckCircle2,
  PlusCircle,
  Users,
  ArrowRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { formatCurrency, formatDateTime } from '@/utils/format';
import LoadingSpinner from '@/components/LoadingSpinner';
import StatusBadge from '@/components/StatusBadge';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    request
      .get(API_ENDPOINTS.DASHBOARD.SUMMARY)
      .then((res) => setData(res.data))
      .catch(() => toast.error('Gagal memuat data dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  const stats = [
    {
      label: 'Pemasukan Hari Ini',
      value: formatCurrency(data?.todayRevenue || 0),
      icon: TrendingUp,
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Pengeluaran Hari Ini',
      value: formatCurrency(data?.todayExpense || 0),
      icon: Wallet,
      color: 'bg-rose-50 text-rose-600',
    },
    {
      label: 'Cucian Diproses',
      value: `${data?.inProgressCount || 0} Order`,
      icon: Clock,
      color: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Siap Diambil',
      value: `${data?.readyPickupCount || 0} Order`,
      icon: CheckCircle2,
      color: 'bg-amber-50 text-amber-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
          <p className="text-sm font-medium text-slate-600 mt-0.5">Ringkasan operasional laundry hari ini</p>
        </div>
        <Link
          to="/pos"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-xs"
        >
          <PlusCircle className="w-4 h-4" />
          Transaksi Baru
        </Link>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((item, idx) => (
          <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${item.color}`}>
              <item.icon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-600 truncate">{item.label}</p>
              <p className="text-xl font-bold text-slate-900 mt-0.5 truncate">{item.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Transactions */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-800">Transaksi Terbaru</h2>
          </div>
          <Link
            to="/transactions"
            className="text-xs font-medium text-sky-600 hover:text-sky-700 inline-flex items-center gap-1"
          >
            Lihat Semua <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-xs font-bold text-slate-600 uppercase tracking-wider">
                <th className="px-6 py-3">Invoice</th>
                <th className="px-6 py-3">Pelanggan</th>
                <th className="px-6 py-3">Total</th>
                <th className="px-6 py-3">Status Cucian</th>
                <th className="px-6 py-3">Pembayaran</th>
                <th className="px-6 py-3">Waktu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {(data?.recentTransactions || []).map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-6 py-3.5 font-semibold text-slate-800">{tx.invoice_number}</td>
                  <td className="px-6 py-3.5">
                    <p className="font-medium text-slate-800">{tx.customer_name}</p>
                    <p className="text-xs text-slate-400">{tx.customer_phone}</p>
                  </td>
                  <td className="px-6 py-3.5 font-semibold text-slate-800">{formatCurrency(tx.total_amount)}</td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={tx.status} />
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={tx.payment_status} />
                  </td>
                  <td className="px-6 py-3.5 text-xs text-slate-500">{formatDateTime(tx.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
