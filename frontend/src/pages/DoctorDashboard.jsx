import React, { useState, useEffect } from 'react';
import { useNotification } from '../context/NotificationContext';
import './DoctorDashboard.css';

const DoctorDashboard = () => {
  const [dashboardData, setDashboardData] = useState({
    today_total: 0,
    today_completed: 0,
    upcoming_week: 0,
    today_schedule: [],
    admin_note: null
  });
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user') || '{}'));
  const [selectedApt, setSelectedApt] = useState(null);
  const [medicalNotes, setMedicalNotes] = useState('');
  
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [services, setServices] = useState([]);
  const [offlineForm, setOfflineForm] = useState({
    owner_name: '',
    phone: '',
    pet_name: '',
    species: 'Кіт',
    breed: '',
    service_id: '',
    appointment_date: '',
    appointment_time: '10:00',
    client_notes: ''
  });
  
  const { addNotification } = useNotification();
  const token = localStorage.getItem('token');

  const fetchDashboardData = async () => {
    try {
      const res = await fetch('/api/doctor/dashboard', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        
        // Сповіщення про нову примітку (якщо її не було в попередньому стані)
        if (data.admin_note && dashboardData.admin_note !== data.admin_note) {
          addNotification('Отримано нову клінічну примітку від адміністратора!', 'info');
        }
        
        setDashboardData(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReadAdminNote = async () => {
    try {
      const res = await fetch('/api/doctors/me/note/read', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setDashboardData(prev => ({...prev, admin_note: null}));
        addNotification('Примітку позначено як прочитану', 'success');
      }
    } catch (e) {
      console.error('Error clearing note:', e);
    }
  };

  
  const fetchServices = async () => {
    try {
      const res = await fetch('/api/services');
      if (res.ok) {
        const data = await res.json();
        setServices(data);
        if (data.length > 0) {
          setOfflineForm(prev => ({ ...prev, service_id: data[0].id }));
        }
      }
    } catch (e) {}
  };

  useEffect(() => {
    fetchDashboardData();
        fetchServices();
    
    // Polling кожні 60 секунд
    const intervalId = setInterval(() => {
      fetchDashboardData();
          }, 60000);
    
    return () => clearInterval(intervalId);
  }, []);

  if (isLoading) {
    return <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Завантаження панелі управління...</div>;
  }

  const todayStr = new Date().toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
  const docName = user.full_name ? user.full_name : 'Лікарю';
  return (
    <div className="doctor-dashboard">
      
      {/* Шапка привітання */}
      <div className="doc-welcome-header">
        <div>
          <h1 className="doc-welcome-title">Доброго дня, {docName}</h1>
          <p className="doc-welcome-subtitle">У вас заплановано {dashboardData.today_total} прийомів на сьогодні.</p>
        </div>
        <button className="btn-new-appointment" onClick={() => setShowOfflineModal(true)}>
          + Новий запис
        </button>
      </div>

      {/* Статистика на сьогодні */}
      <div className="doc-stats-grid">
        <div className="doc-stat-card">
          <div className="doc-stat-icon" style={{ background: 'rgba(58, 175, 169, 0.1)' }}>
            <img src="/assets/icons/appointments.svg" alt="Записи" />
          </div>
          <div className="doc-stat-info">
            <span>Записи на сьогодні</span>
            <strong>{dashboardData.today_total}</strong>
          </div>
        </div>
        
        <div className="doc-stat-card">
          <div className="doc-stat-icon" style={{ background: 'rgba(255, 107, 107, 0.1)' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FF6B6B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
          </div>
          <div className="doc-stat-info">
            <span>Завершено</span>
            <strong>{dashboardData.today_completed}</strong>
          </div>
        </div>

        <div className="doc-stat-card">
          <div className="doc-stat-icon" style={{ background: '#EEEEE9' }}>
            <img src="/assets/icons/overview.svg" alt="Найближчі" />
          </div>
          <div className="doc-stat-info">
            <span>Найближчі (тиждень)</span>
            <strong>{dashboardData.upcoming_week}</strong>
          </div>
        </div>
      </div>

      {/* Основний контент */}
      <div className="doc-main-layout">
        
        {/* Графік на сьогодні */}
        <div className="schedule-section">
          <div className="schedule-header">
            <h3>Графік на сьогодні</h3>
            <span className="date-badge">{todayStr}</span>
          </div>

          <div className="schedule-list">
            {dashboardData.today_schedule.length === 0 ? (
               <div style={{ padding: '20px', color: 'var(--text-muted)' }}>Немає записів на сьогодні.</div>
            ) : (
              (() => {
                const firstActiveIndex = dashboardData.today_schedule.findIndex(a => a.status === 'pending' || a.status === 'confirmed');
                return dashboardData.today_schedule.map((apt, index) => {
                  const isPendingOrConfirmed = apt.status === 'pending' || apt.status === 'confirmed';
                  const isActiveCard = isPendingOrConfirmed && index === firstActiveIndex;
                  
                  return (
                    <div key={apt.id} className={`schedule-card ${isActiveCard ? 'active' : ''}`}>
                      <div className="time-block">{apt.time}</div>
                      <div className="pet-mini-info">
                        <div className="pet-mini-avatar" style={{
                          width: '40px', height: '40px', borderRadius: '50%', backgroundSize: 'cover', backgroundPosition: 'center',
                          backgroundImage: apt.pet_avatar_url ? `url(${apt.pet_avatar_url})` : 'none',
                          backgroundColor: apt.pet_avatar_url ? 'transparent' : '#f1f5f9',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px'
                        }}>
                          {!apt.pet_avatar_url && '🐾'}
                        </div>
                        <div className="pet-mini-details">
                          <h4>{apt.pet_name} <span style={{fontWeight: 500, fontSize: '12px'}}>• {apt.pet_breed}</span></h4>
                          <div className="pet-mini-owner">Власник: {apt.owner_name}</div>
                        </div>
                      </div>
                      <div className="schedule-actions">
                        <span className={`service-badge ${apt.status === 'completed' ? '' : 'blue'}`}>{apt.service_name}</span>
                        {isPendingOrConfirmed && <button onClick={() => { setSelectedApt(apt); setMedicalNotes(apt.medical_notes || ''); }} className="start-consultation-link" style={{ background: 'none', border: 'none' }}>Перейти до прийому</button>}
                        {apt.status === 'completed' && (
                          <button onClick={() => { setSelectedApt(apt); setMedicalNotes(apt.medical_notes || ''); }} className="start-consultation-link" style={{ background: 'none', border: 'none', color: '#10B981', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                            <span style={{ fontWeight: 'bold' }}>Завершено ✓</span>
                            <span style={{ fontSize: '11px', textDecoration: 'underline' }}>Переглянути</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )
                });
              })()
            )}
          </div>
        </div>

        {/* Секція для Клінічної примітки від адміністратора */}
        <div className="admin-note-section" style={{display: 'flex', flexDirection: 'column', gap: '20px'}}>
          {dashboardData.admin_note ? (
            <div style={{
              background: '#FEF2F2', 
              border: '1px solid #FCA5A5', 
              borderRadius: '12px', 
              padding: '20px',
              boxShadow: '0 4px 6px -1px rgba(239, 68, 68, 0.1)'
            }}>
              <div style={{display: 'flex', alignItems: 'center', gap: '8px', color: '#991B1B', marginBottom: '12px'}}>
                <h3 style={{margin: 0, fontSize: '16px'}}>Клінічна примітка від адміністратора</h3>
              </div>
              <p style={{color: '#7F1D1D', fontSize: '15px', lineHeight: '1.5', margin: '0 0 16px 0', whiteSpace: 'pre-wrap'}}>
                {dashboardData.admin_note}
              </p>
              <button 
                onClick={handleReadAdminNote}
                style={{
                  background: '#EF4444', 
                  color: 'white', 
                  border: 'none', 
                  padding: '8px 16px', 
                  borderRadius: '6px', 
                  cursor: 'pointer', 
                  fontWeight: 500,
                  width: '100%',
                  transition: 'background 0.2s'
                }}
                onMouseOver={(e) => e.target.style.background = '#DC2626'}
                onMouseOut={(e) => e.target.style.background = '#EF4444'}
              >
                Зрозуміло
              </button>
            </div>
          ) : (
            <div style={{
              background: '#F8FAFC', 
              border: '1px dashed #CBD5E1', 
              borderRadius: '12px', 
              padding: '30px 20px',
              textAlign: 'center',
              color: '#94A3B8',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px'
            }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              <span>Немає нових приміток від адміністратора</span>
            </div>
          )}
        </div>

      </div>

      {/* Модальне вікно прийому */}
      {selectedApt && (
        <div className="modal-overlay" onClick={() => setSelectedApt(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Деталі прийому</h2>
              <button className="btn-close" onClick={() => setSelectedApt(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="consultation-info">
                <p><strong>Пацієнт:</strong> {selectedApt.pet_name} ({selectedApt.pet_breed})</p>
                <p><strong>Власник:</strong> {selectedApt.owner_name}</p>
                <p><strong>Час:</strong> {selectedApt.time}</p>
                <p><strong>Послуга:</strong> {selectedApt.service_name}</p>
              </div>
              
              {selectedApt.client_notes && (
                <div className="client-notes-box">
                  <strong>Коментар від клієнта:</strong>
                  <p>{selectedApt.client_notes}</p>
                </div>
              )}
              
              <div className="form-group" style={{ marginTop: '24px' }}>
                <label className="form-label">Клінічна примітка (Медичний висновок)</label>
                <textarea 
                  className="form-input" 
                  rows="5" 
                  value={medicalNotes}
                  onChange={(e) => setMedicalNotes(e.target.value)}
                  placeholder="Опишіть результати огляду, призначення, рекомендації..."
                />
              </div>
            </div>
            <div className="modal-footer">
              {selectedApt.status !== 'completed' && (
                <>
                  <button className="btn-save" style={{ background: '#FF6B6B' }} onClick={async () => {
                    try {
                      const res = await fetch(`/api/doctor/appointments/${selectedApt.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                        body: JSON.stringify({ status: 'cancelled', medical_notes: medicalNotes })
                      });
                      if (res.ok) {
                        addNotification('Прийом скасовано', 'success');
                        setSelectedApt(null);
                        fetchDashboardData();
                      }
                    } catch(e) {}
                  }}>Скасувати прийом</button>
                  <button className="btn-save" onClick={async () => {
                    try {
                      const res = await fetch(`/api/doctor/appointments/${selectedApt.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                        body: JSON.stringify({ status: 'completed', medical_notes: medicalNotes })
                      });
                      if (res.ok) {
                        addNotification('Прийом успішно завершено', 'success');
                        setSelectedApt(null);
                        fetchDashboardData();
                      }
                    } catch(e) {}
                  }}>Провести прийом (Завершити)</button>
                </>
              )}
              {selectedApt.status === 'completed' && (
                <>
                  <button className="btn-save" style={{ background: '#94a3b8' }} onClick={() => setSelectedApt(null)}>Закрити</button>
                  <button className="btn-save" onClick={async () => {
                    try {
                      // Save medical notes without changing status
                      const res = await fetch(`/api/doctor/appointments/${selectedApt.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                        body: JSON.stringify({ medical_notes: medicalNotes }) // Don't send status to keep it completed
                      });
                      if (res.ok) {
                        addNotification('Зміни успішно збережено', 'success');
                        setSelectedApt(null);
                        fetchDashboardData();
                      }
                    } catch(e) {}
                  }}>Зберегти зміни</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Модальне вікно для нового офлайн запису */}
      {showOfflineModal && (
        <div className="modal-overlay" onClick={() => setShowOfflineModal(false)} style={{ padding: '20px', alignItems: 'flex-start', overflowY: 'auto' }}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxHeight: 'none', margin: 'auto', marginTop: '40px', marginBottom: '40px' }}>
            <div className="modal-header">
              <h2>Створити офлайн запис</h2>
              <button className="btn-close" onClick={() => setShowOfflineModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Ім'я власника *</label>
                  <input type="text" className="form-input" required value={offlineForm.owner_name} onChange={e => setOfflineForm({...offlineForm, owner_name: e.target.value})} placeholder="Іван Іванов" />
                </div>
                <div className="form-group">
                  <label className="form-label">Телефон *</label>
                  <input type="text" className="form-input" required value={offlineForm.phone} onChange={e => setOfflineForm({...offlineForm, phone: e.target.value})} placeholder="+380990000000" />
                </div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Ім'я улюбленця *</label>
                  <input type="text" className="form-input" required value={offlineForm.pet_name} onChange={e => setOfflineForm({...offlineForm, pet_name: e.target.value})} placeholder="Мурзік" />
                </div>
                <div className="form-group">
                  <label className="form-label">Вид тварини *</label>
                  <select className="form-input" value={offlineForm.species} onChange={e => setOfflineForm({...offlineForm, species: e.target.value})}>
                    <option value="Кіт">Кіт</option>
                    <option value="Собака">Собака</option>
                    <option value="Гризун">Гризун</option>
                    <option value="Птах">Птах</option>
                    <option value="Інше">Інше</option>
                  </select>
                </div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Порода</label>
                  <input type="text" className="form-input" value={offlineForm.breed} onChange={e => setOfflineForm({...offlineForm, breed: e.target.value})} placeholder="Необов'язково" />
                </div>
                <div className="form-group">
                  <label className="form-label">Послуга *</label>
                  <select className="form-input" value={offlineForm.service_id} onChange={e => setOfflineForm({...offlineForm, service_id: e.target.value})}>
                    {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Дата прийому *</label>
                  <input type="date" className="form-input" required value={offlineForm.appointment_date} onChange={e => setOfflineForm({...offlineForm, appointment_date: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">Час прийому *</label>
                  <input type="time" className="form-input" required value={offlineForm.appointment_time} onChange={e => setOfflineForm({...offlineForm, appointment_time: e.target.value})} />
                </div>
              </div>
              
              <div className="form-group">
                <label className="form-label">Коментар</label>
                <textarea className="form-input" rows="2" value={offlineForm.client_notes} onChange={e => setOfflineForm({...offlineForm, client_notes: e.target.value})} placeholder="Причина звернення..." />
              </div>
            </div>
            
            <div className="modal-footer">
              <button className="btn-save" style={{ background: '#94a3b8' }} onClick={() => setShowOfflineModal(false)}>Скасувати</button>
              <button className="btn-save" onClick={async () => {
                if (!offlineForm.owner_name || !offlineForm.phone || !offlineForm.pet_name || !offlineForm.appointment_date || !offlineForm.appointment_time) {
                  addNotification('Будь ласка, заповніть всі обов\'язкові поля', 'error');
                  return;
                }
                const isoDate = new Date(`${offlineForm.appointment_date}T${offlineForm.appointment_time}:00`).toISOString();
                
                try {
                  const res = await fetch('/api/doctor/appointments/offline', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                    body: JSON.stringify({
                      owner_name: offlineForm.owner_name,
                      phone: offlineForm.phone,
                      pet_name: offlineForm.pet_name,
                      species: offlineForm.species,
                      breed: offlineForm.breed || undefined,
                      service_id: parseInt(offlineForm.service_id),
                      appointment_date: isoDate,
                      client_notes: offlineForm.client_notes || undefined
                    })
                  });
                  if (res.ok) {
                    addNotification('Офлайн запис успішно створено!', 'success');
                    setShowOfflineModal(false);
                    setOfflineForm({
                      owner_name: '', phone: '', pet_name: '', species: 'Кіт', breed: '', 
                      service_id: services.length > 0 ? services[0].id : '', 
                      appointment_date: '', appointment_time: '10:00', client_notes: ''
                    });
                    fetchDashboardData();
                  } else {
                    const err = await res.json();
                    addNotification(err.detail || 'Помилка при створенні', 'error');
                  }
                } catch(e) {
                  addNotification('Помилка мережі', 'error');
                }
              }}>Створити запис</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default DoctorDashboard;