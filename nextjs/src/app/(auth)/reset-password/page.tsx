"use client";

import {
  AlertCircleIcon,
  CheckmarkCircle02Icon,
  Key01Icon,
  Mail01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import PasswordRequirementIndicator from "@/components/PasswordRequirementIndicator";
import { Button, InputField } from "@/components/ui";
import { ApiError, confirmPasswordReset } from "@/lib/api";
import { notifyApiError, notifyApiSuccess } from "@/lib/notify";
import { extractZodFieldErrors, passwordSetSchema } from "@/lib/validations";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const email = searchParams.get("email") ?? "";

  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setFieldErrors({});
        setTokenError(null);
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const missingLinkParams = !token || !email;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldErrors({});
    setTokenError(null);

    const parsed = passwordSetSchema.safeParse({
      password,
      password_confirmation: passwordConfirmation,
    });

    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors(parsed.error));
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await confirmPasswordReset({
        email,
        token,
        password: parsed.data.password,
        password_confirmation: parsed.data.password_confirmation,
      });
      setIsDone(true);
      notifyApiSuccess(response, {
        header: "Kata Sandi Diatur Ulang",
        body: "Silakan masuk menggunakan kata sandi baru Anda.",
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 422 && error.errors) {
        if (error.errors.token?.[0]) {
          setTokenError(error.errors.token[0]);
        }
        setFieldErrors({
          password: error.errors.password?.[0] ?? "",
          password_confirmation: error.errors.password_confirmation?.[0] ?? "",
        });
      } else {
        notifyApiError(error, {
          header: "Gagal Mengatur Ulang Kata Sandi",
          body: "Tautan pemulihan tidak valid atau telah kedaluwarsa.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {missingLinkParams ? (
        <div className="space-y-5">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-error/25 bg-error/10 text-error">
            <HugeiconsIcon
              icon={AlertCircleIcon}
              size={24}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </div>
          <div>
            <h2 className="font-sans text-2xl font-medium tracking-tight text-base-content">
              Tautan Pemulihan Tidak Lengkap
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-base-content/70">
              Buka tautan lengkap dari email pengaturan ulang kata sandi atau
              ajukan permintaan baru.
            </p>
          </div>
          <Button href="/forget-password" variant="primary" size="lg" fullWidth>
            Ajukan reset kata sandi baru
          </Button>
        </div>
      ) : isDone ? (
        <div className="space-y-5">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-success/25 bg-success/12 text-success">
            <HugeiconsIcon
              icon={CheckmarkCircle02Icon}
              size={24}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </div>
          <div>
            <h2 className="font-sans text-2xl font-medium tracking-tight text-base-content">
              Kata Sandi Diperbarui
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-base-content/65">
              Kata sandi untuk{" "}
              <span className="font-mono text-base-content">{email}</span>{" "}
              berhasil diatur ulang.
            </p>
          </div>
          <Button href="/login" variant="primary" size="lg" fullWidth>
            Masuk dengan kata sandi baru
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <h2 className="font-sans text-2xl font-medium tracking-tight text-base-content">
              Atur Ulang Kata Sandi
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-base-content/65">
              Buat kata sandi baru yang kuat untuk akun Anda.
            </p>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-base-content/12 bg-base-200 px-3.5 py-2.5">
            <HugeiconsIcon
              icon={Mail01Icon}
              size={16}
              strokeWidth={1.6}
              className="shrink-0 text-primary"
              aria-hidden="true"
            />
            <span className="truncate font-mono text-xs font-medium text-base-content">
              {email}
            </span>
          </div>

          {tokenError && (
            <div
              role="alert"
              className="alert alert-error alert-soft text-xs leading-relaxed"
            >
              <HugeiconsIcon
                icon={AlertCircleIcon}
                size={16}
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <span>{tokenError}</span>
            </div>
          )}

          <form method="post" onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <InputField
                id="reset-new-password"
                name="password"
                type="password"
                label="Kata sandi baru"
                autoComplete="new-password"
                enterKeyHint="next"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: "" }));
                  }
                }}
                error={fieldErrors.password}
                placeholder="Minimal 12 karakter kompleks"
                size="lg"
              />
              <PasswordRequirementIndicator
                password={password}
                hasError={Boolean(fieldErrors.password)}
              />
            </div>

            <InputField
              id="reset-password-confirmation"
              name="password_confirmation"
              type="password"
              label="Konfirmasi kata sandi baru"
              autoComplete="new-password"
              enterKeyHint="done"
              required
              value={passwordConfirmation}
              onChange={(e) => {
                setPasswordConfirmation(e.target.value);
                if (fieldErrors.password_confirmation) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    password_confirmation: "",
                  }));
                }
              }}
              error={fieldErrors.password_confirmation}
              placeholder="Ulangi kata sandi baru"
              size="lg"
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={isSubmitting}
              loadingText="Menyimpan kata sandi"
              leftIcon={
                <HugeiconsIcon
                  icon={Key01Icon}
                  size={16}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
              }
            >
              Simpan Kata Sandi Baru
            </Button>
          </form>
        </div>
      )}
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-base-100">
          <span className="loading loading-spinner loading-md text-primary" />
        </div>
      }
    >
      <ResetPasswordInner />
    </Suspense>
  );
}
