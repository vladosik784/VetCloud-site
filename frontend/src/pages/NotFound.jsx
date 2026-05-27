import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './NotFound.css';

const NotFound = () => {
  const navigate = useNavigate();
  const userStr = localStorage.getItem('user');
  let role = null;

  try {
    if (userStr) {
      const user = JSON.parse(userStr);
      role = user.role;
    }
  } catch (e) {}

  const handleGoHome = () => {
    if (role === 'doctor') {
      navigate('/doctor/dashboard');
    } else if (role === 'admin') {
      navigate('/admin/dashboard');
    } else if (role === 'client') {
      navigate('/dashboard');
    } else {
      navigate('/');
    }
  };

  return (
    <div className="notfound-container">
      <div className="notfound-content">
        <div className="notfound-icon">🐾</div>
        <h1 className="notfound-title">404</h1>
        <h2 className="notfound-subtitle">Упс! Сторінку не знайдено</h2>
        <p className="notfound-text">
          Схоже, ця сторінка загубилась, як кошеня у сусідньому дворі. <br/>
          Або у вас немає доступу до цього розділу.
        </p>
        <button className="notfound-btn" onClick={handleGoHome}>
          Повернутися на головну
        </button>
      </div>
    </div>
  );
};

export default NotFound;
