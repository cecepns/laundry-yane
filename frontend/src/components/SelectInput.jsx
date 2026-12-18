import React from 'react';
import Select from 'react-select';

const customStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: '42px',
    borderRadius: '0.75rem',
    borderColor: state.isFocused ? '#0284c7' : '#e2e8f0',
    boxShadow: state.isFocused ? '0 0 0 2px rgba(2, 132, 199, 0.15)' : 'none',
    '&:hover': { borderColor: '#cbd5e1' },
    backgroundColor: '#ffffff',
    fontSize: '0.875rem',
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 9999,
  }),
  menu: (base) => ({
    ...base,
    borderRadius: '0.75rem',
    overflow: 'hidden',
    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
    zIndex: 50,
  }),
  option: (base, state) => ({
    ...base,
    fontSize: '0.875rem',
    backgroundColor: state.isSelected
      ? '#0284c7'
      : state.isFocused
      ? '#f0f9ff'
      : '#ffffff',
    color: state.isSelected ? '#ffffff' : '#1e293b',
    cursor: 'pointer',
  }),
  placeholder: (base) => ({
    ...base,
    color: '#94a3b8',
  }),
};

export default function SelectInput({
  label,
  options = [],
  value,
  onChange,
  placeholder = 'Pilih...',
  isClearable = false,
  isSearchable = true,
  isDisabled = false,
  className = '',
}) {
  const selectedOption = options.find((opt) => opt.value === value) || null;

  return (
    <div className={className}>
      {label && <label className="block text-xs font-medium text-slate-600 mb-1.5">{label}</label>}
      <Select
        options={options}
        value={selectedOption}
        onChange={(opt) => onChange(opt ? opt.value : '')}
        placeholder={placeholder}
        isClearable={isClearable}
        isSearchable={isSearchable}
        isDisabled={isDisabled}
        styles={customStyles}
        menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
        noOptionsMessage={() => 'Tidak ada data'}
      />
    </div>
  );
}
