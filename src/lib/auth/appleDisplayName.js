const namesByEmail = new Map();

export function rememberAppleDisplayName(email, name) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const trimmedName = String(name || '').trim();
  if (!normalizedEmail || !trimmedName) return;
  namesByEmail.set(normalizedEmail, trimmedName);
  setTimeout(() => namesByEmail.delete(normalizedEmail), 60_000);
}

export function takeAppleDisplayName(email) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) return '';
  const name = namesByEmail.get(normalizedEmail) || '';
  namesByEmail.delete(normalizedEmail);
  return name;
}
