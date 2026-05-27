import React, { useState, useEffect } from 'react';
import ConfirmModal from '../components/ConfirmModal';
import { useNotification } from '../context/NotificationContext';
import { formatPetAge } from '../utils/helpers';
import './Booking.css';

const Booking = () => {
  const { addNotification } = useNotification();
  
  const [mode, setMode] = useState('list'); // 'list' or 'wizard'
  
  // Data
  const [appointments, setAppointments] = useState([]);
  const [userPets, setUserPets] = useState([]);
  const [services, setServices] = useState([]);
  const [doctors, setDoctors] = useState([]);
  
  // Wizard State
  const [step, setStep] = useState(1);
  const [selectedPet, setSelectedPet] = useState(null);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('');
  const [notes, setNotes] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  
  const [viewDate, setViewDate] = useState(new Date());
  
  // Confirm Delete State
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [aptToDelete, setAptToDelete] = useState(null);

  // --- Reschedule State ---
  const [rescheduleApt, setRescheduleApt] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [rescheduleSelectedSlot, setRescheduleSelectedSlot] = useState(null);
  const [isRescheduling, setIsRescheduling] = useState(false);

  const fetchRescheduleSlots = async (doctorId, serviceId, dateStr, aptId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/doctors/${doctorId}/available-slots?service_id=${serviceId}&date=${dateStr}&ignore_appointment_id=${aptId}`, {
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

  useEffect(() => {
    if (rescheduleApt && rescheduleDate) {
      fetchRescheduleSlots(rescheduleApt.doctor_id, rescheduleApt.service_id, rescheduleDate, rescheduleApt.id);
      setRescheduleSelectedSlot(null);
    }
  }, [rescheduleApt, rescheduleDate]);

  const handleRescheduleSubmit = async () => {
    if (!rescheduleApt || !rescheduleDate || !rescheduleSelectedSlot) return;
    setIsRescheduling(true);
    try {
      const newIsoDate = `${rescheduleDate}T${rescheduleSelectedSlot}:00`;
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
        fetchData(); // reload appointments
        setRescheduleApt(null);
      } else {
        addNotification('Помилка при перенесенні', 'error');
      }
    } catch(e) {
      addNotification('Помилка мережі', 'error');
    } finally {
      setIsRescheduling(false);
    }
  };


  useEffect(() => {
    fetchData();
  }, []);

  const [doctorSchedules, setDoctorSchedules] = useState([]);
  const [availableSlots, setAvailableSlots] = useState([]);

  useEffect(() => {
    if (selectedDoctor) {
      const token = localStorage.getItem('token');
      fetch(`/api/doctors/${selectedDoctor.id}/schedules`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
            if(Array.isArray(data)) setDoctorSchedules(data);
            else setDoctorSchedules([]);
        })
        .catch(err => console.error("Error fetching schedules", err));
    } else {
      setDoctorSchedules([]);
    }
  }, [selectedDoctor]);

  useEffect(() => {
    if (bookingDate && selectedDoctor && selectedService) {
      const token = localStorage.getItem('token');
      fetch(`/api/doctors/${selectedDoctor.id}/available-slots?date=${bookingDate}&service_id=${selectedService.id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => setAvailableSlots(data.slots || []))
        .catch(err => console.error("Error fetching available slots", err));
    } else {
      setAvailableSlots([]);
    }
  }, [bookingDate, selectedDoctor, selectedService]);

  const fetchData = async () => {
    setIsLoading(true);
    const token = localStorage.getItem('token');
    try {
      const [dashRes, servicesRes, doctorsRes] = await Promise.all([
        fetch('/api/client/dashboard', { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch('/api/services'),
        fetch('/api/doctors')
      ]);

      if (dashRes.ok) {
        const dashData = await dashRes.json();
        const sorted = dashData.appointments.sort((a, b) => new Date(b.appointment_date) - new Date(a.appointment_date));
        setAppointments(sorted);
        setUserPets(dashData.pets);
      }
      if (servicesRes.ok) setServices(await servicesRes.json());
      if (doctorsRes.ok) setDoctors(await doctorsRes.json());

    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const startBooking = () => {
    setStep(1);
    setSelectedPet(null);
    setSelectedService(null);
    setSelectedDoctor(null);
    setBookingDate('');
    setBookingTime('');
    setNotes('');
    setMode('wizard');
  };

  const cancelBooking = () => {
    setMode('list');
  };

  const handleSubmitBooking = async () => {
    setIsSubmitting(true);
    setError('');
    const token = localStorage.getItem('token');
    const fullDateTime = `${bookingDate}T${bookingTime}:00`;

    try {
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          pet_id: selectedPet.id,
          service_id: selectedService.id,
          doctor_id: selectedDoctor.id,
          appointment_date: fullDateTime,
          client_notes: notes || null
        })
      });

      if (response.ok) {
        addNotification('Запис на прийом успішно створено!', 'success');
        fetchData();
        setMode('list');
      } else {
        const data = await response.json();
        setError(data.detail || 'Помилка під час створення запису.');
      }
    } catch (err) {
      setError('Помилка з\'єднання з сервером.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPetAvatar = (petName) => {
    const p = userPets.find(up => up.name === petName);
    return p?.avatar_url ? `${p.avatar_url}` : null;
  };
  
  const getPetSpecies = (petName) => {
    const p = userPets.find(up => up.name === petName);
    return p?.species || 'Тварина';
  };

  const getFallbackIcon = (species) => {
    if (species === 'Собака') return '🐶';
    if (species === 'Кіт') return '🐱';
    if (species === 'Птах') return '🦜';
    if (species === 'Гризун') return '🐹';
    return '🐾';
  };

  // --- Календар логіка ---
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

  const handlePrevMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  const handleNextMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));

  const handleDeleteClick = (id) => {
    setAptToDelete(id);
    setShowConfirmModal(true);
  };

  const confirmDeleteAppointment = async () => {
    if (!aptToDelete) return;
    
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`/api/appointments/${aptToDelete}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        addNotification('Запис скасовано', 'success');
        fetchData();
      } else {
        addNotification('Помилка скасування', 'error');
      }
    } catch (err) {
      addNotification('Помилка з\'єднання з сервером', 'error');
    } finally {
      setShowConfirmModal(false);
      setAptToDelete(null);
    }
  };

  if (isLoading) return <div style={{ padding: '40px', textAlign: 'center' }}>Завантаження...</div>;

  return (
    <div className="booking-page-container">
      {mode === 'list' && (
        <div className="booking-list-view">
          <div className="list-header-actions">
            <div>
            </div>
            {appointments.length > 0 && (
              <button className="btn-primary" onClick={startBooking}>+ Новий запис</button>
            )}
          </div>

          {appointments.length === 0 ? (
            <div className="empty-appointments-state">
              <div className="empty-icon">📅</div>
              <h2>У вас ще немає жодного запису</h2>
              <p>Запишіть свого улюбленця на огляд або процедуру просто зараз.</p>
              <button className="btn-primary large" onClick={startBooking}>Створити перший запис</button>
            </div>
          ) : (
            <div className="appointments-list-grid">
              {appointments.map(apt => {
                const avatar = getPetAvatar(apt.pet_name);
                const species = getPetSpecies(apt.pet_name);
                return (
                  <div key={apt.id} className="appointment-list-card">
                    <div className="apt-card-header">
                      <div className="apt-date-block">
                        <span className="apt-day">{new Date(apt.appointment_date).getDate()}</span>
                        <span className="apt-month">{new Date(apt.appointment_date).toLocaleString('uk-UA', { month: 'short' })}</span>
                      </div>
                      <div className="apt-time-status">
                        <span className="apt-time">
                          🕒 {new Date(apt.appointment_date).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span className={`apt-status ${apt.status}`}>
                          {apt.status === 'completed' ? 'Завершено' : 
                           apt.status === 'confirmed' ? 'Підтверджено' : 
                           apt.status === 'cancelled' ? 'Скасовано' : 'В очікуванні'}
                        </span>
                      </div>
                    </div>
                    
                    <div className="apt-card-body">
                      <div className="apt-pet-info">
                        <div className="apt-pet-avatar" style={{
                          backgroundImage: avatar ? `url(${avatar})` : 'none',
                          backgroundColor: avatar ? 'transparent' : '#f1f5f9'
                        }}>
                          {!avatar && getFallbackIcon(species)}
                        </div>
                        <div>
                          <h4>{apt.pet_name}</h4>
                          <span className="apt-service">{apt.service_name}</span>
                        </div>
                      </div>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                        <div className="apt-doctor-info">
                          <span className="doc-icon">👨‍⚕️</span> {apt.doctor_name}
                        </div>
                        {(apt.status === 'pending' || apt.status === 'confirmed') && (
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button 
                              className="btn-teal" 
                              style={{ padding: '4px 8px', fontSize: '12px' }}
                              onClick={() => {
                                setRescheduleApt(apt);
                                setRescheduleDate(apt.appointment_date.split('T')[0]);
                              }}
                            >
                              Перенести
                            </button>
                            <button 
                              className="btn-delete-text" 
                              onClick={() => handleDeleteClick(apt.id)}
                            >
                              Видалити
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {mode === 'wizard' && (        <div className="wizard-container">
          <div className="wizard-header">
            <button className="btn-back-icon" onClick={cancelBooking}>← Повернутись</button>
            <h2>Новий запис на прийом</h2>
          </div>

          <div className="wizard-layout">
            {/* Ліва колонка - Кроки форми */}
            <div className="wizard-main">
              {/* Степпер з лінією */}
              <div className="wizard-stepper-line-container">
                <div className="stepper-line-bg">
                  <div className="stepper-line-fill" style={{ width: `${((step - 1) / 3) * 100}%` }}></div>
                </div>
                <div className="stepper-points">
                  {[1, 2, 3, 4].map(num => (
                    <div key={num} className={`stepper-point ${step >= num ? 'active' : ''} ${step > num ? 'completed' : ''}`}>
                      {step > num ? '✓' : num}
                      <span className="stepper-label-text">
                        {num === 1 ? 'Пацієнт' : num === 2 ? 'Послуга' : num === 3 ? 'Лікар' : 'Час'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {error && <div className="wizard-error">{error}</div>}

              <div className="wizard-step-content">
                {step === 1 && (
                  <div className="step-animation">
                    <h3>Крок 1. Оберіть пацієнта</h3>
                    <p className="step-subtitle">Виберіть домашнього улюбленця, якого хочете записати.</p>
                    
                    {userPets.length === 0 ? (
                      <p className="no-pets-warn">У вас ще немає доданих тварин. Спочатку додайте їх у профілі.</p>
                    ) : (
                      <div className="wizard-grid-2">
                        {userPets.map(pet => (
                          <div 
                            key={pet.id} 
                            className={`wizard-card ${selectedPet?.id === pet.id ? 'selected' : ''}`}
                            onClick={() => setSelectedPet(pet)}
                          >
                            <div className="wizard-card-avatar" style={{
                              backgroundImage: pet.avatar_url ? `url(${pet.avatar_url})` : 'none',
                              backgroundColor: pet.avatar_url ? 'transparent' : '#f1f5f9'
                            }}>
                              {!pet.avatar_url && getFallbackIcon(pet.species)}
                            </div>
                            <div className="wizard-card-info">
                              <h4>{pet.name}</h4>
                              <span>{pet.species} {pet.breed ? `• ${pet.breed}` : ''}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {step === 2 && (
                  <div className="step-animation">
                    <h3>Крок 2. Оберіть ветеринарну послугу</h3>
                    <p className="step-subtitle">Виберіть процедуру з нашого списку.</p>
                    <div className="wizard-grid-2">
                      {services.map(svc => (
                        <div 
                          key={svc.id} 
                          className={`wizard-card service-card ${selectedService?.id === svc.id ? 'selected' : ''}`}
                          onClick={() => setSelectedService(svc)}
                        >
                          <div className="wizard-card-info">
                            <h4>{svc.name}</h4>
                            <span>Тривалість: {svc.duration_minutes} хв</span>
                          </div>
                          <div className="wizard-price">₴{svc.price}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="step-animation">
                    <h3>Крок 3. Оберіть лікаря</h3>
                    <p className="step-subtitle">Оберіть спеціаліста для проведення прийому.</p>
                    <div className="wizard-grid-2">
                      {doctors.map(doc => (
                        <div 
                          key={doc.id} 
                          className={`wizard-card ${selectedDoctor?.id === doc.id ? 'selected' : ''}`}
                          onClick={() => setSelectedDoctor(doc)}
                        >
                          <div className="wizard-card-avatar text-avatar">👨‍⚕️</div>
                          <div className="wizard-card-info">
                            <h4>{doc.full_name}</h4>
                            <span>{doc.specialty || 'Ветеринар'}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="step-animation">
                    <h3>Крок 4. Виберіть дату та час</h3>
                    <p className="step-subtitle">Оберіть зручний слот у робочий час клініки.</p>
                    
                    <div className="datetime-selection-box">
                      <div className="calendar-widget-booking">
                        <div className="calendar-header">
                          <h3 style={{ fontSize: '18px', margin: 0 }}>{currentMonthNameCapitalized}</h3>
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
                            let cellMonth = viewMonth + item.monthOffset;
                            let cellYear = viewYear;
                            if (cellMonth < 0) { cellMonth = 11; cellYear -= 1; } 
                            else if (cellMonth > 11) { cellMonth = 0; cellYear += 1; }
                            
                            const cellDate = new Date(cellYear, cellMonth, item.day);
                            // past date if it's strictly before today
                            const isPast = cellDate < new Date(today.getFullYear(), today.getMonth(), today.getDate());
                            
                            const dateStr = `${cellYear}-${String(cellMonth + 1).padStart(2, '0')}-${String(item.day).padStart(2, '0')}`;
                            const isSelected = bookingDate === dateStr;
                            const hasSchedule = Array.isArray(doctorSchedules) && doctorSchedules.some(s => s?.date === dateStr);
                            
                            // A day is muted if it's past, another month, or doctor has no schedule
                            const isMuted = !item.isCurrentMonth || isPast || !hasSchedule;
                            const isClickable = !isPast && hasSchedule;
                            
                            return (
                              <div 
                                key={idx} 
                                className={`calendar-date ${isMuted ? 'muted' : ''} ${isSelected ? 'selected' : ''} ${isClickable ? 'clickable' : 'blocked'}`}
                                onClick={() => {
                                  if (isClickable) {
                                    setBookingDate(dateStr);
                                    setBookingTime('');
                                  }
                                }}
                              >
                                {item.day}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      
                      {bookingDate && (
                        <div className="time-picker-section" style={{ marginTop: '16px' }}>
                          <label style={{ fontWeight: '700', fontSize: '15px' }}>Доступний час</label>
                          <div className="time-slots-grid">
                            {Array.isArray(availableSlots) && availableSlots.length > 0 ? (
                              availableSlots.map(time => (
                                <button 
                                  key={time} 
                                  className={`time-slot-btn ${bookingTime === time ? 'selected' : ''}`}
                                  onClick={() => setBookingTime(time)}
                                >
                                  {time}
                                </button>
                              ))
                            ) : (
                              <p style={{ color: 'var(--text-muted)' }}>Немає вільного часу на обрану дату.</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Навігація внизу кроку */}
                <div className="wizard-footer-nav">
                  {step > 1 ? (
                    <button className="btn-wizard-back" onClick={() => setStep(step - 1)}>Назад</button>
                  ) : <div></div>}
                  
                  {step < 4 ? (
                    <button 
                      className="btn-wizard-next" 
                      onClick={() => setStep(step + 1)}
                      disabled={
                        (step === 1 && !selectedPet) ||
                        (step === 2 && !selectedService) ||
                        (step === 3 && !selectedDoctor)
                      }
                    >
                      Наступний крок
                    </button>
                  ) : (
                    <button 
                      className="btn-wizard-submit" 
                      onClick={handleSubmitBooking}
                      disabled={!bookingDate || !bookingTime || isSubmitting}
                    >
                      {isSubmitting ? 'Збереження...' : 'Підтвердити запис'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Права колонка - Підсумок (Summary) */}
            <div className="wizard-sidebar">
              <div className="summary-card">
                <h3>Деталі бронювання</h3>
                
                {selectedPet ? (
                  <div className="summary-pet-block">
                    <div className="summary-avatar" style={{
                      backgroundImage: selectedPet.avatar_url ? `url(${selectedPet.avatar_url})` : 'none',
                      backgroundColor: selectedPet.avatar_url ? 'transparent' : '#f1f5f9'
                    }}>
                      {!selectedPet.avatar_url && getFallbackIcon(selectedPet.species)}
                    </div>
                    <div className="summary-pet-info">
                      <h4>{selectedPet.name}</h4>
                      <span>{formatPetAge(selectedPet.age_months)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="summary-empty">Улюбленець не обраний</div>
                )}
                
                <div className="summary-details">
                  <div className="summary-row">
                    <span className="summary-label">Послуга</span>
                    <span className="summary-value">{selectedService?.name || '—'}</span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-label">Лікар</span>
                    <span className="summary-value">{selectedDoctor?.full_name || '—'}</span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-label">Дата</span>
                    <span className="summary-value">
                      {bookingDate ? new Date(bookingDate).toLocaleDateString('uk-UA') : '—'}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="summary-label">Час</span>
                    <span className="summary-value">{bookingTime || '—'}</span>
                  </div>
                </div>
                
                <div className="notes-section" style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid var(--border)' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: '600', color: 'var(--text-muted)', marginBottom: '8px' }}>Коментар до запису (необов'язково)</label>
                  <textarea 
                    className="notes-input"
                    placeholder="Симптоми або побажання..."
                    rows="3"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>
            </div>

          </div>
        </div>
      )}
      
      {showConfirmModal && (
        <ConfirmModal 
          isOpen={true}
          title="Скасування запису"
          message="Ви впевнені, що хочете скасувати цей запис на прийом? Цю дію неможливо відмінити."
          onConfirm={confirmDeleteAppointment}
          onCancel={() => setShowConfirmModal(false)}
        />
      )}
      {/* Modal for Reschedule */}
      {rescheduleApt && (
        <div className="day-details-modal-overlay" style={{ zIndex: 1001, position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setRescheduleApt(null)}>
          <div className="day-details-modal-content" style={{ background: '#fff', borderRadius: '12px', width: '400px', maxWidth: '90%', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
            <div className="day-details-modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>Перенесення візиту</h3>
              <button style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }} onClick={() => setRescheduleApt(null)}>✕</button>
            </div>
            <div className="modal-body" style={{ padding: '20px' }}>
              <p>Оберіть нову дату та час для послуги <strong>{rescheduleApt.service_name}</strong> у лікаря <strong>{rescheduleApt.doctor_name}</strong>.</p>
              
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
                <label className="form-label" style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600 }}>Доступний час:</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                  {rescheduleSlots.length === 0 ? (
                    <span style={{ color: '#888' }}>Немає вільних годин на цю дату</span>
                  ) : (
                    rescheduleSlots.map(slot => (
                      <button 
                        key={slot}
                        onClick={() => setRescheduleSelectedSlot(slot)}
                        style={{
                          padding: '8px 12px',
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                          background: rescheduleSelectedSlot === slot ? '#3AAFA9' : '#fff',
                          color: rescheduleSelectedSlot === slot ? '#fff' : '#333',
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
                  style={{ flex: 1, padding: '10px', borderRadius: '8px', opacity: (!rescheduleSelectedSlot || isRescheduling) ? 0.5 : 1 }} 
                  disabled={!rescheduleSelectedSlot || isRescheduling}
                  onClick={handleRescheduleSubmit}
                >
                  {isRescheduling ? 'Збереження...' : 'Підтвердити перенесення'}
                </button>
                <button style={{ padding: '10px 16px', background: '#f1f5f9', border: 'none', borderRadius: '8px', cursor: 'pointer' }} onClick={() => setRescheduleApt(null)}>Відміна</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


      export default Booking;