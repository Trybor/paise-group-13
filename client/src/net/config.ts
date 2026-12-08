// Server-Adresse kommt aus der Umgebung (client/.env), nie fest im Code.
export const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3000';
