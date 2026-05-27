import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import './Home.css';

const Home = () => {
  const [contactPhone, setContactPhone] = useState('+38 067 123 4567');
  const [address, setAddress] = useState('вул. Поштова 123');
  const [email, setEmail] = useState('hello@VetCloud.com');

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data && data.contact_phone) {
          setContactPhone(data.contact_phone);
        }
        if (data && data.address) {
          setAddress(data.address);
        }
        if (data && data.email) {
          setEmail(data.email);
        }
      })
      .catch(err => console.error('Failed to fetch settings:', err));
  }, []);

  return (
    <>
      <header className="landing-header">
        <div className="container header-content">
          <div className="logo">
            <img src="/assets/icons/logo.svg" alt="VetCloud Logo" className="logo-icon" />
            VetCloud
          </div>
          <nav className="nav-links">
            {/* Якорные ссылки на ID секций */}
            <a href="#hero">Головна</a>
            <a href="#services">Послуги</a>
            <a href="#about">Про нас</a>
            <a href="#contacts">Контакти</a>
          </nav>
          <div className="auth-buttons">
            <Link to="/login" className="btn btn-text">Увійти</Link>
            <Link to="/register" className="btn btn-primary">Зареєструватися</Link>
          </div>
        </div>
      </header>

      <main>
        {/* Добавлен id="hero" */}
        <section id="hero" className="container hero">
          <div className="hero-content">
            <div className="badge">
              <img src="/assets/icons/247.svg" alt="24/7 запис" />
              24/7 запис
            </div>
            <h1>Турбота про<br />пухнасту сім’ю</h1>
            <p>Відчуйте золотий стандарт ветеринарії. Від звичайних оглядів до складних хірургічних операцій з найсучаснішим обладнанням.</p>
            <div className="hero-actions">
              {/* Ссылка изменена на /login */}
              <Link to="/login" className="btn btn-primary">Записатися на прийом</Link>
              <a href="#services" className="btn btn-secondary">Дізнатися більше</a>
            </div>
          </div>
          
          <div className="hero-image-wrapper">
            <img src="/assets/images/landing_1.png" alt="Ветеринарний догляд" className="hero-image" />
            <img src="/assets/images/landing_2.png" alt="Турбота про тварин" className="hero-image-secondary" />
          </div>
        </section>

        <section className="stats">
          <div className="container stats-grid">
            <div className="stat-card">
              <div className="stat-icon">
                <img src="/assets/icons/calendar.svg" alt="Календар" />
              </div>
              <h3>15+ років</h3>
              <p>Спеціалізоване ветеринарне обслуговування<br />та довіра протягом 15 років.</p>
            </div>
            <div className="stat-card">
              <div className="stat-icon">
                <img src="/assets/icons/logo.svg" alt="Тварини" />
              </div>
              <h3>10,000+</h3>
              <p>Тварин, яким надали допомогу<br />з турботою та точністю.</p>
            </div>
            <div className="stat-card">
              <div className="stat-icon">
                <img src="/assets/icons/support.svg" alt="Підтримка" />
              </div>
              <h3>24/7</h3>
              <p>Екстрена підтримка для вашого спокою.</p>
            </div>
          </div>
        </section>

        {/* Добавлен id="services" */}
        <section id="services" className="container services">
          <div className="landing-section-header">
            <h2>Виняткові послуги</h2>
            <p>Індивідуальні медичні рішення для кожного етапу життя вашого улюбленця, надані в безтурботному цифровому середовищі.</p>
          </div>
          <div className="services-grid">
            <div className="service-card">
              <div className="service-icon" style={{ background: '#FF6B6B' }}>
                <img src="/assets/icons/vaccination.svg" alt="Вакцинація" />
              </div>
              <h4>Вакцинація</h4>
              <p>Основні та додаткові щеплення для захисту від поширених хвороб котів і собак.</p>
            </div>
            <div className="service-card">
              <div className="service-icon" style={{ background: '#3AAFA9' }}>
                <img src="/assets/icons/surgery.svg" alt="Хірургія" />
              </div>
              <h4>Хірургія</h4>
              <p>Сучасний хірургічний блок для рутинних стерилізацій та складних ортопедичних процедур.</p>
            </div>
            <div className="service-card">
              <div className="service-icon" style={{ background: '#E8E8E4' }}>
                <img src="/assets/icons/dental_care.svg" alt="Стоматологія" />
              </div>
              <h4>Стоматологічна допомога</h4>
              <p>Професійне чищення та оцінка орального здоров'я для запобігання захворюванням ясен та втраті зубів.</p>
            </div>
            <div className="service-card">
              <div className="service-icon" style={{ background: '#9C9DB7' }}>
                <img src="/assets/icons/grooming.svg" alt="Грумінг" />
              </div>
              <h4>Грумінг</h4>
              <p>Розкішні спа-процедури, щоб ваші тварини виглядали і почувалися на всі 100%.</p>
            </div>
            <div className="service-card card-wide">
              <div className="service-icon" style={{ background: '#006A66' }}>
                <img src="/assets/icons/overview.svg" alt="Загальний огляд" />
              </div>
              <h4>Загальний огляд</h4>
              <p>Комплексні медичні огляди, щоб переконатися, що ваш улюбленець почувається добре. Ми контролюємо все: від ваги до здоров'я серця з точними діагностиками.</p>
            </div>
          </div>
        </section>

        {/* Добавлен id="about" */}
        <section id="about" className="team">
          <div className="container">
            <div className="landing-section-header" style={{ textAlign: 'center', marginBottom: 0 }}>
              <h2>Познайомтеся з нашими експертами</h2>
              <p style={{ margin: '0 auto' }}>Ветеринари світового класу, які ставляться до кожного пацієнта з такою ж любов'ю, як до своїх.</p>
            </div>
            <div className="team-grid">
              <div className="team-member">
                <img src="/assets/images/doctor_veronika.png" alt="Доктор Вероніка Захарчук" />
                <h4>Доктор Вероніка Захарчук</h4>
                <p>Старший ветеринар</p>
              </div>
              <div className="team-member">
                <img src="/assets/images/doctor_anton.png" alt="Доктор Антон Євтушенко" />
                <h4>Доктор Антон Євтушенко</h4>
                <p>Спеціаліст з хірургії</p>
              </div>
              <div className="team-member">
                <img src="/assets/images/doctor_stephania.png" alt="Доктор Стефанія Ліщинська" />
                <h4>Доктор Стефанія Ліщинська</h4>
                <p>Експерт з стоматологічної допомоги</p>
              </div>
              <div className="team-member">
                <img src="/assets/images/doctor_andriy.png" alt="Доктор Андрій Королюк" />
                <h4>Доктор Андрій Королюк</h4>
                <p>Екстрена допомога</p>
              </div>
            </div>
          </div>
        </section>

        <section className="container testimonials">
          <div className="landing-section-header">
            <h2>Любов від нашої команди</h2>
            <p>Історії одужання та благополуччя від сімей, яким ми допомагаємо.</p>
          </div>
          <div className="test-grid">
            <div className="test-card">
              <div className="stars">
                {[1, 2, 3, 4, 5].map(i => <div key={i} className="star"></div>)}
              </div>
              <blockquote>"Найкращий досвід стоматологічної допомоги. Луна не боялася зовсім, а м'який підхід персоналу зробив усю різницю."</blockquote>
              <div className="author">
                <img src="/assets/images/review_1.png" alt="Марк Т." />
                <div className="author-info"><strong>Марк Т.</strong><span>Власник Луни</span></div>
              </div>
            </div>
            <div className="test-card">
              <div className="stars">
                {[1, 2, 3, 4, 5].map(i => <div key={i} className="star"></div>)}
              </div>
              <blockquote>"Прозорі ціни та неймовірно сучасні умови. Я нарешті відчуваю, що мій собака в надійних руках."</blockquote>
              <div className="author">
                <img src="/assets/images/review_2.png" alt="Андрій К." />
                <div className="author-info"><strong>Андрій К.</strong><span>Власник Бастера</span></div>
              </div>
            </div>
            <div className="test-card">
              <div className="stars">
                {[1, 2, 3, 4, 5].map(i => <div key={i} className="star"></div>)}
              </div>
              <blockquote>"Догляд, який Купер отримав під час своєї хірургії, був безпрецедентним. Команда інформувала мене кожну годину. Він знову став грайливим!"</blockquote>
              <div className="author">
                <img src="/assets/images/review_3.png" alt="Вероніка М." />
                <div className="author-info"><strong>Вероніка М.</strong><span>Власник Купера</span></div>
              </div>
            </div>
          </div>
        </section>

        <section className="cta">
          <h2>Готові надати вашому улюбленцю<br />найкращий догляд?</h2>
          <div className="cta-actions">
            {/* Ссылка изменена на /login */}
            <Link to="/login" className="btn-white">Запланувати візит</Link>
            <div className="btn-outline">Телефон: {contactPhone}</div>
          </div>
        </section>
      </main>

      {/* Добавлен id="contacts" */}
      <footer id="contacts" className="landing-footer">
        <div className="container footer-grid">
          <div className="footer-col">
            <div className="logo">
              <img src="/assets/icons/logo.svg" alt="VetCloud Logo" className="logo-icon" />
              VetCloud
            </div>
            <p>© 2026 VetCloud ветеринарна клініка.<br />Усі права захищені.</p>
            <div style={{ marginTop: '16px' }}>
              <h4>Соціальні мережі</h4>
              <a href="#">Facebook</a>
              <a href="#">Instagram</a>
            </div>
          </div>
          <div className="footer-col">
            <h4>Контактна інформація</h4>
            <p>Адреса: {address}</p>
            <p>Телефон: {contactPhone}</p>
            <p>Електронна пошта: {email}</p>
          </div>
          <div className="footer-col">
            <h4>Години роботи</h4>
            <p>Пн - Пт: 8:00 - 20:00</p>
            <p>Субота: 10:00 - 18:00</p>
            <p>Неділя: тільки екстрені випадки</p>
          </div>
          <div className="footer-col">
            <h4>Місцезнаходження</h4>
            <img src="/assets/images/map.png" alt="Карта клініки" className="footer-map" />
          </div>
        </div>
      </footer>
    </>
  );
};

export default Home;