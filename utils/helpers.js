export function looksLikePhone(str) {
  if (!str) return false;

  const cleaned = str.replace(/[^\d]/g, "");

  return cleaned.length === 10 && /^[6-9]\d{9}$/.test(cleaned);
}

export function extractPhoneAndName(text) {
  if (!text) return null;

  const match = text.match(/^(\d{10})([a-zA-Z]+)/);

  if (!match) return null;

  return {
    phone: match[1],
    name: match[2].charAt(0).toUpperCase() + match[2].slice(1)
  };
}