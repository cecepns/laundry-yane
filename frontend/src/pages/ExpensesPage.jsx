import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { formatCurrency, formatDate, toISODate } from '@/utils/format';
import { useDebounce } from '@/hooks/useDebounce';
import SearchInput from '@/components/SearchInput';
import SelectInput from '@/components/SelectInput';
import DatePickerInput from '@/components/DatePickerInput';
import Pagination from '@/components/Pagination';
import Modal from '@/components/Modal';
import { confirmAction } from '@/components/ConfirmDialog';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

const CATEGORY_OPTIONS = [
  { value: '', label: 'Semua Kategori' },
  { value: 'detergen_parfum', label: 'Detergen & Parfum' },
  { value: 'listrik_air', label: 'Listrik & Air' },
  { value: 'gaji', label: 'Gaji Pegawai' },
  { value: 'peralatan', label: 'Peralatan & Packing' },
  { value: 'sewa', label: 'Sewa Tempat' },
  { value: 'lainnya', label: 'Lainnya' },
];

export default function ExpensesPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [category, setCategory] = useState('');
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    title: '',
    category: 'detergen_parfum',
    amount: '',
    expense_date: new Date(),
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await request.get(API_ENDPOINTS.EXPENSES.LIST, {
        page: pagination.page,
        limit: pagination.limit,
        search: debouncedSearch,
        category,
        startDate: toISODate(startDate),
        endDate: toISODate(endDate),
      });
      setRows(res.data || []);
      setPagination((prev) => ({ ...prev, ...res.pagination }));
    } catch {
      toast.error('Gagal memuat data pengeluaran');
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, debouncedSearch, category, startDate, endDate]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const openCreate = () => {
    setEditing(null);
    setForm({ title: '', category: 'detergen_parfum', amount: '', expense_date: new Date(), notes: '' });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      title: row.title,
      category: row.category,
      amount: row.amount,
      expense_date: new Date(row.expense_date),
      notes: row.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      ...form,
      expense_date: toISODate(form.expense_date),
    };
    try {
      if (editing) {
        await request.put(API_ENDPOINTS.EXPENSES.UPDATE(editing.id), payload);
        toast.success('Pengeluaran diperbarui');
      } else {
        await request.post(API_ENDPOINTS.EXPENSES.CREATE, payload);
        toast.success('Pengeluaran dicatat');
      }
      setModalOpen(false);
      fetchExpenses();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan pengeluaran');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (row) => {
    confirmAction(`Hapus pengeluaran "${row.title}"?`, async () => {
      try {
        await request.delete(API_ENDPOINTS.EXPENSES.DELETE(row.id));
        toast.success('Pengeluaran dihapus');
        fetchExpenses();
      } catch {
        toast.error('Gagal menghapus pengeluaran');
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Pengeluaran Operasional</h1>
          <p className="text-sm font-medium text-slate-600 mt-0.5">Catat pembelian detergen, listrik, gaji, dan biaya lainnya</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold rounded-xl"
        >
          <Plus className="w-4 h-4" />
          Catat Pengeluaran
        </button>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Cari pengeluaran..."
        />
        <SelectInput
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={(val) => {
            setCategory(val);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Kategori"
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
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Keterangan</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Nominal</th>
                    <th className="px-4 py-3">Dicatat Oleh</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5 text-xs text-slate-500">{formatDate(row.expense_date)}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-800">{row.title}</p>
                        {row.notes && <p className="text-xs text-slate-400">{row.notes}</p>}
                      </td>
                      <td className="px-4 py-3.5 uppercase text-xs font-semibold text-slate-600">
                        {row.category.replace('_', ' ')}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-rose-600">{formatCurrency(row.amount)}</td>
                      <td className="px-4 py-3.5 text-slate-600">{row.user_name}</td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button onClick={() => openEdit(row)} className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(row)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg">
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Pengeluaran' : 'Catat Pengeluaran'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Judul Pengeluaran *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <SelectInput
              label="Kategori"
              options={CATEGORY_OPTIONS.filter((o) => o.value !== '')}
              value={form.category}
              onChange={(val) => setForm({ ...form, category: val })}
              isSearchable={false}
            />
            <DatePickerInput
              label="Tanggal"
              selected={form.expense_date}
              onChange={(d) => setForm({ ...form, expense_date: d || new Date() })}
              isClearable={false}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nominal (Rp) *</label>
            <input
              type="number"
              required
              min="0"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Catatan</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl disabled:opacity-60">
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
