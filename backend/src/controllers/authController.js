import bcrypt from "bcryptjs";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { User } from "../models/User.js";
import { ApiError } from "../utils/apiError.js";
import { signAccessToken } from "../utils/jwt.js";

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(80),
    email: z.string().email(),
    phone: z.string().min(6).max(30),
    password: z.string().min(6).max(100)
  })
});

export async function register(req, res) {
  const { name, email, phone, password } = req.body;
  const exists = await User.findOne({
    $or: [{ email: email.toLowerCase() }, { phone }]
  });
  if (exists) throw new ApiError("Email or phone already in use", StatusCodes.CONFLICT);

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    phone,
    passwordHash
  });

  const token = signAccessToken({ userId: user._id });
  return res.status(StatusCodes.CREATED).json({
    success: true,
    data: {
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        groupId: user.groupId
      }
    }
  });
}

export const loginSchema = z.object({
  body: z.object({
    identifier: z.string().min(3),
    password: z.string().min(1)
  })
});

export async function login(req, res) {
  const { identifier, password } = req.body;
  const identifierLower = identifier.toLowerCase();
  const user = await User.findOne({
    $or: [{ email: identifierLower }, { phone: identifier }]
  });
  if (!user) throw new ApiError("Invalid credentials", StatusCodes.UNAUTHORIZED);

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new ApiError("Invalid credentials", StatusCodes.UNAUTHORIZED);

  const token = signAccessToken({ userId: user._id });
  return res.json({
    success: true,
    data: {
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        groupId: user.groupId
      }
    }
  });
}

export async function logout(_req, res) {
  return res.json({ success: true, message: "Logged out" });
}

