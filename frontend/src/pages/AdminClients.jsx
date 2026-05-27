import React, { useState, useEffect, useMemo } from 'react';
import { useNotification } from '../context/NotificationContext';
import PhoneInput from '../components/PhoneInput';
import './AdminClients.css';

const AdminClients = () => {
  const { addNotification } = useNotification();
  const [viewMode, setViewMode] = useState('clients'); // 'clients' | 'pets'
  
  const [clients, setClients] = useState([]);
  const [pets, setPets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [editingClient, setEditingClient] = useState(null);
  const [clientForm, setClientForm] = useState({ full_name: '', email: '', phone: '' });

  const [editingPet, setEditingPet] = useState(null);
  const [petForm, setPetForm] = useState({ name: '', species: '', breed: '', age_months: '', weight_kg: '' });

  const [deletingClient, setDeletingClient] = useState(null);
  const [deletingPet, setDeletingPet] = useState(null);

  const fetchClients = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/clients', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setClients(data);
      }
    } catch (e) {
      console.error(e);
      addNotification('Помилка мережі (клієнти)', 'error');
    }
  };

  const fetchPets = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/pets/all', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setPets(data);
      }
    } catch (e) {
      console.error(e);
      addNotification('Помилка мережі (пацієнти)', 'error');
    }
  };

  const fetchData = async () => {
    setIsLoading(true);
    await Promise.all([fetchClients(), fetchPets()]);
    setIsLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handlers for Clients
  const openEditClient = (client) => {
    setEditingClient(client);
    setClientForm({
      full_name: client.full_name || '',
      email: client.email || '',
      phone: client.phone || ''
    });
  };

  const saveClient = async () => {
    try {
      const token = localStorage.getItem('token');
      
      const payload = { ...clientForm };
      if (payload.email === '') payload.email = null;
      if (payload.phone === '') payload.phone = null;
      if (payload.full_name === '') payload.full_name = null;

      const res = await fetch(`/api/admin/clients/${editingClient.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        addNotification('Дані клієнта успішно оновлено', 'success');
        setEditingClient(null);
        fetchClients();
      } else {
        const err = await res.json();
        addNotification('Помилка: ' + (err.detail || 'Не вдалося оновити клієнта'), 'error');
      }
    } catch (e) {
      console.error(e);
      addNotification('Мережева помилка', 'error');
    }
  };

  const confirmDeleteClient = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/clients/${deletingClient.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        addNotification('Клієнта видалено (перенесено в архів)', 'success');
        setDeletingClient(null);
        fetchClients();
      } else {
        addNotification('Помилка при видаленні клієнта', 'error');
      }
    } catch (e) {
      console.error(e);
      addNotification('Мережева помилка', 'error');
    }
  };

  // Handlers for Pets
  const openEditPet = (pet) => {
    setEditingPet(pet);
    setPetForm({
      name: pet.name || '',
      species: pet.species || '',
      breed: pet.breed || '',
      age_months: pet.age_months || '',
      weight_kg: pet.weight_kg || ''
    });
  };

  const savePet = async () => {
    try {
      const token = localStorage.getItem('token');
      const payload = { ...petForm };
      if (payload.age_months === '') payload.age_months = null;
      if (payload.weight_kg === '') payload.weight_kg = null;

      const res = await fetch(`/api/admin/pets/${editingPet.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        addNotification('Дані пацієнта успішно оновлено', 'success');
        setEditingPet(null);
        fetchPets();
      } else {
        const err = await res.json();
        addNotification('Помилка: ' + (err.detail || 'Не вдалося оновити пацієнта'), 'error');
      }
    } catch (e) {
      console.error(e);
      addNotification('Мережева помилка', 'error');
    }
  };

  const confirmDeletePet = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/pets/${deletingPet.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        addNotification('Пацієнта видалено (перенесено в архів)', 'success');
        setDeletingPet(null);
        fetchPets();
      } else {
        addNotification('Помилка при видаленні пацієнта', 'error');
      }
    } catch (e) {
      console.error(e);
      addNotification('Мережева помилка', 'error');
    }
  };

  const filteredClients = useMemo(() => {
    return clients.filter(c => {
      const q = searchQuery.toLowerCase();
      if (!q) return true;
      return (
        c.full_name?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q)
      );
    });
  }, [clients, searchQuery]);

  const filteredPets = useMemo(() => {
    return pets.filter(p => {
      const q = searchQuery.toLowerCase();
      if (!q) return true;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.species?.toLowerCase().includes(q) ||
        p.breed?.toLowerCase().includes(q) ||
        p.owner_name?.toLowerCase().includes(q) ||
        p.owner_phone?.toLowerCase().includes(q)
      );
    });
  }, [pets, searchQuery]);

  if (isLoading) {
    return <div style={{padding: '40px', textAlign: 'center'}}>Завантаження даних...</div>;
  }

  return (
    <div className="admin-doctors-page">
      <div className="page-header-actions" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px'}}>
        <div style={{color: 'var(--text-muted)', fontSize: '15px', maxWidth: '70%', lineHeight: '1.4'}}>
          Повний перелік клієнтів клініки та їхніх улюбленців. Переглядайте контактні дані та швидко знаходьте потрібного пацієнта або власника.
        </div>
        <div className="toggle-switch" style={{display: 'flex', background: '#f1f5f9', borderRadius: '8px', padding: '4px'}}>
          <button 
            className={`toggle-btn ${viewMode === 'clients' ? 'active' : ''}`}
            onClick={() => setViewMode('clients')}
            style={{padding: '8px 16px', border: 'none', borderRadius: '6px', cursor: 'pointer', background: viewMode === 'clients' ? 'white' : 'transparent', color: viewMode === 'clients' ? 'var(--primary)' : 'var(--text-muted)', boxShadow: viewMode === 'clients' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none', fontWeight: 500}}
          >
            Клієнти
          </button>
          <button 
            className={`toggle-btn ${viewMode === 'pets' ? 'active' : ''}`}
            onClick={() => setViewMode('pets')}
            style={{padding: '8px 16px', border: 'none', borderRadius: '6px', cursor: 'pointer', background: viewMode === 'pets' ? 'white' : 'transparent', color: viewMode === 'pets' ? 'var(--primary)' : 'var(--text-muted)', boxShadow: viewMode === 'pets' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none', fontWeight: 500}}
          >
            Пацієнти (Тварини)
          </button>
        </div>
      </div>

      <div className="filters-toolbar">
        <div className="search-input-wrapper">
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input 
            type="text" 
            className="search-input" 
            placeholder={viewMode === 'clients' ? "Пошук за ім'ям, телефоном або email..." : "Пошук за кличкою, видом або власником..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="clients-table-container" style={{borderRadius: '20px', overflow: 'hidden', border: '1px solid var(--border)', boxShadow: '0 1px 2px rgba(0,0,0,0.02)'}}>
        {viewMode === 'clients' ? (
          <table className="admin-data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Ім'я Клієнта</th>
                <th>Телефон</th>
                <th>Email</th>
                <th>Тварини (К-сть)</th>
                <th>Дії</th>
              </tr>
            </thead>
            <tbody>
              {filteredClients.map(client => {
                const clientPets = pets.filter(p => p.owner_id === client.id);
                return (
                  <tr key={client.id}>
                    <td>#{client.id}</td>
                    <td style={{fontWeight: 500}}>{client.full_name}</td>
                    <td>{client.phone}</td>
                    <td>{client.email}</td>
                    <td>
                      {clientPets.length > 0 ? (
                        <div>
                          {clientPets.map(p => (
                            <span key={p.id} className="badge" style={{display: 'inline-block', padding: '4px 8px', borderRadius: '12px', fontSize: '12px', fontWeight: 500, background: '#f1f5f9', color: 'var(--text-dark)', marginRight: '4px', marginBottom: '4px'}}>{p.name} ({p.species})</span>
                          ))}
                        </div>
                      ) : (
                        <span style={{color: 'var(--text-muted)'}}>Немає</span>
                      )}
                    </td>
                    <td>
                      <div style={{display: 'flex', gap: '8px'}}>
                        <button className="action-btn" onClick={() => openEditClient(client)} title="Редагувати">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                        </button>
                        <button className="action-btn delete" onClick={() => setDeletingClient(client)} title="Видалити" style={{color: 'var(--accent)'}}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredClients.length === 0 && (
                <tr>
                  <td colSpan="6" style={{textAlign: 'center', padding: '40px', color: 'var(--text-muted)'}}>
                    Клієнтів не знайдено
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="admin-data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Кличка</th>
                <th>Вид / Порода</th>
                <th>Вік / Вага</th>
                <th>Власник</th>
                <th>Дії</th>
              </tr>
            </thead>
            <tbody>
              {filteredPets.map(pet => (
                <tr key={pet.id}>
                  <td>#{pet.id}</td>
                  <td style={{fontWeight: 500}}>{pet.name}</td>
                  <td>
                    {pet.species}
                    {pet.breed && <div style={{fontSize: '12px', color: 'var(--text-muted)'}}>{pet.breed}</div>}
                  </td>
                  <td>
                    {pet.age_months ? `${Math.floor(pet.age_months / 12)} р. ${pet.age_months % 12} міс.` : '—'} 
                    {pet.weight_kg ? ` / ${pet.weight_kg} кг` : ''}
                  </td>
                  <td>
                    <div>{pet.owner_name}</div>
                    <div style={{fontSize: '12px', color: 'var(--text-muted)'}}>{pet.owner_phone}</div>
                  </td>
                  <td>
                    <div style={{display: 'flex', gap: '8px'}}>
                      <button className="action-btn" onClick={() => openEditPet(pet)} title="Редагувати">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                      </button>
                      <button className="action-btn delete" onClick={() => setDeletingPet(pet)} title="Видалити" style={{color: 'var(--accent)'}}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredPets.length === 0 && (
                <tr>
                  <td colSpan="6" style={{textAlign: 'center', padding: '40px', color: 'var(--text-muted)'}}>
                    Тварин не знайдено
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* --- Модальні Вікна --- */}

      {/* Модалка редагування клієнта */}
      {editingClient && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Редагування клієнта</h2>
              <button className="close-btn" onClick={() => setEditingClient(null)}>&times;</button>
            </div>
            <div className="modal-body form-grid">
              <div className="form-group">
                <label>Повне ім'я</label>
                <input 
                  type="text" 
                  value={clientForm.full_name} 
                  onChange={e => setClientForm({...clientForm, full_name: e.target.value})} 
                />
              </div>
              <div className="form-group">
                <label>Електронна пошта</label>
                <input 
                  type="email" 
                  value={clientForm.email} 
                  onChange={e => setClientForm({...clientForm, email: e.target.value})} 
                />
              </div>
              <div className="form-group">
                <label>Телефон</label>
                <PhoneInput 
                  value={clientForm.phone} 
                  onChange={e => setClientForm({...clientForm, phone: e.target.value})} 
                />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setEditingClient(null)}>Скасувати</button>
              <button className="btn-primary" onClick={saveClient}>Зберегти зміни</button>
            </div>
          </div>
        </div>
      )}

      {/* Модалка видалення клієнта */}
      {deletingClient && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{ color: 'var(--accent)' }}>Видалення клієнта</h2>
              <button className="close-btn" onClick={() => setDeletingClient(null)}>&times;</button>
            </div>
            <div className="modal-body">
              <p>Ви впевнені, що хочете видалити клієнта <strong>{deletingClient.full_name}</strong>? Це змінить його статус на неактивний.</p>
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setDeletingClient(null)}>Скасувати</button>
              <button className="btn-primary" style={{ background: 'var(--accent)' }} onClick={confirmDeleteClient}>Видалити</button>
            </div>
          </div>
        </div>
      )}

      {/* Модалка редагування тварини */}
      {editingPet && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Редагування Пацієнта</h2>
              <button className="close-btn" onClick={() => setEditingPet(null)}>&times;</button>
            </div>
            <div className="modal-body form-grid">
              <div className="form-group">
                <label>Кличка</label>
                <input 
                  type="text" 
                  value={petForm.name} 
                  onChange={e => setPetForm({...petForm, name: e.target.value})} 
                />
              </div>
              <div className="form-group">
                <label>Вид (собака, кіт, тощо)</label>
                <input 
                  type="text" 
                  value={petForm.species} 
                  onChange={e => setPetForm({...petForm, species: e.target.value})} 
                />
              </div>
              <div className="form-group">
                <label>Порода</label>
                <input 
                  type="text" 
                  value={petForm.breed} 
                  onChange={e => setPetForm({...petForm, breed: e.target.value})} 
                />
              </div>
              <div className="form-group">
                <label>Вік (місяців)</label>
                <input 
                  type="number" 
                  value={petForm.age_months} 
                  onChange={e => setPetForm({...petForm, age_months: e.target.value})} 
                />
              </div>
              <div className="form-group">
                <label>Вага (кг)</label>
                <input 
                  type="number" 
                  step="0.1"
                  value={petForm.weight_kg} 
                  onChange={e => setPetForm({...petForm, weight_kg: e.target.value})} 
                />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setEditingPet(null)}>Скасувати</button>
              <button className="btn-primary" onClick={savePet}>Зберегти зміни</button>
            </div>
          </div>
        </div>
      )}

      {/* Модалка видалення тварини */}
      {deletingPet && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{ color: 'var(--accent)' }}>Видалення пацієнта</h2>
              <button className="close-btn" onClick={() => setDeletingPet(null)}>&times;</button>
            </div>
            <div className="modal-body">
              <p>Ви впевнені, що хочете видалити пацієнта <strong>{deletingPet.name}</strong>? Це змінить статус тварини на неактивний.</p>
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setDeletingPet(null)}>Скасувати</button>
              <button className="btn-primary" style={{ background: 'var(--accent)' }} onClick={confirmDeletePet}>Видалити</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminClients;
