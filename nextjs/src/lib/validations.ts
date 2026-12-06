import { z } from "zod";
import { stripHtmlToText } from "./format";

export type PasswordRequirementKey =
  | "minLength"
  | "hasUppercase"
  | "hasLowercase"
  | "hasNumber"
  | "hasSymbol";

export interface PasswordRequirementRule {
  key: PasswordRequirementKey;
  label: string;
  shortLabel: string;
  test: (password: string) => boolean;
}

export interface EvaluatedPasswordRequirement {
  key: PasswordRequirementKey;
  label: string;
  shortLabel: string;
  met: boolean;
}

export type PasswordStrengthLabel =
  | "Belum diisi"
  | "Lemah"
  | "Cukup"
  | "Kuat"
  | "Sangat Kuat";

export interface PasswordRequirementsEvaluation {
  items: EvaluatedPasswordRequirement[];
  metCount: number;
  totalCount: 5;
  isComplete: boolean;
  strengthLabel: PasswordStrengthLabel;
  strengthPercent: number;
}

export const PASSWORD_REQUIREMENTS: readonly PasswordRequirementRule[] = [
  {
    key: "minLength",
    label: "Minimal 12 karakter",
    shortLabel: "Minimal 12 karakter",
    test: (password: string) => password.length >= 12,
  },
  {
    key: "hasUppercase",
    label: "Mengandung huruf besar (A–Z)",
    shortLabel: "Huruf besar (A–Z)",
    test: (password: string) => /[A-Z]/.test(password),
  },
  {
    key: "hasLowercase",
    label: "Mengandung huruf kecil (a–z)",
    shortLabel: "Huruf kecil (a–z)",
    test: (password: string) => /[a-z]/.test(password),
  },
  {
    key: "hasNumber",
    label: "Mengandung angka (0–9)",
    shortLabel: "Angka (0–9)",
    test: (password: string) => /[0-9]/.test(password),
  },
  {
    key: "hasSymbol",
    label: "Mengandung simbol (!@#$%^&*...)",
    shortLabel: "Simbol (!@#$%^&*...)",
    test: (password: string) => /[^A-Za-z0-9]/.test(password),
  },
] as const;

export function evaluatePasswordRequirements(
  password: string,
): PasswordRequirementsEvaluation {
  const items = PASSWORD_REQUIREMENTS.map((rule) => ({
    key: rule.key,
    label: rule.label,
    shortLabel: rule.shortLabel,
    met: rule.test(password),
  }));

  const metCount = items.filter((item) => item.met).length;
  const totalCount = 5 as const;
  const isComplete = metCount === totalCount;
  const strengthPercent = Math.round((metCount / totalCount) * 100);

  let strengthLabel: PasswordStrengthLabel;
  if (password.length === 0) {
    strengthLabel = "Belum diisi";
  } else if (metCount <= 2) {
    strengthLabel = "Lemah";
  } else if (metCount === 3) {
    strengthLabel = "Cukup";
  } else if (metCount === 4) {
    strengthLabel = "Kuat";
  } else {
    strengthLabel = "Sangat Kuat";
  }

  return {
    items,
    metCount,
    totalCount,
    isComplete,
    strengthLabel,
    strengthPercent,
  };
}

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi.")
    .email("Format email tidak valid."),
  password: z
    .string()
    .min(1, "Kata sandi wajib diisi.")
    .min(8, "Kata sandi minimal 8 karakter."),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nama lengkap wajib diisi.")
      .min(3, "Nama minimal 3 karakter.")
      .max(255, "Nama maksimal 255 karakter."),
    email: z
      .string()
      .trim()
      .min(1, "Email wajib diisi.")
      .email("Format email tidak valid.")
      .max(255, "Email maksimal 255 karakter."),
    password: z
      .string()
      .min(1, "Kata sandi wajib diisi.")
      .min(12, "Kata sandi minimal 12 karakter.")
      .regex(/[A-Z]/, "Kata sandi wajib mengandung huruf besar (A–Z).")
      .regex(/[a-z]/, "Kata sandi wajib mengandung huruf kecil (a–z).")
      .regex(/[0-9]/, "Kata sandi wajib mengandung angka (0–9).")
      .regex(
        /[^A-Za-z0-9]/,
        "Kata sandi wajib mengandung simbol (!@#$%^&*...).",
      ),
    password_confirmation: z
      .string()
      .min(1, "Konfirmasi kata sandi wajib diisi."),
  })
  .superRefine((data, ctx) => {
    if (
      data.password_confirmation.length > 0 &&
      data.password_confirmation !== data.password
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["password_confirmation"],
        message: "Konfirmasi kata sandi tidak cocok.",
      });
    }
  });

