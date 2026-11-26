import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { apiClient } from '../../services/apiClient';
import { AuthService } from '../../services/authService';
import { NotificationService } from '../../services/notificationService';
import { UserResponse } from '../../types';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [currentUser, setCurrentUser] = useState<UserResponse | null>(AuthService.getCurrentUser());
  const [isHydratingSession, setIsHydratingSession] = useState<boolean>(true);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Subscribe to auth state changes and hydrate session on mount
  useEffect(() => {
    let isMounted = true;

    const unsubscribe = apiClient.onAuthStateChanged((user) => {
      if (isMounted) setCurrentUser(user);
    });

    const hydrate = async () => {
      if (AuthService.isAuthenticated()) {
        try {
          const me = await AuthService.getMe();
          if (isMounted) setCurrentUser(me);
        } catch {
          if (isMounted) setCurrentUser(null);
        }
      } else {
        if (isMounted) setCurrentUser(null);
      }
      if (isMounted) setIsHydratingSession(false);
    };

    hydrate();

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const isAuthRoute = ['/login', '/register', '/forgot-password'].includes(location.pathname);

  // On auth pages, render clean unencumbered layout
  if (isAuthRoute) {
    return <>{children}</>;
  }

  // If restoring session, render minimal loading screen
  if (isHydratingSession && AuthService.isAuthenticated()) {
    return (
      <div className="min-h-screen bg-[#F5F8FC] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-[#0B2A4A] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs font-bold text-[#52667A]">Restoring secure session...</p>
        </div>
      </div>
    );
  }

  const role = (currentUser?.role || 'PATIENT').toLowerCase();

  const notifications = NotificationService.getNotifications();
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleLogout = async () => {
    await AuthService.logout();
    navigate('/login', { replace: true });
  };

  // Role-specific navigation items
  const getNavItems = () => {
    switch (role) {
      case 'doctor':
        return [
          { label: 'Dashboard', path: '/doctor/dashboard', icon: 'dashboard' },
          { label: 'Live Queue', path: '/doctor/queue', icon: 'queue' },
          { label: 'Consultation', path: '/doctor/consultation', icon: 'stethoscope' },
          { label: 'Patients', path: '/doctor/patients', icon: 'groups' },
          { label: 'Notifications', path: '/doctor/notifications', icon: 'notifications' },
          { label: 'Profile', path: '/doctor/profile', icon: 'badge' },
        ];
      case 'staff':
        return [
          { label: 'Dashboard', path: '/staff/dashboard', icon: 'dashboard' },
          { label: 'Queue Console', path: '/staff/queue', icon: 'queue' },
          { label: 'Walk-ins', path: '/staff/walk-ins', icon: 'person_add' },
          { label: 'Appointments', path: '/staff/appointments', icon: 'calendar_today' },
          { label: 'Patients', path: '/staff/patients', icon: 'person_search' },
          { label: 'Notifications', path: '/staff/notifications', icon: 'notifications' },
        ];
      case 'admin':
        return [
          { label: 'Dashboard', path: '/admin/dashboard', icon: 'dashboard' },
          { label: 'Doctors', path: '/admin/doctors', icon: 'stethoscope' },
          { label: 'Staff', path: '/admin/staff', icon: 'badge' },
          { label: 'Departments', path: '/admin/departments', icon: 'domain' },
          { label: 'Availability', path: '/admin/availability', icon: 'schedule' },
          { label: 'Audit Logs', path: '/admin/audit', icon: 'policy' },
          { label: 'Settings', path: '/admin/settings', icon: 'settings' },
        ];
      case 'patient':
      default:
        return [
          { label: 'Dashboard', path: '/patient/dashboard', icon: 'dashboard' },
          { label: 'Find Doctor', path: '/patient/doctors', icon: 'person_search' },
          { label: 'Appointments', path: '/patient/appointments', icon: 'calendar_today' },
          { label: 'Live Queue', path: '/patient/queue', icon: 'queue' },
          { label: 'Medical Records', path: '/patient/records', icon: 'medical_services' },
          { label: 'Documents', path: '/patient/documents', icon: 'description' },
          { label: 'Profile', path: '/patient/profile', icon: 'account_circle' },
        ];
    }
  };

  const navItems = getNavItems();
  const dashboardPath = `/${role}/dashboard`;

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-[#102A43] flex flex-col antialiased">
      {/* Top Navbar */}
      <header className="fixed top-0 left-0 w-full z-50 flex justify-between items-center px-4 sm:px-6 h-16 bg-white border-b border-[#D9E3EE] shadow-xs">
        <div className="flex items-center gap-3">
          <button
            className="md:hidden p-2 text-[#52667A] hover:bg-[#EEF4FA] rounded-lg transition-colors"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Navigation Menu"
          >
            <span className="material-symbols-outlined">{mobileMenuOpen ? 'close' : 'menu'}</span>
          </button>
          <Link
            to={dashboardPath}
            className="font-extrabold text-xl text-[#0B2A4A] flex items-center gap-2 hover:opacity-90 transition-opacity tracking-tight"
          >
            <div className="w-8 h-8 rounded-lg bg-[#0B2A4A] text-white flex items-center justify-center">
              <span className="material-symbols-outlined text-lg">local_hospital</span>
            </div>
            <span>CarePoint</span>
          </Link>
          <span className="role-pill hidden sm:inline-block">
            <span className="capitalize">{role}</span> Portal
          </span>
        </div>

        {/* Global Search */}
        <div className="hidden md:flex items-center justify-center flex-1 max-w-md mx-6">
          <div className="relative w-full">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#718096] text-[18px]">
              search
            </span>
            <input
              type="text"
              placeholder="Search patients, doctors, records, tokens..."
              className="w-full h-9 pl-9 pr-4 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg focus:outline-none focus:border-[#0B2A4A] focus:ring-1 focus:ring-[#0B2A4A] text-xs transition-colors placeholder:text-[#718096]"
            />
          </div>
        </div>

        {/* Top Right Utilities */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Real Authenticated Role Badge */}
          <div className="px-3 py-1.5 bg-[#EEF4FA] text-[#0B2A4A] rounded-lg text-xs font-bold flex items-center gap-1.5 border border-[#D9E3EE]">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span className="capitalize">{role} Portal</span>
          </div>

          {/* Notifications Trigger */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 rounded-lg hover:bg-[#EEF4FA] transition-colors text-[#52667A] relative"
              aria-label="Notifications"
            >
              <span className="material-symbols-outlined text-xl">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#DC2626] rounded-full ring-2 ring-white"></span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-[#D9E3EE] rounded-xl shadow-lg p-3 z-50 max-h-96 overflow-y-auto">
                <div className="flex items-center justify-between border-b border-[#D9E3EE] pb-2 mb-2">
                  <h4 className="font-bold text-xs text-[#102A43]">Notifications</h4>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        NotificationService.markAllNotificationsRead();
                        setShowNotifications(false);
                      }}
                      className="text-[11px] text-[#0B2A4A] font-bold hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-[#52667A] py-4 text-center">No notifications</p>
                ) : (
                  <div className="space-y-2">
                    {notifications.slice(0, 5).map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          NotificationService.markNotificationRead(n.id);
                          setShowNotifications(false);
                          navigate(`/${role}/notifications`);
                        }}
                        className={`p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                          n.read
                            ? 'bg-[#F8FAFC] border-transparent text-[#52667A]'
                            : 'bg-[#EEF4FA] border-[#0B2A4A]/20 text-[#102A43] font-medium'
                        }`}
                      >
                        <div className="font-bold flex justify-between items-center text-[#102A43]">
                          <span>{n.title}</span>
                          <span className="text-[10px] text-[#52667A] font-normal">{n.timestamp}</span>
                        </div>
                        <p className="text-[11px] text-[#52667A] mt-0.5">{n.message}</p>
                      </div>
                    ))}
                    <Link
                      to={`/${role}/notifications`}
                      onClick={() => setShowNotifications(false)}
                      className="block text-center text-xs font-bold text-[#0B2A4A] pt-2 hover:underline"
                    >
                      View All Notifications
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* User Profile Info */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:block text-right">
              <div className="text-xs font-bold text-[#102A43]">{currentUser?.email || 'Authenticated User'}</div>
              <div className="text-[11px] text-[#52667A] capitalize">{role}</div>
            </div>
            <Link
              to={`/${role}/profile`}
              className="w-9 h-9 rounded-full overflow-hidden border border-[#D9E3EE] hover:ring-2 hover:ring-[#0B2A4A] transition-all block flex items-center justify-center bg-[#EEF4FA] text-[#0B2A4A]"
            >
              <span className="material-symbols-outlined text-xl">person</span>
            </Link>
          </div>
        </div>
      </header>

      {/* App Body with Sidebar & Content */}
      <div className="flex h-full pt-16 flex-1">
        {/* Desktop SideNavBar */}
        <aside className="fixed left-0 top-16 h-[calc(100vh-64px)] w-60 flex-col py-6 px-4 bg-white border-r border-[#D9E3EE] z-40 hidden md:flex">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#52667A] px-3 mb-3">
            {role} Portal Navigation
          </div>

          <nav className="flex-1 overflow-y-auto space-y-1">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path) && item.path !== `/${role}/dashboard`);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#EEF4FA] text-[#0B2A4A] font-bold border border-[#D9E3EE]'
                      : 'text-[#52667A] hover:bg-[#F8FAFC] hover:text-[#102A43]'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto pt-4 border-t border-[#D9E3EE] space-y-1">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-2 text-xs font-bold text-[#DC2626] hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg">logout</span>
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* Mobile Menu Drawer Overlay */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-50 md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="w-64 bg-white h-full pt-16 p-4 border-r border-[#D9E3EE] flex flex-col justify-between"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#52667A] mb-4 pb-2 border-b border-[#D9E3EE]">
                  {role} Portal
                </div>
                <nav className="space-y-1">
                  {navItems.map((item) => {
                    const isActive = location.pathname === item.path;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                          isActive
                            ? 'bg-[#EEF4FA] text-[#0B2A4A] font-bold'
                            : 'text-[#52667A] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <span className="material-symbols-outlined text-lg">{item.icon}</span>
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 px-3 py-2 text-xs font-bold text-[#DC2626] hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">logout</span>
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 md:ml-60 p-4 sm:p-6 overflow-y-auto bg-[#F5F8FC] min-h-[calc(100vh-64px)] pb-24 md:pb-8">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 w-full h-16 bg-white border-t border-[#D9E3EE] z-40 md:hidden flex justify-around items-center">
        {navItems.slice(0, 4).map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center justify-center w-full h-full text-[11px] font-semibold transition-colors ${
                isActive ? 'text-[#0B2A4A] font-bold' : 'text-[#52667A]'
              }`}
            >
              <div className={isActive ? 'bg-[#EEF4FA] px-3 py-0.5 rounded-full' : ''}>
                <span className="material-symbols-outlined text-xl">{item.icon}</span>
              </div>
              <span className="truncate max-w-[70px]">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
