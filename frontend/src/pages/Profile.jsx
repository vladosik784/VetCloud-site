import React, { useState, useEffect } from 'react';
import { useNotification } from '../context/NotificationContext';
import PhoneInput from '../components/PhoneInput';
import './Profile.css';

const Profile = () => {
  const [activeTab, setActiveTab] = useState('general');
  const [user, setUser] = useState(null);
  const fileInputRef = React.useRef(null);
  
  // State for forms
  const [profileForm, setProfileForm] = useState({ full_name: '', email: '', phone: '', address: '', avatar_url: '' });
  const [passwordForm, setPasswordForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [settingsForm, setSettingsForm] = useState({ preferred_doctor_id: '', notify_email_reminders: true, notify_sms_reminders: true, notify_promos: false });

  const [message, setMessage] = useState({ type: '', text: '' });
  
  const token = localStorage.getItem('token');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const res = await fetch('/api/users/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
        setProfileForm({
          full_name: data.full_name || '',
          email: data.email || '',
          phone: data.phone || '',
          address: data.address || '',
          avatar_url: data.avatar_url || ''
        });
        setSettingsForm({
          preferred_doctor_id: data.preferred_doctor_id || '',
          notify_email_reminders: data.notify_email_reminders,
          notify_sms_reminders: data.notify_sms_reminders,
          notify_promos: data.notify_promos
        });
        // Update local storage user as well
        localStorage.setItem('user', JSON.stringify(data));
        // Dispatch event so Header can update
        window.dispatchEvent(new Event('storage'));
      }
    } catch (err) {
      console.error(err);
    }
  };



  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 3000);
  };

  const handleSaveProfile = async () => {
    try {
      const payload = { ...profileForm };
      // Не відправляємо avatar_url через PUT, оскільки він завантажується окремо
      delete payload.avatar_url;
      
      const res = await fetch('/api/users/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showMessage('success', 'Профіль успішно оновлено!');
        fetchProfile();
      } else {
        const err = await res.json();
        showMessage('error', err.detail || 'Помилка оновлення профілю');
      }
    } catch (err) {
      showMessage('error', 'Помилка мережі');
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const res = await fetch('/api/users/me/photo', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      if (res.ok) {
        showMessage('success', 'Фото успішно оновлено!');
        fetchProfile();
      } else {
        const data = await res.json();
        showMessage('error', data.detail || 'Помилка завантаження фото');
      }
    } catch (err) {
      showMessage('error', 'Помилка мережі');
    }
  };

  const handleSavePassword = async () => {
    if (!passwordForm.current_password || !passwordForm.new_password || !passwordForm.confirm_password) {
      showMessage('error', 'Будь ласка, заповніть всі поля пароля');
      return;
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      showMessage('error', 'Нові паролі не співпадають');
      return;
    }
    try {
      const res = await fetch('/api/users/me/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          current_password: passwordForm.current_password,
          new_password: passwordForm.new_password
        })
      });
      if (res.ok) {
        showMessage('success', 'Пароль успішно оновлено!');
        setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
      } else {
        const err = await res.json();
        showMessage('error', err.detail || 'Помилка оновлення пароля');
      }
    } catch (err) {
      showMessage('error', 'Помилка мережі');
    }
  };

  const handleSaveSettings = async () => {
    try {
      const payload = {
        ...settingsForm,
        preferred_doctor_id: settingsForm.preferred_doctor_id ? parseInt(settingsForm.preferred_doctor_id) : null
      };
      
      const res = await fetch('/api/users/me/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showMessage('success', 'Налаштування успішно оновлено!');
        fetchProfile();
      } else {
        const err = await res.json();
        showMessage('error', err.detail || 'Помилка оновлення налаштувань');
      }
    } catch (err) {
      showMessage('error', 'Помилка мережі');
    }
  };

  if (!user) return <div style={{ padding: '40px' }}>Завантаження...</div>;

  const currentAvatar = profileForm.avatar_url 
    ? `${profileForm.avatar_url}` 
    : ("https://ui-avatars.com/api/?name=" + encodeURIComponent(profileForm.full_name || 'User') + "&background=0D8ABC&color=fff");

  return (
    <div className="profile-container">
      <div className="profile-sidebar">
        <button className={`profile-tab-btn ${activeTab === 'general' ? 'active' : ''}`} onClick={() => setActiveTab('general')}>Особисті дані</button>
        <button className={`profile-tab-btn ${activeTab === 'security' ? 'active' : ''}`} onClick={() => setActiveTab('security')}>Безпека та Вхід</button>
        <button className={`profile-tab-btn ${activeTab === 'preferences' ? 'active' : ''}`} onClick={() => setActiveTab('preferences')}>Налаштування</button>
      </div>

      <div className="profile-content">
        {message.text && (
          <div style={{ padding: '12px', marginBottom: '20px', borderRadius: '8px', background: message.type === 'success' ? '#E8F5E9' : '#FFEBEE', color: message.type === 'success' ? '#2E7D32' : '#C62828' }}>
            {message.text}
          </div>
        )}

        {activeTab === 'general' && (
          <div>
            <h2 className="profile-section-title">Особисті дані</h2>
            <div className="avatar-section">
              <img src={currentAvatar} alt="Avatar" className="avatar-preview" />
              <div>
                <input 
                  type="file" 
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  accept="image/*"
                  onChange={handlePhotoUpload}
                />
                <button 
                  className="btn-gray" 
                  style={{ marginBottom: '8px' }}
                  onClick={() => fileInputRef.current.click()}
                >
                  Завантажити нове фото
                </button>
                <p style={{ fontSize: '12px', color: 'var(--text-light)' }}>Оберіть файл зображення з вашого пристрою.</p>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Повне ім'я</label>
                <input type="text" className="form-input" value={profileForm.full_name} onChange={e => setProfileForm({...profileForm, full_name: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Електронна пошта</label>
                <input type="email" className="form-input" value={profileForm.email} onChange={e => setProfileForm({...profileForm, email: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Номер телефону</label>
                <PhoneInput className="form-input" name="phone" value={profileForm.phone} onChange={e => setProfileForm({...profileForm, phone: e.target.value})} />
              </div>
              <div className="form-group full-width">
                <label className="form-label">Домашня адреса (для викликів додому)</label>
                <input type="text" className="form-input" value={profileForm.address} onChange={e => setProfileForm({...profileForm, address: e.target.value})} placeholder="Місто, вулиця, будинок, квартира" />
              </div>
            </div>
            <button className="btn-save" onClick={handleSaveProfile}>Зберегти зміни</button>
          </div>
        )}

        {activeTab === 'security' && (
          <div>
            <h2 className="profile-section-title">Безпека та Вхід</h2>
            <div className="form-grid" style={{ marginBottom: '40px' }}>
              <div className="form-group full-width">
                <label className="form-label">Поточний пароль</label>
                <input type="password" className="form-input" value={passwordForm.current_password} onChange={e => setPasswordForm({...passwordForm, current_password: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Новий пароль</label>
                <input type="password" className="form-input" value={passwordForm.new_password} onChange={e => setPasswordForm({...passwordForm, new_password: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Підтвердіть пароль</label>
                <input type="password" className="form-input" value={passwordForm.confirm_password} onChange={e => setPasswordForm({...passwordForm, confirm_password: e.target.value})} />
              </div>
              <div className="form-group full-width">
                <button className="btn-save" onClick={handleSavePassword}>Оновити пароль</button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'preferences' && (
          <div>
            <h2 className="profile-section-title">Налаштування платформи</h2>

            <h3 style={{ fontSize: '16px', marginBottom: '16px', color: 'var(--text-dark)', marginTop: '8px' }}>Сповіщення</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '32px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                <input type="checkbox" checked={settingsForm.notify_email_reminders} onChange={e => setSettingsForm({...settingsForm, notify_email_reminders: e.target.checked})} style={{ width: '18px', height: '18px', accentColor: 'var(--primary)' }} />
                <span style={{ fontSize: '14px', color: 'var(--text-dark)', fontWeight: '500' }}>Надсилати нагадування про прийом на Email</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                <input type="checkbox" checked={settingsForm.notify_sms_reminders} onChange={e => setSettingsForm({...settingsForm, notify_sms_reminders: e.target.checked})} style={{ width: '18px', height: '18px', accentColor: 'var(--primary)' }} />
                <span style={{ fontSize: '14px', color: 'var(--text-dark)', fontWeight: '500' }}>Надсилати SMS-нагадування (за 24 години)</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                <input type="checkbox" checked={settingsForm.notify_promos} onChange={e => setSettingsForm({...settingsForm, notify_promos: e.target.checked})} style={{ width: '18px', height: '18px', accentColor: 'var(--primary)' }} />
                <span style={{ fontSize: '14px', color: 'var(--text-dark)', fontWeight: '500' }}>Промо-розсилки та знижки на послуги клініки</span>
              </label>
            </div>
            <button className="btn-save" onClick={handleSaveSettings}>Зберегти налаштування</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Profile;