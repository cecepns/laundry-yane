import { useState, useCallback } from 'react';
import ReceiptPrinterEncoder from '@point-of-sale/receipt-printer-encoder';
import toast from 'react-hot-toast';
import { formatCurrency, formatDateTime } from '@/utils/format';

export function useThermalPrinter() {
  const [device, setDevice] = useState(null);
  const [characteristic, setCharacteristic] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  const isSupported = typeof navigator !== 'undefined' && 'bluetooth' in navigator;

  const connect = useCallback(async () => {
    if (!isSupported) {
      toast.error('Browser tidak mendukung Web Bluetooth. Gunakan Chrome/Edge di Android atau Desktop.');
      return null;
    }
    setIsConnecting(true);
    try {
      const selectedDevice = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          '000018f0-0000-1000-8000-00805f9b34fb',
          '49535343-fe7d-4ae5-8fa9-9fafd205e455',
          'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
        ],
      });
      const server = await selectedDevice.gatt.connect();
      const services = await server.getPrimaryServices();
      let writeChar = null;

      for (const service of services) {
        const chars = await service.getCharacteristics();
        for (const char of chars) {
          if (char.properties.write || char.properties.writeWithoutResponse) {
            writeChar = char;
            break;
          }
        }
        if (writeChar) break;
      }

      if (!writeChar) {
        throw new Error('Karakteristik tulis printer tidak ditemukan');
      }

      setDevice(selectedDevice);
      setCharacteristic(writeChar);
      toast.success(`Terhubung ke ${selectedDevice.name || 'Printer Thermal'}`);
      return writeChar;
    } catch (err) {
      if (err.name !== 'NotFoundError') {
        toast.error(err.message || 'Gagal menghubungkan printer Bluetooth');
      }
      return null;
    } finally {
      setIsConnecting(false);
    }
  }, [isSupported]);

  const disconnect = useCallback(() => {
    if (device?.gatt?.connected) {
      device.gatt.disconnect();
    }
    setDevice(null);
    setCharacteristic(null);
    toast.success('Printer Bluetooth diputuskan');
  }, [device]);

  const printReceipt = useCallback(
    async (transaction, shopSettings = {}) => {
      let activeChar = characteristic;
      if (!activeChar) {
        activeChar = await connect();
        if (!activeChar) return false;
      }

      setIsPrinting(true);
      try {
        const is80mm = shopSettings.printer_width === '80';
        const columns = is80mm ? 42 : 32;
        const maxChars = is80mm ? 42 : 30;
        const divider = '-'.repeat(maxChars);
        const encoder = new ReceiptPrinterEncoder({ columns });

        const shopName = shopSettings.shop_name || 'CleanWash Laundry';
        const shopAddress = shopSettings.shop_address || '';
        const shopPhone = shopSettings.shop_phone || '';
        const footer = shopSettings.receipt_footer || 'Terima kasih telah mencuci di tempat kami!';

        const wrapText = (text, width) => {
          const words = String(text || '').split(/\s+/).filter(Boolean);
          const lines = [];
          let current = '';
          for (const word of words) {
            if (!current) {
              current = word;
            } else if ((current + ' ' + word).length <= width) {
              current += ' ' + word;
            } else {
              lines.push(current);
              current = word;
            }
          }
          if (current) lines.push(current);
          return lines;
        };

        let builder = encoder
          .initialize()
          .codepage('cp437')
          .align('center')
          .bold(true);

        wrapText(shopName, maxChars).forEach((l) => {
          builder = builder.line(l);
        });
        builder = builder.bold(false);

        if (shopAddress) {
          wrapText(shopAddress, maxChars).forEach((l) => {
            builder = builder.line(l);
          });
        }
        if (shopPhone) {
          wrapText(`Telp: ${shopPhone}`, maxChars).forEach((l) => {
            builder = builder.line(l);
          });
        }

        builder = builder
          .line(divider)
          .align('left')
          .line(`No   : ${transaction.invoice_number}`)
          .line(`Tgl  : ${formatDateTime(transaction.created_at)}`)
          .line(`Kasir: ${transaction.cashier_name || '-'}`)
          .line(`Plg  : ${transaction.customer_name}`)
          .line(divider);

        (transaction.items || []).forEach((item) => {
          const itemLine = ` ${item.quantity} ${item.unit} x ${formatCurrency(item.price)} = ${formatCurrency(item.subtotal)}`;
          builder = builder.line(item.service_name);
          if (itemLine.length <= maxChars) {
            builder = builder.line(itemLine);
          } else {
            builder = builder
              .line(` ${item.quantity} ${item.unit} x ${formatCurrency(item.price)}`)
              .line(` = ${formatCurrency(item.subtotal)}`);
          }
        });

        builder = builder
          .line(divider)
          .line(`Subtotal : ${formatCurrency(transaction.subtotal)}`)
          .line(`Diskon   : ${formatCurrency(transaction.discount)}`)
          .bold(true)
          .line(`TOTAL    : ${formatCurrency(transaction.total_amount)}`)
          .bold(false)
          .line(`Dibayar  : ${formatCurrency(transaction.paid_amount)}`)
          .line(`Status   : ${String(transaction.payment_status || '').toUpperCase().replace('_', ' ')}`)
          .line(divider)
          .align('center');

        wrapText(footer, maxChars).forEach((l) => {
          builder = builder.line(l);
        });

        builder = builder
          .newline()
          .newline()
          .newline()
          .cut();

        const data = builder.encode();
        const chunkSize = 100;
        for (let i = 0; i < data.length; i += chunkSize) {
          const chunk = data.slice(i, i + chunkSize);
          await activeChar.writeValue(chunk);
        }

        toast.success('Struk berhasil dicetak!');
        return true;
      } catch (err) {
        toast.error(err.message || 'Gagal mencetak struk');
        return false;
      } finally {
        setIsPrinting(false);
      }
    },
    [characteristic, connect]
  );

  return {
    isSupported,
    isConnected: Boolean(characteristic && device?.gatt?.connected),
    deviceName: device?.name || null,
    isConnecting,
    isPrinting,
    connect,
    disconnect,
    printReceipt,
  };
}
