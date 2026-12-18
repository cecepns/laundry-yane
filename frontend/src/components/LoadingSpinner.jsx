import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ text = 'Memuat data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-2.5 text-slate-500">
      <Loader2 className="w-7 h-7 animate-spin text-sky-600" />
      <span className="text-xs font-medium">{text}</span>
    </div>
  );
}
