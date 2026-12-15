import api from '../api';

const REF_STORAGE_KEY = 'invertickets_ref_v1';
const DEFAULT_WHATSAPP = '523312345678';

export function captureReferralFromUrl() {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    let ref = searchParams.get('ref');

    if (!ref && window.location.hash.includes('?')) {
      const hashQuery = window.location.hash.split('?')[1];
      ref = new URLSearchParams(hashQuery).get('ref');
    }

    if (ref && ref.trim()) {
      const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 días
      localStorage.setItem(
        REF_STORAGE_KEY,
        JSON.stringify({ codigo: ref.trim().toUpperCase(), expiresAt })
      );
      return ref.trim().toUpperCase();
    }
  } catch (e) {
    console.error('Error capturing ref', e);
  }
  return getStoredReferralCode();
}

export function getStoredReferralCode() {
  try {
    const raw = localStorage.getItem(REF_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed.expiresAt || Date.now() > parsed.expiresAt) {
      localStorage.removeItem(REF_STORAGE_KEY);
      return null;
    }
    return parsed.codigo || null;
  } catch {
    return null;
  }
}

export async function resolveReferralAdvisor() {
  const codigo = captureReferralFromUrl();
  if (!codigo) return null;
  try {
    const res = await api.get(`/desarrollos/referido/${encodeURIComponent(codigo)}`);
    return res.data;
  } catch {
    return null;
  }
}

export function buildWhatsAppUrl(whatsappNumero, message) {
  const cleanPhone = String(whatsappNumero || DEFAULT_WHATSAPP).replace(/\D/g, '') || DEFAULT_WHATSAPP;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
