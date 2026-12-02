
export function validateCustomerName(name) {
  if (!name || typeof name !== 'string') {
    return { isValid: false, error: 'Customer name is required' };
  }
  const trimmed = name.trim();
  if (trimmed.length < 2) {
    return { isValid: false, error: 'Name must be at least 2 characters long' };
  }
  if (trimmed.length > 60) {
    return { isValid: false, error: 'Name cannot exceed 60 characters' };
  }

  const nameRegex = /^[a-zA-Z\s.'-]+$/;
  if (!nameRegex.test(trimmed)) {
    return { isValid: false, error: 'Name should only contain letters and standard punctuation' };
  }
  return { isValid: true };
}

export function validateIndianMobile(phone) {
  if (!phone || typeof phone !== 'string') {
    return { isValid: false, cleaned: '', error: 'Mobile number is required' };
  }

  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('91') && cleaned.length === 12) {
    cleaned = cleaned.substring(2);
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    cleaned = cleaned.substring(1);
  }

  if (cleaned.length === 0) {
    return { isValid: false, cleaned: '', error: 'Mobile number is required' };
  }

  if (cleaned.length !== 10) {
    return { isValid: false, cleaned, error: 'Mobile number must be exactly 10 digits' };
  }

  if (!/^[6-9]\d{9}$/.test(cleaned)) {
    return { isValid: false, cleaned, error: 'Please enter a valid 10-digit Indian mobile number' };
  }

  return { isValid: true, cleaned };
}

export function validateCakeData(data) {
  const errors = {};

  if (!data.name || !data.name.trim()) {
    errors.name = 'Cake name is required';
  } else if (data.name.trim().length < 2) {
    errors.name = 'Cake name must be at least 2 characters';
  }

  const weight = Number(data.weight);
  if (isNaN(weight) || weight <= 0) {
    errors.weight = 'Weight must be a positive number';
  }

  if (!data.weightUnit || !['g', 'kg'].includes(data.weightUnit.toLowerCase())) {
    errors.weightUnit = 'Unit must be either Grams (g) or Kilograms (kg)';
  }

  const price = Number(data.price);
  if (isNaN(price) || price <= 0) {
    errors.price = 'Price must be greater than ₹0';
  }

  if (data.availableCount !== undefined && data.availableCount !== null && data.availableCount !== '') {
    const count = Number(data.availableCount);
    if (isNaN(count) || count < 0) {
      errors.availableCount = 'Stock count must be 0 or a positive number';
    }
  }

  if (data.imageUrl && typeof data.imageUrl === 'string' && data.imageUrl.trim() !== '') {
    const trimmedUrl = data.imageUrl.trim();
    if (!/^https?:\/\/.+/i.test(trimmedUrl)) {
      errors.imageUrl = 'Image URL must start with http:// or https://';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
