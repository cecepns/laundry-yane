import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { formatCurrency, formatDateTime, toISODate } from '@/utils/format';
import { useDebounce } from '@/hooks/useDebounce';
import SearchInput from '@/components/SearchInput';
import SelectInput from '@/components/SelectInput';
import DatePickerInput from '@/components/DatePickerInput';
import Pagination from '@/components/Pagination';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

const METHOD_OPTIONS = [
  { value: '', label: 'Semua Metode' },
  { value: 'tunai', label: 'Tunai' },
  { value: 'qris', label: 'QRIS' },
  { value: 'transfer', label: 'Transfer Bank' },
  { value: 'ewallet', label: 'E-Wallet' },
];

export default function PaymentsPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [method, setMethod] = useState('');
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await request.get(API_ENDPOINTS.PAYMENTS.LIST, {
        page: pagination.page,
        limit: pagination.limit,
        search: debouncedSearch,
        payment_method: method,
        startDate: toISODate(startDate),
        endDate: toISODate(endDate),
      });
      setRows(res.data || []);
      setPagination((prev) => ({ ...prev, ...res.pagination }));
    } catch {
      toast.error('Gagal memuat riwayat pembayaran');
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, debouncedSearch, method, startDate, endDate]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Riwayat Pembayaran</h1>
        <p className="text-sm font-medium text-slate-600 mt-0.5">Daftar seluruh pembayaran masuk (DP & Pelunasan)</p>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Cari invoice / pelanggan..."
        />
        <SelectInput
          options={METHOD_OPTIONS}
          value={method}
          onChange={(val) => {
            setMethod(val);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Metode Bayar"
        />
        <DatePickerInput
          selected={startDate}
          onChange={(d) => {
            setStartDate(d);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Dari tanggal"
        />
        <DatePickerInput
          selected={endDate}
          onChange={(d) => {
            setEndDate(d);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Sampai tanggal"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
        {loading ? (
          <LoadingSpinner />
        ) : rows.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-xs font-bold text-slate-600 uppercase tracking-wider">
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Pelanggan</th>
                    <th className="px-4 py-3">Metode</th>
                    <th className="px-4 py-3">Nominal</th>
                    <th className="px-4 py-3">Kasir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5 text-xs text-slate-500">{formatDateTime(row.paid_at)}</td>
                      <td className="px-4 py-3.5 font-semibold text-slate-800">{row.invoice_number}</td>
                      <td className="px-4 py-3.5 text-slate-700">{row.customer_name}</td>
                      <td className="px-4 py-3.5 uppercase text-xs font-semibold text-sky-700">
                        {row.payment_method}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-emerald-600">{formatCurrency(row.amount)}</td>
                      <td className="px-4 py-3.5 text-slate-600">{row.cashier_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              pagination={pagination}
              onPageChange={(page) => setPagination((p) => ({ ...p, page }))}
              onLimitChange={(limit) => setPagination((p) => ({ ...p, limit, page: 1 }))}
            />
          </>
        )}
      </div>
    </div>
  );
}
