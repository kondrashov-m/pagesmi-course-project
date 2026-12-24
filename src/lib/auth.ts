import bcrypt from 'bcryptjs';
import { neon } from '@neondatabase/serverless';
import { randomUUID } from 'node:crypto';

async function database() {
  const sql = neon(process.env.DATABASE_URL!);
  await sql`CREATE TABLE IF NOT EXISTS pagesmi_users (
    id text PRIMARY KEY, email text UNIQUE NOT NULL, "displayName" text NOT NULL,
    password text NOT NULL, "createdAt" timestamptz DEFAULT now(), "updatedAt" timestamptz DEFAULT now())`;
  return sql;
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function createUser(email: string, password: string, displayName: string) {
  const sql = await database();
  const hash = await hashPassword(password);
  const [user] = await sql`INSERT INTO pagesmi_users (id,email,password,"displayName")
    VALUES (${randomUUID()},${email.trim().toLowerCase()},${hash},${displayName})
    RETURNING id,email,"displayName","createdAt","updatedAt"`;
  return user;
}

export async function authenticateUser(email: string, password: string) {
  const sql = await database();
  const [record] = await sql`SELECT * FROM pagesmi_users WHERE email=${email.trim().toLowerCase()}`;
  if (!record || !await bcrypt.compare(password, record.password)) return null;
  const { password: hash, ...user } = record;
  return user;
}

export async function getAllUsers() {
  const sql = await database();
  return sql`SELECT id,email,"displayName","createdAt","updatedAt" FROM pagesmi_users ORDER BY email`;
}

export async function updateUser(id: string, updates: {password: string}) {
  const sql = await database();
  const [user] = await sql`UPDATE pagesmi_users SET password=${updates.password},"updatedAt"=now()
    WHERE id=${id} RETURNING id,email,"displayName","createdAt","updatedAt"`;
  if (!user) throw new Error('User not found');
  return user;
}

export async function deleteUser(id: string) {
  const sql = await database();
  const rows = await sql`DELETE FROM pagesmi_users WHERE id=${id} RETURNING id`;
  if (!rows.length) throw new Error('User not found');
}
