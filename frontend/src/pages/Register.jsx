import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PhoneInput from '../components/PhoneInput';
import './Auth.css';

const Register = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: ''
  });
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
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: formData.fullName,
          email: formData.email,
          phone: formData.phone,
          password: formData.password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || 'Помилка реєстрації');
      }

      // Якщо успішно — перекидаємо на логін
      navigate('/login');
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
            <p>Приєднуйтесь до VetCloud та отримайте доступ до найкращих ветеринарних послуг та зручного керування медичними картами.</p>
          </div>
        </div>
      </div>

      {/* Права форма */}
      <div className="auth-form-wrapper">
        <div className="form-container">
          
          <div className="auth-tabs">
            <Link to="/login" className="tab">Вхід</Link>
            <Link to="/register" className="tab active">Реєстрація</Link>
          </div>

          <div className="form-header">
            <h2>Створити акаунт</h2>
            <p>Заповніть форму нижче для реєстрації</p>
          </div>

          {error && <div style={{ color: '#AE2F34', background: 'rgba(255, 107, 107, 0.1)', padding: '10px', borderRadius: '8px', marginBottom: '16px', fontSize: '13px', textAlign: 'center', fontWeight: '600' }}>{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <input type="text" name="fullName" value={formData.fullName} onChange={handleChange} className="input-field" placeholder="Повне ім'я" required minLength="2" />
            </div>
            
            <div className="input-group">
              <input type="email" name="email" value={formData.email} onChange={handleChange} className="input-field" placeholder="Електронна пошта" required />
            </div>

            <div className="input-group">
              <PhoneInput name="phone" value={formData.phone} onChange={handleChange} className="input-field" required={true} />
            </div>

            <div className="input-group">
              <input type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleChange} className="input-field" placeholder="Пароль (мінімум 8 символів)" required minLength="8" />
            </div>

            <label className="show-password-container">
              <input type="checkbox" checked={showPassword} onChange={() => setShowPassword(!showPassword)} />
              <span className="show-password-text">Показати пароль</span>
            </label>

            <label className="checkbox-group">
              <input type="checkbox" required />
              <span className="checkbox-text">Я погоджуюсь з Умовами використання та Політикою конфіденційності VetCloud.</span>
            </label>

            <button type="submit" className="btn-submit" disabled={isLoading}>
              {isLoading ? 'Створення...' : 'Зареєструватися'}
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

export default Register;