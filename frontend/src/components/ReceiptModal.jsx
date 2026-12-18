import React from 'react';
import { Bluetooth, Printer } from 'lucide-react';
import Modal from './Modal';
import { formatCurrency, formatDateTime } from '@/utils/format';

export default function ReceiptModal({
  isOpen,
  onClose,
  transaction,
  settings = {},
  printer,
}) {
  if (!transaction) return null;

  const handleBluetoothPrint = () => {
    printer?.printReceipt(transaction, settings);
  };

  const handleBrowserPrint = () => {
    window.print();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Struk Transaksi Laundry" maxWidth="max-w-md">
      <div
        id="thermal-receipt-print"
        className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-5 font-mono text-xs text-slate-800 space-y-2"
      >
        <div className="text-center space-y-0.5">
          <p className="font-bold text-sm">{settings.shop_name || 'CleanWash Laundry'}</p>
          {settings.shop_address && <p className="text-[11px] text-slate-600">{settings.shop_address}</p>}
          {settings.shop_phone && <p className="text-[11px] text-slate-600">Telp: {settings.shop_phone}</p>}
        </div>

        <div className="border-t border-dashed border-slate-300 pt-2 space-y-0.5">
          <div className="flex justify-between">
            <span>No:</span>
            <span className="font-semibold">{transaction.invoice_number}</span>
          </div>
          <div className="flex justify-between">
            <span>Tgl:</span>
            <span>{formatDateTime(transaction.created_at)}</span>
          </div>
          <div className="flex justify-between">
            <span>Kasir:</span>
            <span>{transaction.cashier_name || '-'}</span>
          </div>
          <div className="flex justify-between">
            <span>Pelanggan:</span>
            <span className="font-semibold">{transaction.customer_name}</span>
          </div>
        </div>

        <div className="border-t border-dashed border-slate-300 pt-2 space-y-1.5">
          {(transaction.items || []).map((item, idx) => (
            <div key={idx}>
              <p className="font-semibold">{item.service_name}</p>
              <div className="flex justify-between text-slate-600">
                <span>
                  {item.quantity} {item.unit} x {formatCurrency(item.price)}
                </span>
                <span className="text-slate-800 font-medium">{formatCurrency(item.subtotal)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-dashed border-slate-300 pt-2 space-y-1">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatCurrency(transaction.subtotal)}</span>
          </div>
          {Number(transaction.discount) > 0 && (
            <div className="flex justify-between text-rose-600">
              <span>Diskon</span>
              <span>-{formatCurrency(transaction.discount)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm pt-1">
            <span>TOTAL</span>
            <span>{formatCurrency(transaction.total_amount)}</span>
          </div>
          <div className="flex justify-between">
            <span>Dibayar</span>
            <span>{formatCurrency(transaction.paid_amount)}</span>
          </div>
          <div className="flex justify-between">
            <span>Status</span>
            <span className="uppercase font-semibold">
              {String(transaction.payment_status || '').replace('_', ' ')}
            </span>
          </div>
        </div>

        {transaction.notes && (
          <div className="border-t border-dashed border-slate-300 pt-2 text-[11px] text-slate-600">
            Catatan: {transaction.notes}
          </div>
        )}

        <div className="border-t border-dashed border-slate-300 pt-3 text-center text-[11px] text-slate-600">
          {settings.receipt_footer || 'Terima kasih telah mencuci di tempat kami!'}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5 mt-5">
        <button
          onClick={handleBluetoothPrint}
          disabled={printer?.isPrinting || printer?.isConnecting}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-60"
        >
          <Bluetooth className="w-4 h-4" />
          {printer?.isPrinting ? 'Mencetak...' : 'Cetak Bluetooth Thermal'}
        </button>
        <button
          onClick={handleBrowserPrint}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-xl transition-colors"
        >
          <Printer className="w-4 h-4" />
          Print Biasa
        </button>
      </div>
    </Modal>
  );
}
