import React, { createContext, useState, useContext, useEffect } from 'react';

const NotificationContext = createContext();

export const useNotification = () => useContext(NotificationContext);

export const NotificationProvider = ({ children }) => {
  const getUserKey = () => {
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      return user && user.id ? `vetcloud_notifications_${user.id}` : 'vetcloud_notifications_guest';
    } catch {
      return 'vetcloud_notifications_guest';
    }
  };

  const [currentKey, setCurrentKey] = useState(getUserKey());
  
  const [notifications, setNotifications] = useState(() => {
    const key = getUserKey();
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  useEffect(() => {
    const handleStorageChange = () => {
      const newKey = getUserKey();
      if (newKey !== currentKey) {
        setCurrentKey(newKey);
        const saved = localStorage.getItem(newKey);
        setNotifications(saved ? JSON.parse(saved) : []);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [currentKey]);

  useEffect(() => {
    localStorage.setItem(currentKey, JSON.stringify(notifications));
  }, [notifications, currentKey]);

  const addNotification = (message, type = 'info', customId = null) => {
    const newId = customId || (Date.now().toString() + Math.random().toString(36).substr(2, 5));
    
    setNotifications(prev => {
      if (customId && prev.some(n => n.id === customId)) {
        return prev;
      }
      
      const newNotification = {
        id: newId,
        message,
        type,
        timestamp: new Date().toISOString(),
        read: false
      };
      
      return [newNotification, ...prev];
    });
  };

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <NotificationContext.Provider value={{
      notifications,
      addNotification,
      markAllAsRead,
      clearNotifications,
      unreadCount
    }}>
      {children}
    </NotificationContext.Provider>
  );
};
