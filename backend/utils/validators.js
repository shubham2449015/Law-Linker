const mongoose = require('mongoose');

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function getTodayDateString() {
  const today = new Date();
  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');
}

function isPastDate(dateStr) {
  return dateStr < getTodayDateString();
}

function isValidPhone(phone) {
  if (typeof phone !== 'string') return false;
  const cleaned = phone.trim();
  return cleaned.length >= 7 && cleaned.length <= 20 && /^[+\d\s()-]+$/.test(cleaned);
}

function cleanString(value, maxLength = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

// Escape regex metacharacters to prevent ReDoS / unintended regex injection
function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    city: user.city || '',
    bio: user.bio || '',
    role: user.role,
    createdAt: user.createdAt,
  };
}

module.exports = {
  isValidEmail,
  isValidObjectId,
  isValidDateString,
  getTodayDateString,
  isPastDate,
  isValidPhone,
  cleanString,
  escapeRegex,
  sanitizeUser,
};
