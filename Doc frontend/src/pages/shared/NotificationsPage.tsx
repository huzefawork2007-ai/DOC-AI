import React, { useState } from 'react';
import { NotificationService } from '../../services/notificationService';
import { NotificationItem } from '../../types';

export const NotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    NotificationService.getNotifications()
  );
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');

  const filtered = notifications.filter((n) => filter === 'ALL' || !n.read);

  const handleMarkAllRead = () => {
    NotificationService.markAllNotificationsRead();
    setNotifications(NotificationService.getNotifications());
  };

  const handleMarkRead = (id: string) => {
    NotificationService.markNotificationRead(id);
    setNotifications(NotificationService.getNotifications());
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto antialiased">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Notification Center</h1>
          <p className="text-xs text-[#52667A] mt-1">
            System announcements, queue alerts, and consultation updates for your portal.
          </p>
        </div>
        <button
          onClick={handleMarkAllRead}
          className="px-4 py-2 bg-[#EEF4FA] hover:bg-[#D9E3EE] text-[#0B2A4A] font-bold text-xs rounded-lg transition-colors border border-[#D9E3EE]"
        >
          Mark All as Read
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[#D9E3EE] pb-2">
        <button
          onClick={() => setFilter('ALL')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
            filter === 'ALL'
              ? 'bg-[#0B2A4A] text-white shadow-xs'
              : 'bg-[#EEF4FA] text-[#52667A] hover:bg-[#D9E3EE]'
          }`}
        >
          All Notifications ({notifications.length})
        </button>
        <button
          onClick={() => setFilter('UNREAD')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
            filter === 'UNREAD'
              ? 'bg-[#0B2A4A] text-white shadow-xs'
              : 'bg-[#EEF4FA] text-[#52667A] hover:bg-[#D9E3EE]'
          }`}
        >
          Unread ({notifications.filter((n) => !n.read).length})
        </button>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#D9E3EE] rounded-xl p-8 text-center text-xs text-[#52667A] shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
            No notifications to display.
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              onClick={() => handleMarkRead(n.id)}
              className={`p-4 rounded-xl border transition-all cursor-pointer ${
                n.read
                  ? 'bg-white border-[#D9E3EE] text-[#52667A]'
                  : 'bg-[#EEF4FA] border-[#0B2A4A]/30 text-[#102A43] shadow-xs'
              }`}
            >
              <div className="flex justify-between items-start gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      n.read ? 'bg-[#F8FAFC] text-[#52667A]' : 'bg-[#0B2A4A] text-white'
                    }`}
                  >
                    <span className="material-symbols-outlined text-base">
                      {n.type === 'queue'
                        ? 'queue'
                        : n.type === 'prescription'
                        ? 'medication'
                        : n.type === 'report'
                        ? 'description'
                        : 'notifications'}
                    </span>
                  </div>
                  <div>
                    <h3 className={`text-xs ${n.read ? 'font-semibold' : 'font-extrabold text-[#102A43]'}`}>
                      {n.title}
                    </h3>
                    <p className="text-xs text-[#52667A] mt-0.5 leading-relaxed">{n.message}</p>
                  </div>
                </div>
                <span className="text-[10px] text-[#52667A] whitespace-nowrap font-medium">{n.timestamp}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
