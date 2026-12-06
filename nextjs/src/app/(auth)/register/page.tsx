"use client";

import {
  CheckmarkCircle02Icon,
  Clock01Icon,
  Mail01Icon,
  UserAdd01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import PasswordRequirementIndicator from "@/components/PasswordRequirementIndicator";
import { Button, InputField } from "@/components/ui";
import { ApiError, registerUser } from "@/lib/api";
import { getStoredToken, setAuthSession } from "@/lib/auth";
import { fadeUpVariants } from "@/lib/motion";
import { notifyApiError, notifyApiSuccess } from "@/lib/notify";
import { clearAllSWRCache } from "@/lib/swr";
import {
  extractZodFieldErrors,
  registerSchema,
  validateRegisterField,
} from "@/lib/validations";

export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");

  const [interacted, setInteracted] = useState({
    name: false,
    email: false,
    password: false,
    passwordConfirmation: false,
  });
  const [serverErrors, setServerErrors] = useState<Record<string, string[]>>(
    {},
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingUser, setPendingUser] = useState<{
    name: string;
    email: string;
  } | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (getStoredToken()) {
      router.replace("/dashboard");
    }
  }, [router]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setInteracted({
          name: false,
          email: false,
          password: false,
          passwordConfirmation: false,
        });
        setServerErrors({});
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const formValues = {
    name,
    email,
    password,
    password_confirmation: passwordConfirmation,
  };

  const nameError =
    serverErrors.name?.[0] ??
    (interacted.name ? validateRegisterField("name", formValues) : "") ??
    "";
  const emailError =
    serverErrors.email?.[0] ??
    (interacted.email ? validateRegisterField("email", formValues) : "") ??
    "";
  const passwordError =
    serverErrors.password?.[0] ??
    (interacted.password
      ? validateRegisterField("password", formValues)
      : "") ??
    "";
  const confirmError =
    serverErrors.password_confirmation?.[0] ??
    (interacted.passwordConfirmation
      ? validateRegisterField("password_confirmation", formValues)
      : "") ??
    "";

  const clearServerField = (field: string) => {
    if (serverErrors[field]) {
      setServerErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerErrors({});
    setInteracted({
      name: true,
      email: true,
      password: true,
      passwordConfirmation: true,
    });

    const parsed = registerSchema.safeParse(formValues);

    if (!parsed.success) {
      const clientErrors = extractZodFieldErrors(parsed.error);
      if (clientErrors.name) nameRef.current?.focus();
      else if (clientErrors.email) emailRef.current?.focus();
      else if (clientErrors.password) passwordRef.current?.focus();
      else if (clientErrors.password_confirmation) confirmRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerUser(
        parsed.data.name,
        parsed.data.email,
        parsed.data.password,
        parsed.data.password_confirmation,
      );
      if (result.token && !result.requires_approval) {
        await clearAllSWRCache();
        setAuthSession(result.token, result.user);
        notifyApiSuccess(result, {
          header: "Pendaftaran Berhasil",
          body: `Akun penulis ${result.user.name} berhasil dibuat.`,
        });
        router.push("/dashboard");
      } else {
        setPendingUser({
          name: result.user.name,
          email: result.user.email,
        });
        notifyApiSuccess(result, {
          header: "Pendaftaran Berhasil",
          body: `Akun ${result.user.name} menunggu persetujuan administrator.`,
        });
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 422 && error.errors) {
          setServerErrors(error.errors);
          if (error.errors.name) nameRef.current?.focus();
          else if (error.errors.email) emailRef.current?.focus();
          else if (error.errors.password) passwordRef.current?.focus();
          else if (error.errors.password_confirmation) {
            confirmRef.current?.focus();
          }
        } else {
          notifyApiError(error);
        }
      } else {
        notifyApiError(error, {
          header: "Pendaftaran Gagal",
          body: "Terjadi gangguan tak terduga saat mendaftar akun.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {pendingUser ? (
        <motion.div variants={fadeUpVariants} className="space-y-6">
          <div className="relative inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-warning/30 bg-warning/12 text-warning">
            <HugeiconsIcon
              icon={Clock01Icon}
              size={26}
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <span className="absolute -right-1.5 -bottom-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-base-100 bg-success text-success-content">
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={13}
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
          </div>

          <div>
            <h2 className="font-sans text-2xl font-medium tracking-tight text-base-content">
              Menunggu Persetujuan Admin
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-base-content/65">
              Terima kasih,{" "}
              <strong className="font-semibold text-base-content">
                {pendingUser.name}
              </strong>
              . Pendaftaran Anda telah diterima dan kami telah mengirimkan email
              konfirmasi status pendaftaran.
            </p>
          </div>

          <div className="flex items-center justify-between gap-2.5 rounded-xl border border-base-content/12 bg-base-200 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <HugeiconsIcon
                icon={Mail01Icon}
                size={16}
                strokeWidth={1.6}
                className="shrink-0 text-primary"
                aria-hidden="true"
              />
              <span className="truncate font-mono text-xs font-medium text-base-content">
                {pendingUser.email}
              </span>
            </div>
            <span className="badge badge-xs badge-warning badge-soft shrink-0">
              Menunggu
            </span>
          </div>

          <ul className="space-y-2.5 rounded-2xl border border-base-content/10 bg-base-200/70 p-4 text-xs leading-relaxed text-base-content/75">
            <li className="flex items-start gap-2.5">
              <HugeiconsIcon
                icon={Clock01Icon}
                size={15}
                strokeWidth={1.6}
                className="mt-0.5 shrink-0 text-warning"
                aria-hidden="true"
              />
              <span>
                Administrator redaksi akan meninjau dan menyetujui permohonan
                akun Anda terlebih dahulu.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <HugeiconsIcon
                icon={Mail01Icon}
                size={15}
                strokeWidth={1.6}
                className="mt-0.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>
                Email pemberitahuan aktivasi akan dikirim otomatis begitu akun
                Anda disetujui.
              </span>
            </li>
          </ul>

          <Button href="/login" variant="primary" size="lg" fullWidth>
            Kembali ke halaman masuk
          </Button>
        </motion.div>
      ) : (
        <>
          <motion.div variants={fadeUpVariants}>
            <h2 className="font-sans text-2xl font-medium tracking-tight text-base-content">
              Buat Akun Penulis
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-base-content/65">
              Buat akun penulis baru untuk mulai menulis di HSRTECH.
            </p>
          </motion.div>

          <motion.form
            variants={fadeUpVariants}
            method="post"
            onSubmit={handleSubmit}
            noValidate
            className="mt-6"
          >
            <div className="space-y-4">
              <InputField
                ref={nameRef}
                id="name"
                name="name"
                type="text"
                label="Nama lengkap"
                autoComplete="name"
                enterKeyHint="next"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearServerField("name");
                }}
                onBlur={(e) => {
                  if (
                    e.relatedTarget instanceof HTMLElement &&
                    e.relatedTarget.closest("a[href]")
                  ) {
                    return;
                  }
                  setInteracted((prev) => ({ ...prev, name: true }));
                }}
                error={nameError}
                errorId="name-error"
                placeholder="Nadira Kusuma"
                size="lg"
              />

              <InputField
                ref={emailRef}
                id="register-email"
                name="email"
                type="email"
                label="Email Anda"
                autoComplete="email"
                spellCheck={false}
                enterKeyHint="next"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearServerField("email");
                }}
                onBlur={(e) => {
                  if (
                    e.relatedTarget instanceof HTMLElement &&
                    e.relatedTarget.closest("a[href]")
                  ) {
                    return;
                  }
                  setInteracted((prev) => ({ ...prev, email: true }));
                }}
                error={emailError}
                errorId="register-email-error"
                placeholder="penulis@hsrtech.id"
                size="lg"
              />

              <div className="flex flex-col gap-1.5">
                <InputField
                  ref={passwordRef}
                  id="new-password"
                  name="password"
                  type="password"
                  label="Buat kata sandi"
                  autoComplete="new-password"
                  enterKeyHint="next"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearServerField("password");
                  }}
                  onBlur={(e) => {
                    if (
                      e.relatedTarget instanceof HTMLElement &&
                      e.relatedTarget.closest("a[href]")
                    ) {
                      return;
                    }
                    setInteracted((prev) => ({ ...prev, password: true }));
                  }}
                  error={passwordError}
                  errorId="register-password-error"
                  placeholder="Minimal 12 karakter kompleks"
                  size="lg"
                />
                <PasswordRequirementIndicator
                  password={password}
                  hasError={Boolean(passwordError)}
                />
              </div>

              <InputField
                ref={confirmRef}
                id="password-confirmation"
                name="password_confirmation"
                type="password"
                label="Konfirmasi kata sandi"
                autoComplete="new-password"
                enterKeyHint="done"
                required
                value={passwordConfirmation}
                onChange={(e) => {
                  setPasswordConfirmation(e.target.value);
                  clearServerField("password_confirmation");
                }}
                onBlur={(e) => {
                  if (
                    e.relatedTarget instanceof HTMLElement &&
                    e.relatedTarget.closest("a[href]")
                  ) {
                    return;
                  }
                  setInteracted((prev) => ({
                    ...prev,
                    passwordConfirmation: true,
                  }));
                }}
                error={confirmError}
                errorId="register-confirm-error"
                placeholder="Ulangi kata sandi"
                size="lg"
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={isSubmitting}
                loadingText="Mendaftarkan"
                leftIcon={
                  !isSubmitting ? (
                    <HugeiconsIcon
                      icon={UserAdd01Icon}
                      size={17}
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                  ) : undefined
                }
                className="mt-2"
              >
                Buat akun baru
              </Button>
            </div>
          </motion.form>

          <motion.p
            variants={fadeUpVariants}
            className="mt-6 text-center text-sm text-base-content/70"
          >
            Sudah memiliki akun?{" "}
            <Link
              href="/login"
              className="font-medium text-base-content underline underline-offset-4 transition-colors duration-150 hover:text-primary"
            >
              Masuk
            </Link>
          </motion.p>
        </>
      )}
    </>
  );
}
