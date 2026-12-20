const sessionKey = 'dailyvisitor_session';

export function readSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey));
    if (saved?.sessionUser && ['resident', 'visitor'].includes(saved.role)) return saved;
  } catch {
    return null;
  }
  return null;
}

export function saveSession(session) {
  sessionStorage.setItem(sessionKey, JSON.stringify(session));
}

export function clearSession() {
  sessionStorage.removeItem(sessionKey);
}
