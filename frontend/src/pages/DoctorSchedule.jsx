import React, { useState, useEffect } from 'react';
import './DoctorSchedule.css';

const DoctorSchedule = () => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date().getDate());
  

  // Зберігатимемо розклад як об'єкт з ключем 'YYYY-MM-DD'
  const [shifts, setShifts] = useState({});
  const [notifications, setNotifications] = useState([]);

  const fetchNotifications = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/doctor/schedule_notifications', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
      }
    } catch (e) {
      console.error('Error fetching notifications:', e);
    }
  };

  const markNotificationRead = async (id) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`/api/doctor/schedule_notifications/${id}/read`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      fetchNotifications();
    } catch (e) {
      console.error(e);
    }
  };


  const fetchMySchedules = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/doctor/schedules', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const shiftsMap = {};
        if (Array.isArray(data)) {
          data.forEach(shift => {
            shiftsMap[shift.date] = {
              time: `${shift.start_time.substring(0, 5)} - ${shift.end_time.substring(0, 5)}`,
              type: parseInt(shift.start_time.split(':')[0]) < 14 ? 'morning' : 'afternoon',
              room: 'Кабінет за замовчуванням',
              role: 'Ветеринар'
            };
          });
        }
        setShifts(shiftsMap);
      }
    } catch (e) {
      console.error('Error fetching schedules:', e);
    }
  };

  useEffect(() => {
    fetchMySchedules();
    fetchNotifications();
    
    const intervalId = setInterval(() => {
      fetchMySchedules();
      fetchNotifications();
    }, 60000);
    
    return () => clearInterval(intervalId);
  }, []);

  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();
  // Перетворюємо неділю (0) на 6, понеділок (1) на 0 тощо
  const emptyDaysStart = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
    setSelectedDate(1);
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
    setSelectedDate(1);
  };

  const monthLabel = currentMonth.toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' });
  const capitalizedMonthLabel = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);

  const getSelectedDateString = () => {
    const y = currentMonth.getFullYear();
    const m = String(currentMonth.getMonth() + 1).padStart(2, '0');
    const d = String(selectedDate).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const renderCalendarCells = () => {
    let cells = [];
    
    // Порожні клітинки на початку
    for (let i = 0; i < emptyDaysStart; i++) {
      cells.push(<div key={`empty-${i}`} className="big-cal-cell empty"></div>);
    }

    // Дні поточного місяця
    const y = currentMonth.getFullYear();
    const m = String(currentMonth.getMonth() + 1).padStart(2, '0');
    
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${y}-${m}-${String(day).padStart(2, '0')}`;
      const shift = shifts[dateStr];
      const isSelected = selectedDate === day;

      cells.push(
        <div 
          key={day} 
          className={`big-cal-cell ${isSelected ? 'selected' : ''}`}
          onClick={() => setSelectedDate(day)}
        >
          <div className="cell-date-number">{day}</div>
          {shift && (
            <div className={`shift-indicator ${shift.type === 'afternoon' ? 'afternoon' : ''}`} style={{ color: '#10B981', fontWeight: 'bold' }}>
              {shift.time}
            </div>
          )}
        </div>
      );
    }
    return cells;
  };

  const selectedShift = shifts && shifts[getSelectedDateString()];

  return (
    <div className="schedule-page-container">
      
      {/* Головна частина: Календар */}
      <div className="calendar-card">
        <div className="calendar-header-main">
          <h2 className="calendar-title">Робочий графік</h2>
          <div className="month-nav">
            <button className="btn-nav-month" onClick={handlePrevMonth}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
            </button>
            <div className="current-month-label" style={{ textTransform: 'capitalize' }}>{capitalizedMonthLabel}</div>
            <button className="btn-nav-month" onClick={handleNextMonth}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6"/></svg>
            </button>
          </div>
        </div>

        <div className="big-cal-grid">
          {/* Дні тижня */}
          <div className="big-cal-day-header">Пн</div>
          <div className="big-cal-day-header">Вт</div>
          <div className="big-cal-day-header">Ср</div>
          <div className="big-cal-day-header">Чт</div>
          <div className="big-cal-day-header">Пт</div>
          <div className="big-cal-day-header" style={{color: 'var(--accent)'}}>Сб</div>
          <div className="big-cal-day-header" style={{color: 'var(--accent)'}}>Нд</div>
          
          {/* Клітинки календаря */}
          {renderCalendarCells()}
        </div>
      </div>


      {/* Бічна панель: Деталі зміни */}
      <div className="shift-details-sidebar">
        
        {Array.isArray(notifications) && notifications.filter(n => !n.is_read).length > 0 && (
          <div style={{marginBottom: '20px', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: '8px', padding: '12px'}}>
            <h4 style={{margin: '0 0 8px 0', color: '#DC2626', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px'}}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
              Нові сповіщення
            </h4>
            <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
              {notifications.filter(n => !n.is_read).map(n => (
                <div key={n.id} style={{fontSize: '13px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px'}}>
                  <span style={{color: '#7F1D1D'}}>{n.message}</span>
                  <button onClick={() => markNotificationRead(n.id)} style={{background: 'transparent', border: 'none', cursor: 'pointer', padding: '2px', color: '#DC2626'}} title="Позначити прочитаним">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <h3 className="sidebar-heading">Деталі зміни</h3>

        <div className="selected-date-display">{selectedDate} {currentMonth.toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' })}</div>

        {selectedShift ? (
          <>
            <div className="shift-info-card">
              <div className="shift-type-title">
                {selectedShift.type === 'morning' ? 'Ранкова зміна' : 'Вечірня зміна'}
              </div>
              <div className="shift-time" style={{ color: '#10B981', fontWeight: 'bold' }}>{selectedShift.time}</div>
              
              <div className="shift-meta-item">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                <span><strong>Локація:</strong> {selectedShift.room}</span>
              </div>
              
              <div className="shift-meta-item">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>
                <span><strong>Роль:</strong> {selectedShift.role}</span>
              </div>
            </div>

            <button className="btn-request-off" onClick={() => alert('Coming soon!')}>
              Запросити відгул
            </button>
            <p style={{fontSize: '11px', color: 'var(--text-light)', textAlign: 'center', marginTop: '12px'}}>
              Запити на відгул мають бути подані мінімум за 7 днів до початку зміни.
            </p>
          </>
        ) : (
          <div className="no-shift-msg">
            У вас немає запланованих змін на цю дату. Насолоджуйтесь вихідним!
          </div>
        )}
      </div>

    </div>
  );
};

export default DoctorSchedule;