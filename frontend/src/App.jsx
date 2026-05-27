import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Outlet, useLocation, Navigate, Link } from 'react-router-dom';

// Компоненти
import Sidebar from './components/Sidebar';
import DoctorSidebar from './components/DoctorSidebar';
import AdminSidebar from './components/AdminSidebar';
import Header from './components/Header';

// Сторінки клієнта
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ClientDashboard from './pages/ClientDashboard';
import Pets from './pages/Pets';
import Booking from './pages/Booking';
import Profile from './pages/Profile';

// Сторінки лікаря
import DoctorDashboard from './pages/DoctorDashboard';
import DoctorSchedule from './pages/DoctorSchedule';
import DoctorAppointments from './pages/DoctorAppointments';
import DoctorProfile from './pages/DoctorProfile';

// Сторінки адміна
import AdminDashboard from './pages/AdminDashboard';
import AdminDoctors from './pages/AdminDoctors';
import AdminAppointments from './pages/AdminAppointments';
import AdminClients from './pages/AdminClients';
import AdminSettings from './pages/AdminSettings';

import './index.css';

// Перевіряє чи є токен та чи відповідає роль користувача дозволеним
import NotFound from './pages/NotFound';

const ProtectedRoute = ({ allowedRoles, children }) => {
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');
  
  // Якщо немає токена - на логін
  if (!token || !userStr) {
    return <Navigate to="/login" replace />;
  }

  try {
    const user = JSON.parse(userStr);
    // Якщо роль юзера не входить у список дозволених для цього маршруту - показуємо помилку
    if (!allowedRoles.includes(user.role)) {
      return <NotFound />;
    }
  } catch (error) {
    // Якщо localStorage зламаний
    localStorage.clear();
    return <Navigate to="/login" replace />;
  }

  // Якщо все добре - показуємо сторінку
  return children ? children : <Outlet />;
};

const ClientLayout = () => {
  const [contactPhone, setContactPhone] = useState('+38 (067) 123 4567');
  const [address, setAddress] = useState('вул. Поштова 123, Київ, Україна, 01001');
  const [email, setEmail] = useState('hello@vetcloud.com');

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data && data.contact_phone) setContactPhone(data.contact_phone);
        if (data && data.address) setAddress(data.address);
        if (data && data.email) setEmail(data.email);
      })
      .catch(err => console.error(err));
  }, []);
  const location = useLocation();
  const getPageTitle = () => {
    switch (location.pathname) {
      case '/dashboard': return 'Панель управління';
      case '/pets': return 'Мої домашні улюбленці';
      case '/booking': return 'Запис на прийом';
      case '/profile': return 'Профіль користувача';
      default: return 'Особистий кабінет';
    }
  };

  const getPageSubtitle = () => {
    switch (location.pathname) {
      case '/booking': return 'Переглядайте та керуйте своїми візитами до лікаря.';
      default: return '';
    }
  };

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', width: '100%' }}>
      <Sidebar />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: 'var(--bg-main)' }}>
        <Header title={getPageTitle()} subtitle={getPageSubtitle()} />
        
        {}
        <div style={{ flex: 1, overflowY: 'auto', padding: '40px', display: 'flex', flexDirection: 'column' }}>
          
          {}
          <div style={{ flex: 1 }}>
            <Outlet />
          </div>
          
          {}
          <footer className="app-footer" style={{ marginTop: 'auto', paddingTop: '40px' }}>
            <div className="footer-col">
              <div className="footer-brand">VetCloud</div>
              <p>© 2026 VetCloud ветеринарна клініка.<br />Усі права захищені.</p>
            </div>
            <div className="footer-col">
              <h4>Контакти</h4>
              <p>Адреса: {address}</p>
              <p>Телефон: {contactPhone}</p>
              <p>Ел. пошта: {email}</p>
            </div>
            <div className="footer-col">
              <h4>Години роботи</h4>
              <p>Пн - Пт: 8:00 - 20:00</p>
              <p>Субота: 10:00 - 18:00</p>
              <p>Неділя: Тільки екстрені випадки</p>
            </div>
          </footer>
        </div>

      </div>
    </div>
  );
};

