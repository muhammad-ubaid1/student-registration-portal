import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import studentRoutes from './routes/student.js';
import { pool } from './db.js';
import { hashPassword } from './utils/auth.js';
import { authenticate, authorize } from './middleware/auth.js';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 5000);
const uploadDir = path.resolve(process.env.UPLOAD_DIR || 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(uploadDir));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/admin', authenticate, authorize('admin'), adminRoutes);
app.use('/api/student', authenticate, authorize('student'), studentRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Unexpected server error.' });
});

async function start() {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must be configured.');
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';
    const passwordHash = await hashPassword(adminPassword);
    await pool.query(`INSERT INTO admins (username, password_hash, full_name) VALUES ($1, $2, $3) ON CONFLICT (username) DO NOTHING`, [process.env.ADMIN_USERNAME || 'admin', passwordHash, 'System Administrator']);
    app.listen(port, () => console.log(`API server running on http://localhost:${port}`));
  } catch (error) {
    console.error('Startup failed:', error);
    process.exit(1);
  }
}

start();
