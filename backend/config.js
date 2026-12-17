import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Resolve relative to this file so the API and seed use the same backend/.env.
dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });

export const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27018/bus_booking?replicaSet=rs0';
