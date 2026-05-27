import React, { useState, useEffect } from 'react';
import './AdminAppointments.css';

const AdminAppointments = () => {
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [services, setServices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('Сьогодні');

  // Modals
  const [editingApt, setEditingApt] = useState(null);
  const [deletingApt, setDeletingApt] = useState(null);
  
  // Edit Form
  const [editForm, setEditForm] = useState({});
  const [clientPets, setClientPets] = useState([]);

  const token = localStorage.getItem('token');

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // Fetch appointments
      const resApts = await fetch('/api/admin/appointments', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (resApts.ok) {
        const data = await resApts.json();
        setAppointments(data);
      }

      // Fetch doctors
      const resDocs = await fetch('/api/admin/doctors', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (resDocs.ok) {
        const data = await resDocs.json();
        setDoctors(data.filter(d => d.doctor_status === 'active'));
      }

      // Fetch services
      const resServs = await fetch('/api/services');
      if (resServs.ok) {
        const data = await resServs.json();
        setServices(data);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchClientPets = async (clientId) => {
    try {
      const res = await fetch(`/api/admin/clients/${clientId}/pets`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setClientPets(await res.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  const getStatusClass = (status) => {
    switch(status) {
      case 'pending': return 'status-pending';
      case 'confirmed': return 'status-confirmed';
      case 'completed': return 'status-completed';
      case 'cancelled': return 'status-cancelled';
      default: return '';
    }
  };

  const getStatusLabel = (status) => {
    switch(status) {
      case 'pending': return 'Очікує';
      case 'confirmed': return 'Підтверджено';
      case 'completed': return 'Завершено';
      case 'cancelled': return 'Скасовано';
      default: return status;
    }
  };

  const getAvatarUrl = (url, name) => {
    if (!url) return "https://ui-avatars.com/api/?name=" + encodeURIComponent(name || 'А') + "&background=0D8ABC&color=fff";
    if (url.startsWith('http')) return url;
    return `${url}`;
  };

  const formatDate = (dateString) => {
    const d = new Date(dateString);
    return d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const formatTime = (dateString) => {
    const d = new Date(dateString);
    return d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
  };

  const isToday = (date) => {
    const today = new Date();
    const d = new Date(date);
    return d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
  };

  const isTomorrow = (date) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const d = new Date(date);
    return d.getDate() === tomorrow.getDate() && d.getMonth() === tomorrow.getMonth() && d.getFullYear() === tomorrow.getFullYear();
  };

  const isThisWeek = (date) => {
    const today = new Date();
    const nextWeek = new Date();
    nextWeek.setDate(today.getDate() + 7);
    const d = new Date(date);
    return d >= today && d <= nextWeek;
  };

  // Filter logic
  const filteredAppointments = appointments.filter(apt => {
    // Search
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = 
      apt.client?.full_name?.toLowerCase().includes(searchLower) ||
      apt.pet?.name?.toLowerCase().includes(searchLower);

    // Doctor
    const matchesDoctor = doctorFilter ? apt.doctor_id.toString() === doctorFilter : true;
    
    // Status
    const matchesStatus = statusFilter ? apt.status === statusFilter : true;

    // Date
    let matchesDate = true;
    if (dateFilter === 'Сьогодні') matchesDate = isToday(apt.appointment_date);
    else if (dateFilter === 'Завтра') matchesDate = isTomorrow(apt.appointment_date);
    else if (dateFilter === 'Цей тиждень') matchesDate = isThisWeek(apt.appointment_date);

    return matchesSearch && matchesDoctor && matchesStatus && matchesDate;
  });

  const openEditModal = (apt) => {
    const d = new Date(apt.appointment_date);
    // adjust for local time correctly
    const tzOffset = (new Date()).getTimezoneOffset() * 60000;
    const localISOTime = (new Date(d - tzOffset)).toISOString().slice(0, 16);

    setEditForm({
      id: apt.id,
      client_id: apt.client_id,
      datetime: localISOTime,
      doctor_id: apt.doctor_id,
      service_id: apt.service_id,
      status: apt.status,
      pet_id: apt.pet_id
    });
    fetchClientPets(apt.client_id);
    setEditingApt(apt);
  };

  const handleEditSubmit = async () => {
    try {
      const payload = {
        appointment_date: editForm.datetime,
        service_id: editForm.service_id,
        doctor_id: editForm.doctor_id,
        pet_id: editForm.pet_id,
        status: editForm.status
      };
      
      const res = await fetch(`/api/admin/appointments/${editForm.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setEditingApt(null);
        fetchData();
      } else {
        const err = await res.json();
        alert('Помилка: ' + err.detail);
      }
    } catch(e) {
      console.error(e);
    }
  };

  const handleDeleteConfirm = async () => {
    try {
      const res = await fetch(`/api/admin/appointments/${deletingApt.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setDeletingApt(null);
        fetchData();
      }
    } catch(e) {
      console.error(e);
    }
  };

  return (
    <div className="admin-appointments-page">
      
      {/* Заголовок та опис (дублюючий заголовок прибрано) */}
      <div className="page-header-actions" style={{justifyContent: 'flex-start', marginBottom: '20px'}}>
        <div style={{color: 'var(--text-muted)', fontSize: '15px', maxWidth: '70%', lineHeight: '1.4'}}>
          Централізований контроль усіх візитів до клініки. Редагуйте деталі прийомів, скасовуйте їх або змінюйте призначеного лікаря.
        </div>
      </div>

      {/* Панель фільтрів */}
      <div className="filters-toolbar">
        <div className="search-input-wrapper">
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input 
            type="text" 
            className="search-input" 
            placeholder="Пошук за клієнтом або пацієнтом..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        
        <select className="filter-select" value={doctorFilter} onChange={e => setDoctorFilter(e.target.value)}>
          <option value="">Усі лікарі</option>
          {doctors.map(doc => (
            <option key={doc.id} value={doc.id}>{doc.full_name}</option>
          ))}
        </select>

        <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">Усі статуси</option>
          <option value="pending">Очікує</option>
          <option value="confirmed">Підтверджено</option>
          <option value="completed">Завершено</option>
          <option value="cancelled">Скасовано</option>
        </select>

        <select className="filter-select" value={dateFilter} onChange={e => setDateFilter(e.target.value)}>
          <option value="Сьогодні">Сьогодні</option>
          <option value="Завтра">Завтра</option>
          <option value="Цей тиждень">Цей тиждень</option>
          <option value="Всі дати">Всі дати</option>
        </select>
      </div>

      {/* Таблиця записів */}
      {isLoading ? (
        <div style={{padding: '40px', textAlign: 'center'}}>Завантаження даних...</div>
      ) : (
        <table className="admin-data-table">
          <thead>
            <tr>
              <th>Дата та Час</th>
              <th>Пацієнт / Власник</th>
              <th>Лікар</th>
              <th>Послуга</th>
              <th>Статус</th>
              <th style={{textAlign: 'right'}}>Дії</th>
            </tr>
          </thead>
          <tbody>
            {filteredAppointments.length === 0 ? (
              <tr>
                <td colSpan="6" style={{textAlign: 'center', padding: '20px', color: 'var(--text-muted)'}}>Записів не знайдено</td>
              </tr>
            ) : (
              filteredAppointments.map((apt) => (
                <tr key={apt.id}>
                  <td className="cell-datetime">
                    <strong>{formatDate(apt.appointment_date)}</strong>
                    <span>{formatTime(apt.appointment_date)}</span>
                  </td>
                  <td className="cell-patient">
                    <div className="cell-patient-avatar" style={{
                      backgroundImage: `url(${getAvatarUrl(apt.pet?.avatar_url, apt.pet?.name)})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                      backgroundColor: '#e2e8f0',
                      width: '40px', height: '40px', borderRadius: '50%'
                    }}></div>
                    <div className="cell-patient-info">
                      <strong>{apt.pet?.name} <span>({apt.pet?.species})</span></strong>
                      <span>{apt.client?.full_name}</span>
                    </div>
                  </td>
                  <td>
                    <div className="cell-doctor-info">
                      <img src={getAvatarUrl(apt.doctor?.avatar_url, apt.doctor?.full_name)} alt={apt.doctor?.full_name} style={{width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover'}} />
                      <span>{apt.doctor?.full_name}</span>
                    </div>
                  </td>
                  <td style={{fontWeight: '500'}}>{apt.service?.name}</td>
                  <td>
                    <span className={`status-pill ${getStatusClass(apt.status)}`}>
                      {getStatusLabel(apt.status)}
                    </span>
                  </td>
                  <td>
                    <div className="cell-actions">
                      <button className="action-btn" title="Редагувати запис" onClick={() => openEditModal(apt)}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                      </button>
                      <button className="action-btn delete" title="Видалити запис" onClick={() => setDeletingApt(apt)}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}

      {/* Модальне вікно редагування */}
      {editingApt && (
        <div className="modal-overlay" onClick={() => setEditingApt(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{maxWidth: '500px'}}>
            <div className="modal-header">
              <h2>Редагування запису</h2>
              <button className="btn-close" onClick={() => setEditingApt(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Дата та Час</label>
                <input 
                  type="datetime-local" 
                  className="form-input" 
                  value={editForm.datetime}
                  onChange={e => setEditForm({...editForm, datetime: e.target.value})}
                />
              </div>
              <div className="form-group">
                <label>Лікар</label>
                <select 
                  className="form-input"
                  value={editForm.doctor_id}
                  onChange={e => setEditForm({...editForm, doctor_id: parseInt(e.target.value)})}
                >
                  {doctors.map(d => (
                    <option key={d.id} value={d.id}>{d.full_name} ({d.specialty || 'Без спец.'})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Пацієнт (власник: {editingApt.client?.full_name})</label>
                <select 
                  className="form-input"
                  value={editForm.pet_id}
                  onChange={e => setEditForm({...editForm, pet_id: parseInt(e.target.value)})}
                >
                  {clientPets.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.species})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Послуга</label>
                <select 
                  className="form-input"
                  value={editForm.service_id}
                  onChange={e => setEditForm({...editForm, service_id: parseInt(e.target.value)})}
                >
                  {services.map(s => (
                    <option key={s.id} value={s.id}>{s.name} - {s.price} грн</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Статус</label>
                <select 
                  className="form-input"
                  value={editForm.status}
                  onChange={e => setEditForm({...editForm, status: e.target.value})}
                >
                  <option value="pending">Очікує</option>
                  <option value="confirmed">Підтверджено</option>
                  <option value="completed">Завершено</option>
                  <option value="cancelled">Скасовано</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" style={{padding: '8px 16px', borderRadius: '6px', border: '1px solid #ddd', background: 'transparent', cursor: 'pointer', fontWeight: 500}} onClick={() => setEditingApt(null)}>Скасувати</button>
              <button className="btn-primary" onClick={handleEditSubmit}>Зберегти зміни</button>
            </div>
          </div>
        </div>
      )}

      {/* Модальне вікно видалення */}
      {deletingApt && (
        <div className="modal-overlay" onClick={() => setDeletingApt(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{maxWidth: '400px'}}>
            <div className="modal-header">
              <h2 style={{color: 'var(--danger)'}}>Видалення запису</h2>
              <button className="btn-close" onClick={() => setDeletingApt(null)}>✕</button>
            </div>
            <div className="modal-body" style={{textAlign: 'center', padding: '20px 0'}}>
              <p>Ви впевнені, що хочете видалити цей запис?</p>
              <p style={{fontSize: '14px', color: 'var(--text-muted)', marginTop: '10px'}}>Цю дію неможливо буде скасувати.</p>
            </div>
            <div className="modal-footer" style={{justifyContent: 'center'}}>
              <button className="btn-secondary" style={{padding: '8px 16px', borderRadius: '6px', border: '1px solid #ddd', background: 'transparent', cursor: 'pointer', fontWeight: 500}} onClick={() => setDeletingApt(null)}>Скасувати</button>
              <button className="btn-primary" style={{background: 'var(--danger)'}} onClick={handleDeleteConfirm}>Так, видалити</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminAppointments;
