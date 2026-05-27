import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import ConfirmModal from '../components/ConfirmModal';
import { useNotification } from '../context/NotificationContext';
import { formatPetAge } from '../utils/helpers';
import './ClientDashboard.css';

const ClientDashboard = () => {
  const [dashboardData, setDashboardData] = useState({
    total_pets: 0,
    active_visits_count: 0,
    appointments: [],
    pets: []
  });
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user') || '{}'));
  const { addNotification } = useNotification();
  
  const [viewDate, setViewDate] = useState(new Date());
  
  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/client/dashboard', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setDashboardData(data);
      }
    } catch (err) {
      console.error("Помилка завантаження даних дашборду", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const firstName = user.full_name ? user.full_name.split(' ')[0] : 'Клієнт';

  const handlePrevMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  // --- Логіка календаря ---
  const today = new Date();
  const currentMonthName = viewDate.toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' });
  const currentMonthNameCapitalized = currentMonthName.charAt(0).toUpperCase() + currentMonthName.slice(1);
  
  const viewMonth = viewDate.getMonth();
  const viewYear = viewDate.getFullYear();

  const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
  const daysInViewMonth = getDaysInMonth(viewYear, viewMonth);
  
  let firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  firstDayOfMonth = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

  const prevMonthDays = getDaysInMonth(viewYear, viewMonth - 1);
  
  const calendarDays = [];
  
  for (let i = firstDayOfMonth - 1; i >= 0; i--) {
    calendarDays.push({ day: prevMonthDays - i, isCurrentMonth: false, monthOffset: -1 });
  }
  
  for (let i = 1; i <= daysInViewMonth; i++) {
    calendarDays.push({ day: i, isCurrentMonth: true, monthOffset: 0 });
  }
  
  const totalSlots = calendarDays.length > 35 ? 42 : 35;
  const remainingDays = totalSlots - calendarDays.length; 
  for (let i = 1; i <= remainingDays; i++) {
    calendarDays.push({ day: i, isCurrentMonth: false, monthOffset: 1 });
  }
  
  // Знаходимо дати всіх активних візитів
  const upcomingVisits = dashboardData.appointments.filter(
    a => a.status === 'pending' || a.status === 'confirmed'
  ).sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date));
  
  // Збираємо активні візити у форматі "YYYY-M-D" для швидкого пошуку
  const activeApptDatesSet = new Set(upcomingVisits.map(v => {
    const d = new Date(v.appointment_date);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  }));

  const nextVisit = upcomingVisits.length > 0 ? upcomingVisits[0] : null;


  // --- Логіка модалки деталей дня ---
  const [selectedDateAppts, setSelectedDateAppts] = useState(null);

  // --- Логіка Перенесення/Скасування ---
  const [rescheduleApt, setRescheduleApt] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [isRescheduling, setIsRescheduling] = useState(false);
  
  const handleCancelApt = async (apt) => {
    if (!apt) return;
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/appointments/${apt.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        addNotification('Запис скасовано', 'success');
        fetchDashboardData();
        setSelectedDateAppts(null);
      } else {
        addNotification('Помилка скасування', 'error');
      }
    } catch(e) {
      addNotification('Помилка сервера', 'error');
    }
  };

  const fetchAvailableSlots = async (doctorId, serviceId, dateStr, aptId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/doctors/${doctorId}/available-slots?service_id=${serviceId}&date=${dateStr}&ignore_appointment_id=${aptId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAvailableSlots(data.slots || []);
      } else {
        setAvailableSlots([]);
      }
    } catch(e) {
      setAvailableSlots([]);
    }
  };

  useEffect(() => {
    if (rescheduleApt && rescheduleDate) {
      fetchAvailableSlots(rescheduleApt.doctor_id, rescheduleApt.service_id, rescheduleDate, rescheduleApt.id);
      setSelectedSlot(null);
    }
  }, [rescheduleApt, rescheduleDate]);

  const handleRescheduleSubmit = async () => {
    if (!rescheduleApt || !rescheduleDate || !selectedSlot) return;
    setIsRescheduling(true);
    try {
      const newIsoDate = `${rescheduleDate}T${selectedSlot}:00`;
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/appointments/${rescheduleApt.id}/reschedule`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ new_date: newIsoDate })
      });
      if (response.ok) {
        addNotification('Візит успішно перенесено!', 'success');
        fetchDashboardData();
        setRescheduleApt(null);
        setSelectedDateAppts(null);
      } else {
        addNotification('Помилка при перенесенні', 'error');
      }
    } catch(e) {
      addNotification('Помилка мережі', 'error');
    } finally {
      setIsRescheduling(false);
    }
  };


  const handleDateClick = (day, month, year) => {
    const dateStr = `${year}-${month}-${day}`;
    // Шукаємо всі візити на цю дату
    const appts = dashboardData.appointments.filter(a => {
      const d = new Date(a.appointment_date);
      return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` === dateStr;
    });
    
    if (appts.length > 0) {
      setSelectedDateAppts({
        displayDate: new Date(year, month, day),
        appts: appts.sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date))
      });
    }
  };

  // --- Логіка "Останнього візиту" ---
  const pastVisits = dashboardData.appointments.filter(
    apt => apt.status === 'completed' || new Date(apt.appointment_date) < new Date()
  ).sort((a, b) => new Date(b.appointment_date) - new Date(a.appointment_date));
  
  const lastVisitDate = pastVisits.length > 0 
    ? new Date(pastVisits[0].appointment_date).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' }) 
    : 'Ще не було';

  // --- Логіка Журналу Догляду (Completed appointments) ---
  const completedVisits = dashboardData.appointments
    .filter(apt => apt.status === 'completed')
    .sort((a, b) => new Date(b.appointment_date) - new Date(a.appointment_date));

  if (isLoading) {
    return <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Завантаження вашої панелі управління...</div>;
  }

  return (
    <div className="client-dashboard-new">
      
      {/* 1. ВЕРХНІЙ РЯДОК (Welcome + Calendar) */}
      <div className="dashboard-top-row">
        
        <div className="welcome-banner">
          <h1>З поверненням, {firstName}!</h1>
          <p>У вас {dashboardData.active_visits_count} запланованих прийомів найближчим часом.</p>
          <div className="welcome-actions">
            <Link to="/pets" className="btn-teal">+ Додати улюбленця</Link>
            <Link to="/booking" className="btn-gray">
              <img src="/assets/icons/calendar.svg" alt="" width="16" style={{ filter: 'grayscale(1) contrast(0)' }} /> Записатися
            </Link>
          </div>
        </div>

        <div className="calendar-widget">
          <div className="calendar-header">
            <h3>{currentMonthNameCapitalized}</h3>
            <div className="calendar-nav">
              <span onClick={handlePrevMonth} style={{cursor: 'pointer', padding: '0 5px'}}>&lt;</span>
              <span onClick={handleNextMonth} style={{cursor: 'pointer', padding: '0 5px'}}>&gt;</span>
            </div>
          </div>
          
          <div className="calendar-grid">
            <div className="calendar-day-name">Пн</div>
            <div className="calendar-day-name">Вт</div>
            <div className="calendar-day-name">Ср</div>
            <div className="calendar-day-name">Чт</div>
            <div className="calendar-day-name">Пт</div>
            <div className="calendar-day-name">Сб</div>
            <div className="calendar-day-name">Нд</div>
            
            {calendarDays.map((item, idx) => {
              const isMuted = !item.isCurrentMonth;
              
              // Обчислюємо реальний місяць та рік для цієї клітинки календаря
              let cellMonth = viewMonth + item.monthOffset;
              let cellYear = viewYear;
              if (cellMonth < 0) {
                cellMonth = 11;
                cellYear -= 1;
              } else if (cellMonth > 11) {
                cellMonth = 0;
                cellYear += 1;
              }
              
              const isToday = item.day === today.getDate() && cellMonth === today.getMonth() && cellYear === today.getFullYear();
              const dateKey = `${cellYear}-${cellMonth}-${item.day}`;
              const hasAppt = activeApptDatesSet.has(dateKey);
              
              const isActive = nextVisit && 
                               new Date(nextVisit.appointment_date).getDate() === item.day && 
                               new Date(nextVisit.appointment_date).getMonth() === cellMonth &&
                               new Date(nextVisit.appointment_date).getFullYear() === cellYear;
              
              return (
                <div 
                  key={idx} 
                  className={`calendar-date ${isMuted ? 'muted' : ''} ${hasAppt ? 'has-appointment clickable' : ''} ${isActive ? 'active' : ''} ${isToday ? 'today' : ''}`}
                  onClick={() => hasAppt && handleDateClick(item.day, cellMonth, cellYear)}
                  style={hasAppt ? { cursor: 'pointer' } : {}}
                >
                  {item.day}
                </div>
              );
            })}
          </div>

          <div className="next-appointment-card">
            <div className="next-apt-icon">
              <img src="/assets/icons/next_visit.svg" alt="" width="20" />
            </div>
            <div className="next-apt-info">
              <span>Наступний прийом</span>
              {nextVisit ? (
                <strong>
                  {new Date(nextVisit.appointment_date).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })} - {nextVisit.service_name} ({nextVisit.pet_name})
                </strong>
              ) : (
                <strong>Немає запланованих</strong>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. РЯДОК СТАТИСТИКИ */}
      <div className="dashboard-stats-row">
        <div className="stat-card-new">
          <div className="stat-icon-new">
            <img src="/assets/icons/appointments.svg" alt="Прийоми" style={{filter: 'hue-rotate(160deg) brightness(0.8)'}} />
          </div>
          <div className="stat-info-new">
            <span>Заплановані прийоми</span>
            <h2>{dashboardData.active_visits_count}</h2>
          </div>
        </div>

        <div className="stat-card-new">
          <div className="stat-icon-new">
            <img src="/assets/icons/pets_list.svg" alt="Улюбленці" style={{filter: 'hue-rotate(160deg) brightness(0.8)'}} />
          </div>
          <div className="stat-info-new">
            <span>Кількість улюбленців</span>
            <h2>{dashboardData.total_pets}</h2>
          </div>
        </div>

        <div className="stat-card-new">
          <div className="stat-icon-new">
            <img src="/assets/icons/last_visit.svg" alt="Останній візит" style={{filter: 'hue-rotate(160deg) brightness(0.8)'}} />
          </div>
          <div className="stat-info-new">
            <span>Дата останнього візиту</span>
            <h2>{lastVisitDate}</h2>
          </div>
        </div>
      </div>

      {/* 3. НИЖНІЙ РЯДОК (Тварини + Журнал) */}
      <div className="dashboard-bottom-row">
        
        {/* Пухнаста родина */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="section-header">
            <h3>Ваша пухнаста родина</h3>
            <Link to="/pets" className="section-link">Переглянути всіх</Link>
          </div>
          
          <div className="pets-list" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            {dashboardData.pets.length === 0 ? (
              <div className="empty-state-box">
                У вас ще немає доданих тварин
              </div>
            ) : (
              dashboardData.pets.map((pet, idx) => {
                const isGood = true; // За замовчуванням статус "Все добре"
                return (
                  <div key={pet.id} className="pet-item-card">
                    <div className="pet-item-left">
                      <div className="pet-item-avatar" style={{
                        backgroundImage: pet.avatar_url ? `url(${pet.avatar_url})` : 'none',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        backgroundColor: pet.avatar_url ? 'transparent' : '#f1f5f9',
                        color: pet.avatar_url ? 'transparent' : 'inherit'
                      }}>
                        {!pet.avatar_url && (pet.species === 'Кіт' ? '🐱' : pet.species === 'Собака' ? '🐶' : pet.species === 'Птах' ? '🦜' : pet.species === 'Гризун' ? '🐹' : '🐾')}
                      </div>
                      <div className="pet-item-info">
                        <h4>{pet.name}</h4>
                        <p>{pet.breed || pet.species} • {formatPetAge(pet.age_months)}</p>
                        <div className={`pet-status ${isGood ? 'good' : 'warning'}`}>
                          <div className="pet-status-dot"></div>
                          {isGood ? 'Все добре' : 'Потребує уваги'}
                        </div>
                      </div>
                    </div>
                    <div className="pet-type-badge">{pet.species}</div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Журнал догляду */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="section-header">
            <h3>Журнал догляду</h3>
          </div>
          
          <div className="care-log-container" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            {completedVisits.length === 0 ? (
              <div className="empty-state-box" style={{ flex: 1, border: 'none', background: 'transparent' }}>
                Ще немає записів у журналі.
              </div>
            ) : (
              <div className="care-log-list">
                {completedVisits.slice(0, 5).map((visit, idx) => (
                  <div key={visit.id} className="care-log-item">
                    <div className={`care-log-dot ${idx === 0 ? '' : 'muted'}`}></div>
                    <div className="care-log-content">
                      <h5>Завершено: {visit.service_name}</h5>
                      <p className="care-log-meta">
                        {new Date(visit.appointment_date).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })} • {visit.pet_name} • {visit.doctor_name}
                      </p>
                      <p className="care-log-notes">
                        {visit.medical_notes || visit.client_notes || 'Все виглядає чудово! Рекомендується дотримуватись планового графіку оглядів.'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Modal for Day Details */}
      {selectedDateAppts && (
        <div className="day-details-modal-overlay" onClick={() => setSelectedDateAppts(null)}>
          <div className="day-details-modal-content" onClick={e => e.stopPropagation()}>
            <div className="day-details-modal-header">
              <h3>Прийоми на {selectedDateAppts.displayDate.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })}</h3>
              <button className="close-btn" onClick={() => setSelectedDateAppts(null)}>✕</button>
            </div>
            <div className="day-details-list">
              {selectedDateAppts.appts.map(apt => (
                <div key={apt.id} className="day-details-item">
                  <div className="day-details-time">
                    {new Date(apt.appointment_date).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  <div className="day-details-info">
                    <h4>{apt.service_name}</h4>
                    <p><strong>Пацієнт:</strong> {apt.pet_name} ({apt.pet_species})</p>
                    <p><strong>Лікар:</strong> {apt.doctor_name}</p>
                    {apt.client_notes && <p className="day-details-notes"><strong>Коментар:</strong> {apt.client_notes}</p>}

                    <span className={`status-badge-new ${apt.status}`}>{apt.status === 'pending' ? 'Очікує' : apt.status === 'confirmed' ? 'Підтверджено' : apt.status === 'completed' ? 'Завершено' : 'Скасовано'}</span>
                    
                    {(apt.status === 'pending' || apt.status === 'confirmed') && (
                      <div style={{ marginTop: '12px', display: 'flex', gap: '8px' }}>
                        <button className="btn-teal" style={{ padding: '6px 12px', fontSize: '13px' }} onClick={() => {
                          setRescheduleApt(apt);
                          setRescheduleDate(apt.appointment_date.split('T')[0]);
                        }}>Перенести</button>
                        <button className="btn-gray" style={{ padding: '6px 12px', fontSize: '13px', color: '#ff4444' }} onClick={() => handleCancelApt(apt)}>Скасувати</button>
                      </div>
                    )}

                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}


      {/* Modal for Reschedule */}
      {rescheduleApt && (
        <div className="day-details-modal-overlay" style={{ zIndex: 1001 }} onClick={() => setRescheduleApt(null)}>
          <div className="day-details-modal-content" onClick={e => e.stopPropagation()}>
            <div className="day-details-modal-header">
              <h3>Перенесення візиту</h3>
              <button className="close-btn" onClick={() => setRescheduleApt(null)}>✕</button>
            </div>
            <div className="modal-body" style={{ padding: '20px' }}>
              <p>Оберіть нову дату та час для послуги <strong>{rescheduleApt.service_name}</strong> у лікаря <strong>{rescheduleApt.doctor_name}</strong>.</p>
              
              <div style={{ marginTop: '16px' }}>
                <label className="form-label">Нова дата:</label>
                <input 
                  type="date" 
                  className="form-input" 
                  value={rescheduleDate} 
                  min={new Date().toISOString().split('T')[0]}
                  onChange={e => setRescheduleDate(e.target.value)} 
                />
              </div>

              <div style={{ marginTop: '16px' }}>
                <label className="form-label">Доступний час:</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                  {availableSlots.length === 0 ? (
                    <span style={{ color: '#888' }}>Немає вільних годин на цю дату</span>
                  ) : (
                    availableSlots.map(slot => (
                      <button 
                        key={slot}
                        onClick={() => setSelectedSlot(slot)}
                        style={{
                          padding: '8px 12px',
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                          background: selectedSlot === slot ? '#3AAFA9' : '#fff',
                          color: selectedSlot === slot ? '#fff' : '#333',
                          cursor: 'pointer'
                        }}
                      >
                        {slot}
                      </button>
                    ))
                  )}
                </div>
              </div>
              
              <div style={{ marginTop: '24px', display: 'flex', gap: '12px' }}>
                <button 
                  className="btn-teal" 
                  style={{ flex: 1, opacity: (!selectedSlot || isRescheduling) ? 0.5 : 1 }} 
                  disabled={!selectedSlot || isRescheduling}
                  onClick={handleRescheduleSubmit}
                >
                  {isRescheduling ? 'Збереження...' : 'Підтвердити перенесення'}
                </button>
                <button className="btn-gray" onClick={() => setRescheduleApt(null)}>Відміна</button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default ClientDashboard;