import React, { useState, useEffect } from 'react';
import ConfirmModal from '../components/ConfirmModal';
import { useNotification } from '../context/NotificationContext';
import { formatPetAge } from '../utils/helpers';
import './Pets.css';

const Pets = () => {
  const [pets, setPets] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingPetId, setEditingPetId] = useState(null);
  const [viewingPet, setViewingPet] = useState(null);
  const [petAppointments, setPetAppointments] = useState([]);
  const [isPetAppointmentsLoading, setIsPetAppointmentsLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [currentSlide, setCurrentSlide] = useState(0);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  
  const { addNotification } = useNotification();
  const [confirmState, setConfirmState] = useState({ isOpen: false, petId: null });

  const initialPetState = {
    name: '',
    species: 'Собака',
    breed: '',
    age_years: '',
    age_months_remainder: '',
    weight_kg: '',
    sex_status: 'Хлопчик (Не стерилізований)'
  };
  const [petForm, setPetForm] = useState(initialPetState);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (viewingPet) {
      const fetchPetAppointments = async () => {
        setIsPetAppointmentsLoading(true);
        try {
          const token = localStorage.getItem('token');
          const res = await fetch(`/api/pets/${viewingPet.id}/appointments`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            setPetAppointments(data);
          }
        } catch (err) {
          console.error(err);
        } finally {
          setIsPetAppointmentsLoading(false);
        }
      };
      fetchPetAppointments();
    } else {
      setPetAppointments([]);
    }
  }, [viewingPet]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('token');
      const [petsRes, dashRes] = await Promise.all([
        fetch('/api/pets', { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch('/api/client/dashboard', { headers: { 'Authorization': `Bearer ${token}` } })
      ]);
      
      if (petsRes.ok) {
        const petsData = await petsRes.json();
        setPets(petsData);
      }
      if (dashRes.ok) {
        const dashData = await dashRes.json();
        // Sort appointments by date descending for the timeline
        const sortedAppts = dashData.appointments.sort((a, b) => new Date(b.appointment_date) - new Date(a.appointment_date));
        setAppointments(sortedAppts);
      }
    } catch (err) {
      console.error("Помилка завантаження даних", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e) => {
    setPetForm({ ...petForm, [e.target.name]: e.target.value });
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const openAddModal = () => {
    setIsEditing(false);
    setEditingPetId(null);
    setPetForm(initialPetState);
    setPhotoFile(null);
    setPhotoPreview(null);
    setIsModalOpen(true);
  };

  const openEditModal = (pet) => {
    setIsEditing(true);
    setEditingPetId(pet.id);
    setPetForm({
      name: pet.name,
      species: pet.species,
      breed: pet.breed || '',
      age_years: pet.age_months != null ? Math.floor(pet.age_months / 12) : '',
      age_months_remainder: pet.age_months != null ? pet.age_months % 12 : '',
      weight_kg: pet.weight_kg || '',
      sex_status: pet.sex_status || 'Хлопчик (Не стерилізований)'
    });
    setPhotoFile(null);
    setPhotoPreview(pet.avatar_url ? `${pet.avatar_url}` : null);
    setIsModalOpen(true);
  };

  const triggerDelete = (petId) => {
    setConfirmState({ isOpen: true, petId });
  };

  const executeDelete = async () => {
    const petId = confirmState.petId;
    setConfirmState({ isOpen: false, petId: null });
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/pets/${petId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        addNotification('Профіль улюбленця успішно видалено', 'warning');
        fetchData();
        
        // Adjust slide if we deleted the last item on the page
        const newTotal = pets.length; // pets.length - 1 + 1 (add button)
        const newMax = Math.max(0, newTotal - 3);
        if (currentSlide > newMax) setCurrentSlide(newMax);
        
      } else {
        addNotification('Помилка при видаленні тварини', 'error');
      }
    } catch (err) {
      addNotification('Помилка мережі при видаленні', 'error');
    }
  };

  const handleSavePet = async (e) => {
    e.preventDefault();
    setError('');
    
    try {
      const token = localStorage.getItem('token');
      const url = isEditing 
        ? `/api/pets/${editingPetId}` 
        : '/api/pets';
      const method = isEditing ? 'PUT' : 'POST';

      const y = parseInt(petForm.age_years) || 0;
      const m = parseInt(petForm.age_months_remainder) || 0;
      const totalMonths = (petForm.age_years !== '' || petForm.age_months_remainder !== '') ? (y * 12 + m) : null;

      const response = await fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: petForm.name,
          species: petForm.species,
          breed: petForm.breed || null,
          age_months: totalMonths,
          weight_kg: petForm.weight_kg ? parseFloat(petForm.weight_kg) : null,
          sex_status: petForm.sex_status
        })
      });

      if (response.ok) {
        const savedPet = await response.json();
        
        if (photoFile) {
          const formData = new FormData();
          formData.append('file', photoFile);
          const uploadRes = await fetch(`/api/pets/${savedPet.id}/photo`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData
          });
          if (!uploadRes.ok) {
            const errorData = await uploadRes.json();
            addNotification(errorData.detail || 'Помилка завантаження фото', 'error');
          }
        }
        
        addNotification(isEditing ? 'Профіль улюбленця оновлено' : 'Нового улюбленця додано', 'success');
        fetchData();
        setIsModalOpen(false);
        setPetForm(initialPetState);
        setPhotoFile(null);
        setPhotoPreview(null);
      } else {
        const data = await response.json();
        setError(data.detail || 'Помилка збереження');
      }
    } catch (err) {
      setError('Помилка з\'єднання з сервером');
    }
  };

  // Carousel Logic
  const totalItems = pets.length + 1; // Pets + Add Button
  const maxSlide = Math.max(0, totalItems - 3);

  const handlePrevSlide = () => setCurrentSlide(prev => Math.max(0, prev - 1));
  const handleNextSlide = () => setCurrentSlide(prev => Math.min(maxSlide, prev + 1));

  const displayItems = [];
  pets.forEach(pet => displayItems.push({ type: 'pet', data: pet }));
  displayItems.push({ type: 'add' });
  while (displayItems.length < 3) {
    displayItems.push({ type: 'empty' });
  }

  const getFallbackIcon = (species) => {
    if (species === 'Собака') return '🐶';
    if (species === 'Кіт') return '🐱';
    if (species === 'Птах') return '🦜';
    if (species === 'Гризун') return '🐹';
    return '🐾';
  };

  return (
    <div className="pets-page">
      <div className="page-header" style={{ alignItems: 'flex-start', flexDirection: 'column' }}>
        <p style={{color: 'var(--text-muted)', fontSize: '15px', margin: 0}}>
          Керуйте своїми супутниками та їх медичним здоров'ям.
        </p>
      </div>

      {isLoading ? (
        <p>Завантаження...</p>
      ) : (
        <>
          {/* CAROUSEL SECTION */}
          <div className="carousel-wrapper">
            {pets.length >= 3 && (
              <button className={`carousel-nav left ${currentSlide === 0 ? 'disabled' : ''}`} onClick={handlePrevSlide}>
                &lt;
              </button>
            )}
            
            <div className="carousel-viewport" style={{ overflow: 'hidden', flex: 1, minWidth: 0 }}>
              <div className="carousel-grid" style={{ transform: `translateX(calc(-${currentSlide} * (33.3333% + 8px)))` }}>
                {displayItems.map((item, idx) => {
                  if (item.type === 'pet') {
                    const pet = item.data;
                    const isGood = true; // Статус за замовчуванням
                    return (
                      <div key={`pet-${pet.id}`} className="new-pet-card">
                      <div className="new-pet-card-image" style={{ 
                        backgroundImage: pet.avatar_url ? `url(${pet.avatar_url})` : 'none',
                        backgroundColor: pet.avatar_url ? 'transparent' : '#f1f5f9'
                      }}>
                        {!pet.avatar_url && (
                          <div className="new-pet-card-fallback">{getFallbackIcon(pet.species)}</div>
                        )}
                        <div className={`new-pet-badge ${isGood ? 'good' : 'warning'}`}>
                          {isGood ? 'ВСЕ ДОБРЕ' : 'ПОТРЕБУЄ УВАГИ'}
                        </div>
                      </div>
                      
                      <div className="new-pet-card-content">
                        <div className="new-pet-main-info">
                          <div className="new-pet-titles">
                            <h3>{pet.name}</h3>
                            <span className="new-pet-species">{pet.species} {pet.breed ? `• ${pet.breed}` : ''}</span>
                          </div>
                          <div className="new-pet-stats">
                            <span className="new-pet-age">{formatPetAge(pet.age_months)}</span>
                            <span className="new-pet-weight">{pet.weight_kg ? `${pet.weight_kg} кг` : ''}</span>
                          </div>
                        </div>
                        <div className="new-pet-actions">
                          <button className="btn-view" onClick={() => setViewingPet(pet)}>Переглянути</button>
                          <button className="btn-edit" onClick={() => openEditModal(pet)}>Редагувати</button>
                          <button className="btn-delete-text" onClick={() => triggerDelete(pet.id)}>Видалити</button>
                        </div>
                      </div>
                    </div>
                  );
                } else if (item.type === 'add') {
                  return (
                    <div key="add" className="add-pet-card" onClick={openAddModal}>
                      <div className="add-pet-icon">+</div>
                      <h4>Додати нового супутника</h4>
                      <p>Розширюйте свою сім'ю та слідкуйте за їх здоров'ям.</p>
                    </div>
                  );
                } else {
                  return <div key={`empty-${idx}`} className="empty-pet-card"></div>;
                }
              })}
              </div>
            </div>

            {pets.length >= 3 && (
              <button className={`carousel-nav right ${currentSlide === maxSlide ? 'disabled' : ''}`} onClick={handleNextSlide}>
                &gt;
              </button>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '-32px', marginBottom: '64px' }}>
            <button className="btn-submit" style={{ width: 'auto', padding: '12px 32px' }} onClick={openAddModal}>
              + Додати нового улюбленця
            </button>
          </div>

          {/* TIMELINE SECTION */}
          <div className="timeline-section">
            <div className="timeline-header">
              <h2>Хронологія медичної історії</h2>
              <p>Показуються записи для всіх улюбленців</p>
            </div>
            
            <div className="timeline-list">
              {appointments.length === 0 ? (
                <div className="empty-timeline">У вас ще немає медичних записів.</div>
              ) : (
                appointments.map((apt, idx) => (
                  <div key={apt.id} className="timeline-item">
                    <div className="timeline-dot-col">
                      <div className="timeline-circle">
                        {apt.service_name.includes('Вакцинація') ? '💉' : 
                         apt.service_name.includes('Чистка') ? '🦷' : '🩺'}
                      </div>
                      {idx !== appointments.length - 1 && <div className="timeline-line"></div>}
                    </div>
                    
                    <div className="timeline-content">
                      <div className="timeline-top">
                        <h3>{apt.service_name} • {apt.pet_name}</h3>
                        <span className="timeline-date">
                          {new Date(apt.appointment_date).toLocaleDateString('uk-UA', {day: 'numeric', month: 'long', year: 'numeric'})}
                        </span>
                      </div>
                      <p className="timeline-desc">
                        {apt.medical_notes || apt.client_notes || "Лікар ще не залишив коментарів до цього прийому."}
                      </p>
                      <div className="timeline-tags">
                        <span className="tag service-tag">{apt.service_name}</span>
                        <span className={`tag status-tag ${apt.status}`}>
                          {apt.status === 'completed' ? 'ЗАВЕРШЕНО' : 
                           apt.status === 'confirmed' ? 'ПІДТВЕРДЖЕНО' : 
                           apt.status === 'cancelled' ? 'СКАСОВАНО' : 'ОЧІКУЄ'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {isModalOpen && (
        <div className="modal-overlay" style={{ padding: '20px', alignItems: 'flex-start', overflowY: 'auto' }}>
          <div className="modal-content" style={{ maxHeight: 'none', margin: 'auto' }}>
            <div className="modal-header">
              <h2>{isEditing ? 'Редагувати улюбленця' : 'Новий улюбленець'}</h2>
              <button className="btn-close" onClick={() => setIsModalOpen(false)}>×</button>
            </div>
            
            {error && <p style={{color: 'red', marginBottom: '16px'}}>{error}</p>}

            <form onSubmit={handleSavePet}>
              <div className="form-grid">
                
                {/* PHOTO UPLOAD */}
                <div className="form-group full" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                  <div className="photo-preview-box" style={{ 
                    width: '100px', height: '100px', borderRadius: '50%', backgroundColor: '#f1f5f9',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', border: '2px dashed #cbd5e1'
                  }}>
                    {photoPreview ? (
                      <img src={photoPreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <span style={{ fontSize: '32px', color: '#94a3b8' }}>📸</span>
                    )}
                  </div>
                  <label className="btn-upload-photo">
                    Обрати фото
                    <input type="file" accept="image/*" onChange={handlePhotoChange} style={{ display: 'none' }} />
                  </label>
                </div>

                <div className="form-group full" style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                  <label style={{fontSize: '13px', fontWeight: '700'}}>Ім'я (Кличка)*</label>
                  <input type="text" name="name" value={petForm.name} onChange={handleInputChange} className="input-field" required />
                </div>
                
                <div className="form-group" style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                  <label style={{fontSize: '13px', fontWeight: '700'}}>Вид*</label>
                  <select name="species" value={petForm.species} onChange={handleInputChange} className="input-field" required>
                    <option value="Собака">Собака</option>
                    <option value="Кіт">Кіт</option>
                    <option value="Птах">Птах</option>
                    <option value="Гризун">Гризун</option>
                    <option value="Інше">Інше</option>
                  </select>
                </div>

                <div className="form-group" style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                  <label style={{fontSize: '13px', fontWeight: '700'}}>Порода</label>
                  <input type="text" name="breed" value={petForm.breed} onChange={handleInputChange} className="input-field" />
                </div>

                <div className="form-group" style={{display: 'flex', gap: '8px'}}>
                  <div style={{display: 'flex', flexDirection: 'column', gap: '8px', flex: 1}}>
                    <label style={{fontSize: '13px', fontWeight: '700'}}>Вік (Років)</label>
                    <input type="number" name="age_years" value={petForm.age_years} onChange={handleInputChange} className="input-field" min="0" />
                  </div>
                  <div style={{display: 'flex', flexDirection: 'column', gap: '8px', flex: 1}}>
                    <label style={{fontSize: '13px', fontWeight: '700'}}>Місяців</label>
                    <input type="number" name="age_months_remainder" value={petForm.age_months_remainder} onChange={handleInputChange} className="input-field" min="0" max="11" />
                  </div>
                </div>

                <div className="form-group" style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                  <label style={{fontSize: '13px', fontWeight: '700'}}>Вага (кг)</label>
                  <input type="number" step="0.1" name="weight_kg" value={petForm.weight_kg} onChange={handleInputChange} className="input-field" min="0" />
                </div>

                <div className="form-group full" style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                  <label style={{fontSize: '13px', fontWeight: '700'}}>Стать та статус</label>
                  <select name="sex_status" value={petForm.sex_status} onChange={handleInputChange} className="input-field">
                    <option value="Хлопчик (Не стерилізований)">Хлопчик (Не стерилізований)</option>
                    <option value="Хлопчик (Кастрований)">Хлопчик (Кастрований)</option>
                    <option value="Дівчинка (Не стерилізована)">Дівчинка (Не стерилізована)</option>
                    <option value="Дівчинка (Стерилізована)">Дівчинка (Стерилізована)</option>
                  </select>
                </div>
              </div>
              
              <button type="submit" className="btn-submit">Зберегти профіль</button>
            </form>
          </div>
        </div>
      )}

      {/* VIEW MODAL */}
      {viewingPet && (
        <div className="modal-overlay" onClick={() => setViewingPet(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ padding: '40px', maxWidth: '450px', width: '100%', textAlign: 'center', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="view-modal-header" style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '-20px' }}>
              <button className="btn-close" onClick={() => setViewingPet(null)}>×</button>
            </div>
            
            <div className="view-pet-avatar" style={{ 
              width: '120px', height: '120px', borderRadius: '50%', margin: '0 auto 24px auto',
              backgroundImage: viewingPet.avatar_url ? `url(${viewingPet.avatar_url})` : 'none',
              backgroundColor: viewingPet.avatar_url ? 'transparent' : '#f1f5f9',
              backgroundSize: 'cover', backgroundPosition: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '48px'
            }}>
              {!viewingPet.avatar_url && getFallbackIcon(viewingPet.species)}
            </div>
            
            <h2 style={{ margin: '0 0 8px 0', fontSize: '24px', color: 'var(--text-dark)' }}>{viewingPet.name}</h2>
            <p style={{ margin: '0 0 24px 0', fontSize: '15px', color: 'var(--primary)', fontWeight: '600' }}>{viewingPet.species} {viewingPet.breed ? `• ${viewingPet.breed}` : ''}</p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'left', background: '#F8FAF9', padding: '24px', borderRadius: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '14px', flexShrink: 0 }}>Вік</span>
                <strong style={{ color: 'var(--text-dark)', fontSize: '14px', textAlign: 'right' }}>{formatPetAge(viewingPet.age_months)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '14px', flexShrink: 0 }}>Вага</span>
                <strong style={{ color: 'var(--text-dark)', fontSize: '14px', textAlign: 'right' }}>{viewingPet.weight_kg ? `${viewingPet.weight_kg} кг` : '-'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '14px', flexShrink: 0 }}>Стать / Статус</span>
                <strong style={{ color: 'var(--text-dark)', fontSize: '14px', textAlign: 'right' }}>{viewingPet.sex_status || '-'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '14px', flexShrink: 0 }}>Медичний стан</span>
                <strong style={{ color: '#059669', fontSize: '14px', textAlign: 'right' }}>Все добре</strong>
              </div>
            </div>

            <div style={{ marginTop: '24px', textAlign: 'left' }}>
              <h3 style={{ fontSize: '16px', marginBottom: '12px', color: 'var(--text-dark)' }}>Історія прийомів</h3>
              
              {isPetAppointmentsLoading ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Завантаження історії...</p>
              ) : petAppointments.length === 0 ? (
                <div style={{ background: '#f1f5f9', padding: '16px', borderRadius: '12px', textAlign: 'center' }}>
                  <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '14px' }}>Ще немає жодного запису</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '250px', overflowY: 'auto', paddingRight: '8px' }}>
                  {petAppointments.map(apt => {
                    const aptDate = new Date(apt.appointment_date);
                    const dateStr = aptDate.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
                    
                    let statusColor = '#94a3b8';
                    let statusLabel = apt.status;
                    if (apt.status === 'completed') { statusColor = '#10B981'; statusLabel = 'Завершено'; }
                    if (apt.status === 'cancelled') { statusColor = '#EF4444'; statusLabel = 'Скасовано'; }
                    if (apt.status === 'pending') { statusColor = '#F59E0B'; statusLabel = 'Очікує'; }
                    if (apt.status === 'confirmed') { statusColor = '#3B82F6'; statusLabel = 'Підтверджено'; }

                    return (
                      <div key={apt.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <strong style={{ fontSize: '14px', color: 'var(--text-dark)' }}>{apt.service_name}</strong>
                          <span style={{ fontSize: '12px', color: statusColor, fontWeight: '600' }}>{statusLabel}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: 'var(--text-muted)' }}>
                          <span>Лікар: {apt.doctor_name}</span>
                          <span>{dateStr} {apt.time}</span>
                        </div>
                        {apt.medical_notes && (
                          <div style={{ marginTop: '8px', padding: '8px', background: '#F8FAF9', borderRadius: '8px', fontSize: '13px', color: 'var(--text-dark)' }}>
                            <strong>Висновок:</strong> {apt.medical_notes}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal 
        isOpen={confirmState.isOpen}
        title="Видалення улюбленця"
        message="Ви впевнені, що хочете безповоротно видалити цей профіль? Всі пов'язані медичні записи також будуть видалені."
        confirmText="Видалити"
        onConfirm={executeDelete}
        onCancel={() => setConfirmState({ isOpen: false, petId: null })}
      />
    </div>
  );
};

export default Pets;