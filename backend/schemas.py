from typing import List
from pydantic import BaseModel, EmailStr, Field
from datetime import datetime, date, time

# Схема для отримання даних при реєстрації від React
class UserCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=50)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=20)
    password: str = Field(..., min_length=8)

# Схема для того, що ми віддаємо назад фронтенду (без пароля!)
class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    role: str
    address: str | None = None
    avatar_url: str | None = None
    specialty: str | None = None
    license_number: str | None = None
    doctor_status: str | None = None
    admin_note: str | None = None
    preferred_doctor_id: int | None = None
    notify_email_reminders: bool = True
    notify_sms_reminders: bool = True
    notify_promos: bool = False

    class Config:
        from_attributes = True
        
# Схема для оновлення профілю
class UserUpdate(BaseModel):
    full_name: str | None = Field(None, min_length=2, max_length=50)
    email: EmailStr | None = None
    phone: str | None = Field(None, min_length=10, max_length=20)
    address: str | None = None
    avatar_url: str | None = None

# Схема для оновлення пароля
class UserPasswordUpdate(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8)

class DoctorUpdate(BaseModel):
    full_name: str | None = Field(None, min_length=2, max_length=50)
    email: EmailStr | None = None
    phone: str | None = Field(None, min_length=10, max_length=20)
    avatar_url: str | None = None
    specialty: str | None = None
    license_number: str | None = None
    doctor_status: str | None = None

class DoctorCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=50)
    email: EmailStr
    phone: str = Field(..., min_length=10, max_length=20)
    password: str = Field(..., min_length=8)
    specialty: str | None = None
    license_number: str | None = None
    doctor_status: str | None = "active"

class NoteCreate(BaseModel):
    message: str

# Схема для оновлення налаштувань
class UserSettingsUpdate(BaseModel):
    preferred_doctor_id: int | None = None
    notify_email_reminders: bool | None = None
    notify_sms_reminders: bool | None = None
    notify_promos: bool | None = None

# Схема для принятия данных при логине
class UserLogin(BaseModel):
    email: EmailStr
    password: str

# Схема для отправки токена и данных пользователя обратно в React
class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse
    
# ... (остальной код схем остается без изменений)

# Схема для создания питомца (то, что прилетает из формы React)
class PetCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    species: str = Field(..., min_length=2, max_length=30) # Собака, Кіт і т.д.
    breed: str | None = None
    age_months: int | None = None
    weight_kg: float | None = None
    sex_status: str | None = None

# Схема для оновлення улюбленця
class PetUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=50)
    species: str | None = Field(None, min_length=2, max_length=30)
    breed: str | None = None
    age_months: int | None = None
    weight_kg: float | None = None
    sex_status: str | None = None

# Схема для возврата данных питомца (то, что сервер отдает в React)
class PetResponse(BaseModel):
    id: int
    owner_id: int
    name: str
    species: str
    breed: str | None
    age_months: int | None
    weight_kg: float | None
    sex_status: str | None
    avatar_url: str | None

    class Config:
        from_attributes = True
        
# --- СХЕМИ ДЛЯ ПОСЛУГ ---
class ServiceBase(BaseModel):
    name: str
    description: str | None = None
    price: float
    duration_minutes: int
    is_active: bool = True
    icon_url: str | None = None

class ServiceCreate(ServiceBase):
    pass

class ServiceUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    price: float | None = None
    duration_minutes: int | None = None
    is_active: bool | None = None
    icon_url: str | None = None

class ServiceResponse(ServiceBase):
    id: int

    class Config:
        from_attributes = True

# --- СХЕМИ ДЛЯ ЗАПИСУ НА ПРИЙОМ ---
class AppointmentCreate(BaseModel):
    pet_id: int
    service_id: int
    doctor_id: int
    appointment_date: datetime
    client_notes: str | None = None

# Схема для офлайн запису лікарем
class OfflineAppointmentCreate(BaseModel):
    owner_name: str
    phone: str
    pet_name: str
    species: str
    breed: str | None = None
    service_id: int
    appointment_date: datetime
    client_notes: str | None = None

# Схема для оновлення запису
class AppointmentUpdate(BaseModel):
    appointment_date: datetime | None = None
    service_id: int | None = None
    client_notes: str | None = None
    medical_notes: str | None = None
    status: str | None = None

class AppointmentResponse(BaseModel):
    id: int
    client_id: int
    pet_id: int
    service_id: int
    doctor_id: int
    appointment_date: datetime
    client_notes: str | None = None
    status: str

    class Config:
        from_attributes = True

class AdminAppointmentUpdate(BaseModel):
    appointment_date: datetime | None = None
    service_id: int | None = None
    doctor_id: int | None = None
    pet_id: int | None = None
    status: str | None = None

# --- CLINIC SETTINGS SCHEMAS ---
class ClinicSettingsUpdate(BaseModel):
    clinic_name: str
    edrpou: str
    contact_phone: str
    address: str
    email: str

class ClinicSettingsResponse(BaseModel):
    clinic_name: str
    edrpou: str
    contact_phone: str
    address: str
    email: str

    class Config:
        from_attributes = True

class AdminAppointmentResponse(AppointmentResponse):
    pet: PetResponse
    client: UserResponse
    doctor: UserResponse
    service: ServiceResponse

class AdminPetResponse(PetResponse):
    owner_name: str | None = None
    owner_phone: str | None = None

    class Config:
        from_attributes = True

class AdminClientResponse(UserResponse):
    pets: List[PetResponse] = []

    class Config:
        from_attributes = True

class AdminClientUpdate(BaseModel):
    full_name: str | None = None
    email: EmailStr | None = None
    phone: str | None = None

class AdminPetUpdate(BaseModel):
    name: str | None = None
    species: str | None = None
    breed: str | None = None
    age_months: int | None = None
    weight_kg: float | None = None

class DoctorScheduleBase(BaseModel):
    date: date
    start_time: time
    end_time: time

class DoctorScheduleCreate(DoctorScheduleBase):
    pass

class DoctorScheduleResponse(DoctorScheduleBase):
    id: int
    doctor_id: int
    class Config:
        from_attributes = True

class NotificationResponse(BaseModel):
    id: int
    message: str
    is_read: bool
    created_at: datetime
    class Config:
        from_attributes = True


class AppointmentReschedule(BaseModel):
    new_date: datetime
