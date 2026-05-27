import React, { useState, useEffect, useRef } from 'react';
import PhoneInput from '../components/PhoneInput';
import { useNotification } from '../context/NotificationContext';
import './Profile.css'; 

const DoctorProfile = () => {
  const [activeTab, setActiveTab] = useState('general');
  const [user, setUser] = useState(null);
  
  const [profileForm, setProfileForm] = useState({ full_name: '', email: '', phone: '', avatar_url: '', specialty: '', license_number: '' });
  const [passwordForm, setPasswordForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  
  const [message, setMessage] = useState({ type: '', text: '' });
  const fileInputRef = useRef(null);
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
          avatar_url: data.avatar_url || '',
          specialty: data.specialty || '',
          license_number: data.license_number || 'VET-UA-2015-8849' // Fallback if missing
        });
        localStorage.setItem('user', JSON.stringify(data));
        window.dispatchEvent(new Event('storage')); // Update header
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
      // Відправляємо тільки дозволені для зміни поля
      const payload = { 
        full_name: profileForm.full_name,
        email: profileForm.email,
        phone: profileForm.phone
      };
      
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

  if (!user) return <div style={{ padding: '40px' }}>Завантаження...</div>;

  const currentAvatar = profileForm.avatar_url 
    ? (profileForm.avatar_url.startsWith('http') ? profileForm.avatar_url : `${profileForm.avatar_url}`) 
    : ("https://ui-avatars.com/api/?name=" + encodeURIComponent(profileForm.full_name || 'Doctor') + "&background=0D8ABC&color=fff");

  return (
    <div className="profile-container">
      
      {/* Ліве меню навігації по профілю */}
      <div className="profile-sidebar">
        <button 
          className={`profile-tab-btn ${activeTab === 'general' ? 'active' : ''}`}
          onClick={() => setActiveTab('general')}
        >
          Особисті дані
        </button>
        <button 
          className={`profile-tab-btn ${activeTab === 'security' ? 'active' : ''}`}
          onClick={() => setActiveTab('security')}
        >
          Безпека та Вхід
        </button>
        <button 
          className={`profile-tab-btn ${activeTab === 'preferences' ? 'active' : ''}`}
          onClick={() => setActiveTab('preferences')}
        >
          Налаштування прийомів
        </button>
      </div>

      {/* Права частина з контентом */}
      <div className="profile-content">
        
        {message.text && (
          <div style={{ padding: '12px', marginBottom: '20px', borderRadius: '8px', background: message.type === 'success' ? '#E8F5E9' : '#FFEBEE', color: message.type === 'success' ? '#2E7D32' : '#C62828' }}>
            {message.text}
          </div>
        )}

        {/* Вкладка: Особисті дані лікаря */}
        {activeTab === 'general' && (
          <div>
            <h2 className="profile-section-title">Особисті дані лікаря</h2>
            
            <div className="avatar-section">
              <img src={currentAvatar} alt="Доктор" className="avatar-preview" />
              <div>
                <input 
                  type="file" 
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  accept="image/*"
                  onChange={handlePhotoUpload}
                />
                <button 
                  className="btn-upload" 
                  onClick={() => fileInputRef.current.click()}
                >
                  Оновити фотографію
                </button>
                <p style={{ fontSize: '12px', color: 'var(--text-light)', marginTop: '8px' }}>JPG, GIF або PNG. Максимальний розмір 2 МБ.</p>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Повне ім'я</label>
                <input type="text" className="form-input" value={profileForm.full_name} onChange={e => setProfileForm({...profileForm, full_name: e.target.value})} />
              </div>
              
              <div className="form-group">
                <label className="form-label">Спеціалізація</label>
                <input type="text" className="form-input" value={profileForm.specialty} disabled style={{ background: 'var(--bg-main)', color: 'var(--text-muted)' }} />
              </div>

              <div className="form-group">
                <label className="form-label">Робоча електронна пошта</label>
                <input type="email" className="form-input" value={profileForm.email} onChange={e => setProfileForm({...profileForm, email: e.target.value})} />
              </div>

              <div className="form-group">
                <label className="form-label">Контактний телефон</label>
                <PhoneInput className="form-input" name="phone" value={profileForm.phone} onChange={e => setProfileForm({...profileForm, phone: e.target.value})} />
              </div>

              <div className="form-group full-width">
                <label className="form-label">Номер ветеринарної ліцензії</label>
                <input type="text" className="form-input" value={profileForm.license_number} disabled style={{ background: 'var(--bg-main)', color: 'var(--text-muted)' }} />
                <p style={{ fontSize: '12px', color: 'var(--text-light)', marginTop: '4px' }}>Зверніться до адміністратора для зміни ліцензійних даних та спеціалізації.</p>
              </div>
            </div>

            <button className="btn-save" onClick={handleSaveProfile}>Зберегти зміни</button>
          </div>
        )}

        {/* Вкладка: Безпека */}
        {activeTab === 'security' && (
          <div>
            <h2 className="profile-section-title">Безпека та Вхід</h2>
            
            <div className="form-grid" style={{ marginBottom: '40px' }}>
              <div className="form-group full-width">
                <label className="form-label">Поточний пароль</label>
                <input type="password" className="form-input" placeholder="Введіть поточний пароль" value={passwordForm.current_password} onChange={e => setPasswordForm({...passwordForm, current_password: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Новий пароль</label>
                <input type="password" className="form-input" placeholder="Мінімум 10 символів" value={passwordForm.new_password} onChange={e => setPasswordForm({...passwordForm, new_password: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Підтвердіть пароль</label>
                <input type="password" className="form-input" placeholder="Повторіть новий пароль" value={passwordForm.confirm_password} onChange={e => setPasswordForm({...passwordForm, confirm_password: e.target.value})} />
              </div>
              <div className="form-group full-width">
                <button className="btn-save" onClick={handleSavePassword}>Оновити пароль</button>
              </div>
            </div>

            <h3 style={{ fontSize: '16px', marginBottom: '16px', color: 'var(--text-dark)' }}>Зв'язані робочі акаунти</h3>
            
            <div className="social-connect-card">
              <div className="social-info">
                <div style={{ width: '40px', height: '40px', background: '#F4F4EF', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700' }}>G</div>
                <div>
                  <h4>Google Workspace</h4>
                  <p>Зв'яжіть корпоративний акаунт Google для швидкого входу</p>
                </div>
              </div>
              <button className="btn-connect" onClick={() => alert('Ця функція знаходиться в розробці (Coming soon!)')} style={{ color: 'var(--text-muted)', border: '1px solid var(--border)' }}>Відв'язати</button>
            </div>
          </div>
        )}

        {/* Вкладка: Налаштування прийомів */}
        {activeTab === 'preferences' && (
          <div>
            <h2 className="profile-section-title">Налаштування платформи</h2>

            <h3 style={{ fontSize: '16px', marginBottom: '16px', color: 'var(--text-dark)', marginTop: '8px' }}>Робочі сповіщення</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '32px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                <input type="checkbox" defaultChecked style={{ width: '18px', height: '18px', accentColor: 'var(--primary)' }} />
                <span style={{ fontSize: '14px', color: 'var(--text-dark)', fontWeight: '500' }}>Отримувати Push-сповіщення про екстрені випадки (Невідкладна допомога)</span>
              </label>
              
              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                <input type="checkbox" defaultChecked style={{ width: '18px', height: '18px', accentColor: 'var(--primary)' }} />
                <span style={{ fontSize: '14px', color: 'var(--text-dark)', fontWeight: '500' }}>Повідомляти про скасування записів клієнтами</span>
              </label>
              
              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                <input type="checkbox" style={{ width: '18px', height: '18px', accentColor: 'var(--primary)' }} />
                <span style={{ fontSize: '14px', color: 'var(--text-dark)', fontWeight: '500' }}>Щоденна розсилка з розкладом на пошту (о 07:00)</span>
              </label>
            </div>

            <button className="btn-save">Зберегти налаштування</button>
          </div>
        )}

      </div>
    </div>
  );
};

export default DoctorProfile;