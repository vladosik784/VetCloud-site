import React, { useState, useEffect } from 'react';
import './AdminDashboard.css';

const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState('weekly'); // 'weekly' | 'monthly'
  
  // Weekly chart state
  const [selectedDayIndex, setSelectedDayIndex] = useState(new Date().getDay() === 0 ? 6 : new Date().getDay() - 1);
  
  const [currentDate, setCurrentDate] = useState(new Date());
  
  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/dashboard', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error('Error fetching admin dashboard:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleExport = () => {
    alert('Coming soon');
  };

  // --- Calendar Helpers ---
  const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  // --- Weekly Chart Data ---
  // Generate current week dates (Mon - Sun)
  const today = new Date();
  const currentDayOfWeek = today.getDay() === 0 ? 6 : today.getDay() - 1; // 0 for Mon, 6 for Sun
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - currentDayOfWeek);
  
  const weekDays = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    weekDays.push(d);
  }

  const getDayData = (date) => {
    if (!data) return { count: 0, revenue: 0 };
    const dateStr = date.toISOString().split('T')[0];
    return data.appointments_by_day[dateStr] || { count: 0, revenue: 0 };
  };

  // --- Donut Chart Helpers ---
  let totalStatus = 0;
  let compPct = 0, cancPct = 0, pendPct = 0;
  if (data) {
    const { completed, cancelled, pending } = data.status_counts;
    totalStatus = completed + cancelled + pending;
    if (totalStatus > 0) {
      compPct = Math.round((completed / totalStatus) * 100);
      cancPct = Math.round((cancelled / totalStatus) * 100);
      pendPct = Math.round((pending / totalStatus) * 100);
    }
  }

  return (
    <div className="admin-dashboard">
      
      {/* Заголовок та дії */}
      <div className="admin-header">
        <div>
          <p className="admin-subtitle" style={{marginTop: '0px'}}>Аналітика продуктивності в реальному часі для ветеринарної клініки VetCloud.</p>
        </div>
        <div className="admin-actions">
          <button className="btn-outline" onClick={handleExport}>Експорт звіту</button>
          <button className="btn-primary-sm" onClick={fetchData}>Оновити дані</button>
        </div>
      </div>

      {isLoading ? (
        <p>Завантаження даних...</p>
      ) : (
        <>
          {/* 4 Картки Метрик */}
          <div className="metrics-row">
            <div className="metric-card">
              <div className="metric-header">
                <div className="metric-icon-box">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                </div>
              </div>
              <div className="metric-label">Кількість прийомів</div>
              <div className="metric-value">{data?.total_appointments_month || 0}</div>
            </div>

            <div className="metric-card">
              <div className="metric-header">
                <div className="metric-icon-box" style={{color: '#FF6B6B', background: 'rgba(255, 107, 107, 0.1)'}}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><line x1="20" y1="8" x2="20" y2="14"></line><line x1="23" y1="11" x2="17" y2="11"></line></svg>
                </div>
              </div>
              <div className="metric-label">Нові пацієнти</div>
              <div className="metric-value">{data?.new_pets_month || 0}</div>
            </div>

            <div className="metric-card">
              <div className="metric-header">
                <div className="metric-icon-box" style={{color: '#3AAFA9', background: 'rgba(58, 175, 169, 0.1)'}}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="6" width="20" height="12" rx="2"></rect><circle cx="12" cy="12" r="2"></circle><path d="M6 12h.01M18 12h.01"></path></svg>
                </div>
              </div>
              <div className="metric-label">Місячний дохід</div>
              <div className="metric-value">{data?.monthly_revenue ? `${data.monthly_revenue} грн` : '0 грн'}</div>
            </div>

            <div className="metric-card">
              <div className="metric-header">
                <div className="metric-icon-box">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg>
                </div>
              </div>
              <div className="metric-label">Активні лікарі</div>
              <div className="metric-value">{data?.active_doctors || 0}</div>
            </div>
          </div>

          {/* Середній ряд: Графік записів та Статуси */}
          <div className="dashboard-middle">
            
            <div className="card-container">
              <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '24px'}}>
                <div>
                  <h3 className="card-title">Кількість прийомів</h3>
                  <p className="card-subtitle">Обсяг прийомів {viewMode === 'weekly' ? 'поточного тижня' : 'поточного місяця'}</p>
                </div>
                <div style={{display: 'flex', gap: '8px', alignItems: 'flex-start'}}>
                  <span 
                    onClick={() => setViewMode('weekly')}
                    style={{
                      padding: '6px 12px', 
                      background: viewMode === 'weekly' ? 'rgba(58, 175, 169, 0.1)' : 'transparent', 
                      color: viewMode === 'weekly' ? 'var(--primary)' : 'var(--text-muted)', 
                      borderRadius: '8px', fontSize: '12px', fontWeight: '700', cursor: 'pointer'
                    }}>Щотижня</span>
                  <span 
                    onClick={() => setViewMode('monthly')}
                    style={{
                      padding: '6px 12px', 
                      background: viewMode === 'monthly' ? 'rgba(58, 175, 169, 0.1)' : 'transparent', 
                      color: viewMode === 'monthly' ? 'var(--primary)' : 'var(--text-muted)', 
                      borderRadius: '8px', fontSize: '12px', fontWeight: '700', cursor: 'pointer'
                    }}>Щомісяця</span>
                </div>
              </div>

              {viewMode === 'weekly' ? (
                <div className="bar-chart-container" style={{ height: '200px', alignItems: 'flex-end' }}>
                  {(() => {
                    const maxCount = Math.max(...weekDays.map(d => getDayData(d).count), 5); // default max to 5 so 1 appt doesn't fill 100%
                    return weekDays.map((d, idx) => {
                      const dayInfo = getDayData(d);
                      const isActive = idx === selectedDayIndex;
                      
                      let h = dayInfo.count > 0 ? (dayInfo.count / maxCount) * 100 : 0;
                      
                      const dayLabels = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
                      return (
                        <div key={idx} className="bar-column" onClick={() => setSelectedDayIndex(idx)} style={{ cursor: 'pointer', position: 'relative' }}>
                          {isActive && (
                            <div style={{ position: 'absolute', top: '-30px', background: '#1e293b', color: '#fff', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', whiteSpace: 'nowrap', transform: 'translateX(-50%)', left: '50%' }}>
                              {dayInfo.count} Прийомів
                            </div>
                          )}
                          <div 
                            className={`bar ${isActive ? 'active' : ''}`} 
                            style={{
                              height: `${h}%`, 
                              minHeight: dayInfo.count > 0 ? '8px' : '4px',
                              background: isActive ? '#10B981' : '#E2E8F0',
                              transition: 'all 0.3s ease'
                            }}>
                          </div>
                        <span className="bar-label" style={{color: isActive ? 'var(--text-dark)' : 'var(--text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: '1.2'}}>
                          {dayLabels[idx]}
                          <span style={{fontSize: '9px', fontWeight: '500'}}>{String(d.getDate()).padStart(2, '0')}.{String(d.getMonth() + 1).padStart(2, '0')}</span>
                        </span>
                      </div>
                    );
                  })
                })()}
                </div>
              ) : (
                <div className="calendar-view">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <h3 style={{ fontSize: '16px', margin: 0 }}>
                      {currentDate.toLocaleString('uk-UA', { month: 'long', year: 'numeric' }).replace(/^./, str => str.toUpperCase())}
                    </h3>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button onClick={prevMonth} style={{ background: 'none', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '4px 12px', cursor: 'pointer' }}>&lt;</button>
                      <button onClick={nextMonth} style={{ background: 'none', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '4px 12px', cursor: 'pointer' }}>&gt;</button>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '8px', textAlign: 'center' }}>
                    {['Пн', 'Вв', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(d => (
                      <div key={d} style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: '600' }}>{d}</div>
                    ))}
                    {Array.from({ length: (getFirstDayOfMonth(currentDate.getFullYear(), currentDate.getMonth()) + 6) % 7 }).map((_, i) => (
                      <div key={`empty-${i}`}></div>
                    ))}
                    {Array.from({ length: getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth()) }).map((_, i) => {
                      const dayDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), i + 1);
                      const isToday = dayDate.toDateString() === new Date().toDateString();
                      const dData = getDayData(dayDate);
                      return (
                        <div key={i} style={{ 
                          padding: '8px', 
                          border: '1px solid #e2e8f0', 
                          borderRadius: '8px', 
                          background: isToday ? '#f8fafc' : '#fff',
                          borderColor: isToday ? '#3AAFA9' : '#e2e8f0',
                          minHeight: '60px',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between'
                        }}>
                          <span style={{ fontSize: '14px', fontWeight: isToday ? '700' : '500', color: isToday ? '#3AAFA9' : 'inherit' }}>{i + 1}</span>
                          {dData.count > 0 && (
                            <div style={{ fontSize: '11px', marginTop: '4px' }}>
                              <div style={{ color: '#10B981', fontWeight: 'bold' }}>{dData.count} пр.</div>
                              {dData.revenue > 0 && <div style={{ color: '#64748b' }}>{dData.revenue} ₴</div>}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Кільцева діаграма */}
            <div className="card-container" style={{background: 'var(--bg-main)', border: 'none'}}>
              <h3 className="card-title">Статус зустрічі</h3>
              <p className="card-subtitle" style={{marginBottom: '24px'}}>За поточний місяць</p>

              <div className="donut-wrapper">
                <div className="donut-chart" style={{ background: `conic-gradient(#10B981 0% ${compPct}%, #FF6B6B ${compPct}% ${compPct + cancPct}%, #F59E0B ${compPct + cancPct}% 100%)` }}>
                  <div className="donut-inner">
                    <strong>{totalStatus}</strong>
                    <span>всього</span>
                  </div>
                </div>
                
                <div className="donut-legend">
                  <div className="legend-item"><div className="legend-dot" style={{background: '#10B981'}}></div> Завершено ({compPct}%)</div>
                  <div className="legend-item"><div className="legend-dot" style={{background: '#FF6B6B'}}></div> Скасовано ({cancPct}%)</div>
                  <div className="legend-item"><div className="legend-dot" style={{background: '#F59E0B'}}></div> Очікує/Підтв. ({pendPct}%)</div>
                </div>
              </div>
            </div>

          </div>

          {/* Нижній ряд: Використання послуг та Остання активність */}
          <div className="dashboard-bottom-row">
            <div className="card-container">
              <h3 className="card-title" style={{marginBottom: '32px'}}>Використання послуг</h3>
              
              <div className="service-usage-list">
                {!data?.service_usage || data.service_usage.length === 0 ? (
                  <p style={{color: 'var(--text-muted)', fontSize: '14px'}}>Немає даних за цей період</p>
                ) : (
                  data.service_usage.map(su => (
                    <div key={su.id} className="service-progress-item">
                      <div className="service-meta">
                        <span>{su.name}</span>
                        <span style={{color: 'var(--primary)'}}>{su.percentage}%</span>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{width: `${su.percentage}%`, background: 'var(--primary)'}}></div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="card-container" style={{background: 'var(--white)', border: 'none'}}>
              <div className="activity-header">
                <h3 className="card-title" style={{marginBottom: 0}}>Остання активність</h3>
                <span className="link-view-all" style={{cursor: 'pointer'}} onClick={() => setIsActivityModalOpen(true)}>Переглянути всі</span>
              </div>
              <div className="activity-list">
                {!data?.recent_activities || data.recent_activities.length === 0 ? (
                  <p style={{color: 'var(--text-muted)', fontSize: '14px'}}>Немає активності за цей період</p>
                ) : (
                  data.recent_activities.slice(0, 5).map(act => (
                    <div key={act.id} className="activity-item">
                      <div className={`activity-icon ${act.type === 'completed' ? 'icon-success' : act.type === 'cancelled' ? 'icon-danger' : 'icon-neutral'}`}>
                        {act.type === 'completed' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                        {act.type === 'cancelled' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>}
                        {act.type === 'created' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>}
                      </div>
                      <div className="activity-info">
                        <h4>{act.title}</h4>
                        <p>{act.description}</p>
                        <span className="activity-time">{new Date(act.timestamp).toLocaleString('uk-UA')}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {isActivityModalOpen && (
        <div className="modal-overlay" onClick={() => setIsActivityModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px', width: '90%', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <h2>Вся активність</h2>
              <button className="btn-close" onClick={() => setIsActivityModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body" style={{ overflowY: 'auto', padding: '24px' }}>
              <div className="activity-list">
                {!data?.recent_activities || data.recent_activities.length === 0 ? (
                  <p style={{color: 'var(--text-muted)'}}>Немає активності за цей період</p>
                ) : (
                  data.recent_activities.map(act => (
                    <div key={act.id} className="activity-item">
                      <div className={`activity-icon ${act.type === 'completed' ? 'icon-success' : act.type === 'cancelled' ? 'icon-danger' : 'icon-neutral'}`}>
                        {act.type === 'completed' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                        {act.type === 'cancelled' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>}
                        {act.type === 'created' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>}
                      </div>
                      <div className="activity-info">
                        <h4>{act.title}</h4>
                        <p>{act.description}</p>
                        <span className="activity-time">{new Date(act.timestamp).toLocaleString('uk-UA')}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;