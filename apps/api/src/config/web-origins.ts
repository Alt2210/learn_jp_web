export function webOrigins(): string[] {
  const defaults =
    process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173,http://127.0.0.1:5173';
  return (process.env.WEB_ORIGIN || defaults)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}
