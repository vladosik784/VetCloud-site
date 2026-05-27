import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useNotification } from '../context/NotificationContext';
import './Header.css';

const Header = ({ title, subtitle }) => {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user') || '{}'));
  const { notifications, unreadCount, markAllAsRead, addNotification } = useNotification();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (user && user.role === 'doctor') {
      const fetchGlobalNotifications = async () => {
        try {
          const token = localStorage.getItem('token');
          if (!token) return;
          const res = await fetch('/api/doctor/notifications', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            if (data.notifications) {
              data.notifications.forEach(note => {
                addNotification(note.message, note.type || 'info', note.id);
              });
            }
          }
        } catch (err) {
          console.error("Error fetching global notifications", err);
        }
      };

      fetchGlobalNotifications();
      const intervalId = setInterval(fetchGlobalNotifications, 60000);
      return () => clearInterval(intervalId);
    }
  }, [user]);

  useEffect(() => {
    const handleStorageChange = () => {
      setUser(JSON.parse(localStorage.getItem('user') || '{}'));
    };
    
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('profileUpdated', handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('profileUpdated', handleStorageChange);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleNotifications = () => {
    if (!isNotificationsOpen && unreadCount > 0) {
      markAllAsRead();
    }
    setIsNotificationsOpen(!isNotificationsOpen);
  };

  const firstName = user.full_name ? user.full_name.split(' ')[0] : 'Клієнт';
  const avatarUrl = user.avatar_url 
    ? (user.avatar_url.startsWith('http') ? user.avatar_url : `${user.avatar_url}`) 
    : ("https://ui-avatars.com/api/?name=" + encodeURIComponent(firstName) + "&background=0D8ABC&color=fff");

  const getRoleLabel = (role) => {
    if (role === 'client') return 'Клієнт';
    if (role === 'doctor') return 'Лікар';
    if (role === 'admin') return 'Адміністратор';
    return 'Користувач';
  };

  return (
    <header className="app-header">
      <div className="header-left">
        <h1 className="page-title">{title}</h1>
        <p className="welcome-text">{subtitle || `Вітаємо, ${user.full_name || 'Користувач'}! Раді бачити вас.`}</p>
      </div>
      
      <div className="header-right">
        <div className="action-icon-wrapper" ref={dropdownRef} onClick={toggleNotifications} style={{ position: 'relative', cursor: 'pointer' }}>
          <img src="/assets/icons/notify.svg" alt="Сповіщення" className="action-icon" />
          {unreadCount > 0 && <span className="notify-badge">{unreadCount}</span>}
          
          {isNotificationsOpen && (
            <div className="notifications-dropdown">
              <div className="notifications-header">
                <h4>Сповіщення</h4>
              </div>
              <div className="notifications-list">
                {notifications.length === 0 ? (
                  <div className="notification-empty">Немає нових сповіщень</div>
                ) : (
                  notifications.map(note => (
                    <div key={note.id} className={`notification-item ${!note.read ? 'unread' : ''}`}>
                      <div className={`notification-icon type-${note.type}`}></div>
                      <div className="notification-content">
                        <p>{note.message}</p>
                        <span className="notification-time">
                          {new Date(note.timestamp).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
        
        <Link 
          to={user.role === 'doctor' ? '/doctor/profile' : user.role === 'admin' ? '/admin/settings' : '/profile'} 
          className="user-profile-block" 
          style={{ textDecoration: 'none', color: 'inherit' }}
        >
          <img src={avatarUrl} alt={firstName} className="user-avatar" />
          <div className="user-info-meta">
            <span className="user-name">{user.full_name || 'Користувач'}</span>
            <span className="user-role">{getRoleLabel(user.role)}</span>
          </div>
        </Link>
      </div>
    </header>
  );
};

export default Header;