import type { AcademyContentType, AcademyCourse } from "./api/types";

export const CONTENT_TYPE_LABELS: Record<AcademyContentType, string> = {
  ARTICLE: "Article",
  GUIDE: "Step-by-step guide",
  VIDEO: "Video lesson",
  INTERVIEW: "Expert interview",
  MODULE: "Short module",
  RESOURCE: "Download",
  FAQ: "FAQ",
};

export const LEVEL_LABELS: Record<AcademyCourse["level"], string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
};
