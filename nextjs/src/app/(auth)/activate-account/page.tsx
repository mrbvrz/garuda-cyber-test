"use client";

import {
  AlertCircleIcon,
  CheckmarkCircle02Icon,
  Mail01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import PasswordRequirementIndicator from "@/components/PasswordRequirementIndicator";
import { Button, InputField } from "@/components/ui";
import {
  ApiError,
  acceptInvitationToken,
  verifyInvitationToken,
} from "@/lib/api";
import { setAuthSession } from "@/lib/auth";
import { notifyApiError, notifyApiSuccess } from "@/lib/notify";
import { clearAllSWRCache } from "@/lib/swr";
import type { User } from "@/lib/types";
import { extractZodFieldErrors, passwordSetSchema } from "@/lib/validations";

function ActivateAccountInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const email = searchParams.get("email") ?? "";

  const [verifying, setVerifying] = useState(true);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [invitedUser, setInvitedUser] = useState<User | null>(null);

  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setFieldErrors({});
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function verify() {
      if (!token || !email) {
        setVerifyError(
          "Tautan undangan tidak lengkap. Pastikan Anda membuka tautan penuh dari email undangan.",
        );
        setVerifying(false);
        return;
      }

      try {
        const res = await verifyInvitationToken(email, token);
        if (!cancelled) {
          setInvitedUser(res.user);
          setVerifyError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setVerifyError(
            error instanceof ApiError
              ? error.body
              : "Tautan undangan tidak valid atau telah kedaluwarsa.",
          );
        }
      } finally {
        if (!cancelled) {
          setVerifying(false);
        }
      }
    }

    void verify();
    return () => {
      cancelled = true;
    };
  }, [email, token]);

  const handleActivate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldErrors({});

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
      const result = await acceptInvitationToken({
        email,
        token,
        password: parsed.data.password,
        password_confirmation: parsed.data.password_confirmation,
      });

      await clearAllSWRCache();
      setAuthSession(result.token, result.user);
      notifyApiSuccess(result, {
        header: "Akun Aktif",
        body: `Selamat datang, ${result.user.name}. Akun Anda kini telah aktif.`,
      });
      router.push("/dashboard");
    } catch (error) {
      if (error instanceof ApiError && error.status === 422 && error.errors) {
        setFieldErrors({
          password: error.errors.password?.[0] ?? "",
          password_confirmation: error.errors.password_confirmation?.[0] ?? "",
        });
      } else {
        notifyApiError(error, {
          header: "Aktivasi Gagal",
          body: "Tautan undangan tidak valid atau sudah kedaluwarsa.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {verifying ? (
        <div className="space-y-4">
          <div className="skeleton h-8 w-56" />
          <div className="skeleton h-16 w-full rounded-xl" />
          <div className="skeleton h-12 w-full rounded-xl" />
        </div>
      ) : verifyError || !invitedUser ? (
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
              Undangan Tidak Valid
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-base-content/70">
              {verifyError}
            </p>
          </div>
          <Button href="/login" variant="primary" size="lg" fullWidth>
            Ke halaman masuk
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <h2 className="font-sans text-2xl font-medium tracking-tight text-base-content">
              Aktifkan Akun
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-base-content/65">
              Tetapkan kata sandi pribadi Anda untuk menyelesaikan aktivasi
              undangan.
            </p>
          </div>

          <div className="rounded-2xl border border-base-content/12 bg-base-200 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <HugeiconsIcon
                  icon={Mail01Icon}
                  size={16}
                  strokeWidth={1.6}
                  className="shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-base-content">
                    {invitedUser.name}
                  </p>
                  <p className="truncate font-mono text-xs text-base-content/65">
                    {invitedUser.email}
                  </p>
                </div>
              </div>
              <span className="badge badge-xs badge-primary badge-soft shrink-0">
                {invitedUser.role === "admin" ? "Admin" : "Penulis"}
              </span>
            </div>
          </div>

          <form method="post" onSubmit={handleActivate} noValidate className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <InputField
                id="activate-password"
                name="password"
                type="password"
                label="Buat kata sandi"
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
              id="activate-password-confirmation"
              name="password_confirmation"
              type="password"
              label="Konfirmasi kata sandi"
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
              placeholder="Ulangi kata sandi"
              size="lg"
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={isSubmitting}
              loadingText="Mengaktifkan"
              leftIcon={
                <HugeiconsIcon
                  icon={CheckmarkCircle02Icon}
                  size={16}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              }
            >
              Aktifkan Akun Sekarang
            </Button>
          </form>
        </div>
      )}
    </>
  );
}

export default function ActivateAccountPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-base-100">
          <span className="loading loading-spinner loading-md text-primary" />
        </div>
      }
    >
      <ActivateAccountInner />
    </Suspense>
  );
}
