import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { formatCurrency } from '@/utils/format';
import { useDebounce } from '@/hooks/useDebounce';
import SearchInput from '@/components/SearchInput';
import SelectInput from '@/components/SelectInput';
import Pagination from '@/components/Pagination';
import Modal from '@/components/Modal';
import { confirmAction } from '@/components/ConfirmDialog';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

const CATEGORY_OPTIONS = [
  { value: 'kiloan', label: 'Kiloan' },
  { value: 'satuan', label: 'Satuan' },
  { value: 'express', label: 'Express' },
  { value: 'dry_clean', label: 'Dry Clean' },
];

const UNIT_OPTIONS = [
  { value: 'kg', label: 'Kg' },
  { value: 'pcs', label: 'Pcs' },
  { value: 'pasang', label: 'Pasang' },
  { value: 'meter', label: 'Meter' },
];

export default function ServicesPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    category: 'kiloan',
    unit: 'kg',
    price: '',
    duration_hours: 48,
    description: '',
  });
  const [saving, setSaving] = useState(false);

  const fetchServices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await request.get(API_ENDPOINTS.SERVICES.LIST, {
        page: pagination.page,
        limit: pagination.limit,
        search: debouncedSearch,
      });
      setRows(res.data || []);
      setPagination((prev) => ({ ...prev, ...res.pagination }));
    } catch {
      toast.error('Gagal memuat layanan');
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, debouncedSearch]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', category: 'kiloan', unit: 'kg', price: '', duration_hours: 48, description: '' });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      name: row.name,
      category: row.category,
      unit: row.unit,
      price: row.price,
      duration_hours: row.duration_hours,
      description: row.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await request.put(API_ENDPOINTS.SERVICES.UPDATE(editing.id), form);
        toast.success('Layanan diperbarui');
      } else {
        await request.post(API_ENDPOINTS.SERVICES.CREATE, form);
        toast.success('Layanan ditambahkan');
      }
      setModalOpen(false);
      fetchServices();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan layanan');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (row) => {
    confirmAction(`Hapus layanan "${row.name}"?`, async () => {
      try {
        await request.delete(API_ENDPOINTS.SERVICES.DELETE(row.id));
        toast.success('Layanan dihapus');
        fetchServices();
      } catch (err) {
        toast.error(err.response?.data?.message || 'Gagal menghapus layanan');
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Layanan & Paket Laundry</h1>
          <p className="text-sm font-medium text-slate-600 mt-0.5">Atur harga kiloan, satuan, express, dan dry clean</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold rounded-xl"
        >
          <Plus className="w-4 h-4" />
          Tambah Layanan
        </button>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPagination((p) => ({ ...p, page: 1 }));
          }}
          placeholder="Cari nama layanan..."
          className="max-w-md"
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
                    <th className="px-4 py-3">Nama Layanan</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Harga</th>
                    <th className="px-4 py-3">Estimasi</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-800">{row.name}</p>
                        <p className="text-xs text-slate-400">{row.description || '-'}</p>
                      </td>
                      <td className="px-4 py-3.5 uppercase text-xs font-semibold text-sky-700">
                        {row.category.replace('_', ' ')}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-800">
                        {formatCurrency(row.price)} / {row.unit}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{row.duration_hours} Jam</td>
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Layanan' : 'Tambah Layanan'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nama Layanan *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <SelectInput
              label="Kategori"
              options={CATEGORY_OPTIONS}
              value={form.category}
              onChange={(val) => setForm({ ...form, category: val })}
              isSearchable={false}
            />
            <SelectInput
              label="Satuan"
              options={UNIT_OPTIONS}
              value={form.unit}
              onChange={(val) => setForm({ ...form, unit: val })}
              isSearchable={false}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Harga (Rp) *</label>
              <input
                type="number"
                required
                min="0"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Estimasi (Jam)</label>
              <input
                type="number"
                min="1"
                value={form.duration_hours}
                onChange={(e) => setForm({ ...form, duration_hours: e.target.value })}
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Deskripsi</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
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
