import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function signAccessToken({ userId }) {
  return jwt.sign({}, env.jwtAccessSecret, {
    subject: String(userId),
    expiresIn: env.jwtAccessExpiresIn
  });
}

