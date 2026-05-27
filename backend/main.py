from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File, Request
from datetime import datetime, timedelta
from typing import Dict

from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from typing import List, Optional
import os
import uuid
from database import SessionLocal

import models
import schemas
import utils
from database import engine, get_db

# Створюємо таблиці, якщо їх ще немає
models.Base.metadata.create_all(bind=engine)


# --- МЕХАНІЗМ ЗАХИСТУ ВІД БРУТФОРСУ (Rate Limiting) ---
login_attempts: Dict[str, Dict] = {}

def check_login_rate_limit(ip: str):
    now = datetime.now()
    if ip in login_attempts:
        attempt = login_attempts[ip]
        if attempt.get("blocked_until") and now < attempt["blocked_until"]:
            raise HTTPException(status_code=429, detail="Занадто багато спроб входу. Зачекайте 15 хвилин.")
        elif attempt.get("blocked_until") and now >= attempt["blocked_until"]:
            login_attempts[ip] = {"count": 0, "blocked_until": None}

def record_failed_login(ip: str):
    now = datetime.now()
    if ip not in login_attempts:
        login_attempts[ip] = {"count": 1, "blocked_until": None}
    else:
        login_attempts[ip]["count"] += 1
        if login_attempts[ip]["count"] >= 5:
            login_attempts[ip]["blocked_until"] = now + timedelta(minutes=15)

def reset_login_attempts(ip: str):
    if ip in login_attempts:
        del login_attempts[ip]

# --- БЕЗПЕЧНЕ ЗАВАНТАЖЕННЯ ФАЙЛІВ ---
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/jpg"}

async def validate_and_save_image(file: UploadFile, directory: str) -> str:
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=400, detail="Дозволено лише формати зображень (jpg, jpeg, png).")
        
    os.makedirs(directory, exist_ok=True)
    ext = file.filename.split(".")[-1] if "." in file.filename else "jpg"
    filename = f"{uuid.uuid4()}.{ext}"
    file_path = os.path.join(directory, filename)
    
    with open(file_path, "wb") as f:
        file_size = 0
        while chunk := await file.read(1024 * 1024):  # Читаємо по 1МБ
            file_size += len(chunk)
            if file_size > MAX_FILE_SIZE:
                f.close()
                os.remove(file_path)
                raise HTTPException(status_code=400, detail="Файл занадто великий. Максимальний розмір 10 МБ.")
            f.write(chunk)
            
    return f"/{directory}/{filename}".replace("\\", "/")


# --- АВТОМАТИЧНЕ ДОДАВАННЯ ТЕСТОВИХ ДАНИХ ---
def seed_database():
    db = SessionLocal()
    try:
        # Перевіряємо, чи є хоча б один лікар. Якщо ні - створюємо.
        doctor = db.query(models.User).filter(models.User.role == models.UserRole.DOCTOR).first()
        if not doctor:
            hashed_pwd = utils.get_password_hash("doctor123")
            doc = models.User(
                full_name="Др. Захарчук В.", email="doctor@vetcloud.com", 
                phone="+380990000001", hashed_password=hashed_pwd, 
                role=models.UserRole.DOCTOR, specialty="Терапевт-Хірург"
            )
            db.add(doc)
            
        # Перевіряємо, чи є послуги. Якщо ні - додаємо базові.
        service = db.query(models.Service).first()
        if not service:
            svc1 = models.Service(name="Загальна консультація", price=600.0, duration_minutes=30)
            svc2 = models.Service(name="Комплексна вакцинація", price=850.0, duration_minutes=15)
            svc3 = models.Service(name="УЗД черевної порожнини", price=1200.0, duration_minutes=45)
            db.add_all([svc1, svc2, svc3])
            
        db.commit()
    finally:
        db.close()

# Запускаємо нашу функцію при старті сервера
seed_database()

app = FastAPI(title="VetCloud API")

os.makedirs("uploads/pets", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Налаштування CORS
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health_check():
    return {"status": "ok", "message": "VetCloud Backend is running!"}


# --- МАРШРУТ РЕЄСТРАЦІЇ ---
@app.post("/api/auth/register", response_model=schemas.UserResponse, status_code=status.HTTP_201_CREATED)
def register_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    
    db_user_email = db.query(models.User).filter(models.User.email == user.email).first()
    if db_user_email:
        raise HTTPException(status_code=400, detail="Користувач з таким email вже існує")
        
    db_user_phone = db.query(models.User).filter(models.User.phone == user.phone).first()
    if db_user_phone:
        raise HTTPException(status_code=400, detail="Користувач з таким номером телефону вже існує")
    
    hashed_pwd = utils.get_password_hash(user.password)
    
    new_user = models.User(
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        hashed_password=hashed_pwd,
        role=models.UserRole.CLIENT
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user) 
    
    return new_user


# --- МАРШРУТ ЛОГІНА ---
@app.post("/api/auth/login", response_model=schemas.Token)
def login_user(request: Request, user_credentials: schemas.UserLogin, db: Session = Depends(get_db)):
    ip = request.client.host
    check_login_rate_limit(ip)
    
    user = db.query(models.User).filter(models.User.email == user_credentials.email).first()
    
    if not user or not utils.verify_password(user_credentials.password, user.hashed_password):
        record_failed_login(ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неправильний email або пароль"
        )
        
    reset_login_attempts(ip)
    
    access_token = utils.create_access_token(
        data={"sub": str(user.id), "role": user.role.value}
    )
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user
    }

# --- НАЛАШТУВАННЯ КЛІНІКИ ---
@app.get("/api/settings", response_model=schemas.ClinicSettingsResponse)
def get_clinic_settings(db: Session = Depends(get_db)):
    settings = db.query(models.ClinicSettings).first()
    if not settings:
        settings = models.ClinicSettings()
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings

