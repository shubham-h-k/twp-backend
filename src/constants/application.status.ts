export const APPLICATION_STATUS = {
  DRAFT: "draft",
  SUBMITTED: "submitted",
  UNDER_REVIEW: "under_review",
  APPROVED: "approved",
  REJECTED: "rejected",
} as const;

export const APPLICATION_STATUSES = Object.values(APPLICATION_STATUS);

export type ApplicationStatus =
  (typeof APPLICATION_STATUS)[keyof typeof APPLICATION_STATUS];

export const DEFAULT_APPLICATION_STATUS: ApplicationStatus =
  APPLICATION_STATUS.DRAFT;
