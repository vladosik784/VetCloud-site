import React, { useState, useEffect } from 'react';
import { useNotification } from '../context/NotificationContext';
import './DoctorAppointments.css';

const DoctorAppointments = () => {
  const { addNotification } = useNotification();
  const token = localStorage.getItem('token');

  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState('Усі види');
  const [dateFilter, setDateFilter] = useState('Усі дати'); 
  
  // Consultation Modal states
  const [selectedApt, setSelectedApt] = useState(null);
  const [medicalNotes, setMedicalNotes] = useState('');
  
  // Offline Modal states
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [services, setServices] = useState([]);
  const [offlineForm, setOfflineForm] = useState({
    owner_name: '', phone: '', pet_name: '', species: 'Кіт', breed: '', 
    service_id: '', appointment_date: '', appointment_time: '10:00', client_notes: ''
  });
  

  // Reschedule states
  const [rescheduleApt, setRescheduleApt] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [rescheduleSelectedSlot, setRescheduleSelectedSlot] = useState(null);
  const [isRescheduling, setIsRescheduling] = useState(false);

  useEffect(() => {
    if (rescheduleApt && rescheduleDate) {
      const fetchSlots = async () => {
        try {
          const res = await fetch(`/api/doctors/${rescheduleApt.doctor_id || 1}/available-slots?service_id=${rescheduleApt.service_id || 1}&date=${rescheduleDate}&ignore_appointment_id=${rescheduleApt.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            setRescheduleSlots(data.slots || []);
          } else {
            setRescheduleSlots([]);
          }
        } catch(e) {
          setRescheduleSlots([]);
        }
      };
      fetchSlots();
      setRescheduleSelectedSlot(null);
    } else {
      setRescheduleSlots([]);
      setRescheduleSelectedSlot(null);
    }
  }, [rescheduleApt, rescheduleDate, token]);

  const handleRescheduleSubmit = async () => {
    if (!rescheduleApt || !rescheduleDate || !rescheduleSelectedSlot) return;
    setIsRescheduling(true);
    try {
      const newIsoDate = `${rescheduleDate}T${rescheduleSelectedSlot}:00`;
      const response = await fetch(`/api/appointments/${rescheduleApt.id}/reschedule`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ new_date: newIsoDate })
      });
      if (response.ok) {
        addNotification('Візит успішно перенесено!', 'success');
        fetchData();
        setRescheduleApt(null);
      } else {
        const error = await response.json();
        addNotification(error.detail || 'Помилка перенесення', 'error');
      }
    } catch(e) {
      addNotification('Помилка мережі', 'error');
    } finally {
      setIsRescheduling(false);
    }
  };


  const fetchData = async () => {
    try {
      const [aptRes, srvRes] = await Promise.all([
        fetch('/api/doctor/appointments', { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch('/api/services')
      ]);
      
      if (aptRes.ok) {
        const aptData = await aptRes.json();
        setAppointments(aptData);
      }
      if (srvRes.ok) {
        const srvData = await srvRes.json();
        setServices(srvData);
        if (srvData.length > 0 && !offlineForm.service_id) {
          setOfflineForm(prev => ({ ...prev, service_id: srvData[0].id }));
        }
      }
    } catch(err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    
    const intervalId = setInterval(() => {
      fetchData();
    }, 60000);
    
    return () => clearInterval(intervalId);
  }, []);

  const handleCreateOffline = async () => {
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
        fetchData();
      } else {
        const err = await res.json();
        addNotification(err.detail || 'Помилка при створенні', 'error');
      }
    } catch(e) {
      addNotification('Помилка мережі', 'error');
    }
  };

  // Filter Logic
  const filteredAppointments = appointments.filter(apt => {
    // 1. Search Query
    const q = searchQuery.toLowerCase();
    const matchesSearch = 
      (apt.pet_name && apt.pet_name.toLowerCase().includes(q)) ||
      (apt.owner_name && apt.owner_name.toLowerCase().includes(q)) ||
      (apt.service_name && apt.service_name.toLowerCase().includes(q));
      
    if (!matchesSearch) return false;

    // 2. Species Filter
    if (speciesFilter !== 'Усі види' && apt.pet_species !== speciesFilter) {
      return false;
    }

    // 3. Date Filter
    if (dateFilter !== 'Усі дати') {
      const aptDate = new Date(apt.appointment_date);
      const today = new Date();
      today.setHours(0,0,0,0);
      
      const aptDateOnly = new Date(aptDate);
      aptDateOnly.setHours(0,0,0,0);

      const diffTime = aptDateOnly.getTime() - today.getTime();
      const diffDays = Math.round(diffTime / (1000 * 3600 * 24));

      if (dateFilter === 'Сьогодні' && diffDays !== 0) return false;
      if (dateFilter === 'Завтра' && diffDays !== 1) return false;
      if (dateFilter === 'Цей тиждень' && (diffDays < 0 || diffDays > 7)) return false;
    }

    return true;
  });

  const getStatusClass = (status) => {
    switch(status) {
      case 'pending': return 'status-upcoming';
      case 'confirmed': return 'status-in-progress';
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

  return (
    <div className="appointments-page">
      <div className="page-header-actions">
        <div>
          <p className="page-subtitle" style={{ marginTop: 0 }}>Керуйте розкладом на сьогодні та переглядайте клінічні історії.</p>
        </div>
        <button className="btn-new-meeting" onClick={() => setShowOfflineModal(true)}>
          + Новий запис
        </button>
      </div>

      <div className="filters-toolbar">
        <div className="search-input-wrapper">
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input 
            type="text" 
            className="search-input" 
            placeholder="Пошук за улюбленцем, власником або послугою..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        
        <select className="filter-select" value={speciesFilter} onChange={e => setSpeciesFilter(e.target.value)}>
          <option>Усі види</option>
          <option>Кіт</option>
          <option>Собака</option>
          <option>Гризун</option>
          <option>Птах</option>
          <option>Інше</option>
        </select>

        <select className="filter-select" value={dateFilter} onChange={e => setDateFilter(e.target.value)}>
          <option>Усі дати</option>
          <option>Сьогодні</option>
          <option>Завтра</option>
          <option>Цей тиждень</option>
        </select>
      </div>

      <table className="appointments-data-table">
        <thead>
          <tr>
            <th>Дата/Час</th>
            <th>Ім'я</th>
            <th>Вид</th>
            <th>Власник</th>
            <th>Послуга</th>
            <th>Статус</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            <tr><td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>Завантаження...</td></tr>
          ) : filteredAppointments.length === 0 ? (
            <tr><td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>Записів не знайдено</td></tr>
          ) : (
            filteredAppointments.map((apt) => {
              const aptDate = new Date(apt.appointment_date);
              const dateStr = aptDate.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
              const timeStr = aptDate.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
              return (
                <tr key={apt.id}>
                  <td className="cell-datetime">
                    <strong>{dateStr}</strong>
                    <span>{timeStr}</span>
                  </td>
                  <td className="cell-pet">
                    <div className="cell-pet-avatar" style={{
                      width: '36px', height: '36px', borderRadius: '50%', backgroundSize: 'cover', backgroundPosition: 'center',
                      backgroundImage: apt.pet_avatar_url ? `url(${apt.pet_avatar_url})` : 'none',
                      backgroundColor: apt.pet_avatar_url ? 'transparent' : '#f1f5f9',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', marginRight: '12px'
                    }}>
                      {!apt.pet_avatar_url && '🐾'}
                    </div>
                    <strong>{apt.pet_name}</strong>
                  </td>
                  <td className="cell-species">{apt.pet_species}</td>
                  <td className="cell-owner">
                    <strong>{apt.owner_name}</strong>
                    <span>{apt.owner_phone}</span>
                  </td>
                  <td className="cell-service">{apt.service_name}</td>
                  <td>
                    <span className={`status-pill ${getStatusClass(apt.status)}`}>
                      {getStatusLabel(apt.status)}
                    </span>
                  </td>
                                    <td className="cell-action">
                    <div style={{ display: 'flex', gap: '8px', flexDirection: 'column' }}>
                      <button onClick={() => { setSelectedApt(apt); setMedicalNotes(apt.medical_notes || ''); }} className="start-consultation-link" style={{ background: 'none', border: 'none', color: '#3AAFA9', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ textDecoration: 'underline' }}>{apt.status === 'completed' ? 'Переглянути' : 'Перейти до прийому'}</span>
                      </button>
                      {(apt.status === 'pending' || apt.status === 'confirmed') && (
                        <button onClick={() => { setRescheduleApt(apt); setRescheduleDate(apt.appointment_date.split('T')[0]); }} className="start-consultation-link" style={{ background: 'none', border: 'none', color: '#6366f1', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ textDecoration: 'underline' }}>Перенести</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })
          )}
        </tbody>
      </table>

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
                        fetchData();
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
                        fetchData();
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
                        body: JSON.stringify({ medical_notes: medicalNotes })
                      });
                      if (res.ok) {
                        addNotification('Зміни успішно збережено', 'success');
                        setSelectedApt(null);
                        fetchData();
                      }
                    } catch(e) {}
                  }}>Зберегти зміни</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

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
              <button className="btn-save" onClick={handleCreateOffline}>Створити запис</button>
            </div>
          </div>
        </div>
      )}


      {/* Modal for Reschedule */}
      {rescheduleApt && (
        <div className="modal-overlay" onClick={() => setRescheduleApt(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Перенесення візиту</h2>
              <button className="btn-close" onClick={() => setRescheduleApt(null)}>×</button>
            </div>
            <div className="modal-body">
              <p>Оберіть нову дату та час для пацієнта <strong>{rescheduleApt.pet_name}</strong>.</p>
              
              <div style={{ marginTop: '16px' }}>
                <label className="form-label" style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600 }}>Нова дата:</label>
                <input 
                  type="date" 
                  style={{ width: '100%', padding: '10px', border: '1px solid #ccc', borderRadius: '8px' }} 
                  value={rescheduleDate} 
                  min={new Date().toISOString().split('T')[0]}
                  onChange={e => setRescheduleDate(e.target.value)} 
                />
              </div>

              <div style={{ marginTop: '16px' }}>
                <label className="form-label">Доступний час:</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                  {rescheduleSlots.length === 0 ? (
                    <span style={{ color: '#888' }}>Немає вільних годин на цю дату</span>
                  ) : (
                    rescheduleSlots.map(slot => (
                      <button 
                        key={slot}
                        onClick={() => setRescheduleSelectedSlot(slot)}
                        style={{
                          padding: '8px 16px',
                          border: '1px solid ' + (rescheduleSelectedSlot === slot ? '#3AAFA9' : '#ccc'),
                          borderRadius: '20px',
                          background: rescheduleSelectedSlot === slot ? '#3AAFA9' : 'white',
                          color: rescheduleSelectedSlot === slot ? 'white' : '#333',
                          cursor: 'pointer'
                        }}
                      >
                        {slot}
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '30px' }}>
                <button 
                  style={{ padding: '10px 16px', background: '#3AAFA9', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', opacity: (!rescheduleSelectedSlot || isRescheduling) ? 0.5 : 1 }} 
                  disabled={!rescheduleSelectedSlot || isRescheduling}
                  onClick={handleRescheduleSubmit}
                >
                  {isRescheduling ? 'Збереження...' : 'Підтвердити перенесення'}
                </button>
                <button style={{ padding: '10px 16px', background: '#f1f5f9', border: 'none', borderRadius: '8px', cursor: 'pointer' }} onClick={() => setRescheduleApt(null)}>Скасувати</button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default DoctorAppointments;