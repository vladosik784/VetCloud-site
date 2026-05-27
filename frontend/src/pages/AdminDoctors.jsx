import React, { useState, useEffect, useMemo } from 'react';
import { useNotification } from '../context/NotificationContext';
import PhoneInput from '../components/PhoneInput';
import './AdminDoctors.css';

const AdminDoctors = () => {
  const { addNotification } = useNotification();
  const [doctors, setDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Фільтри
  const [searchQuery, setSearchQuery] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Модальні вікна
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [deletingDoctor, setDeletingDoctor] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [noteDoctor, setNoteDoctor] = useState(null);
  const [noteMessage, setNoteMessage] = useState('');

  // Форма редагування
  const [editForm, setEditForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    avatar_url: '',
    specialty: '',
    license_number: '',
    doctor_status: 'active'
  });


  // Форма створення
  const [createForm, setCreateForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    specialty: '',
    license_number: '',
    doctor_status: 'active'
  });

  // Розклад
  const [scheduleDoctor, setScheduleDoctor] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [selectedScheduleDate, setSelectedScheduleDate] = useState(null);
  const [scheduleForm, setScheduleForm] = useState({ start_time: '09:00', end_time: '18:00' });
  const [currentMonthOffset, setCurrentMonthOffset] = useState(0);


  const fetchDoctors = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/doctors', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDoctors(data);
      }
    } catch (e) {
      console.error('Error fetching doctors:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSchedules = async (doctorId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/doctors/${doctorId}/schedules`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSchedules(data);
      }
    } catch (e) {
      console.error('Error fetching schedules:', e);
    }
  };

  const openScheduleModal = async (doc) => {
    setScheduleDoctor(doc);
    setSelectedScheduleDate(null);
    setCurrentMonthOffset(0);
    setScheduleForm({ start_time: '09:00', end_time: '18:00' });
    await fetchSchedules(doc.id);
  };

  const handleDateClick = (dateStr) => {
    setSelectedScheduleDate(dateStr);
    const existing = schedules.find(s => s.date === dateStr);
    if (existing) {
      setScheduleForm({
        start_time: existing.start_time.substring(0, 5),
        end_time: existing.end_time.substring(0, 5)
      });
    } else {
      setScheduleForm({ start_time: '09:00', end_time: '18:00' });
    }
  };

  const saveSchedule = async () => {
    if (!selectedScheduleDate) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/doctors/${scheduleDoctor.id}/schedules`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          date: selectedScheduleDate,
          start_time: scheduleForm.start_time + ':00',
          end_time: scheduleForm.end_time + ':00'
        })
      });
      if (res.ok) {
        addNotification('Графік успішно збережено', 'success');
        await fetchSchedules(scheduleDoctor.id);
      } else {
        const err = await res.json();
        addNotification('Помилка: ' + (err.detail || 'Не вдалося зберегти'), 'error');
      }
    } catch (e) {
      addNotification('Мережева помилка', 'error');
    }
  };

  const deleteSchedule = async () => {
    if (!selectedScheduleDate) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/doctors/${scheduleDoctor.id}/schedules/${selectedScheduleDate}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        addNotification('Графік успішно видалено', 'success');
        await fetchSchedules(scheduleDoctor.id);
        setScheduleForm({ start_time: '09:00', end_time: '18:00' });
      } else {
        const err = await res.json();
        addNotification('Помилка: ' + (err.detail || 'Не вдалося видалити'), 'error');
      }
    } catch (e) {
      addNotification('Мережева помилка', 'error');
    }
  };

  const calendarDays = useMemo(() => {
    const today = new Date();
    today.setMonth(today.getMonth() + currentMonthOffset);
    const year = today.getFullYear();
    const month = today.getMonth();
    
    const firstDay = new Date(year, month, 1).getDay();
    const startingDay = firstDay === 0 ? 6 : firstDay - 1;
    
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();
    
    const days = [];
    for (let i = startingDay - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const m = month === 0 ? 12 : month;
      const y = month === 0 ? year - 1 : year;
      days.push({ dateStr: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, day: d, isCurrentMonth: false });
    }
    
    for (let i = 1; i <= daysInMonth; i++) {
      days.push({ dateStr: `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`, day: i, isCurrentMonth: true });
    }
    
    const totalSlots = days.length > 35 ? 42 : 35;
    const remainingDays = totalSlots - days.length;
    
    for (let i = 1; i <= remainingDays; i++) {
      const m = month === 11 ? 1 : month + 2;
      const y = month === 11 ? year + 1 : year;
      days.push({ dateStr: `${y}-${String(m).padStart(2, '0')}-${String(i).padStart(2, '0')}`, day: i, isCurrentMonth: false });
    }
    return days;
  }, [currentMonthOffset]);

  const currentMonthName = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + currentMonthOffset);
    return d.toLocaleString('uk-UA', { month: 'long', year: 'numeric' });
  }, [currentMonthOffset]);


  useEffect(() => {
    fetchDoctors();
  }, []);

  // Отримання унікальних спеціалізацій
  const specialties = useMemo(() => {
    const specs = doctors.map(d => d.specialty).filter(Boolean);
    return Array.from(new Set(specs));
  }, [doctors]);

  // Фільтрація
  const filteredDoctors = useMemo(() => {
    return doctors.filter(doc => {
      // Пошук
      const q = searchQuery.toLowerCase();
      const matchesSearch = !q || 
        doc.full_name?.toLowerCase().includes(q) || 
        doc.email?.toLowerCase().includes(q) || 
        doc.license_number?.toLowerCase().includes(q);
        
      // Спеціалізація
      const matchesSpecialty = specialtyFilter === 'all' || doc.specialty === specialtyFilter;
      
      // Статус
      const docStatus = doc.doctor_status || 'active';
      const matchesStatus = statusFilter === 'all' || docStatus === statusFilter;
      
      return matchesSearch && matchesSpecialty && matchesStatus;
    });
  }, [doctors, searchQuery, specialtyFilter, statusFilter]);

  // Збереження змін
  const handleSaveEdit = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/doctors/${editingDoctor.id}`, {
        method: 'PUT',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(editForm)
      });
      if (res.ok) {
        await fetchDoctors();
        setEditingDoctor(null);
      }
    } catch (e) {
      console.error('Error saving doctor:', e);
    }
  };

  // Створення лікаря
  const handleCreateDoctor = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/doctors`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(createForm)
      });
      if (res.ok) {
        await fetchDoctors();
        setIsCreateModalOpen(false);
        setCreateForm({
          full_name: '', email: '', phone: '', password: '', 
          specialty: '', license_number: '', doctor_status: 'active'
        });
      } else {
        const error = await res.json();
        alert('Помилка: ' + (error.detail || 'Не вдалося створити лікаря'));
      }
    } catch (e) {
      console.error('Error creating doctor:', e);
    }
  };

  // Звільнення лікаря
  const handleDeleteConfirm = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/doctors/${deletingDoctor.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        await fetchDoctors();
        setDeletingDoctor(null);
      }
    } catch (e) {
      console.error('Error deleting doctor:', e);
    }
  };

  // Відправка примітки
  const handleSendNote = async () => {
    if (!noteMessage.trim()) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/doctors/${noteDoctor.id}/note`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ message: noteMessage })
      });
      if (res.ok) {
        await fetchDoctors();
        setNoteDoctor(null);
        setNoteMessage('');
      } else {
        const error = await res.json();
        alert('Помилка: ' + (error.detail || 'Не вдалося відправити примітку'));
      }
    } catch (e) {
      console.error('Error sending note:', e);
    }
  };

  const openEditModal = (doc) => {
    setEditingDoctor(doc);
    setEditForm({
      full_name: doc.full_name || '',
      email: doc.email || '',
      phone: doc.phone || '',
      avatar_url: doc.avatar_url || '',
      specialty: doc.specialty || '',
      license_number: doc.license_number || '',
      doctor_status: doc.doctor_status || 'active'
    });
  };

  const getStatusLabel = (status) => {
    switch(status) {
      case 'active': return 'Активний';
      case 'vacation': return 'У відпустці';
      case 'dismissed': return 'Звільнений';
      default: return 'Активний';
    }
  };

  const getAvatarUrl = (url, name) => {
    if (!url) return "https://ui-avatars.com/api/?name=" + encodeURIComponent(name || 'Л') + "&background=0D8ABC&color=fff";
    if (url.startsWith('http')) return url;
    return `${url}`;
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !editingDoctor) return;
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/doctors/${editingDoctor.id}/photo`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        const data = await res.json();
        setEditForm(prev => ({...prev, avatar_url: data.avatar_url}));
        await fetchDoctors(); // Refresh list to show new image instantly
        addNotification('Фото успішно оновлено', 'success');
      } else {
        const data = await res.json();
        addNotification(data.detail || 'Помилка завантаження фото', 'error');
      }
    } catch (error) {
      console.error('Error uploading photo:', error);
      addNotification('Помилка мережі', 'error');
    }
  };

  const getStatusClass = (status) => {
    switch(status) {
      case 'active': return 'status-active'; // Зелений (має бути в CSS)
      case 'vacation': return 'status-leave'; // Жовтий (вже є)
      case 'dismissed': return 'status-offline'; // Сірий (вже є)
      default: return 'status-active';
    }
  };

  return (
    <div className="admin-doctors-page">
      {/* Панель дій та опис */}
      <div className="page-header-actions" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px'}}>
        <div style={{color: 'var(--text-muted)', fontSize: '15px', maxWidth: '70%', lineHeight: '1.4'}}>
          Повний контроль над обліковими записами медичного персоналу. Керуйте доступами, редагуйте контактні дані лікарів та призначайте статуси для коректного відображення в системі запису.
        </div>
        <button className="btn-primary-add" onClick={() => setIsCreateModalOpen(true)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          Додати лікаря
        </button>
      </div>

      {/* Панель фільтрів */}
      <div className="filters-toolbar">
        <div className="search-input-wrapper">
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input 
            type="text" 
            className="search-input" 
            placeholder="Пошук за ім'ям, поштою або ліцензією..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
        
        <select 
          className="filter-select"
          value={specialtyFilter}
          onChange={e => setSpecialtyFilter(e.target.value)}
        >
          <option value="all">Всі спеціалізації</option>
          {specialties.map(spec => (
            <option key={spec} value={spec}>{spec}</option>
          ))}
        </select>

        <select 
          className="filter-select"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="all">Усі статуси</option>
          <option value="active">Активні</option>
          <option value="vacation">У відпустці</option>
          <option value="dismissed">Звільнені</option>
        </select>
      </div>

      {/* Таблиця лікарів */}
      {isLoading ? (
        <p>Завантаження даних...</p>
      ) : filteredDoctors.length === 0 ? (
        <div className="card-container" style={{textAlign: 'center', padding: '40px', color: 'var(--text-muted)'}}>
          <p>Не знайдено лікарів за вибраними критеріями</p>
        </div>
      ) : (
        <table className="admin-data-table">
          <thead>
            <tr>
              <th>Лікар</th>
              <th>Спеціалізація</th>
              <th>Контакти</th>
              <th>Ліцензія</th>
              <th>Статус</th>
              <th style={{textAlign: 'right'}}>Дії</th>
            </tr>
          </thead>
          <tbody>
            {filteredDoctors.map((doc) => (
              <tr key={doc.id} style={{opacity: doc.doctor_status === 'dismissed' ? 0.6 : 1}}>
                <td className="cell-doctor">
                  <div className="cell-doc-avatar" style={{
                    backgroundImage: `url(${getAvatarUrl(doc.avatar_url, doc.full_name)})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    backgroundColor: '#e2e8f0'
                  }}></div>
                  <div className="cell-doc-info">
                    <strong>{doc.full_name}</strong>
                    <span>{doc.email}</span>
                  </div>
                </td>
                <td className="cell-specialty">{doc.specialty || '-'}</td>
                <td className="cell-contacts">
                  <span>{doc.phone}</span>
                </td>
                <td>
                  <span style={{fontFamily: 'monospace', color: 'var(--text-muted)', fontSize: '13px'}}>{doc.license_number || 'Не вказано'}</span>
                </td>
                <td>
                  <span className={`status-pill ${getStatusClass(doc.doctor_status || 'active')}`}>
                    {getStatusLabel(doc.doctor_status || 'active')}
                  </span>
                </td>
                <td>
                  <div className="cell-actions">
                    <button className="action-btn" title="Графік роботи" onClick={() => openScheduleModal(doc)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                    </button>
                    <button className="action-btn" title="Надіслати примітку" onClick={() => { setNoteDoctor(doc); setNoteMessage(''); }} style={{ color: doc.admin_note ? 'var(--text-muted)' : 'var(--primary)', opacity: doc.admin_note ? 0.5 : 1 }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>
                    </button>
                    <button className="action-btn" title="Редагувати" onClick={() => openEditModal(doc)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    {doc.doctor_status !== 'dismissed' && (
                      <button className="action-btn delete" title="Звільнити лікаря" onClick={() => setDeletingDoctor(doc)}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Модальне вікно редагування */}
      {editingDoctor && (
        <div className="modal-overlay" onClick={() => setEditingDoctor(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{maxWidth: '500px', width: '90%'}}>
            <div className="modal-header">
              <h2>Редагувати лікаря</h2>
              <button className="btn-close" onClick={() => setEditingDoctor(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Повне ім'я</label>
                <input type="text" className="form-input" value={editForm.full_name} onChange={e => setEditForm({...editForm, full_name: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Пошта</label>
                <input type="email" className="form-input" value={editForm.email} onChange={e => setEditForm({...editForm, email: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Телефон</label>
                <PhoneInput className="form-input" name="phone" value={editForm.phone} onChange={e => setEditForm({...editForm, phone: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Спеціалізація</label>
                <input type="text" className="form-input" value={editForm.specialty} onChange={e => setEditForm({...editForm, specialty: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Ліцензія</label>
                <input type="text" className="form-input" value={editForm.license_number} onChange={e => setEditForm({...editForm, license_number: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Фото лікаря</label>
                <div style={{display: 'flex', gap: '10px', alignItems: 'center'}}>
                  {editForm.avatar_url && (
                    <img src={getAvatarUrl(editForm.avatar_url, editForm.full_name)} alt="Avatar" style={{width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover'}} />
                  )}
                  <input type="file" className="form-input" accept="image/*" onChange={handleAvatarUpload} />
                </div>
              </div>
              <div className="form-group">
                <label>Статус</label>
                <select className="form-input" value={editForm.doctor_status} onChange={e => setEditForm({...editForm, doctor_status: e.target.value})}>
                  <option value="active">Активний</option>
                  <option value="vacation">У відпустці</option>
                  <option value="dismissed">Звільнений</option>
                </select>
              </div>
            </div>
            <div className="modal-footer" style={{marginTop: '20px', display: 'flex', gap: '12px', justifyContent: 'flex-end'}}>
              <button className="btn-secondary" style={{padding: '8px 16px', borderRadius: '6px', border: '1px solid #ddd', background: 'transparent', cursor: 'pointer', fontWeight: 500}} onClick={() => setEditingDoctor(null)}>Скасувати</button>
              <button className="btn-primary" onClick={handleSaveEdit}>Зберегти зміни</button>
            </div>
          </div>
        </div>
      )}

      {/* Модальне вікно звільнення */}
      {deletingDoctor && (
        <div className="modal-overlay" onClick={() => setDeletingDoctor(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{maxWidth: '400px', width: '90%'}}>
            <div className="modal-header">
              <h2 style={{color: 'var(--danger)'}}>Звільнити лікаря?</h2>
              <button className="btn-close" onClick={() => setDeletingDoctor(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p>Ви дійсно хочете звільнити <strong>{deletingDoctor.full_name}</strong>?</p>
              <p style={{fontSize: '14px', color: 'var(--text-muted)', marginTop: '8px'}}>Лікар залишиться в базі даних для збереження історії прийомів, але більше не зможе приймати нових клієнтів.</p>
            </div>
            <div className="modal-footer" style={{marginTop: '20px', display: 'flex', gap: '12px', justifyContent: 'flex-end'}}>
              <button className="btn-secondary" style={{padding: '8px 16px', borderRadius: '6px', border: '1px solid #ddd', background: 'transparent', cursor: 'pointer', fontWeight: 500}} onClick={() => setDeletingDoctor(null)}>Скасувати</button>
              <button className="btn-primary" style={{background: 'var(--danger)'}} onClick={handleDeleteConfirm}>Так, звільнити</button>
            </div>
          </div>
        </div>
      )}

      {/* Модальне вікно створення */}
      {isCreateModalOpen && (
        <div className="modal-overlay" onClick={() => setIsCreateModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{maxWidth: '500px', width: '90%'}}>
            <div className="modal-header">
              <h2>Додати нового лікаря</h2>
              <button className="btn-close" onClick={() => setIsCreateModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Повне ім'я *</label>
                <input type="text" className="form-input" value={createForm.full_name} onChange={e => setCreateForm({...createForm, full_name: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Пошта *</label>
                <input type="email" className="form-input" value={createForm.email} onChange={e => setCreateForm({...createForm, email: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Телефон *</label>
                <PhoneInput className="form-input" name="phone" value={createForm.phone} onChange={e => setCreateForm({...createForm, phone: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Пароль *</label>
                <input type="password" className="form-input" value={createForm.password} onChange={e => setCreateForm({...createForm, password: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Спеціалізація</label>
                <input type="text" className="form-input" value={createForm.specialty} onChange={e => setCreateForm({...createForm, specialty: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Ліцензія</label>
                <input type="text" className="form-input" value={createForm.license_number} onChange={e => setCreateForm({...createForm, license_number: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Статус</label>
                <select className="form-input" value={createForm.doctor_status} onChange={e => setCreateForm({...createForm, doctor_status: e.target.value})}>
                  <option value="active">Активний</option>
                  <option value="vacation">У відпустці</option>
                </select>
              </div>
            </div>
            <div className="modal-footer" style={{marginTop: '20px', display: 'flex', gap: '12px', justifyContent: 'flex-end'}}>
              <button className="btn-secondary" style={{padding: '8px 16px', borderRadius: '6px', border: '1px solid #ddd', background: 'transparent', cursor: 'pointer', fontWeight: 500}} onClick={() => setIsCreateModalOpen(false)}>Скасувати</button>
              <button className="btn-primary" onClick={handleCreateDoctor}>Додати лікаря</button>
            </div>
          </div>
        </div>
      )}

      {/* Модальне вікно Клінічної примітки */}
      {noteDoctor && (
        <div className="modal-overlay" onClick={() => setNoteDoctor(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{maxWidth: '450px', width: '90%'}}>
            <div className="modal-header">
              <h2 style={{color: '#DC2626'}}>Клінічна примітка</h2>
              <button className="btn-close" onClick={() => setNoteDoctor(null)}>✕</button>
            </div>
            <div className="modal-body">
              {noteDoctor.admin_note ? (
                <div style={{padding: '20px', background: '#FEF2F2', borderRadius: '8px', color: '#991B1B', textAlign: 'center'}}>
                  <p>У цього лікаря вже є активна (непрочитана) примітка.</p>
                  <p style={{fontSize: '13px', marginTop: '8px'}}>Він має спочатку натиснути "Зрозуміло", перш ніж ви зможете надіслати нову.</p>
                </div>
              ) : (
                <div className="form-group">
                  <label>Текст примітки для лікаря ({noteDoctor.full_name})</label>
                  <textarea 
                    className="form-input" 
                    rows="5" 
                    placeholder="Напишіть повідомлення..." 
                    value={noteMessage} 
                    onChange={e => setNoteMessage(e.target.value)}
                  />
                </div>
              )}
            </div>
            <div className="modal-footer" style={{marginTop: '20px', display: 'flex', gap: '12px', justifyContent: 'flex-end'}}>
              <button className="btn-secondary" style={{padding: '8px 16px', borderRadius: '6px', border: '1px solid #ddd', background: 'transparent', cursor: 'pointer', fontWeight: 500}} onClick={() => setNoteDoctor(null)}>Скасувати</button>
              {!noteDoctor.admin_note && (
                <button className="btn-primary" style={{backgroundColor: '#EF4444', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 500}} onClick={handleSendNote}>Надіслати</button>
              )}
            </div>
          </div>
        </div>
      )}


      {/* Модальне вікно графіку роботи */}
      {scheduleDoctor && (
        <div className="modal-overlay" onClick={() => setScheduleDoctor(null)}>
          <div className="modal-content schedule-modal" onClick={e => e.stopPropagation()} style={{maxWidth: '700px', width: '90%'}}>
            <div className="modal-header">
              <h2>Графік роботи: {scheduleDoctor.full_name}</h2>
              <button className="btn-close" onClick={() => setScheduleDoctor(null)}>✕</button>
            </div>
            <div className="modal-body" style={{display: 'flex', gap: '20px'}}>
              <div className="calendar-section" style={{flex: 1.5}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px'}}>
                  <button className="btn-icon" onClick={() => setCurrentMonthOffset(prev => prev - 1)} style={{background:'transparent', border:'none', cursor:'pointer'}}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"></polyline></svg>
                  </button>
                  <strong style={{textTransform: 'capitalize', fontSize: '15px'}}>{currentMonthName}</strong>
                  <button className="btn-icon" onClick={() => setCurrentMonthOffset(prev => prev + 1)} style={{background:'transparent', border:'none', cursor:'pointer'}}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
                  </button>
                </div>
                <div className="calendar-grid-admin">
                  {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(d => <div key={d} className="cal-head-admin">{d}</div>)}
                  {calendarDays.map((item, idx) => {
                    const isSelected = item.dateStr === selectedScheduleDate;
                    const hasShift = schedules.find(s => s.date === item.dateStr);
                    return (
                      <div 
                        key={idx} 
                        className={`cal-cell-admin ${!item.isCurrentMonth ? 'muted' : ''} ${isSelected ? 'selected' : ''} ${hasShift ? 'has-shift' : ''}`}
                        onClick={() => handleDateClick(item.dateStr)}
                      >
                        <span className="cal-day-admin">{item.day}</span>
                        {hasShift && <span className="shift-indicator-admin"></span>}
                      </div>
                    );
                  })}
                </div>
              </div>
              
              <div className="form-section" style={{flex: 1, borderLeft: '1px solid var(--border)', paddingLeft: '20px'}}>
                {selectedScheduleDate ? (
                  <>
                    <h3 style={{marginTop: 0, fontSize: '16px', color: 'var(--text-dark)'}}>Налаштування зміни</h3>
                    <p style={{fontSize: '14px', color: 'var(--text-muted)', marginBottom: '16px'}}>{selectedScheduleDate}</p>
                    
                    <div className="form-group">
                      <label>Початок роботи</label>
                      <input type="time" className="form-input" value={scheduleForm.start_time} onChange={e => setScheduleForm({...scheduleForm, start_time: e.target.value})} />
                    </div>
                    <div className="form-group" style={{marginTop: '12px'}}>
                      <label>Кінець роботи</label>
                      <input type="time" className="form-input" value={scheduleForm.end_time} onChange={e => setScheduleForm({...scheduleForm, end_time: e.target.value})} />
                    </div>
                    
                    <div style={{marginTop: '24px', display: 'flex', flexDirection: 'column', gap: '8px'}}>
                      <button className="btn-primary" style={{width: '100%', justifyContent: 'center', padding: '12px'}} onClick={saveSchedule}>Зберегти зміну</button>
                      {schedules.find(s => s.date === selectedScheduleDate) && (
                        <button style={{width: '100%', display: 'flex', justifyContent: 'center', color: '#DC2626', background: '#FEF2F2', border: '1px solid #FCA5A5', padding: '12px', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '14px'}} onClick={deleteSchedule}>Видалити зміну</button>
                      )}
                    </div>
                  </>
                ) : (
                  <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', textAlign: 'center', fontSize: '14px'}}>
                    Оберіть дату в календарі, щоб додати або змінити робочий графік
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminDoctors;