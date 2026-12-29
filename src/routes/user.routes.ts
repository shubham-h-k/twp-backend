import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/rbac.middleware";
import { ROLE } from "../constants/roles";
import { createOrgStaff } from "../controllers/user.controller";

const router = Router();

router.post("/", requireAuth, requireRole(ROLE.ORG_STAFF), createOrgStaff);

export default router;
