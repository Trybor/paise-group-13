// Konfiguration nur aus Umgebungsvariablen, nie fest im Code (siehe .env.example).

function readPort(value: string | undefined): number {
  if (value === undefined || value === '') return 3000;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Ungültiger PORT: "${value}"`);
  }
  return port;
}

export const config = {
  port: readPort(process.env.PORT),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
} as const;
