import React from 'react';
import { NavLink } from 'react-router-dom';
import './Sidebar.css';

const DoctorSidebar = () => {
  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <NavLink to="/doctor/dashboard" className="sidebar-brand-link">
          <img src="/assets/icons/logo.svg" alt="VetCloud Logo" className="brand-icon" />
          <span className="brand-name">VetCloud</span>
        </NavLink>
        
        <div className="sidebar-section-title">Портал VetCloud</div>
        <div className="brand-subtitle">Ветеринарна допомога</div>
        
        <nav className="nav-menu">
          <NavLink to="/doctor/dashboard" className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}>
            <img src="/assets/icons/control_panel.svg" className="nav-icon" alt="Панель управління" />
            Панель управління
          </NavLink>
          <NavLink to="/doctor/schedule" className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}>
            <img src="/assets/icons/calendar.svg" className="nav-icon" alt="Мій графік" />
            Мій графік
          </NavLink>
          <NavLink to="/doctor/appointments" className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}>
            <img src="/assets/icons/appointments.svg" className="nav-icon" alt="Записи" />
            Записи
          </NavLink>
          <NavLink to="/doctor/profile" className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}>
            <img src="/assets/icons/profile.svg" className="nav-icon" alt="Профіль" />
            Профіль
          </NavLink>
        </nav>
      </div>
      
      <div className="sidebar-bottom">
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

export default DoctorSidebar;