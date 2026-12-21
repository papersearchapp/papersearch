export function isMfaSessionFresh(createdAt: Date, now = Date.now()) {
  const age = now - createdAt.getTime();
  return age >= 0 && age <= 600_000;
}
