import { z } from "zod";

export const roundIdSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

export const adminUsernameSchema = z.enum(["saran", "anusha", "varshika"]);

export const teamRegistrationSchema = z
  .object({
    teamCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,20}$/, "Use 3–20 letters, numbers, hyphens, or underscores."),
    name: z.string().trim().min(2, "Team Name is required.").max(80),
    leaderName: z.string().trim().min(2, "Team Leader Name is required.").max(80),
    member2Name: z.string().trim().min(2, "Member 2 Name is required (3 members total).").max(80),
    member3Name: z.string().trim().min(2, "Member 3 Name is required (3 members total).").max(80),
    college: z.string().trim().min(2, "College Name is required.").max(120),
    email: z.string().trim().toLowerCase().email("Enter a valid Team Email ID."),
    password: z.string().min(8, "Password must be at least 8 characters.").max(128),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const participantLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid Team Email ID."),
  password: z.string().min(1, "Password is required."),
});

export const adminLoginSchema = z.object({
  username: adminUsernameSchema,
  password: z.string().min(1, "Password is required."),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newPassword: z.string().min(8, "New password must be at least 8 characters.").max(128),
    confirmPassword: z.string().min(1, "Please confirm the new password."),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "New password and confirmation do not match.",
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password different from your current one.",
  });

export const submissionMetadataSchema = z.object({
  roundId: roundIdSchema,
  questionId: z.string().uuid().optional(),
  questionSlot: z.number().int().min(1).max(5).optional(),
  title: z.string().trim().min(1, "Meme title is required.").max(140),
  caption: z.string().trim().max(600).optional(),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  fileSizeBytes: z.number().int().positive().max(5 * 1024 * 1024),
  storagePath: z.string().trim().min(1).max(400),
});

export const judgeScoreSchema = z.object({
  submissionId: z.string().uuid(),
  teamId: z.string().uuid(),
  roundId: roundIdSchema,
  creativity: z.number().int().min(0).max(25),
  humour: z.number().int().min(0).max(25),
  relevance: z.number().int().min(0).max(25),
  originality: z.number().int().min(0).max(25),
  comments: z.string().max(1000).default(""),
});

export const roundConfigPatchSchema = z.object({
  roundId: roundIdSchema,
  action: z.enum(["start_round", "close_round"]).optional(),
  durationSeconds: z.number().int().min(10).max(86400).optional(),
  status: z.enum(["open", "closed", "disabled"]).optional(),
  enabled: z.boolean().optional(),
  instructions: z.string().trim().min(10).max(2500).optional(),
  deadlineAt: z.string().datetime().nullable().optional(),
});

export const timerUpdateSchema = z.object({
  roundId: roundIdSchema,
  action: z.enum(["set_duration", "start", "pause", "resume", "reset", "stop"]),
  durationSeconds: z.number().int().min(10).max(86400).optional(),
});

export const shortlistSchema = z.object({
  teamId: z.string().uuid(),
  roundId: roundIdSchema,
  decision: z.enum(["shortlist", "reject", "revert"]),
});

export const submissionStatusSchema = z.object({
  submissionId: z.string().uuid(),
  status: z.enum(["pending", "approved", "shortlisted", "rejected"]),
});

export const settingsPatchSchema = z.object({
  resultsPublished: z.boolean().optional(),
  winnerTeamId: z.string().uuid().nullable().optional(),
  activeBroadcastRound: roundIdSchema.optional(),
  announcementBanner: z.string().trim().min(1).max(400).optional(),
});

export const ROUND_QUESTION_COUNTS: Record<1 | 2 | 3, number> = {
  1: 5,
  2: 3,
  3: 2,
};

export const roundQuestionsSchema = z
  .object({
    roundId: roundIdSchema,
    action: z.enum(["save_draft", "publish"]),
    items: z.array(z.string().max(600, "Each prompt must be 600 characters or fewer.")),
  })
  .superRefine((data, ctx) => {
    const expected = ROUND_QUESTION_COUNTS[data.roundId];
    if (data.items.length > expected) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["items"],
        message: `Round ${data.roundId} allows at most ${expected} items.`,
      });
      return;
    }
    if (data.action === "publish") {
      if (data.items.length !== expected) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["items"],
          message: `Round ${data.roundId} requires exactly ${expected} items before publishing.`,
        });
        return;
      }
      data.items.forEach((raw, idx) => {
        if (raw.trim().length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["items", idx],
            message: `Item ${idx + 1} cannot be empty before publishing Round ${data.roundId}.`,
          });
        }
      });
    }
  });

export function firstZodError(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Invalid input provided.";
}
