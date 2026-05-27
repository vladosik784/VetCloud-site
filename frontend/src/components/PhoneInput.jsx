import React from 'react';

const formatPhoneNumber = (value) => {
  if (!value) return '';
  
  const digits = value.replace(/\D/g, '');
  
  let localPart = digits;
  if (localPart.startsWith('38')) {
    localPart = localPart.substring(2);
  }
  
  if (localPart.length === 0) return '';
  
  localPart = localPart.substring(0, 10);
  
  let formatted = '+38 (';
  if (localPart.length > 0) formatted += localPart.substring(0, 3);
  if (localPart.length >= 4) formatted += ') ' + localPart.substring(3, 6);
  if (localPart.length >= 7) formatted += ' ' + localPart.substring(6, 8);
  if (localPart.length >= 9) formatted += ' ' + localPart.substring(8, 10);
  
  return formatted;
};

const PhoneInput = ({ value, onChange, name, className, placeholder, disabled, required }) => {
  
  const handleChange = (e) => {
    const formatted = formatPhoneNumber(e.target.value);
    
    const fakeEvent = {
      target: {
        name: name,
        value: formatted
      }
    };
    
    if (onChange) {
      onChange(fakeEvent);
    }
  };

  const displayValue = value ? formatPhoneNumber(value) : '';

  return (
    <input
      type="tel"
      name={name}
      className={className}
      value={displayValue}
      onChange={handleChange}
      placeholder={placeholder || "+38 (___) ___ __ __"}
      disabled={disabled}
      required={required}
      maxLength={19} // "+38 (XXX) XXX XX XX" -> 19 символів
    />
  );
};

export default PhoneInput;
