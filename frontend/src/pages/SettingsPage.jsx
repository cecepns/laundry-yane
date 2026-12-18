import React, { useState, useEffect } from 'react';
import { Save, Bluetooth } from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import LoadingSpinner from '@/components/LoadingSpinner';
import SelectInput from '@/components/SelectInput';

const PRINTER_WIDTH_OPTIONS = [
  { value: '58', label: '58 mm (Kecil / Standar)' },
  { value: '80', label: '80 mm (Lebar)' },
];

export default function SettingsPage({ printer }) {
  const [form, setForm] = useState({
    shop_name: '',
    shop_address: '',
    shop_phone: '',
    receipt_footer: '',
    printer_width: '58',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    request
      .get(API_ENDPOINTS.SETTINGS.GET)
      .then((res) => setForm(res.data || {}))
      .catch(() => toast.error('Gagal memuat pengaturan'))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await request.put(API_ENDPOINTS.SETTINGS.UPDATE, form);
      toast.success('Pengaturan toko berhasil disimpan');
    } catch {
      toast.error('Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Pengaturan Toko & Printer</h1>
        <p className="text-sm font-medium text-slate-600 mt-0.5">Sesuaikan informasi struk dan koneksi printer thermal Bluetooth</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Nama Laundry</label>
          <input
            type="text"
            required
            value={form.shop_name || ''}
            onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
            className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Alamat Laundry</label>
          <textarea
            rows={2}
            value={form.shop_address || ''}
            onChange={(e) => setForm({ ...form, shop_address: e.target.value })}
            className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">No. Telepon / WhatsApp</label>
          <input
            type="text"
            value={form.shop_phone || ''}
            onChange={(e) => setForm({ ...form, shop_phone: e.target.value })}
            className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Footer Struk (Ucapan di Akhir Struk)</label>
          <input
            type="text"
            value={form.receipt_footer || ''}
            onChange={(e) => setForm({ ...form, receipt_footer: e.target.value })}
            className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
          />
        </div>
        <SelectInput
          label="Ukuran Kertas Printer Thermal"
          options={PRINTER_WIDTH_OPTIONS}
          value={form.printer_width || '58'}
          onChange={(val) => setForm({ ...form, printer_width: val || '58' })}
          isSearchable={false}
        />

        <div className="pt-2 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold rounded-xl disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>

          <button
            type="button"
            onClick={() => (printer?.isConnected ? printer.disconnect() : printer?.connect())}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-xl"
          >
            <Bluetooth className="w-4 h-4" />
            {printer?.isConnected ? 'Putuskan Printer' : 'Test Koneksi Printer Bluetooth'}
          </button>
        </div>
      </form>
    </div>
  );
}
