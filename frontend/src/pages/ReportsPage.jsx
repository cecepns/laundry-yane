import React, { useState, useEffect, useCallback } from 'react';
import { TrendingUp, TrendingDown, DollarSign, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { formatCurrency, formatDate, formatDateTime, toISODate } from '@/utils/format';
import DatePickerInput from '@/components/DatePickerInput';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function ReportsPage() {
  const [startDate, setStartDate] = useState(() => new Date(new Date().setDate(1)));
  const [endDate, setEndDate] = useState(() => new Date());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await request.get(API_ENDPOINTS.REPORTS.FINANCIAL, {
        startDate: toISODate(startDate),
        endDate: toISODate(endDate),
      });
      setReport(res.data);
    } catch {
      toast.error('Gagal memuat laporan keuangan');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ['Laporan Keuangan CleanWash Laundry'],
      ['Periode', `${report.startDate} s/d ${report.endDate}`],
      [],
      ['RINGKASAN KEUANGAN'],
      ['Total Pemasukan', report.totalIncome],
      ['Total Pengeluaran', report.totalExpense],
      ['Laba Bersih', report.netProfit],
      [],
      ['RINCIAN PEMASUKAN'],
      ['Tanggal', 'Invoice', 'Pelanggan', 'Metode Bayar', 'Nominal', 'Kasir'],
      ...(report.incomeDetails || []).map((item) => [
        formatDateTime(item.paid_at),
        item.invoice_number,
        item.customer_name,
        String(item.payment_method || '').toUpperCase(),
        item.amount,
        item.cashier_name,
      ]),
      [],
      ['RINCIAN PENGELUARAN'],
      ['Tanggal', 'Keterangan', 'Kategori', 'Nominal', 'Dicatat Oleh', 'Catatan'],
      ...(report.expenseDetails || []).map((item) => [
        formatDate(item.expense_date),
        item.title,
        String(item.category || '').replace('_', ' ').toUpperCase(),
        item.amount,
        item.user_name,
        item.notes || '-',
      ]),
    ];

    const csv = '\uFEFF' + rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-keuangan-${report.startDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Laporan Keuangan</h1>
          <p className="text-sm font-medium text-slate-600 mt-0.5">Analisis pemasukan, pengeluaran, dan laba bersih</p>
        </div>
        <button
          onClick={exportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-xl"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
        <DatePickerInput label="Dari Tanggal" selected={startDate} onChange={(d) => d && setStartDate(d)} isClearable={false} />
        <DatePickerInput label="Sampai Tanggal" selected={endDate} onChange={(d) => d && setEndDate(d)} isClearable={false} />
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Total Pemasukan</p>
                <p className="text-xl font-bold text-emerald-600 mt-0.5">{formatCurrency(report?.totalIncome)}</p>
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <TrendingDown className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Total Pengeluaran</p>
                <p className="text-xl font-bold text-rose-600 mt-0.5">{formatCurrency(report?.totalExpense)}</p>
              </div>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <DollarSign className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Laba Bersih</p>
                <p className="text-xl font-bold text-slate-800 mt-0.5">{formatCurrency(report?.netProfit)}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-800 mb-4">Pemasukan per Metode Bayar</h3>
              <div className="space-y-3">
                {(report?.paymentByMethod || []).length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada data</p>
                ) : (
                  report.paymentByMethod.map((item) => (
                    <div key={item.payment_method} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl text-sm">
                      <span className="uppercase font-semibold text-slate-700">{item.payment_method} ({item.count}x)</span>
                      <span className="font-bold text-emerald-600">{formatCurrency(item.total)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-800 mb-4">Pengeluaran per Kategori</h3>
              <div className="space-y-3">
                {(report?.expenseByCategory || []).length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada data</p>
                ) : (
                  report.expenseByCategory.map((item) => (
                    <div key={item.category} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl text-sm">
                      <span className="uppercase font-semibold text-slate-700">{item.category.replace('_', ' ')} ({item.count}x)</span>
                      <span className="font-bold text-rose-600">{formatCurrency(item.total)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
