/**
 * Client-side Notification Store & Dispatcher
 */

import { NotificationItem } from '../types';

let notificationsStore: NotificationItem[] = [
  {
    id: 'n_1',
    title: 'System Online',
    message: 'CarePoint Clinical Management System is connected to PostgreSQL and Redis.',
    timestamp: 'Just now',
    type: 'system',
    read: false,
  },
  {
    id: 'n_2',
    title: 'Live WebSocket Stream Connected',
    message: 'Real-time queue event notifications are active.',
    timestamp: '5m ago',
    type: 'queue',
    read: false,
  },
];

export const NotificationService = {
  getNotifications(): NotificationItem[] {
    return [...notificationsStore];
  },

  markNotificationRead(id: string): void {
    notificationsStore = notificationsStore.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
  },

  markAllNotificationsRead(): void {
    notificationsStore = notificationsStore.map((n) => ({ ...n, read: true }));
  },

  addNotification(notification: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>): void {
    const newNotif: NotificationItem = {
      id: `notif_${Date.now()}`,
      timestamp: 'Just now',
      read: false,
      ...notification,
    };
    notificationsStore = [newNotif, ...notificationsStore];
  },
};
