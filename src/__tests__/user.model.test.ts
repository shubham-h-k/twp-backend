import { describe, expect, it } from "vitest";
import { Organization, User } from "../models";
import { validUser } from "./fixtures";
import { ROLE } from "../constants/roles";

describe("User model", () => {
  it("refuses org staff without an organization", async () => {
    await expect(
      User.create({ ...validUser, role: ROLE.ORG_STAFF }),
    ).rejects.toThrow(/organization/i);
  });

  it("refuses caseworker with an organization", async () => {
    const org = await Organization.create({ name: "AD Tech" });
    await expect(
      User.create({
        ...validUser,
        role: ROLE.CASEWORKER,
        organization: org._id,
      }),
    ).rejects.toThrow(/organization/i);
  });

  it("saves org staff with an organization", async () => {
    const org = await Organization.create({ name: "AD Tech" });
    const user = await User.create({
      ...validUser,
      role: ROLE.ORG_STAFF,
      organization: org._id,
    });

    expect(user.organization).toBe(org._id);
  });

  it("saves caseworker without an organization", async () => {
    const user = await User.create({
      ...validUser,
      role: ROLE.CASEWORKER,
    });

    expect(user.organization).toBeUndefined();
  });
});
