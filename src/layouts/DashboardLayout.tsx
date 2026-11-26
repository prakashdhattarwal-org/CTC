import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Database,
  FilePlus2,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  Truck,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { CtcLogo } from '@/src/components/CtcLogo';
import { useAuth } from '@/src/context/AuthContext';
import { useData } from '@/src/context/DataContext';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/entries/new': 'Add Vehicle Entry',
  '/records': 'Vehicle Records',
  '/vehicles': 'Vehicle Management',
  '/reports': 'Reports & Analytics',
  '/master-data': 'Master Data Management',
  '/users': 'User Management',
  '/activity-logs': 'Activity Logs & Audit Trail',
  '/settings': 'Application Settings',
};

export const DashboardLayout: React.FC = () => {
  const { profile, isAdmin, logout } = useAuth();
  const { isOnline, hasPendingWrites } = useData();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const pageTitle = location.pathname.startsWith('/receipt/')
    ? 'Transport Entry Receipt'
    : location.pathname.startsWith('/entries/edit/')
      ? 'Edit Vehicle Entry'
      : ROUTE_TITLES[location.pathname] ?? 'CTC Transport';

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, adminOnly: false, end: true },
    { to: '/entries/new', label: 'Add Vehicle Entry', icon: FilePlus2, adminOnly: false },
    { to: '/records', label: 'Vehicle Records', icon: FileSpreadsheet, adminOnly: false },
    { to: '/vehicles', label: 'Vehicle Management', icon: Truck, adminOnly: false },
    { to: '/reports', label: 'Reports', icon: BarChart3, adminOnly: false },
    { to: '/master-data', label: 'Master Data', icon: Database, adminOnly: false },
    { to: '/users', label: 'User Management', icon: Users, adminOnly: true },
    { to: '/activity-logs', label: 'Activity Logs', icon: Activity, adminOnly: true },
    { to: '/settings', label: 'Settings', icon: Settings, adminOnly: false },
  ].filter((item) => !item.adminOnly || isAdmin);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-blue-800 text-white'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Navy Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-900 text-white border-r border-slate-800 no-print">
        <div className="h-16 flex items-center px-5 border-b border-slate-800">
          <Link to="/" className="focus:outline-none">
            <CtcLogo darkBg />
          </Link>
        </div>

        {renderNavLinks()}

        <div className="p-3 border-t border-slate-800 space-y-2">
          <div className="px-3 py-2 rounded-lg bg-slate-800/60">
            <div className="text-xs font-medium text-white truncate">{profile?.fullName}</div>
            <div className="text-[11px] text-slate-400 truncate mt-0.5">
              {profile?.role === 'admin' ? 'Administrator' : 'Operator'} · {profile?.email}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Collapsible Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-slate-900 text-white flex flex-col shadow-2xl">
            <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800">
              <CtcLogo darkBg />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-slate-300 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(() => setDrawerOpen(false))}
            <div className="p-3 border-t border-slate-800 space-y-2">
              <div className="px-3 py-2 rounded-lg bg-slate-800/60">
                <div className="text-xs font-medium text-white truncate">{profile?.fullName}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {profile?.role === 'admin' ? 'Administrator' : 'Operator'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">CTC</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              className={`hidden sm:flex items-center gap-1.5 text-xs font-medium ${
                !isOnline
                  ? 'text-red-700'
                  : hasPendingWrites
                    ? 'text-amber-700'
                    : 'text-slate-500'
              }`}
              title={
                !isOnline
                  ? 'Network disconnected — changes will sync once back online'
                  : hasPendingWrites
                    ? 'Syncing local changes to Firestore'
                    : 'Connected to Firestore'
              }
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span className="whitespace-nowrap">
                {!isOnline ? 'Offline' : hasPendingWrites ? 'Syncing' : 'Live Sync'}
              </span>
            </div>

            <Link
              to="/entries/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Entry</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
