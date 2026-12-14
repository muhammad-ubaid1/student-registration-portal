import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

export async function hashPassword(
  password
) {
  return bcrypt.hash(password, 12);
}

export async function comparePassword(
  password,
  hash
) {
  return bcrypt.compare(
    password,
    hash
  );
}

export function signToken(
  payload
) {
  return jwt.sign(
    payload,
    process.env.JWT_SECRET,
    {
      expiresIn:
        process.env.JWT_EXPIRES_IN ||
        '1d'
    }
  );
}