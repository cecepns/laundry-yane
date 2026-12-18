import React from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle } from 'lucide-react';

export const confirmAction = (message, onConfirm) => {
  toast(
    (t) => (
      <div className="flex flex-col gap-3 min-w-[260px]">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-sm text-slate-100 font-medium">{message}</p>
        </div>
        <div className="flex justify-end gap-2">
          <button
            onClick={() => toast.dismiss(t.id)}
            className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-700 rounded-lg transition-colors"
          >
            Batal
          </button>
          <button
            onClick={() => {
              toast.dismiss(t.id);
              onConfirm();
            }}
            className="px-3 py-1.5 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors"
          >
            Ya, Lanjutkan
          </button>
        </div>
      </div>
    ),
    { duration: 6000, style: { background: '#1e293b', padding: '14px' } }
  );
};
