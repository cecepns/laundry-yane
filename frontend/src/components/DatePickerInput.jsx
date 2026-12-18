import React from 'react';
import DatePicker from 'react-datepicker';
import { Calendar } from 'lucide-react';

export default function DatePickerInput({
  label,
  selected,
  onChange,
  placeholder = 'Pilih tanggal',
  isClearable = true,
  className = '',
}) {
  return (
    <div className={className}>
      {label && <label className="block text-xs font-medium text-slate-600 mb-1.5">{label}</label>}
      <div className="relative">
        <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
        <DatePicker
          selected={selected ? new Date(selected) : null}
          onChange={onChange}
          dateFormat="dd/MM/yyyy"
          placeholderText={placeholder}
          isClearable={isClearable}
          className="w-full h-[42px] pl-9 pr-8 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 text-slate-700"
        />
      </div>
    </div>
  );
}
