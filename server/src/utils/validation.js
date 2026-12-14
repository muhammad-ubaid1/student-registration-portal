export function requireFields(body, fields) {
  const missing = fields.filter((field) => body[field] === undefined || body[field] === null || String(body[field]).trim() === '');
  return missing;
}

export function normalizeMode(mode) {
  return String(mode || '').trim().toUpperCase();
}