export const forgetPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi.")
    .email("Format email tidak valid."),
});

export const passwordSetSchema = z
  .object({
    password: z
      .string()
      .min(1, "Kata sandi wajib diisi.")
      .min(12, "Kata sandi minimal 12 karakter.")
      .regex(/[A-Z]/, "Kata sandi wajib mengandung huruf besar (A–Z).")
      .regex(/[a-z]/, "Kata sandi wajib mengandung huruf kecil (a–z).")
      .regex(/[0-9]/, "Kata sandi wajib mengandung angka (0–9).")
      .regex(
        /[^A-Za-z0-9]/,
        "Kata sandi wajib mengandung simbol (!@#$%^&*...).",
      ),
    password_confirmation: z
      .string()
      .min(1, "Konfirmasi kata sandi wajib diisi."),
  })
  .superRefine((data, ctx) => {
    if (
      data.password_confirmation.length > 0 &&
      data.password_confirmation !== data.password
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["password_confirmation"],
        message: "Konfirmasi kata sandi tidak cocok.",
      });
    }
  });

export const adminUserFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama lengkap wajib diisi.")
    .min(3, "Nama lengkap minimal 3 karakter.")
    .max(255, "Nama lengkap maksimal 255 karakter."),
  email: z
    .string()
    .trim()
    .min(1, "Alamat email wajib diisi.")
    .email("Format alamat email tidak valid.")
    .max(255, "Alamat email maksimal 255 karakter."),
  role: z.enum(["admin", "author"], {
    error: "Peran harus Administrator atau Penulis.",
  }),
});

export const postPayloadSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Judul artikel wajib diisi.")
    .min(3, "Judul artikel minimal 3 karakter.")
    .max(255, "Judul artikel maksimal 255 karakter."),
  subtitle: z
    .string()
    .trim()
    .max(255, "Subjudul maksimal 255 karakter.")
    .nullable()
    .optional(),
  content: z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      const plain = stripHtmlToText(val);
      if (!plain) {
        ctx.addIssue({
          code: "custom",
          message: "Konten artikel wajib diisi.",
        });
        return;
      }
      if (plain.length < 10) {
        ctx.addIssue({
          code: "custom",
          message: "Konten artikel minimal 10 karakter teks.",
        });
      }
    }),
  header_image: z
    .string()
    .max(2_048, "Tautan gambar sampul terlalu panjang.")
    .nullable()
    .optional(),
  category: z
    .string()
    .trim()
    .max(100, "Kategori maksimal 100 karakter.")
    .nullable()
    .optional(),
  tags: z
    .array(z.string().trim().min(1).max(50, "Setiap tag maksimal 50 karakter."))
    .max(10, "Maksimal 10 tag per artikel.")
    .nullable()
    .optional(),
  meta_title: z
    .string()
    .trim()
    .max(255, "Judul SEO maksimal 255 karakter.")
    .nullable()
    .optional(),
  meta_description: z
    .string()
    .trim()
    .max(320, "Deskripsi SEO maksimal 320 karakter.")
    .nullable()
    .optional(),
  status: z.enum(["published", "draft", "scheduled"], {
    error: "Status artikel harus Terbit, Draf, atau Terjadwal.",
  }),
  published_at: z.string().nullable().optional(),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type ForgetPasswordFormValues = z.infer<typeof forgetPasswordSchema>;
export type PostFormValues = z.infer<typeof postPayloadSchema>;

/**
 * Extract the first validation error message per top-level field from a ZodError.
 */
export function extractZodFieldErrors(
  error: z.ZodError,
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] !== undefined ? String(issue.path[0]) : "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export function validateLoginField(
  field: keyof LoginFormValues,
  value: string,
): string | null {
  const result = loginSchema.shape[field].safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? null);
}

export function validateRegisterField(
  field: keyof RegisterFormValues,
  values: RegisterFormValues,
): string | null {
  const result = registerSchema.safeParse(values);
  if (result.success) return null;
  return extractZodFieldErrors(result.error)[field] ?? null;
}

export function validateForgetPasswordField(email: string): string | null {
  const result = forgetPasswordSchema.shape.email.safeParse(email);
  return result.success ? null : (result.error.issues[0]?.message ?? null);
}

export function validatePostField<K extends keyof PostFormValues>(
  field: K,
  value: PostFormValues[K],
): string | null {
  const result = postPayloadSchema.shape[field].safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? null);
}
