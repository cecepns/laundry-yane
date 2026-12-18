import React, { useState, useEffect, useCallback } from 'react';
import { Printer, CreditCard, RefreshCw, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { formatCurrency, formatDateTime, toISODate } from '@/utils/format';
import { useDebounce } from '@/hooks/useDebounce';
import { useAuth } from '@/context/AuthContext';
import SearchInput from '@/components/SearchInput';
import SelectInput from '@/components/SelectInput';
import DatePickerInput from '@/components/DatePickerInput';
import Pagination from '@/components/Pagination';
import StatusBadge from '@/components/StatusBadge';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';
import Modal from '@/components/Modal';
import { confirmAction } from '@/components/ConfirmDialog';
import ReceiptModal from '@/components/ReceiptModal';

const STATUS_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'antrian', label: 'Antrian' },
  { value: 'dicuci', label: 'Dicuci' },
  { value: 'disetrika', label: 'Disetrika' },
  { value: 'siap_diambil', label: 'Siap Diambil' },
  { value: 'selesai', label: 'Selesai' },
];

const PAYMENT_STATUS_OPTIONS = [
  { value: '', label: 'Semua Pembayaran' },
  { value: 'lunas', label: 'Lunas' },
  { value: 'dp', label: 'DP' },
  { value: 'belum_bayar', label: 'Belum Bayar' },
];

const PAYMENT_METHODS = [
  { value: 'tunai', label: 'Tunai (Cash)' },
  { value: 'qris', label: 'QRIS' },
  { value: 'transfer', label: 'Transfer Bank' },
  { value: 'ewallet', label: 'E-Wallet' },
];