const DoctorLayout = () => {
  const location = useLocation();

  const getPageTitle = () => {
    switch (location.pathname) {
      case '/doctor/dashboard': return 'Панель управління лікаря';
      case '/doctor/schedule': return 'Мій робочий графік';
      case '/doctor/appointments': return 'Записи';
      case '/doctor/profile': return 'Профіль лікаря';
      default: return 'Портал лікаря';
    }
  };

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', width: '100%' }}>
      <DoctorSidebar />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: 'var(--bg-main)' }}>
        <Header title={getPageTitle()} />
        <div style={{ flex: 1, overflowY: 'auto', padding: '40px', position: 'relative' }}>
          <Outlet />
        </div>
      </div>
    </div>
  );
};

const AdminLayout = () => {
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  
  const getPageTitle = () => {
    switch (location.pathname) {
      case '/admin/dashboard': return 'Статистика';
      case '/admin/doctors': return 'Управління лікарями';
      case '/admin/appointments': return 'Управління записами';
      case '/admin/clients': return 'База клієнтів';
      case '/admin/settings': return 'Налаштування системи';
      default: return 'Адміністратор VetCloud';
    }
  };

  const AdminHeader = () => (
    <header className="app-header">
      <div className="header-left">
        <h1 className="page-title" style={{color: 'var(--text-dark)'}}>{getPageTitle()}</h1>
      </div>
      <div className="header-right">
        <Link 
          to="/admin/settings"
          className="user-profile-block"
          style={{ textDecoration: 'none', color: 'inherit' }}
        >
          <div className="user-info-meta">
            <span className="user-name">{user.full_name || 'Адмін'}</span>
            <span className="user-role">Адміністратор системи</span>
          </div>
        </Link>
      </div>
    </header>
  );

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', width: '100%' }}>
      <AdminSidebar />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: 'var(--bg-main)' }}>
        <AdminHeader />
        <div style={{ flex: 1, overflowY: 'auto', padding: '40px' }}>
          <Outlet />
        </div>
      </div>
    </div>
  );
};

import { NotificationProvider } from './context/NotificationContext';

function App() {
  return (
    <NotificationProvider>
      <Router>
        <Routes>
          {/* Публічні маршрути */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Маршрути КЛІЄНТА (доступні ТІЛЬКИ для 'client') */}
          <Route element={<ProtectedRoute allowedRoles={['client']} />}>
            <Route element={<ClientLayout />}>
              <Route path="/dashboard" element={<ClientDashboard />} />
              <Route path="/pets" element={<Pets />} />
              <Route path="/booking" element={<Booking />} />
              <Route path="/profile" element={<Profile />} />
            </Route>
          </Route>

          {/* Маршрути ЛІКАРЯ (доступні ТІЛЬКИ для 'doctor') */}
          <Route element={<ProtectedRoute allowedRoles={['doctor']} />}>
            <Route element={<DoctorLayout />}>
              <Route path="/doctor/dashboard" element={<DoctorDashboard />} />
              <Route path="/doctor/schedule" element={<DoctorSchedule />} />
              <Route path="/doctor/appointments" element={<DoctorAppointments />} />
              <Route path="/doctor/profile" element={<DoctorProfile />} />
            </Route>
          </Route>

          {/* Маршрути АДМІНІСТРАТОРА (доступні ТІЛЬКИ для 'admin') */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/doctors" element={<AdminDoctors />} />
              <Route path="/admin/appointments" element={<AdminAppointments />} />
              <Route path="/admin/clients" element={<AdminClients />} />
              <Route path="/admin/settings" element={<AdminSettings />} />
            </Route>
          </Route>

          {/* Маршрут 404 (для будь-яких невідомих URL) */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </NotificationProvider>
  );
}

export default App;