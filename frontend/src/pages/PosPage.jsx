import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Minus, Trash2, ShoppingCart, UserPlus, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { formatCurrency } from '@/utils/format';
import SelectInput from '@/components/SelectInput';
import Modal from '@/components/Modal';
import ReceiptModal from '@/components/ReceiptModal';
import LoadingSpinner from '@/components/LoadingSpinner';

const CATEGORY_OPTIONS = [
  { value: '', label: 'Semua Kategori' },
  { value: 'kiloan', label: 'Kiloan' },
  { value: 'satuan', label: 'Satuan' },
  { value: 'express', label: 'Express' },
  { value: 'dry_clean', label: 'Dry Clean' },
];

const PAYMENT_METHODS = [
  { value: 'tunai', label: 'Tunai (Cash)' },
  { value: 'qris', label: 'QRIS' },
  { value: 'transfer', label: 'Transfer Bank' },
  { value: 'ewallet', label: 'E-Wallet' },
];

export default function PosPage({ printer }) {
  const [customers, setCustomers] = useState([]);
  const [services, setServices] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);

  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [cart, setCart] = useState([]);
  const [discount, setDiscount] = useState(0);
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('tunai');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [customerModal, setCustomerModal] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', address: '' });
  const [receiptTx, setReceiptTx] = useState(null);

  const fetchInitialData = async () => {
    try {
      const [custRes, servRes, setRes] = await Promise.all([
        request.get(API_ENDPOINTS.CUSTOMERS.LIST, { limit: 100 }),
        request.get(API_ENDPOINTS.SERVICES.LIST, { limit: 100, activeOnly: true }),
        request.get(API_ENDPOINTS.SETTINGS.GET),
      ]);
      setCustomers(custRes.data || []);
      setServices(servRes.data || []);
      setSettings(setRes.data || {});
    } catch {
      toast.error('Gagal memuat data kasir');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  const customerOptions = useMemo(
    () => customers.map((c) => ({ value: c.id, label: `${c.name} (${c.phone})` })),
    [customers]
  );

  const filteredServices = useMemo(() => {
    if (!categoryFilter) return services;
    return services.filter((s) => s.category === categoryFilter);
  }, [services, categoryFilter]);

  const addToCart = (service) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.service_id === service.id);
      if (existing) {
        return prev.map((i) =>
          i.service_id === service.id ? { ...i, quantity: Number(i.quantity) + 1 } : i
        );
      }
      return [
        ...prev,
        {
          service_id: service.id,
          name: service.name,
          unit: service.unit,
          price: Number(service.price),
          quantity: 1,
        },
      ];
    });
  };

  const updateQty = (serviceId, qty) => {
    const val = Math.max(0.1, Number(qty) || 0);
    setCart((prev) => prev.map((i) => (i.service_id === serviceId ? { ...i, quantity: val } : i)));
  };

  const removeFromCart = (serviceId) => {
    setCart((prev) => prev.filter((i) => i.service_id !== serviceId));
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalAmount = Math.max(0, subtotal - (Number(discount) || 0));
  const changeAmount = Math.max(0, (Number(paidAmount) || 0) - totalAmount);

  const handleQuickAddCustomer = async (e) => {
    e.preventDefault();
    if (!newCustomer.name || !newCustomer.phone) {
      toast.error('Nama dan No HP wajib diisi');
      return;
    }
    try {
      const res = await request.post(API_ENDPOINTS.CUSTOMERS.CREATE, newCustomer);
      toast.success('Pelanggan ditambahkan');
      setCustomers((prev) => [res.data, ...prev]);
      setSelectedCustomer(res.data.id);
      setCustomerModal(false);
      setNewCustomer({ name: '', phone: '', address: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menambah pelanggan');
    }
  };

  const handleSubmitTransaction = async () => {
    if (!selectedCustomer) {
      toast.error('Pilih pelanggan terlebih dahulu');
      return;
    }
    if (cart.length === 0) {
      toast.error('Pilih minimal 1 layanan laundry');
      return;
    }

    setSubmitting(true);
    try {
      const res = await request.post(API_ENDPOINTS.TRANSACTIONS.CREATE, {
        customer_id: selectedCustomer,
        items: cart.map((i) => ({ service_id: i.service_id, quantity: i.quantity })),
        discount: Number(discount) || 0,
        paid_amount: Number(paidAmount) || 0,
        payment_method: paymentMethod,
        notes,
      });
      toast.success('Transaksi berhasil disimpan!');
      setReceiptTx(res.data);
      setCart([]);
      setDiscount(0);
      setPaidAmount('');
      setNotes('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan transaksi');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Kasir Laundry (POS)</h1>
        <p className="text-sm font-medium text-slate-600 mt-0.5">Buat transaksi baru dan cetak struk thermal</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Services */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">Pilih Layanan Laundry</h2>
            <div className="w-full sm:w-56">
              <SelectInput
                options={CATEGORY_OPTIONS}
                value={categoryFilter}
                onChange={setCategoryFilter}
                placeholder="Filter Kategori"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredServices.map((service) => (
              <button
                key={service.id}
                type="button"
                onClick={() => addToCart(service)}
                className="text-left bg-white p-4 rounded-2xl border border-slate-200/80 hover:border-sky-500 hover:shadow-md transition-all group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block px-2 py-0.5 text-[10px] font-semibold uppercase rounded-md bg-sky-50 text-sky-700 mb-1.5">
                      {service.category.replace('_', ' ')}
                    </span>
                    <h3 className="text-sm font-semibold text-slate-800 group-hover:text-sky-700">
                      {service.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">Estimasi {service.duration_hours} jam</p>
                  </div>
                  <div className="w-8 h-8 rounded-xl bg-slate-50 group-hover:bg-sky-600 group-hover:text-white flex items-center justify-center text-slate-500 transition-colors shrink-0">
                    <Plus className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-sm font-bold text-sky-600 mt-3">
                  {formatCurrency(service.price)}{' '}
                  <span className="text-xs font-normal text-slate-400">/ {service.unit}</span>
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Cart & Checkout */}
        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 sticky top-20">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-sky-600" />
              <h2 className="text-sm font-semibold text-slate-800">Keranjang Cucian</h2>
            </div>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700">
              {cart.length} Item
            </span>
          </div>

          {/* Customer */}
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <SelectInput
                label="Pelanggan"
                options={customerOptions}
                value={selectedCustomer}
                onChange={setSelectedCustomer}
                placeholder="Cari / pilih pelanggan..."
              />
            </div>
            <button
              type="button"
              onClick={() => setCustomerModal(true)}
              className="h-[42px] px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl flex items-center justify-center transition-colors"
              title="Tambah Pelanggan Baru"
            >
              <UserPlus className="w-4 h-4" />
            </button>
          </div>

          {/* Cart Items */}
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">Belum ada layanan dipilih</p>
            ) : (
              cart.map((item) => (
                <div key={item.service_id} className="p-3 bg-slate-50 rounded-xl flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-800 truncate">{item.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {formatCurrency(item.price)} / {item.unit}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQty(item.service_id, Number(item.quantity) - 0.5)}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={item.quantity}
                      onChange={(e) => updateQty(item.service_id, e.target.value)}
                      className="w-14 h-7 text-center text-xs font-semibold bg-white border border-slate-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => updateQty(item.service_id, Number(item.quantity) + 0.5)}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.service_id)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg ml-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Summary & Payment */}
          <div className="border-t border-slate-100 pt-3 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Diskon (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-full h-[42px] px-3 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
                />
              </div>
              <SelectInput
                label="Metode Bayar"
                options={PAYMENT_METHODS}
                value={paymentMethod}
                onChange={setPaymentMethod}
                isSearchable={false}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Nominal Bayar (Rp)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="0 (jika bayar nanti)"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="w-full h-[42px] px-3 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Catatan</label>
                <input
                  type="text"
                  placeholder="Parfum, pisah warna..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full h-[42px] px-3 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
                />
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-800 text-base">
                <span>Total Bayar</span>
                <span className="text-sky-600">{formatCurrency(totalAmount)}</span>
              </div>
              {Number(paidAmount) > totalAmount && (
                <div className="flex justify-between text-emerald-600 font-medium text-xs">
                  <span>Kembalian</span>
                  <span>{formatCurrency(changeAmount)}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={submitting || cart.length === 0}
              onClick={handleSubmitTransaction}
              className="w-full h-11 bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Menyimpan...' : 'Simpan & Cetak Struk'}
            </button>
          </div>
        </div>
      </div>

      {/* Quick Add Customer Modal */}
      <Modal isOpen={customerModal} onClose={() => setCustomerModal(false)} title="Tambah Pelanggan Baru">
        <form onSubmit={handleQuickAddCustomer} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nama Pelanggan *</label>
            <input
              type="text"
              required
              value={newCustomer.name}
              onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">No. HP / WhatsApp *</label>
            <input
              type="text"
              required
              value={newCustomer.phone}
              onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Alamat</label>
            <textarea
              rows={2}
              value={newCustomer.address}
              onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })}
              className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCustomerModal(false)}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl"
            >
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* Receipt Modal */}
      <ReceiptModal
        isOpen={Boolean(receiptTx)}
        onClose={() => setReceiptTx(null)}
        transaction={receiptTx}
        settings={settings}
        printer={printer}
      />
    </div>
  );
}