export default function TransactionsPage({ printer }) {
  const { isAdmin } = useAuth();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({});

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);

  const [receiptTx, setReceiptTx] = useState(null);
  const [payModalTx, setPayModalTx] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('tunai');
  const [editTx, setEditTx] = useState(null);
  const [editForm, setEditForm] = useState({ status: 'antrian', discount: 0, notes: '' });

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await request.get(API_ENDPOINTS.TRANSACTIONS.LIST, {
        page: pagination.page,
        limit: pagination.limit,
        search: debouncedSearch,
        status: statusFilter,
        payment_status: paymentFilter,
        startDate: toISODate(startDate),
        endDate: toISODate(endDate),
      });
      setRows(res.data || []);
      setPagination((prev) => ({ ...prev, ...res.pagination }));
    } catch {
      toast.error('Gagal memuat riwayat transaksi');
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, debouncedSearch, statusFilter, paymentFilter, startDate, endDate]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  useEffect(() => {
    request.get(API_ENDPOINTS.SETTINGS.GET).then((res) => setSettings(res.data || {})).catch(() => {});
  }, []);

  const handleStatusChange = async (txId, newStatus) => {
    try {
      await request.patch(API_ENDPOINTS.TRANSACTIONS.UPDATE_STATUS(txId), { status: newStatus });
      toast.success('Status cucian diperbarui');
      fetchTransactions();
    } catch {
      toast.error('Gagal memperbarui status');
    }
  };

  const openPayModal = (tx) => {
    const remaining = Math.max(0, Number(tx.total_amount) - Number(tx.paid_amount));
    setPayModalTx(tx);
    setPayAmount(String(remaining));
    setPayMethod('tunai');
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    try {
      await request.post(API_ENDPOINTS.PAYMENTS.CREATE, {
        transaction_id: payModalTx.id,
        amount: Number(payAmount),
        payment_method: payMethod,
      });
      toast.success('Pembayaran berhasil dicatat');
      setPayModalTx(null);
      fetchTransactions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal mencatat pembayaran');
    }
  };

  const openEditModal = (tx) => {
    setEditTx(tx);
    setEditForm({
      status: tx.status,
      discount: tx.discount || 0,
      notes: tx.notes || '',
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      await request.put(API_ENDPOINTS.TRANSACTIONS.UPDATE(editTx.id), editForm);
      toast.success('Transaksi berhasil diperbarui');
      setEditTx(null);
      fetchTransactions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui transaksi');
    }
  };

  const handleDelete = (tx) => {
    confirmAction(`Hapus transaksi "${tx.invoice_number}"?`, async () => {
      try {
        await request.delete(API_ENDPOINTS.TRANSACTIONS.DELETE(tx.id));
        toast.success('Transaksi berhasil dihapus');
        fetchTransactions();
      } catch (err) {
        toast.error(err.response?.data?.message || 'Gagal menghapus transaksi');
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Riwayat Cucian & Transaksi</h1>
          <p className="text-sm font-medium text-slate-600 mt-0.5">Pantau status proses cucian, pelunasan, dan cetak struk</p>
        </div>
        <button
          onClick={fetchTransactions}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-xl"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Cari invoice / pelanggan..."
        />
        <SelectInput
          options={STATUS_OPTIONS}
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Status Cucian"
        />
        <SelectInput
          options={PAYMENT_STATUS_OPTIONS}
          value={paymentFilter}
          onChange={(val) => {
            setPaymentFilter(val);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Status Bayar"
        />
        <DatePickerInput
          selected={startDate}
          onChange={(date) => {
            setStartDate(date);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Dari tanggal"
        />
        <DatePickerInput
          selected={endDate}
          onChange={(date) => {
            setEndDate(date);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Sampai tanggal"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden p-4">
        {loading ? (
          <LoadingSpinner />
        ) : rows.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="md:hidden space-y-3">
              {rows.map((tx) => (
                <div key={tx.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-slate-800">{tx.invoice_number}</p>
                      <p className="text-[11px] text-slate-400">{formatDateTime(tx.created_at)}</p>
                    </div>
                    <StatusBadge status={tx.payment_status} />
                  </div>

                  <div className="flex items-center justify-between text-xs border-t border-slate-100 pt-2.5">
                    <div>
                      <p className="font-medium text-slate-800">{tx.customer_name}</p>
                      <p className="text-slate-400">{tx.customer_phone}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-800">{formatCurrency(tx.total_amount)}</p>
                      <p className="text-slate-500">Dibayar: {formatCurrency(tx.paid_amount)}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <div className="flex-1">
                      <SelectInput
                        options={STATUS_OPTIONS.filter((o) => o.value !== '')}
                        value={tx.status}
                        onChange={(val) => handleStatusChange(tx.id, val)}
                        isSearchable={false}
                      />
                    </div>
                    {tx.payment_status !== 'lunas' && (
                      <button
                        onClick={() => openPayModal(tx)}
                        className="h-[42px] px-3 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors"
                        title="Lunasi Pembayaran"
                      >
                        <CreditCard className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setReceiptTx(tx)}
                      className="h-[42px] px-3 text-sky-600 bg-sky-50 hover:bg-sky-100 rounded-xl transition-colors"
                      title="Cetak Struk"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    {isAdmin && (
                      <>
                        <button
                          onClick={() => openEditModal(tx)}
                          className="h-[42px] px-3 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                          title="Edit Transaksi"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(tx)}
                          className="h-[42px] px-3 text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors"
                          title="Hapus Transaksi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-xs font-bold text-slate-600 uppercase tracking-wider">
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Pelanggan</th>
                    <th className="px-4 py-3">Total / Dibayar</th>
                    <th className="px-4 py-3">Status Cucian</th>
                    <th className="px-4 py-3">Pembayaran</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rows.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-800">{tx.invoice_number}</p>
                        <p className="text-[11px] text-slate-400">{formatDateTime(tx.created_at)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-800">{tx.customer_name}</p>
                        <p className="text-xs text-slate-400">{tx.customer_phone}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-800">{formatCurrency(tx.total_amount)}</p>
                        <p className="text-xs text-slate-500">Dibayar: {formatCurrency(tx.paid_amount)}</p>
                      </td>
                      <td className="px-4 py-3.5 min-w-[170px]">
                        <SelectInput
                          options={STATUS_OPTIONS.filter((o) => o.value !== '')}
                          value={tx.status}
                          onChange={(val) => handleStatusChange(tx.id, val)}
                          isSearchable={false}
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={tx.payment_status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {tx.payment_status !== 'lunas' && (
                            <button
                              onClick={() => openPayModal(tx)}
                              className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                              title="Lunasi Pembayaran"
                            >
                              <CreditCard className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => setReceiptTx(tx)}
                            className="p-2 text-sky-600 hover:bg-sky-50 rounded-lg transition-colors"
                            title="Cetak Struk"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                onClick={() => openEditModal(tx)}
                                className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                                title="Edit Transaksi"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(tx)}
                                className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                title="Hapus Transaksi"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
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

      {/* Payment Modal */}
      <Modal isOpen={Boolean(payModalTx)} onClose={() => setPayModalTx(null)} title="Pelunasan Pembayaran">
        <form onSubmit={handlePaySubmit} className="space-y-4">
          <div className="p-3 bg-slate-50 rounded-xl text-sm space-y-1">
            <p className="font-semibold text-slate-800">{payModalTx?.invoice_number}</p>
            <p className="text-xs text-slate-500">
              Sisa tagihan:{' '}
              <strong className="text-rose-600">
                {formatCurrency(Math.max(0, Number(payModalTx?.total_amount) - Number(payModalTx?.paid_amount)))}
              </strong>
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nominal Bayar (Rp)</label>
            <input
              type="number"
              required
              min="1"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
            />
          </div>
          <SelectInput
            label="Metode Pembayaran"
            options={PAYMENT_METHODS}
            value={payMethod}
            onChange={setPayMethod}
            isSearchable={false}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayModalTx(null)}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl"
            >
              Simpan Pembayaran
            </button>
          </div>
        </form>
      </Modal>

      <ReceiptModal
        isOpen={Boolean(receiptTx)}
        onClose={() => setReceiptTx(null)}
        transaction={receiptTx}
        settings={settings}
        printer={printer}
      />

      {/* Edit Transaction Modal (Admin Only) */}
      <Modal isOpen={Boolean(editTx)} onClose={() => setEditTx(null)} title={`Edit Transaksi ${editTx?.invoice_number || ''}`}>
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <SelectInput
            label="Status Cucian"
            options={STATUS_OPTIONS.filter((o) => o.value !== '')}
            value={editForm.status}
            onChange={(val) => setEditForm({ ...editForm, status: val })}
            isSearchable={false}
          />
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Diskon (Rp)</label>
            <input
              type="number"
              min="0"
              value={editForm.discount}
              onChange={(e) => setEditForm({ ...editForm, discount: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Catatan</label>
            <textarea
              rows={2}
              value={editForm.notes}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditTx(null)}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl"
            >
              Simpan Perubahan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