@app.put("/api/admin/settings", response_model=schemas.ClinicSettingsResponse)
def update_clinic_settings(
    settings_data: schemas.ClinicSettingsUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    
    settings = db.query(models.ClinicSettings).first()
    if not settings:
        settings = models.ClinicSettings()
        db.add(settings)
    
    settings.clinic_name = settings_data.clinic_name
    settings.edrpou = settings_data.edrpou
    settings.contact_phone = settings_data.contact_phone
    settings.address = settings_data.address
    settings.email = settings_data.email
    
    db.commit()
    db.refresh(settings)
    return settings
    
    
# --- МАРШРУТЫ ДЛЯ ПИТОМЦЕВ ---

# 1. Добавление нового питомца текущему пользователю
@app.post("/api/pets", response_model=schemas.PetResponse, status_code=status.HTTP_201_CREATED)
def create_pet(
    pet: schemas.PetCreate, 
    db: Session = Depends(get_db), 
    current_user_id: int = Depends(utils.get_current_user_id)
):
    new_pet = models.Pet(
        owner_id=current_user_id, # Автоматически привязываем к авторизованному юзеру
        name=pet.name,
        species=pet.species,
        breed=pet.breed,
        age_months=pet.age_months,
        weight_kg=pet.weight_kg,
        sex_status=pet.sex_status
    )
    db.add(new_pet)
    db.commit()
    db.refresh(new_pet)
    return new_pet

# 1.5. Завантаження фото улюбленця
@app.post("/api/pets/{pet_id}/photo", response_model=schemas.PetResponse)
async def upload_pet_photo(
    pet_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    pet = db.query(models.Pet).filter(models.Pet.id == pet_id, models.Pet.owner_id == current_user_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Тварину не знайдено")
        
    avatar_url = await validate_and_save_image(file, "uploads/pets")
    pet.avatar_url = avatar_url
    db.commit()
    db.refresh(pet)
    return pet

# 2. Получение всех питомцев только текущего пользователя
@app.get("/api/pets", response_model=List[schemas.PetResponse])
def get_my_pets(
    db: Session = Depends(get_db), 
    current_user_id: int = Depends(utils.get_current_user_id)
):
    # Фильтруем питомцев по owner_id, чтобы никто не увидел чужих животных
    my_pets = db.query(models.Pet).filter(models.Pet.owner_id == current_user_id).all()
    return my_pets
    
# 3. Редагування улюбленця
@app.put("/api/pets/{pet_id}", response_model=schemas.PetResponse)
def update_pet(
    pet_id: int,
    pet_update: schemas.PetUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    pet = db.query(models.Pet).filter(models.Pet.id == pet_id, models.Pet.owner_id == current_user_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Тварину не знайдено")
        
    update_data = pet_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(pet, key, value)
        
    db.commit()
    db.refresh(pet)
    return pet

@app.get("/api/pets/{pet_id}/appointments")
def get_pet_appointments(
    pet_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    pet = db.query(models.Pet).filter(models.Pet.id == pet_id, models.Pet.owner_id == current_user_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Тварину не знайдено")
        
    appointments = db.query(models.Appointment).filter(
        models.Appointment.pet_id == pet_id
    ).order_by(models.Appointment.appointment_date.desc()).all()
    
    formatted_appointments = []
    for apt in appointments:
        formatted_appointments.append({
            "id": apt.id,
            "appointment_date": apt.appointment_date.isoformat(),
            "time": apt.appointment_date.strftime("%H:%M"),
            "status": apt.status.value,
            "doctor_name": apt.doctor.full_name if apt.doctor else "Лікар",
            "service_name": apt.service.name if apt.service else "Послуга",
            "doctor_id": apt.doctor_id,
            "service_id": apt.service_id,
            "doctor_id": apt.doctor_id,
            "service_id": apt.service_id,
            "client_notes": apt.client_notes,
            "medical_notes": apt.medical_notes
        })
        
    return formatted_appointments

# 4. Видалення улюбленця
@app.delete("/api/pets/{pet_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_pet(
    pet_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    pet = db.query(models.Pet).filter(models.Pet.id == pet_id, models.Pet.owner_id == current_user_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Тварину не знайдено")
    
    # Видалимо пов'язані записи перед видаленням тварини
    db.query(models.Appointment).filter(models.Appointment.pet_id == pet_id).delete()
    
    db.delete(pet)
    db.commit()
    return None

# --- МАРШРУТИ ДЛЯ БРОНЮВАННЯ (BOOKING) ---

# 1. Отримати список усіх послуг
@app.get("/api/services", response_model=list[schemas.ServiceResponse])
def get_services(db: Session = Depends(get_db)):
    return db.query(models.Service).filter(models.Service.is_active == True).all()

# 2. Отримати список усіх лікарів
@app.get("/api/doctors", response_model=list[schemas.UserResponse])
def get_doctors(db: Session = Depends(get_db)):
    return db.query(models.User).filter(models.User.role == models.UserRole.DOCTOR).all()

# 3. Отримати зайняті слоти лікаря
@app.get("/api/doctors/{doctor_id}/booked-times")
def get_doctor_booked_times(
    doctor_id: int,
    date: str, # формат YYYY-MM-DD
    db: Session = Depends(get_db)
):
    appointments = db.query(models.Appointment).filter(
        models.Appointment.doctor_id == doctor_id,
        models.Appointment.status != models.AppointmentStatus.CANCELLED
    ).all()
    
    booked_times = []
    for apt in appointments:
        apt_date_str = apt.appointment_date.strftime("%Y-%m-%d")
        if apt_date_str == date:
            time_str = apt.appointment_date.strftime("%H:%M")
            booked_times.append(time_str)
            
    return {"booked_times": booked_times}

# 4. Створити запис на прийом (бронювання)
@app.post("/api/appointments", response_model=schemas.AppointmentResponse, status_code=status.HTTP_201_CREATED)
def create_appointment(
    apt: schemas.AppointmentCreate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    # Зберігаємо новий запис у базу, прив'язуючи його до клієнта, який робить запит
    new_apt = models.Appointment(
        client_id=current_user_id,
        pet_id=apt.pet_id,
        service_id=apt.service_id,
        doctor_id=apt.doctor_id,
        appointment_date=apt.appointment_date,
        client_notes=apt.client_notes,
        status=models.AppointmentStatus.PENDING
    )
    db.add(new_apt)
    db.commit()
    db.refresh(new_apt)
    
    # Сповістити лікаря
    pet = db.query(models.Pet).filter(models.Pet.id == new_apt.pet_id).first()
    pet_name = pet.name if pet else "Тварина"
    notif = models.Notification(
        user_id=new_apt.doctor_id,
        message=f"Новий запис: {pet_name} на {new_apt.appointment_date.strftime('%d.%m %H:%M')}",
        type="info"
    )
    db.add(notif)
    db.commit()
    
    return new_apt

# 4. Редагування запису
@app.put("/api/appointments/{appointment_id}", response_model=schemas.AppointmentResponse)
def update_appointment(
    appointment_id: int,
    appointment_update: schemas.AppointmentUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    apt = db.query(models.Appointment).filter(models.Appointment.id == appointment_id, models.Appointment.client_id == current_user_id).first()
    if not apt:
        raise HTTPException(status_code=404, detail="Запис не знайдено")
        
    update_data = appointment_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        if key == "status":
            setattr(apt, key, models.AppointmentStatus(value))
        else:
            setattr(apt, key, value)
            
    db.commit()
    db.refresh(apt)
    return apt

# 5. Видалення запису
@app.delete("/api/appointments/{appointment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    apt = db.query(models.Appointment).filter(models.Appointment.id == appointment_id, models.Appointment.client_id == current_user_id).first()
    if not apt:
        raise HTTPException(status_code=404, detail="Запис не знайдено")
    apt.status = models.AppointmentStatus.CANCELLED
    apt.updated_at = datetime.utcnow()
    
    pet = db.query(models.Pet).filter(models.Pet.id == apt.pet_id).first()
    pet_name = pet.name if pet else "Тварина"
    notif = models.Notification(
        user_id=apt.doctor_id,
        message=f"Скасовано запис: {pet_name} на {apt.appointment_date.strftime('%d.%m %H:%M')}",
        type="warning"
    )
    db.add(notif)
    
    db.commit()
    db.refresh(apt)
    return None
    
# --- МАРШРУТ СВОДНОЙ СТАТИСТИКИ КЛИЕНТА (DASHBOARD) ---


# 6. Перенесення візиту (Reschedule)
@app.put("/api/appointments/{appointment_id}/reschedule", response_model=schemas.AppointmentResponse)
def reschedule_appointment(
    appointment_id: int,
    apt_data: schemas.AppointmentReschedule,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    apt = db.query(models.Appointment).filter(
        models.Appointment.id == appointment_id
    ).first()
    
    if not apt or (apt.client_id != current_user_id and apt.doctor_id != current_user_id):
        raise HTTPException(status_code=404, detail="Запис не знайдено")
        
    old_date = apt.appointment_date
    apt.appointment_date = apt_data.new_date
    apt.updated_at = datetime.utcnow()
    
    # Notify the other party
    pet = db.query(models.Pet).filter(models.Pet.id == apt.pet_id).first()
    pet_name = pet.name if pet else "Тварина"
    
    if current_user_id == apt.client_id:
        target_user = apt.doctor_id
        actor = "Клієнт переніс"
    else:
        target_user = apt.client_id
        actor = "Лікар переніс"
        
    notif = models.Notification(
        user_id=target_user,
        message=f"{actor} запис: {pet_name}. З {old_date.strftime('%d.%m %H:%M')} на {apt_data.new_date.strftime('%d.%m %H:%M')}",
        type="info"
    )
    db.add(notif)
    
    db.commit()
    db.refresh(apt)
    return apt

@app.get("/api/client/dashboard")
def get_client_dashboard_data(
    db: Session = Depends(get_db), 
    current_user_id: int = Depends(utils.get_current_user_id)
):
    # 1. Считаем общее количество питомцев этого пользователя
    total_pets = db.query(models.Pet).filter(models.Pet.owner_id == current_user_id).count()
    
    # 2. Получаем все записи на прием для данного клиента
    appointments = db.query(models.Appointment).filter(
        models.Appointment.client_id == current_user_id
    ).order_by(models.Appointment.appointment_date.asc()).all()
    
    # Получаем самих питомцев для отображения в "Ваша пухнаста родина"
    pets = db.query(models.Pet).filter(models.Pet.owner_id == current_user_id).all()
    formatted_pets = []
    for p in pets:
        formatted_pets.append({
            "id": p.id,
            "name": p.name,
            "species": p.species,
            "breed": p.breed,
            "age_months": p.age_months,
            "avatar_url": p.avatar_url
        })
    
    # 3. Считаем только активные визиты (ожидающие или подтвержденные)
    active_visits_count = len([
        a for a in appointments 
        if a.status in [models.AppointmentStatus.PENDING, models.AppointmentStatus.CONFIRMED]
    ])
    
    # 4. Формируем красивую структуру списка приемов для фронтенда
    formatted_appointments = []
    for apt in appointments:
        formatted_appointments.append({
            "id": apt.id,
            "appointment_date": apt.appointment_date.isoformat(), # Передаем в ISO формате
            "pet_name": apt.pet.name if apt.pet else "Улюбленець",
            "pet_species": apt.pet.species if apt.pet else "Тварина",
            "doctor_name": apt.doctor.full_name if apt.doctor else "Лікар",
            "service_name": apt.service.name if apt.service else "Послуга",
            "doctor_id": apt.doctor_id,
            "service_id": apt.service_id,
            "doctor_id": apt.doctor_id,
            "service_id": apt.service_id,
            "doctor_id": apt.doctor_id,
            "service_id": apt.service_id,
            "price": apt.service.price if apt.service else 0.0,
            "status": apt.status.value,
            "client_notes": apt.client_notes,
            "medical_notes": apt.medical_notes
        })
        
    return {
        "total_pets": total_pets,
        "active_visits_count": active_visits_count,
        "appointments": formatted_appointments,
        "pets": formatted_pets
    }

# --- МАРШРУТ СВОДНОЙ СТАТИСТИКИ ЛІКАРЯ (DOCTOR DASHBOARD) ---

from datetime import datetime, timedelta

@app.get("/api/doctor/dashboard")
def get_doctor_dashboard_data(
    db: Session = Depends(get_db), 
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.DOCTOR:
        raise HTTPException(status_code=403, detail="Доступ заборонено")
        
    today_str = datetime.utcnow().strftime("%Y-%m-%d")
    next_week_date = datetime.utcnow() + timedelta(days=7)
    
    appointments = db.query(models.Appointment).filter(
        models.Appointment.doctor_id == current_user_id
    ).order_by(models.Appointment.appointment_date.asc()).all()
    
    today_total = 0
    today_completed = 0
    upcoming_week = 0
    today_schedule = []
    
    for apt in appointments:
        apt_date_str = apt.appointment_date.strftime("%Y-%m-%d")
        
        if datetime.utcnow().date() <= apt.appointment_date.date() <= next_week_date.date():
            if apt.status in [models.AppointmentStatus.PENDING, models.AppointmentStatus.CONFIRMED]:
                upcoming_week += 1
                
        if apt_date_str == today_str:
            if apt.status in [models.AppointmentStatus.PENDING, models.AppointmentStatus.CONFIRMED]:
                today_total += 1
            elif apt.status == models.AppointmentStatus.COMPLETED:
                today_completed += 1
                
            if apt.status != models.AppointmentStatus.CANCELLED:
                today_schedule.append({
                    "id": apt.id,
                    "time": apt.appointment_date.strftime("%H:%M"),
                    "status": apt.status.value,
                    "pet_name": apt.pet.name if apt.pet else "Невідомо",
                    "pet_breed": apt.pet.breed if apt.pet and apt.pet.breed else "Невідомо",
                "pet_avatar_url": apt.pet.avatar_url if apt.pet else None,
                "owner_name": apt.client.full_name if apt.client else "Власник",
                "service_name": apt.service.name if apt.service else "Консультація",
            "doctor_id": apt.doctor_id,
            "service_id": apt.service_id,
                "client_notes": apt.client_notes,
                "medical_notes": apt.medical_notes
            })
            
    return {
        "today_total": today_total,
        "today_completed": today_completed,
        "upcoming_week": upcoming_week,
        "today_schedule": today_schedule,
        "admin_note": user.admin_note
    }

@app.post("/api/doctor/appointments/offline", response_model=schemas.AppointmentResponse, status_code=status.HTTP_201_CREATED)
def create_offline_appointment(
    apt_data: schemas.OfflineAppointmentCreate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    # Ensure current user is doctor
    doctor = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not doctor or doctor.role != models.UserRole.DOCTOR:
        raise HTTPException(status_code=403, detail="Доступ заборонено")
        
    # 1. Find or create user by phone
    client = db.query(models.User).filter(models.User.phone == apt_data.phone).first()
    if not client:
        # Create a placeholder user
        hashed_pwd = utils.get_password_hash("offline_generated_password_123!")
        dummy_email = f"offline_{apt_data.phone}@vetcloud.local"
        client = models.User(
            full_name=apt_data.owner_name,
            email=dummy_email,
            phone=apt_data.phone,
            hashed_password=hashed_pwd,
            role=models.UserRole.CLIENT
        )
        db.add(client)
        db.commit()
        db.refresh(client)
        
    # 2. Find or create pet
    pet = db.query(models.Pet).filter(
        models.Pet.owner_id == client.id, 
        models.Pet.name == apt_data.pet_name
    ).first()
    
    if not pet:
        pet = models.Pet(
            owner_id=client.id,
            name=apt_data.pet_name,
            species=apt_data.species,
            breed=apt_data.breed
        )
        db.add(pet)
        db.commit()
        db.refresh(pet)
        
    # 3. Create appointment
    new_apt = models.Appointment(
        client_id=client.id,
        pet_id=pet.id,
        service_id=apt_data.service_id,
        doctor_id=current_user_id,
        appointment_date=apt_data.appointment_date,
        client_notes=apt_data.client_notes,
        status=models.AppointmentStatus.PENDING
    )
    db.add(new_apt)
    db.commit()
    db.refresh(new_apt)
    
    return new_apt

@app.get("/api/doctor/appointments")
def get_doctor_appointments(
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.DOCTOR:
        raise HTTPException(status_code=403, detail="Доступ заборонено")
        
    appointments = db.query(models.Appointment).filter(
        models.Appointment.doctor_id == current_user_id
    ).order_by(models.Appointment.appointment_date.desc()).all()
    
    formatted_appointments = []
    for apt in appointments:
        formatted_appointments.append({
            "id": apt.id,
            "appointment_date": apt.appointment_date.isoformat(),
            "time": apt.appointment_date.strftime("%H:%M"),
            "status": apt.status.value,
            "pet_name": apt.pet.name if apt.pet else "Улюбленець",
            "pet_species": apt.pet.species if apt.pet else "Тварина",
            "pet_breed": apt.pet.breed if apt.pet and apt.pet.breed else "Порода",
            "pet_avatar_url": apt.pet.avatar_url if apt.pet else None,
            "owner_name": apt.client.full_name if apt.client else "Власник",
            "owner_phone": apt.client.phone if apt.client else "Невідомо",
            "service_name": apt.service.name if apt.service else "Послуга",
            "doctor_id": apt.doctor_id,
            "service_id": apt.service_id,
            "doctor_id": apt.doctor_id,
            "service_id": apt.service_id,
            "client_notes": apt.client_notes,
            "medical_notes": apt.medical_notes
        })
    
    return formatted_appointments

@app.put("/api/doctor/appointments/{appointment_id}", response_model=schemas.AppointmentResponse)
def doctor_update_appointment(
    appointment_id: int,
    appointment_update: schemas.AppointmentUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.DOCTOR:
        raise HTTPException(status_code=403, detail="Доступ заборонено")
        
    apt = db.query(models.Appointment).filter(models.Appointment.id == appointment_id, models.Appointment.doctor_id == current_user_id).first()
    if not apt:
        raise HTTPException(status_code=404, detail="Запис не знайдено або він належить іншому лікарю")
        
    update_data = appointment_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        if key == "status":
            setattr(apt, key, models.AppointmentStatus(value))
        else:
            setattr(apt, key, value)
            
    apt.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(apt)
    return apt

@app.get("/api/doctor/notifications")
def get_doctor_notifications(
    db: Session = Depends(get_db), 
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.DOCTOR:
        raise HTTPException(status_code=403, detail="Недостатньо прав")
        
    notifs = db.query(models.Notification).filter(models.Notification.user_id == current_user_id).order_by(models.Notification.created_at.desc()).all()
    
    formatted = []
    for n in notifs:
        formatted.append({
            "id": str(n.id),
            "message": n.message,
            "type": n.type,
            "created_at": n.created_at.isoformat(),
            "read": n.is_read
        })
    return {"notifications": formatted}

# --- Профіль користувача ---
@app.get("/api/users/me", response_model=schemas.UserResponse)
def get_current_user_profile(
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Користувача не знайдено")
    return user

@app.put("/api/users/me", response_model=schemas.UserResponse)
def update_current_user_profile(
    user_update: schemas.UserUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Користувача не знайдено")
    
    # Перевірка на унікальність email
    if user_update.email and user_update.email != user.email:
        existing_email = db.query(models.User).filter(models.User.email == user_update.email).first()
        if existing_email:
            raise HTTPException(status_code=400, detail="Цей email вже використовується")
        user.email = user_update.email
        
    # Перевірка на унікальність телефону
    if user_update.phone and user_update.phone != user.phone:
        existing_phone = db.query(models.User).filter(models.User.phone == user_update.phone).first()
        if existing_phone:
            raise HTTPException(status_code=400, detail="Цей номер телефону вже використовується")
        user.phone = user_update.phone

    if user_update.full_name is not None:
        user.full_name = user_update.full_name
    if user_update.address is not None:
        user.address = user_update.address
    if user_update.avatar_url is not None:
        user.avatar_url = user_update.avatar_url

    db.commit()
    db.refresh(user)
    return user

@app.put("/api/users/me/password")
def update_current_user_password(
    password_update: schemas.UserPasswordUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Користувача не знайдено")
        
    if not utils.verify_password(password_update.current_password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Неправильний поточний пароль")
        
    user.hashed_password = utils.get_password_hash(password_update.new_password)
    db.commit()
    return {"status": "success", "message": "Пароль успішно оновлено"}

@app.post("/api/users/me/photo", response_model=schemas.UserResponse)
async def upload_user_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Користувача не знайдено")
        
    avatar_url = await validate_and_save_image(file, "uploads/users")
    user.avatar_url = avatar_url
    db.commit()
    db.refresh(user)
    return user

@app.put("/api/users/me/settings", response_model=schemas.UserResponse)
def update_current_user_settings(
    settings_update: schemas.UserSettingsUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Користувача не знайдено")
        
    if settings_update.preferred_doctor_id is not None:
        user.preferred_doctor_id = settings_update.preferred_doctor_id
    if settings_update.notify_email_reminders is not None:
        user.notify_email_reminders = settings_update.notify_email_reminders
    if settings_update.notify_sms_reminders is not None:
        user.notify_sms_reminders = settings_update.notify_sms_reminders
    if settings_update.notify_promos is not None:
        user.notify_promos = settings_update.notify_promos
        
    db.commit()
    db.refresh(user)
    return user

@app.get("/api/admin/dashboard")
def get_admin_dashboard(
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Доступ заборонено")
        
    now = datetime.utcnow()
    current_month_start = datetime(now.year, now.month, 1)
    if now.month == 12:
        next_month_start = datetime(now.year + 1, 1, 1)
    else:
        next_month_start = datetime(now.year, now.month + 1, 1)

    # 1. Appointments count for the month
    all_month_appointments = db.query(models.Appointment).filter(
        models.Appointment.appointment_date >= current_month_start,
        models.Appointment.appointment_date < next_month_start
    ).all()
    
    total_appointments_month = len(all_month_appointments)
    
    # 2. Monthly Revenue
    monthly_revenue = sum(
        (apt.service.price if apt.service else 0) 
        for apt in all_month_appointments 
        if apt.status == models.AppointmentStatus.COMPLETED
    )
    
    # 3. New pets
    new_pets_month = db.query(models.Pet).filter(
        models.Pet.created_at >= current_month_start,
        models.Pet.created_at < next_month_start
    ).count()
    
    # 4. Active doctors
    active_doctors = db.query(models.User).filter(models.User.role == models.UserRole.DOCTOR).count()
    
    # Appointments by day (for the whole month)
    appointments_by_day = {}
    
    for apt in all_month_appointments:
        day_str = apt.appointment_date.strftime("%Y-%m-%d")
        if day_str not in appointments_by_day:
            appointments_by_day[day_str] = {"count": 0, "revenue": 0.0}
        appointments_by_day[day_str]["count"] += 1
        if apt.status == models.AppointmentStatus.COMPLETED and apt.service:
            appointments_by_day[day_str]["revenue"] += apt.service.price
            
    # Status distribution
    status_counts = {
        "completed": 0,
        "cancelled": 0,
        "pending": 0
    }
    for apt in all_month_appointments:
        if apt.status == models.AppointmentStatus.COMPLETED:
            status_counts["completed"] += 1
        elif apt.status == models.AppointmentStatus.CANCELLED:
            status_counts["cancelled"] += 1
        else: # PENDING or CONFIRMED
            status_counts["pending"] += 1
            
    # Service usage
    service_usage = []
    services = db.query(models.Service).all()
    for srv in services:
        count = sum(1 for apt in all_month_appointments if apt.service_id == srv.id)
        pct = round((count / total_appointments_month) * 100) if total_appointments_month > 0 else 0
        service_usage.append({
            "id": srv.id,
            "name": srv.name,
            "count": count,
            "percentage": pct
        })
    # Sort descending by count
    service_usage.sort(key=lambda x: x["count"], reverse=True)
    
    # Recent activity
    activities = []
    recent_apts = db.query(models.Appointment).order_by(models.Appointment.id.desc()).limit(50).all()
    for apt in recent_apts:
        client_name = apt.client.full_name if apt.client else "Клієнт"
        pet_name = apt.pet.name if apt.pet else "Улюбленець"
        
        c_time = (apt.created_at.isoformat() + "Z") if apt.created_at else (datetime.utcnow().isoformat() + "Z")
        u_time = (apt.updated_at.isoformat() + "Z") if apt.updated_at else c_time
        
        # Created event
        activities.append({
            "id": f"created_{apt.id}",
            "type": "created",
            "title": "Новий запис",
            "description": f"{client_name} записав {pet_name}",
            "timestamp": c_time
        })
        
        if apt.status == models.AppointmentStatus.COMPLETED:
            activities.append({
                "id": f"completed_{apt.id}",
                "type": "completed",
                "title": "Прийом завершено",
                "description": f"Успішно проведено прийом для {pet_name}",
                "timestamp": u_time
            })
        elif apt.status == models.AppointmentStatus.CANCELLED:
            activities.append({
                "id": f"cancelled_{apt.id}",
                "type": "cancelled",
                "title": "Запис скасовано",
                "description": f"Скасовано прийом для {pet_name}",
                "timestamp": u_time
            })
            
    # Sort descending by timestamp
    activities.sort(key=lambda x: x["timestamp"], reverse=True)

    return {
        "total_appointments_month": total_appointments_month,
        "new_pets_month": new_pets_month,
        "monthly_revenue": monthly_revenue,
        "active_doctors": active_doctors,
        "appointments_by_day": appointments_by_day,
        "status_counts": status_counts,
        "service_usage": service_usage,
        "recent_activities": activities
    }

# Отримання списку лікарів
@app.get("/api/admin/doctors", response_model=list[schemas.UserResponse])
def get_admin_doctors(
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    return db.query(models.User).filter(models.User.role == models.UserRole.DOCTOR).all()

# Створення лікаря
@app.post("/api/admin/doctors", response_model=schemas.UserResponse)
def create_admin_doctor(
    doctor_data: schemas.DoctorCreate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    # Перевірка унікальності email/телефону
    existing_user = db.query(models.User).filter(
        (models.User.email == doctor_data.email) | (models.User.phone == doctor_data.phone)
    ).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="User with this email or phone already exists")
        
    new_doctor = models.User(
        role=models.UserRole.DOCTOR,
        full_name=doctor_data.full_name,
        email=doctor_data.email,
        phone=doctor_data.phone,
        hashed_password=utils.get_password_hash(doctor_data.password),
        specialty=doctor_data.specialty,
        license_number=doctor_data.license_number,
        doctor_status=doctor_data.doctor_status,
        is_active=True
    )
    db.add(new_doctor)
    db.commit()
    db.refresh(new_doctor)
    return new_doctor

# Оновлення даних лікаря
@app.put("/api/admin/doctors/{doctor_id}", response_model=schemas.UserResponse)
def update_admin_doctor(
    doctor_id: int,
    doctor_update: schemas.DoctorUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    doctor = db.query(models.User).filter(models.User.id == doctor_id, models.User.role == models.UserRole.DOCTOR).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
        
    update_data = doctor_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(doctor, key, value)
        
    db.commit()
    db.refresh(doctor)
    return doctor

# Звільнення лікаря (Soft Delete)
@app.delete("/api/admin/doctors/{doctor_id}")
def delete_admin_doctor(
    doctor_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    doctor = db.query(models.User).filter(models.User.id == doctor_id, models.User.role == models.UserRole.DOCTOR).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
        
    doctor.doctor_status = "dismissed"
    doctor.is_active = False # Додатково забороняємо вхід у систему за потреби, хоча статусу може бути достатньо
    db.commit()
    return {"detail": "Doctor dismissed successfully"}

# Завантаження фото лікаря адміністратором
@app.post("/api/admin/doctors/{doctor_id}/photo", response_model=schemas.UserResponse)
async def upload_admin_doctor_photo(
    doctor_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    doctor = db.query(models.User).filter(models.User.id == doctor_id, models.User.role == models.UserRole.DOCTOR).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
        
    avatar_url = await validate_and_save_image(file, "uploads/users")
    doctor.avatar_url = avatar_url
    db.commit()
    db.refresh(doctor)
    return doctor

# Відправка "Клінічної примітки" лікарю
@app.post("/api/admin/doctors/{doctor_id}/note", response_model=schemas.UserResponse)
def send_admin_note(
    doctor_id: int,
    note_data: schemas.NoteCreate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    doctor = db.query(models.User).filter(models.User.id == doctor_id, models.User.role == models.UserRole.DOCTOR).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
        
    if doctor.admin_note:
        raise HTTPException(status_code=400, detail="У цього лікаря вже є непрочитана примітка")
        
    doctor.admin_note = note_data.message
    db.commit()
    db.refresh(doctor)
    return doctor

# Прочитання (очищення) "Клінічної примітки" лікарем
@app.post("/api/doctors/me/note/read", response_model=schemas.UserResponse)
def read_admin_note(
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    doctor = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not doctor or doctor.role != models.UserRole.DOCTOR:
        raise HTTPException(status_code=403, detail="Only doctors can read their notes")
        
    doctor.admin_note = None
    db.commit()
    db.refresh(doctor)
    return doctor
# --- Адміністрування записів ---

@app.get("/api/admin/appointments", response_model=list[schemas.AdminAppointmentResponse])
def get_admin_appointments(
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    appointments = db.query(models.Appointment).order_by(models.Appointment.appointment_date.desc()).all()
    return appointments

@app.put("/api/admin/appointments/{appointment_id}", response_model=schemas.AdminAppointmentResponse)
def update_admin_appointment(
    appointment_id: int,
    appointment_data: schemas.AdminAppointmentUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    appointment = db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
        
    if appointment_data.appointment_date is not None:
        appointment.appointment_date = appointment_data.appointment_date
    if appointment_data.service_id is not None:
        appointment.service_id = appointment_data.service_id
    if appointment_data.doctor_id is not None:
        appointment.doctor_id = appointment_data.doctor_id
    if appointment_data.pet_id is not None:
        # Перевірка чи належить тварина тому ж власнику
        pet = db.query(models.Pet).filter(models.Pet.id == appointment_data.pet_id).first()
        if not pet or pet.owner_id != appointment.client_id:
            raise HTTPException(status_code=400, detail="Invalid pet for this client")
        appointment.pet_id = appointment_data.pet_id
    if appointment_data.status is not None:
        appointment.status = models.AppointmentStatus(appointment_data.status)
        
    db.commit()
    db.refresh(appointment)
    return appointment

@app.delete("/api/admin/appointments/{appointment_id}")
def delete_admin_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    appointment = db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
        
    db.delete(appointment)
    db.commit()
    return {"status": "deleted"}

@app.get("/api/admin/clients/{client_id}/pets", response_model=list[schemas.PetResponse])
def get_client_pets_for_admin(
    client_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    pets = db.query(models.Pet).filter(models.Pet.owner_id == client_id).all()
    return pets


# --- МАРШРУТИ ДЛЯ ПОСЛУГ (АДМІН) ---

@app.get("/api/admin/services", response_model=list[schemas.ServiceResponse])
def get_all_services_admin(
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    return db.query(models.Service).all()

@app.post("/api/admin/services", response_model=schemas.ServiceResponse)
def create_service(
    service_in: schemas.ServiceCreate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    
    new_service = models.Service(
        name=service_in.name,
        description=service_in.description,
        price=service_in.price,
        duration_minutes=service_in.duration_minutes,
        is_active=service_in.is_active,
        icon_url=service_in.icon_url
    )
    db.add(new_service)
    db.commit()
    db.refresh(new_service)
    return new_service

@app.put("/api/admin/services/{service_id}", response_model=schemas.ServiceResponse)
def update_service(
    service_id: int,
    service_in: schemas.ServiceUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    service = db.query(models.Service).filter(models.Service.id == service_id).first()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
        
    if service_in.name is not None:
        service.name = service_in.name
    if service_in.description is not None:
        service.description = service_in.description
    if service_in.price is not None:
        service.price = service_in.price
    if service_in.duration_minutes is not None:
        service.duration_minutes = service_in.duration_minutes
    if service_in.is_active is not None:
        service.is_active = service_in.is_active
    if service_in.icon_url is not None:
        service.icon_url = service_in.icon_url
        
    db.commit()
    db.refresh(service)
    return service

@app.delete("/api/admin/services/{service_id}")
def delete_service(
    service_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    service = db.query(models.Service).filter(models.Service.id == service_id).first()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
        
    # Check if there are any appointments related to this service
    has_appointments = db.query(models.Appointment).filter(models.Appointment.service_id == service_id).first()
    if has_appointments:
        raise HTTPException(status_code=400, detail="Ця послуга вже використовується в існуючих записах. Ви не можете її видалити, але можете зробити неактивною.")
        
    db.delete(service)
    db.commit()
    return {"status": "deleted"}

@app.post("/api/upload/service-icon/{service_id}")
async def upload_service_icon(
    service_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not user or user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
        
    service = db.query(models.Service).filter(models.Service.id == service_id).first()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    os.makedirs("uploads/services", exist_ok=True)
    filename = f"{uuid.uuid4()}_{file.filename}"
    file_path = f"uploads/services/{filename}"
    
    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)
        
    service.icon_url = f"/uploads/services/{filename}"
    db.commit()
    db.refresh(service)
    return {"icon_url": service.icon_url}

# --- АДМІН: БАЗА КЛІЄНТІВ ТА ПАЦІЄНТІВ ---
@app.get("/api/admin/clients", response_model=List[schemas.AdminClientResponse])
def get_admin_clients(
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    clients = db.query(models.User).filter(models.User.role == models.UserRole.CLIENT, models.User.is_active == True).all()
    return clients

@app.get("/api/admin/pets/all", response_model=List[schemas.AdminPetResponse])
def get_admin_all_pets(
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    pets = db.query(models.Pet).filter(models.Pet.is_active == True).all()
    # We need to populate owner_name and owner_phone for AdminPetResponse
    result = []
    for pet in pets:
        pet_dict = {
            c.name: getattr(pet, c.name) for c in pet.__table__.columns
        }
        pet_dict['owner_name'] = pet.owner.full_name if pet.owner else None
        pet_dict['owner_phone'] = pet.owner.phone if pet.owner else None
        result.append(pet_dict)
    return result

@app.put("/api/admin/clients/{client_id}", response_model=schemas.UserResponse)
def update_admin_client(
    client_id: int,
    client_data: schemas.AdminClientUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    client = db.query(models.User).filter(models.User.id == client_id, models.User.role == models.UserRole.CLIENT).first()
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    if client_data.full_name is not None:
        client.full_name = client_data.full_name
    if client_data.email is not None:
        client.email = client_data.email
    if client_data.phone is not None:
        client.phone = client_data.phone
    db.commit()
    db.refresh(client)
    return client

@app.delete("/api/admin/clients/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_admin_client(
    client_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    client = db.query(models.User).filter(models.User.id == client_id, models.User.role == models.UserRole.CLIENT).first()
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    
    client.is_active = False
    db.commit()
    return None

@app.put("/api/admin/pets/{pet_id}", response_model=schemas.PetResponse)
def update_admin_pet(
    pet_id: int,
    pet_data: schemas.AdminPetUpdate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    pet = db.query(models.Pet).filter(models.Pet.id == pet_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Pet not found")
    
    for k, v in pet_data.model_dump(exclude_unset=True).items():
        setattr(pet, k, v)
    db.commit()
    db.refresh(pet)
    return pet

@app.delete("/api/admin/pets/{pet_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_admin_pet(
    pet_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    pet = db.query(models.Pet).filter(models.Pet.id == pet_id).first()
    if not pet:
        raise HTTPException(status_code=404, detail="Pet not found")
    
    pet.is_active = False
    db.commit()
    return None

@app.get("/api/admin/doctors/{doctor_id}/schedules", response_model=List[schemas.DoctorScheduleResponse])
def get_doctor_schedules(
    doctor_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    return db.query(models.DoctorSchedule).filter(models.DoctorSchedule.doctor_id == doctor_id).all()

@app.post("/api/admin/doctors/{doctor_id}/schedules", response_model=schemas.DoctorScheduleResponse)
def create_or_update_doctor_schedule(
    doctor_id: int,
    schedule_data: schemas.DoctorScheduleCreate,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    
    existing = db.query(models.DoctorSchedule).filter(
        models.DoctorSchedule.doctor_id == doctor_id,
        models.DoctorSchedule.date == schedule_data.date
    ).first()
    
    if existing:
        existing.start_time = schedule_data.start_time
        existing.end_time = schedule_data.end_time
        
        # Add Notification
        notif = models.Notification(
            user_id=doctor_id,
            message=f"Адміністратор змінив ваш графік на {schedule_data.date} (з {schedule_data.start_time} до {schedule_data.end_time})"
        )
        db.add(notif)
        db.commit()
        db.refresh(existing)
        return existing
    else:
        new_schedule = models.DoctorSchedule(
            doctor_id=doctor_id,
            date=schedule_data.date,
            start_time=schedule_data.start_time,
            end_time=schedule_data.end_time
        )
        db.add(new_schedule)
        
        # Add Notification
        notif = models.Notification(
            user_id=doctor_id,
            message=f"Адміністратор призначив вам нову зміну на {schedule_data.date} (з {schedule_data.start_time} до {schedule_data.end_time})"
        )
        db.add(notif)
        db.commit()
        db.refresh(new_schedule)
        return new_schedule

@app.delete("/api/admin/doctors/{doctor_id}/schedules/{date_str}", status_code=status.HTTP_204_NO_CONTENT)
def delete_doctor_schedule(
    doctor_id: int,
    date_str: str,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    
    target_date = datetime.strptime(date_str, "%Y-%m-%d").date()
    
    # Check for appointments on this date
    has_appointments = db.query(models.Appointment).filter(
        models.Appointment.doctor_id == doctor_id,
        models.Appointment.appointment_date >= datetime.combine(target_date, datetime.min.time()),
        models.Appointment.appointment_date < datetime.combine(target_date, datetime.max.time()),
        models.Appointment.is_active == True,
        models.Appointment.status != 'cancelled'
    ).first()
    
    if has_appointments:
        raise HTTPException(status_code=400, detail="Cannot delete shift: there are active appointments on this date. Please reassign or cancel them first.")
        
    schedule = db.query(models.DoctorSchedule).filter(
        models.DoctorSchedule.doctor_id == doctor_id,
        models.DoctorSchedule.date == target_date
    ).first()
    
    if schedule:
        # Add Notification
        notif = models.Notification(
            user_id=doctor_id,
            message=f"Адміністратор скасував вашу робочу зміну на {schedule.date}"
        )
        db.add(notif)
        db.delete(schedule)
        db.commit()
    return None

@app.get("/api/doctor/schedules", response_model=List[schemas.DoctorScheduleResponse])
def get_my_schedules(
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.DOCTOR:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    return db.query(models.DoctorSchedule).filter(models.DoctorSchedule.doctor_id == current_user_id).all()


@app.get("/api/doctor/schedule_notifications", response_model=List[schemas.NotificationResponse])
def get_doctor_schedule_notifications(
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    current_user = db.query(models.User).filter(models.User.id == current_user_id).first()
    if not current_user or current_user.role != models.UserRole.DOCTOR:
        raise HTTPException(status_code=403, detail="Not enough privileges")
    return db.query(models.Notification).filter(models.Notification.user_id == current_user_id).order_by(models.Notification.created_at.desc()).all()

@app.post("/api/doctor/schedule_notifications/{notification_id}/read", status_code=204)
def mark_schedule_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    notif = db.query(models.Notification).filter(models.Notification.id == notification_id, models.Notification.user_id == current_user_id).first()
    if notif:
        notif.is_read = True
        db.commit()
    return None


@app.get("/api/doctors/{doctor_id}/schedules", response_model=List[schemas.DoctorScheduleResponse])
def get_public_doctor_schedules(
    doctor_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    # Any authenticated user can view doctor schedules (for booking)
    return db.query(models.DoctorSchedule).filter(models.DoctorSchedule.doctor_id == doctor_id).all()

@app.get("/api/doctors/{doctor_id}/available-slots")
def get_available_slots(
    doctor_id: int,
    date: str,
    service_id: int,
    ignore_appointment_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(utils.get_current_user_id)
):
    target_date = datetime.strptime(date, "%Y-%m-%d").date()
    
    # 1. Get schedule for this date
    schedule = db.query(models.DoctorSchedule).filter(
        models.DoctorSchedule.doctor_id == doctor_id,
        models.DoctorSchedule.date == target_date
    ).first()
    
    if not schedule:
        return {"slots": []}
        
    # 2. Get service duration
    service = db.query(models.Service).filter(models.Service.id == service_id).first()
    duration_minutes = service.duration_minutes if service else 30
    
    # 3. Get existing appointments for the day
    start_of_day = datetime.combine(target_date, datetime.min.time())
    end_of_day = datetime.combine(target_date, datetime.max.time())
    query = db.query(models.Appointment).filter(
        models.Appointment.doctor_id == doctor_id,
        models.Appointment.appointment_date >= start_of_day,
        models.Appointment.appointment_date <= end_of_day,
        models.Appointment.is_active == True,
        models.Appointment.status != models.AppointmentStatus.CANCELLED
    )
    if ignore_appointment_id:
        query = query.filter(models.Appointment.id != ignore_appointment_id)
    appointments = query.all()
    
    # Pre-calculate booked intervals
    # Since we need to know the duration of existing appointments, we'll fetch their services
    booked_intervals = []
    for apt in appointments:
        apt_service = db.query(models.Service).filter(models.Service.id == apt.service_id).first()
        apt_dur = apt_service.duration_minutes if apt_service else 30
        apt_start = apt.appointment_date
        apt_end = apt_start + timedelta(minutes=apt_dur)
        booked_intervals.append((apt_start, apt_end))
        
    # 4. Generate slots every 30 minutes
    slots = []
    curr_time = datetime.combine(target_date, schedule.start_time)
    end_time = datetime.combine(target_date, schedule.end_time)
    
    # Simple timezone handling: assuming local time for naive datetime comparison
    now = datetime.now() # we can't book in the past
    
    while curr_time + timedelta(minutes=duration_minutes) <= end_time:
        slot_end = curr_time + timedelta(minutes=duration_minutes)
        
        # Check if in the past
        if curr_time < now:
            curr_time += timedelta(minutes=30)
            continue
            
        # Check overlaps
        overlap = False
        for b_start, b_end in booked_intervals:
            if curr_time < b_end and slot_end > b_start:
                overlap = True
                break
                
        if not overlap:
            slots.append(curr_time.strftime("%H:%M"))
            
        curr_time += timedelta(minutes=30)
        
    return {"slots": slots}
