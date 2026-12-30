import { randomUUID } from "node:crypto";
import app from "../app";
import { ROLE } from "../constants/roles";
import { IUser, Organization, User } from "../models";
import { hashPassword } from "../utils/hashPassword";
import { AUTH } from "./constants";
import { validUser } from "./fixtures";
import request from "supertest";

export async function createTestUser(overrides: Partial<IUser> = {}) {
  const userData = { ...validUser, ...overrides };

  const needsOrg =
    userData.role === ROLE.ORG_STAFF && !("organization" in overrides);

  if (needsOrg) {
    const org = await Organization.create({ name: `Test Org ${randomUUID()}` });
    userData.organization = org._id;
  }

  const hash = await hashPassword(userData.password);
  const user = await User.create({
    ...userData,
    password: hash,
  });

  return user;
}

export async function loginAs(overrides: Partial<IUser> = {}) {
  const userData = { ...validUser, ...overrides };

  const user = await createTestUser(userData);

  const login = await request(app)
    .post(`${AUTH}/login`)
    .send({ email: userData.email, password: userData.password });

  if (login.status !== 200) {
    throw new Error(
      `loginAs login failed (${login.status}): ${JSON.stringify(login.body)}`,
    );
  }

  return { token: login.body.token, user };
}
