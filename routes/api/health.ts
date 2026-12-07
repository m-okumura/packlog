import { defineHandler } from 'void';
import { json } from '#server/http.ts';

const health = defineHandler(() => json({ status: 'ok', service: 'packlog', timestamp: new Date().toISOString() }));

export const GET = health;
export const POST = health;
export const PUT = health;
export const PATCH = health;
export const DELETE = health;
