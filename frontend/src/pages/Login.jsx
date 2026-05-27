import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './Auth.css';

const Login = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || 'Неправильний email або пароль');
      }

      // Зберігаємо токен і дані користувача
      localStorage.setItem('token', data.access_token);
      localStorage.setItem('user', JSON.stringify(data.user));
      window.dispatchEvent(new Event('storage'));

      // Направляємо залежно від ролі
      if (data.user.role === 'client') navigate('/dashboard');
      else if (data.user.role === 'doctor') navigate('/doctor/dashboard');
      else if (data.user.role === 'admin') navigate('/admin/dashboard');

    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-container">
      {/* Лівий банер */}
      <div className="auth-banner">
        <div className="auth-banner-content">
          <Link to="/" className="brand-link">
            <div className="brand">
              <img src="/assets/icons/white_logo.svg" alt="VetCloud Logo" className="brand-icon" />
              VetCloud
            </div>
          </Link>
          <div className="banner-text">
            <h1>Здоров'я ваших улюбленців — наш пріоритет.</h1>
            <p>Увійдіть до системи, щоб переглянути графік візитів або медичні показники ваших улюбленців.</p>
          </div>
        </div>
      </div>

      {/* Права форма */}
      <div className="auth-form-wrapper">
        <div className="form-container">
          
          <div className="auth-tabs">
            <Link to="/login" className="tab active">Вхід</Link>
            <Link to="/register" className="tab">Реєстрація</Link>
          </div>

          <div className="form-header">
            <h2>З поверненням</h2>
            <p>Увійдіть до свого акаунту VetCloud</p>
          </div>

          {error && <div style={{ color: '#AE2F34', background: 'rgba(255, 107, 107, 0.1)', padding: '10px', borderRadius: '8px', marginBottom: '16px', fontSize: '13px', textAlign: 'center', fontWeight: '600' }}>{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <input type="email" name="email" value={formData.email} onChange={handleChange} className="input-field" placeholder="Електронна пошта" required />
            </div>

            <div className="input-group">
              <input type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleChange} className="input-field" placeholder="Пароль" required />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <label className="show-password-container" style={{ marginBottom: 0 }}>
                <input type="checkbox" checked={showPassword} onChange={() => setShowPassword(!showPassword)} />
                <span className="show-password-text">Показати</span>
              </label>
              <a href="#" style={{ fontSize: '13px', color: 'var(--primary)', fontWeight: '600', textDecoration: 'none' }}>Забули пароль?</a>
            </div>

            <button type="submit" className="btn-submit" disabled={isLoading}>
              {isLoading ? 'Вхід...' : 'Увійти'}
            </button>
          </form>

          <div className="divider"><span>АБО</span></div>

          <div className="social-logins">
            <button className="social-btn">Google</button>
            <button className="social-btn">Apple</button>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Login;