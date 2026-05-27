from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, DateTime, Float, Enum as SQLEnum, Text, Date, Time
from sqlalchemy.orm import relationship
from sqlalchemy.ext.declarative import declarative_base
from datetime import datetime
import enum

Base = declarative_base()

# --- ENUM Классы (Ограниченные списки значений) ---
class UserRole(enum.Enum):
    CLIENT = "client"
    DOCTOR = "doctor"
    ADMIN = "admin"

class AppointmentStatus(enum.Enum):
    PENDING = "pending"       # В очікуванні
    CONFIRMED = "confirmed"   # Підтверджено
    COMPLETED = "completed"   # Завершено
    CANCELLED = "cancelled"   # Скасовано

# --- ТАБЛИЦЫ ---

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    role = Column(SQLEnum(UserRole), default=UserRole.CLIENT, nullable=False)
    
    # Общие данные
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    phone = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    avatar_url = Column(String, nullable=True)
    
    # Специфичные данные (для клиентов)
    address = Column(String, nullable=True)
    
    # Специфичные данные (для врачей)
    specialty = Column(String, nullable=True)
    license_number = Column(String, nullable=True)
    doctor_status = Column(String, default="active") # active, vacation, dismissed
    admin_note = Column(String, nullable=True) # Клінічна примітка від адміністратора
    
    # Настройки профиля
    preferred_doctor_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    notify_email_reminders = Column(Boolean, default=True)
    notify_sms_reminders = Column(Boolean, default=True)
    notify_promos = Column(Boolean, default=False)
    
    # Системные
    is_active = Column(Boolean, default=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Отношения (Связи)
    pets = relationship("Pet", back_populates="owner")
    appointments_as_doctor = relationship("Appointment", foreign_keys="[Appointment.doctor_id]", back_populates="doctor")
    appointments_as_client = relationship("Appointment", foreign_keys="[Appointment.client_id]", back_populates="client")


class Pet(Base):
    __tablename__ = "pets"

    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    name = Column(String, nullable=False)
    species = Column(String, nullable=False) # Вид (Собака, Кіт)
    breed = Column(String, nullable=True)    # Порода
    age_months = Column(Integer, nullable=True)
    weight_kg = Column(Float, nullable=True)
    sex_status = Column(String, nullable=True) # Стать / Стерилізація
    microchip = Column(String, unique=True, nullable=True)
    avatar_url = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Отношения
    owner = relationship("User", back_populates="pets")
    appointments = relationship("Appointment", back_populates="pet")


class Service(Base):
    __tablename__ = "services"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(String, nullable=True)
    price = Column(Float, nullable=False)
    duration_minutes = Column(Integer, default=30)
    is_active = Column(Boolean, default=True)
    icon_url = Column(String, nullable=True)

    # Отношения
    appointments = relationship("Appointment", back_populates="service")


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)
    
    # Внешние ключи
    client_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    pet_id = Column(Integer, ForeignKey("pets.id"), nullable=False)
    service_id = Column(Integer, ForeignKey("services.id"), nullable=False)
    
    # Дата и статус
    appointment_date = Column(DateTime, nullable=False)
    status = Column(SQLEnum(AppointmentStatus), default=AppointmentStatus.PENDING)
    
    # Нотатки
    client_notes = Column(Text, nullable=True) # То, что пишет клиент при бронировании
    medical_notes = Column(Text, nullable=True) # То, что пишет врач после приема (Клиническая приметка)
    
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Отношения
    client = relationship("User", foreign_keys=[client_id], back_populates="appointments_as_client")
    doctor = relationship("User", foreign_keys=[doctor_id], back_populates="appointments_as_doctor")
    pet = relationship("Pet", back_populates="appointments")
    service = relationship("Service", back_populates="appointments")

class ClinicSettings(Base):
    __tablename__ = "clinic_settings"
    id = Column(Integer, primary_key=True, index=True)
    clinic_name = Column(String, default="VetCloud ветеринарна клініка")
    edrpou = Column(String, default="38495021")
    contact_phone = Column(String, default="+38 (067) 123 4567")
    address = Column(String, default="вул. Поштова 123, Київ, Україна, 01001")
    email = Column(String, default="hello@vetcloud.com")


class DoctorSchedule(Base):
    __tablename__ = 'doctor_schedules'
    
    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey('users.id'), nullable=False)
    date = Column(Date, nullable=False)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class Notification(Base):
    __tablename__ = 'notifications'
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('users.id'), nullable=False)
    message = Column(String, nullable=False)
    type = Column(String, default="info")
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
