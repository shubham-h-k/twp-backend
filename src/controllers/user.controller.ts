import { Request, Response } from "express";
import { User } from "../models";
import { ROLE } from "../constants/roles";
import { API_MESSAGES } from "../constants/api.messages";
import { hashPassword } from "../utils/hashPassword";

export async function createOrgStaff(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ message: API_MESSAGES.UNAUTHORIZED });
  }
  const { name, email, password } = req.body || {};

  if (!name || !email || !password) {
    return res.status(400).json({ message: API_MESSAGES.MISSING_FIELDS });
  }

  const hash = await hashPassword(password);

  try {
    const staff = await User.create({
      name,
      email,
      password: hash,
      role: ROLE.ORG_STAFF,
      organization: req.user.organization,
    });

    return res.status(201).json({
      message: "Organization Staff created",
      staffId: staff.id,
    });
  } catch (err) {
    if (
      err !== null &&
      typeof err === "object" &&
      "code" in err &&
      err.code === 11000
    ) {
      return res.status(409).json({ message: API_MESSAGES.DUPLICATE_EMAIL });
    }

    throw err;
  }
}
