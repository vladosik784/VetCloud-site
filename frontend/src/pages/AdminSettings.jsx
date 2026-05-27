import React, { useState, useEffect } from 'react';
import { useNotification } from '../context/NotificationContext';
import ConfirmModal from '../components/ConfirmModal';
import PhoneInput from '../components/PhoneInput';
import './AdminSettings.css';

const AdminSettings = () => {
  const [activeTab, setActiveTab] = useState('clinic');
  const { addNotification } = useNotification();
  
  const [clinicSettings, setClinicSettings] = useState({
    clinic_name: 'VetCloud ветеринарна клініка',
    edrpou: '38495021',
    contact_phone: '+38 (067) 123 4567',
    address: 'вул. Поштова 123, Київ, Україна, 01001',
    email: 'hello@vetcloud.com'
  });
  
  const [adminProfile, setAdminProfile] = useState({
    full_name: '',
    email: '',
    phone: '',
    address: ''
  });
  
  const [passwordData, setPasswordData] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });
  
  const [services, setServices] = useState([]);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [currentService, setCurrentService] = useState(null);
  const [serviceFormData, setServiceFormData] = useState({
    name: '',
    description: '',
    price: '',
    duration_minutes: 30,
    is_active: true,
    icon_url: ''
  });
  const [selectedIconFile, setSelectedIconFile] = useState(null);

  // Deletion modals state
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState(null);
  
  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [serviceToDeactivate, setServiceToDeactivate] = useState(null);

  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch('/api/settings');
        if (res.ok) {
          const data = await res.json();
          setClinicSettings({
            clinic_name: data.clinic_name,
            edrpou: data.edrpou,
            contact_phone: data.contact_phone,
            address: data.address,
            email: data.email
          });
        }
      } catch (err) {
        console.error('Failed to fetch clinic settings', err);
      }
    };
    
    const fetchServices = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch('/api/admin/services', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setServices(data);
        }
      } catch (err) {
        console.error('Failed to fetch services', err);
      }
    };

    const fetchAdminProfile = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch('/api/users/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setAdminProfile({
            full_name: data.full_name || '',
            email: data.email || '',
            phone: data.phone || '',
            address: data.address || ''
          });
        }
      } catch (err) {
        console.error('Failed to fetch admin profile', err);
      }
    };

    const loadData = async () => {
      setIsLoading(true);
      await fetchSettings();
      await fetchServices();
      await fetchAdminProfile();
      setIsLoading(false);
    };
    
    loadData();
  }, []);

  const handleClinicSettingChange = (e) => {
    const { name, value } = e.target;
    setClinicSettings(prev => ({ ...prev, [name]: value }));
  };

  const saveClinicSettings = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(clinicSettings)
      });
      if (res.ok) {
        addNotification('Налаштування клініки успішно збережено', 'success');
      } else {
        addNotification('Помилка при збереженні налаштувань', 'error');
      }
    } catch (err) {
      console.error(err);
      addNotification('Помилка підключення до сервера', 'error');
    }
  };

  const handleAdminProfileChange = (e) => {
    const { name, value } = e.target;
    setAdminProfile(prev => ({ ...prev, [name]: value }));
  };

  const saveAdminProfile = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/users/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(adminProfile)
      });
      if (res.ok) {
        const updatedUser = await res.json();
        addNotification('Профіль успішно оновлено', 'success');
        
        // Оновлюємо локальний storage
        const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
        const newUser = { ...currentUser, ...updatedUser };
        localStorage.setItem('user', JSON.stringify(newUser));
        
        // Подія для оновлення хедера
        window.dispatchEvent(new Event('profileUpdated'));
      } else {
        const data = await res.json();
        addNotification(data.detail || 'Помилка при збереженні профілю', 'error');
      }
    } catch (err) {
      console.error(err);
      addNotification('Помилка підключення до сервера', 'error');
    }
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({ ...prev, [name]: value }));
  };

  const updatePassword = async () => {
    if (passwordData.new_password !== passwordData.confirm_password) {
      addNotification('Нові паролі не співпадають', 'error');
      return;
    }
    if (passwordData.new_password.length < 6) {
      addNotification('Новий пароль повинен містити щонайменше 6 символів', 'error');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/users/me/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          current_password: passwordData.current_password,
          new_password: passwordData.new_password
        })
      });
      if (res.ok) {
        addNotification('Пароль успішно оновлено', 'success');
        setPasswordData({ current_password: '', new_password: '', confirm_password: '' });
      } else {
        const data = await res.json();
        addNotification(data.detail || 'Помилка при зміні пароля', 'error');
      }
    } catch (err) {
      console.error(err);
      addNotification('Помилка підключення до сервера', 'error');
    }
  };

  const handleServiceFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    setServiceFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleIconChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedIconFile(e.target.files[0]);
    }
  };

  const openAddServiceModal = () => {
    setCurrentService(null);
    setServiceFormData({
      name: '',
      description: '',
      price: '',
      duration_minutes: 30,
      is_active: true,
      icon_url: ''
    });
    setSelectedIconFile(null);
    setShowServiceModal(true);
  };

  const openEditServiceModal = (service) => {
    setCurrentService(service);
    setServiceFormData({
      name: service.name,
      description: service.description || '',
      price: service.price,
      duration_minutes: service.duration_minutes,
      is_active: service.is_active,
      icon_url: service.icon_url || ''
    });
    setSelectedIconFile(null);
    setShowServiceModal(true);
  };

  const saveService = async () => {
    try {
      const token = localStorage.getItem('token');
      let serviceData = { ...serviceFormData };
      
      serviceData.price = parseFloat(serviceData.price);
      serviceData.duration_minutes = parseInt(serviceData.duration_minutes, 10);
      
      let url = '/api/admin/services';
      let method = 'POST';
      
      if (currentService) {
        url = `/api/admin/services/${currentService.id}`;
        method = 'PUT';
      }

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(serviceData)
      });

      if (res.ok) {
        const savedService = await res.json();
        
        if (selectedIconFile) {
          const formData = new FormData();
          formData.append('file', selectedIconFile);
          
          const uploadRes = await fetch(`/api/upload/service-icon/${savedService.id}`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
          });
          if (uploadRes.ok) {
            const uploadData = await uploadRes.json();
            savedService.icon_url = uploadData.icon_url;
          } else {
            const errorData = await uploadRes.json();
            addNotification(errorData.detail || 'Помилка завантаження іконки', 'error');
          }
        }
        
        if (currentService) {
          setServices(prev => prev.map(s => s.id === savedService.id ? savedService : s));
          addNotification('Послугу успішно оновлено', 'success');
        } else {
          setServices(prev => [...prev, savedService]);
          addNotification('Нову послугу додано', 'success');
        }
        setShowServiceModal(false);
      } else {
        addNotification('Помилка при збереженні послуги', 'error');
      }
    } catch (err) {
      console.error(err);
      addNotification('Помилка підключення до сервера', 'error');
    }
  };

  const confirmDeleteService = (service) => {
    setServiceToDelete(service);
    setShowConfirmModal(true);
  };

  const handleConfirmDelete = async () => {
    if (!serviceToDelete) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/services/${serviceToDelete.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setServices(prev => prev.filter(s => s.id !== serviceToDelete.id));
        addNotification('Послугу видалено', 'success');
        setShowConfirmModal(false);
      } else {
        const errorData = await res.json();
        if (res.status === 400) {
           setShowConfirmModal(false);
           setServiceToDeactivate(serviceToDelete);
           setShowDeactivateModal(true);
        } else {
           addNotification(errorData.detail || 'Помилка при видаленні послуги', 'error');
           setShowConfirmModal(false);
        }
      }
    } catch (err) {
      console.error(err);
      addNotification('Помилка підключення до сервера', 'error');
      setShowConfirmModal(false);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!serviceToDeactivate) return;
    try {
      const token = localStorage.getItem('token');
      const updateData = {
          name: serviceToDeactivate.name,
          description: serviceToDeactivate.description,
          price: serviceToDeactivate.price,
          duration_minutes: serviceToDeactivate.duration_minutes,
          is_active: false,
          icon_url: serviceToDeactivate.icon_url
      };
      
      const res = await fetch(`/api/admin/services/${serviceToDeactivate.id}`, {
        method: 'PUT',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify(updateData)
      });
      if (res.ok) {
        const updatedService = await res.json();
        setServices(prev => prev.map(s => s.id === updatedService.id ? updatedService : s));
        addNotification('Послугу деактивовано', 'success');
        setShowDeactivateModal(false);
      } else {
        addNotification('Помилка при деактивації послуги', 'error');
        setShowDeactivateModal(false);
      }
    } catch (err) {
      console.error(err);
      addNotification('Помилка підключення до сервера', 'error');
      setShowDeactivateModal(false);
    }
  };

  return (
    <div className="admin-settings-container">
      
      {/* Ліве меню навігації */}
      <div className="settings-sidebar">
        <button 
          className={`settings-tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
          Мій профіль
        </button>
        <button 
          className={`settings-tab-btn ${activeTab === 'clinic' ? 'active' : ''}`}
          onClick={() => setActiveTab('clinic')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
          Профіль клініки
        </button>
        <button 
          className={`settings-tab-btn ${activeTab === 'services' ? 'active' : ''}`}
          onClick={() => setActiveTab('services')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
          Послуги та ціни
        </button>
        <button 
          className={`settings-tab-btn ${activeTab === 'security' ? 'active' : ''}`}
          onClick={() => setActiveTab('security')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          Система та безпека
        </button>
      </div>

      {/* Права частина з контентом */}
      <div className="settings-content">
        
        {/* Вкладка: Мій профіль */}
        {activeTab === 'profile' && (
          <div>
            <h2 className="settings-section-title">Мій профіль адміністратора</h2>
            <p className="settings-section-desc">Особисті дані вашого акаунта. Їх бачите лише ви.</p>
            
            {isLoading ? (
              <p>Завантаження...</p>
            ) : (
              <>
                <div className="settings-form-grid">
                  <div className="settings-group full">
                    <label className="settings-label">Повне ім'я</label>
                    <input type="text" className="settings-input" name="full_name" value={adminProfile.full_name} onChange={handleAdminProfileChange} />
                  </div>
                  
                  <div className="settings-group">
                    <label className="settings-label">Email (Логін)</label>
                    <input type="email" className="settings-input" name="email" value={adminProfile.email} onChange={handleAdminProfileChange} disabled title="Зміна email наразі недоступна" style={{opacity: 0.7, cursor: 'not-allowed'}} />
                  </div>

                  <div className="settings-group">
                    <label className="settings-label">Особистий телефон</label>
                    <PhoneInput className="settings-input" name="phone" value={adminProfile.phone} onChange={handleAdminProfileChange} />
                  </div>
                </div>

                <button className="btn-save-settings" onClick={saveAdminProfile} style={{marginBottom: '40px'}}>Зберегти мій профіль</button>
                
                <hr style={{border: 'none', borderTop: '1px solid var(--border)', marginBottom: '32px'}} />
                
                <h2 className="settings-section-title">Зміна пароля</h2>
                <p className="settings-section-desc">Оновіть свій пароль для збереження безпеки акаунта.</p>
                
                <div className="settings-form-grid">
                  <div className="settings-group full">
                    <label className="settings-label">Поточний пароль</label>
                    <input type="password" className="settings-input" name="current_password" value={passwordData.current_password} onChange={handlePasswordChange} placeholder="Введіть ваш поточний пароль" />
                  </div>
                  
                  <div className="settings-group">
                    <label className="settings-label">Новий пароль</label>
                    <input type="password" className="settings-input" name="new_password" value={passwordData.new_password} onChange={handlePasswordChange} placeholder="Мінімум 6 символів" />
                  </div>

                  <div className="settings-group">
                    <label className="settings-label">Підтвердження пароля</label>
                    <input type="password" className="settings-input" name="confirm_password" value={passwordData.confirm_password} onChange={handlePasswordChange} placeholder="Повторіть новий пароль" />
                  </div>
                </div>

                <button className="btn-save-settings" onClick={updatePassword} style={{background: 'var(--text-dark)'}}>Оновити пароль</button>
              </>
            )}
          </div>
        )}

        {/* Вкладка: Профіль клініки */}
        {activeTab === 'clinic' && (
          <div>
            <h2 className="settings-section-title">Профіль клініки</h2>
            <p className="settings-section-desc">Керуйте основною інформацією про ветеринарну клініку, яка відображатиметься для клієнтів.</p>
            
            {isLoading ? (
              <p>Завантаження...</p>
            ) : (
              <>
                <div className="settings-form-grid">
                  <div className="settings-group full">
                    <label className="settings-label">Назва клініки</label>
                    <input type="text" className="settings-input" name="clinic_name" value={clinicSettings.clinic_name} onChange={handleClinicSettingChange} />
                  </div>
                  
                  <div className="settings-group">
                    <label className="settings-label">Реєстраційний номер (ЄДРПОУ)</label>
                    <input type="text" className="settings-input" name="edrpou" value={clinicSettings.edrpou} onChange={handleClinicSettingChange} />
                  </div>

                  <div className="settings-group">
                    <label className="settings-label">Контактний телефон</label>
                    <PhoneInput className="settings-input" name="contact_phone" value={clinicSettings.contact_phone} onChange={handleClinicSettingChange} />
                  </div>

                  <div className="settings-group full">
                    <label className="settings-label">Головна адреса</label>
                    <input type="text" className="settings-input" name="address" value={clinicSettings.address} onChange={handleClinicSettingChange} />
                  </div>

                  <div className="settings-group full">
                    <label className="settings-label">Офіційна електронна пошта</label>
                    <input type="email" className="settings-input" name="email" value={clinicSettings.email} onChange={handleClinicSettingChange} />
                  </div>
                </div>

                <button className="btn-save-settings" onClick={saveClinicSettings}>Зберегти налаштування</button>
              </>
            )}
          </div>
        )}

        {/* Вкладка: Послуги та ціни */}
        {activeTab === 'services' && (
          <div>
            <h2 className="settings-section-title">Прайс-лист послуг</h2>
            <p className="settings-section-desc">Керуйте переліком доступних послуг, їх вартістю та тривалістю для онлайн-запису.</p>
            
            <div className="service-list-header">
              <h3 style={{fontSize: '18px', color: 'var(--text-dark)'}}>Активні послуги</h3>
              <button className="btn-add-service" onClick={openAddServiceModal}>+ Додати послугу</button>
            </div>

            <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
              {services.map(service => (
                <div key={service.id} className="service-item" style={{opacity: service.is_active ? 1 : 0.6}}>
                  <div className="service-item-left">
                    <div className="service-icon-wrapper">
                      {service.icon_url ? (
                        <img src={`${service.icon_url}`} alt={service.name} />
                      ) : (
                        <span>✨</span>
                      )}
                    </div>
                    <div className="service-info">
                      <h4>{service.name} {!service.is_active && '(Тимчасово недоступно)'}</h4>
                      <p>{service.description ? `${service.description} • ` : ''}{service.duration_minutes} хв</p>
                    </div>
                  </div>
                  <div className="service-item-right">
                    <div className="service-price" style={!service.is_active ? {background: 'var(--gray-light)', color: 'var(--text-muted)'} : {}}>
                      ₴ {service.price}
                    </div>
                    <div className="service-actions">
                      <button className="btn-icon" onClick={() => openEditServiceModal(service)} title="Редагувати">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                      </button>
                      <button className="btn-icon danger" onClick={() => confirmDeleteService(service)} title="Видалити">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {services.length === 0 && (
                <p style={{color: 'var(--text-muted)'}}>Поки немає жодної послуги. Додайте першу!</p>
              )}
            </div>
          </div>
        )}

        {/* Вкладка: Система та безпека */}
        {activeTab === 'security' && (
          <div>
            <h2 className="settings-section-title">Система та Безпека</h2>
            <p className="settings-section-desc">Налаштування безпеки доступу для персоналу та резервного копіювання медичних баз даних.</p>

            <div style={{marginBottom: '24px', padding: '12px 16px', background: 'rgba(255, 193, 7, 0.1)', border: '1px solid #ffc107', borderRadius: '12px'}}>
              <p style={{fontSize: '13px', color: '#856404', margin: 0}}>
                <strong>Увага:</strong> Ці функції знаходяться в активній розробці і будуть доступні в найближчих оновленнях. Поки що це лише демонстраційні заглушки.
              </p>
            </div>

            <div className="toggle-row">
              <div className="toggle-info">
                <h4>Двофакторна автентифікація (2FA)</h4>
                <p>Обов'язкове підтвердження входу для всіх лікарів та адміністраторів через Google Authenticator.</p>
              </div>
              <label className="switch">
                <input type="checkbox" disabled />
                <span className="slider"></span>
              </label>
            </div>

            <div className="toggle-row" style={{alignItems: 'flex-start', flexWrap: 'wrap'}}>
              <div className="toggle-info" style={{flex: 1, minWidth: '250px'}}>
                <h4>Обмеження входу за IP-адресою</h4>
                <p>Дозволити доступ до робочих кабінетів лише з вказаних IP-адрес (наприклад, мережа клініки).</p>
                <input 
                  type="text" 
                  className="settings-input" 
                  placeholder="Введіть дозволені IP (через кому)" 
                  style={{marginTop: '12px', opacity: 0.7}} 
                  disabled
                />
              </div>
              <label className="switch" style={{marginTop: '8px'}}>
                <input type="checkbox" disabled />
                <span className="slider"></span>
              </label>
            </div>

            <div className="toggle-row" style={{alignItems: 'flex-start', flexWrap: 'wrap'}}>
              <div className="toggle-info" style={{flex: 1, minWidth: '250px'}}>
                <h4>Щоденне резервне копіювання (Backups)</h4>
                <p>Автоматичне збереження бази пацієнтів та медичних карток на захищений хмарний сервер.</p>
                <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginTop: '12px'}}>
                  <span style={{fontSize: '13px', color: 'var(--text-dark)', fontWeight: 600}}>Час створення копії:</span>
                  <input type="time" className="settings-input" style={{width: 'auto', padding: '8px 12px', opacity: 0.7}} defaultValue="03:00" disabled />
                </div>
              </div>
              <label className="switch" style={{marginTop: '8px'}}>
                <input type="checkbox" defaultChecked disabled />
                <span className="slider"></span>
              </label>
            </div>

            <div className="toggle-row" style={{borderBottom: 'none'}}>
              <div className="toggle-info">
                <h4>Системні сповіщення</h4>
                <p>Отримувати сповіщення на email адміністратора про нові онлайн-записи та важливі події.</p>
              </div>
              <label className="switch">
                <input type="checkbox" defaultChecked disabled />
                <span className="slider"></span>
              </label>
            </div>

            <button className="btn-save-settings" disabled style={{opacity: 0.5, cursor: 'not-allowed'}}>Застосувати зміни (в розробці)</button>
          </div>
        )}

      </div>

      {/* Модальне вікно для послуги */}
      {showServiceModal && (
        <div className="service-modal-overlay">
          <div className="service-modal">
            <h3>{currentService ? 'Редагувати послугу' : 'Додати нову послугу'}</h3>
            
            <div className="settings-form-grid" style={{marginBottom: '20px', gap: '16px'}}>
              <div className="settings-group full">
                <label className="settings-label">Назва послуги *</label>
                <input type="text" className="settings-input" name="name" value={serviceFormData.name} onChange={handleServiceFormChange} required />
              </div>
              
              <div className="settings-group full">
                <label className="settings-label">Опис</label>
                <input type="text" className="settings-input" name="description" value={serviceFormData.description} onChange={handleServiceFormChange} />
              </div>
              
              <div className="settings-group">
                <label className="settings-label">Ціна (₴) *</label>
                <input type="number" className="settings-input" name="price" value={serviceFormData.price} onChange={handleServiceFormChange} required />
              </div>
              
              <div className="settings-group">
                <label className="settings-label">Тривалість (хв) *</label>
                <input type="number" className="settings-input" name="duration_minutes" value={serviceFormData.duration_minutes} onChange={handleServiceFormChange} required />
              </div>
              
              <div className="settings-group full">
                <label className="settings-label">Іконка послуги (картинка)</label>
                <input type="file" className="settings-input" accept="image/*" onChange={handleIconChange} />
                {serviceFormData.icon_url && !selectedIconFile && (
                  <img src={`${serviceFormData.icon_url}`} alt="Icon preview" style={{width: '48px', height: '48px', marginTop: '8px', borderRadius: '8px'}} />
                )}
              </div>
              
              <div className="settings-group full">
                <label className="settings-label" style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                  <input type="checkbox" name="is_active" checked={serviceFormData.is_active} onChange={handleServiceFormChange} />
                  Активна послуга (відображати для запису)
                </label>
              </div>
            </div>
            
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setShowServiceModal(false)}>Скасувати</button>
              <button className="btn-submit" onClick={saveService}>Зберегти</button>
            </div>
          </div>
        </div>
      )}

      {/* Модалки підтвердження видалення/деактивації */}
      <ConfirmModal 
        isOpen={showConfirmModal}
        title="Підтвердження видалення"
        message={`Ви впевнені, що хочете видалити послугу "${serviceToDelete?.name}"?`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowConfirmModal(false)}
        confirmText="Видалити"
      />

      <ConfirmModal 
        isOpen={showDeactivateModal}
        title="Послуга використовується"
        message="Ця послуга вже використовується в існуючих записах. Ви не можете її видалити, але можете зробити неактивною. Зробити її неактивною?"
        onConfirm={handleConfirmDeactivate}
        onCancel={() => setShowDeactivateModal(false)}
        confirmText="Деактивувати"
        confirmVariant="warning"
      />
    </div>
  );
};

export default AdminSettings;