import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import User from "../models/User";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { API_MESSAGES } from "../constants/api.messages";

export async function login(req: Request, res: Response) {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ message: API_MESSAGES.MISSING_FIELDS });
  }

  try {
    const user = await User.findOne({ email }).select("+password");

    if (!user || !user.password) {
      return res
        .status(401)
        .json({ message: API_MESSAGES.INVALID_CREDENTIALS });
    }

    const matched = await bcrypt.compare(password, user.password);

    if (!matched) {
      return res
        .status(401)
        .json({ message: API_MESSAGES.INVALID_CREDENTIALS });
    }

    const payload = {
      userId: user.id,
      role: user.role,
      organization: user.organization,
    };

    const token = jwt.sign(payload, env.JWT_SECRET, { expiresIn: "1d" });

    return res.status(200).json({
      message: API_MESSAGES.LOGIN_SUCCESS,
      token,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: API_MESSAGES.SERVER_ERROR });
  }
}

export async function getMe(req: Request, res: Response) {
  res.status(200).json({ user: req.user });
}
