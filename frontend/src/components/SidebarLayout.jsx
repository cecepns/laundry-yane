import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  ClipboardList,
  Users,
  Sparkles,
  CreditCard,
  Wallet,
  BarChart3,
  UserCog,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Shirt,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function SidebarLayout({ children }) {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    operasional: true,
    keuangan: true,
    manajemen: true,
  });

  const toggleGroup = (key) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const menuGroups = [
    {
      key: 'utama',
      label: null,
      items: [
        { to: '/', icon: LayoutDashboard, label: 'Dashboard', roles: ['admin', 'pegawai'] },
      ],
    },
    {
      key: 'operasional',
      label: 'Operasional Kasir',
      items: [
        { to: '/pos', icon: ShoppingBag, label: 'Kasir / Transaksi', roles: ['admin', 'pegawai'] },
        { to: '/transactions', icon: ClipboardList, label: 'Riwayat Cucian', roles: ['admin', 'pegawai'] },
        { to: '/customers', icon: Users, label: 'Pelanggan', roles: ['admin', 'pegawai'] },
      ],
    },
    {
      key: 'keuangan',
      label: 'Keuangan',
      items: [
        { to: '/payments', icon: CreditCard, label: 'Pembayaran', roles: ['admin', 'pegawai'] },
        { to: '/expenses', icon: Wallet, label: 'Pengeluaran', roles: ['admin', 'pegawai'] },
        { to: '/reports', icon: BarChart3, label: 'Laporan Keuangan', roles: ['admin'] },
      ],
    },
    {
      key: 'manajemen',
      label: 'Manajemen & Sistem',
      items: [
        { to: '/services', icon: Sparkles, label: 'Layanan & Paket', roles: ['admin'] },
        { to: '/users', icon: UserCog, label: 'Pegawai', roles: ['admin'] },
        { to: '/settings', icon: Settings, label: 'Pengaturan', roles: ['admin'] },
      ],
    },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-[100dvh] bg-slate-900 text-slate-100 border-r border-slate-800 flex flex-col transition-all duration-300 ease-in-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-20' : 'lg:w-64'} w-64`}
      >
        {/* Brand */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Shirt className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div className="truncate">
                <h1 className="text-sm font-bold text-white leading-tight">CleanWash</h1>
                <p className="text-[11px] text-slate-400">Laundry POS</p>
              </div>
            )}
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            title={collapsed ? 'Perluas Sidebar' : 'Kecilkan Sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-3">
          {menuGroups.map((group) => {
            const visibleItems = group.items.filter((item) => item.roles.includes(user?.role));
            if (visibleItems.length === 0) return null;

            const isGroupOpen = group.label ? openGroups[group.key] : true;

            return (
              <div key={group.key} className="space-y-1">
                {group.label && !collapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isGroupOpen ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                  </button>
                )}

                {(isGroupOpen || collapsed) && (
                  <div className="space-y-1">
                    {visibleItems.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                            isActive
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`
                        }
                      >
                        <item.icon className="w-5 h-5 shrink-0" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* User & Logout */}
        <div className="p-3 border-t border-slate-800 space-y-2">
          {!collapsed && (
            <div className="px-3 py-2 bg-slate-800/70 rounded-xl">
              <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
              <p className="text-[11px] text-slate-400 capitalize">
                {isAdmin ? 'Owner / Admin' : 'Pegawai Kasir'}
              </p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!collapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-xl lg:hidden"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden lg:block text-sm text-slate-600">
            Selamat datang kembali, <strong className="text-slate-900">{user?.name}</strong>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <span className="text-sm font-bold text-slate-800">CleanWash POS</span>
          </div>

          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors lg:hidden"
            title="Keluar"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
