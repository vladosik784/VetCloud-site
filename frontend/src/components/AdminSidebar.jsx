import React from 'react';
import { NavLink } from 'react-router-dom';
import './Sidebar.css';

const AdminSidebar = () => {
  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <NavLink to="/admin/dashboard" className="sidebar-brand-link">
          <img src="/assets/icons/logo.svg" alt="VetCloud Logo" className="brand-icon" />
          <span className="brand-name">VetCloud</span>
        </NavLink>
        
        <div className="sidebar-section-title">Портал VetCloud</div>
        <div className="brand-subtitle">Ветеринарна допомога</div>
        
        <nav className="nav-menu">
          <NavLink to="/admin/dashboard" className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}>
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>
            Статистика
          </NavLink>
          <NavLink to="/admin/doctors" className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}>
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            Управління лікарями
          </NavLink>
          <NavLink to="/admin/appointments" className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}>
            <img src="/assets/icons/appointments.svg" className="nav-icon" alt="Записи" />
            Управління записами
          </NavLink>
          <NavLink to="/admin/clients" className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}>
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            База клієнтів
          </NavLink>
          <NavLink to="/admin/settings" className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}>
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
            Налаштування
          </NavLink>
        </nav>
      </div>
      
      <div class="sidebar-bottom">
        <NavLink 
  to="/login" 
  className="nav-item"
  onClick={() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.dispatchEvent(new Event('storage'));
  }}
>
  <img src="/assets/icons/exit.svg" className="nav-icon" alt="Вийти" />
  Вийти
</NavLink>
      </div>
    </aside>
  );
};

export default AdminSidebar;