"use client";

import {
  ArrowLeft01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Mail01Icon,
  RefreshIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, InputField } from "@/components/ui";
import { ApiError, requestPasswordReset } from "@/lib/api";
import { FAST_TRANSITION } from "@/lib/motion";
import { notifyApiError, notifyApiSuccess } from "@/lib/notify";
import {
  forgetPasswordSchema,
  validateForgetPasswordField,
} from "@/lib/validations";

export default function ForgetPasswordPage() {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setTouched(false);
        setServerError(null);
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const emailError =
    serverError ?? (touched ? validateForgetPasswordField(email) : null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    setServerError(null);

    const parsed = forgetPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      emailRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await requestPasswordReset(parsed.data.email);
      setSubmittedEmail(parsed.data.email);
      notifyApiSuccess(response, {
        header: "Permintaan Reset Dikirim",
        body: `Instruksi reset kata sandi telah dikirim ke ${parsed.data.email}.`,
      });
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 422 &&
        error.errors?.email?.[0]
      ) {
        setServerError(error.errors.email[0]);
        emailRef.current?.focus();
      } else {
        notifyApiError(error, {
          header: "Gagal Mengirim Permintaan",
          body: "Terjadi gangguan saat mengirim email pengaturan ulang kata sandi.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetState = () => {
    setSubmittedEmail(null);
    setTouched(false);
  };

  return (
    <>
      <AnimatePresence mode="wait">
        {submittedEmail ? (
          <motion.div
            key="success"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={FAST_TRANSITION}
            className="space-y-6"
          >
            {/* Layered Icon Badge */}
            <div className="relative inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-success/25 bg-success/12 text-success">
              <HugeiconsIcon
                icon={Mail01Icon}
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
                Tautan Pemulihan Terkirim
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-base-content/65">
                Kami telah mengirimkan instruksi pengaturan ulang kata sandi ke
                alamat email terdaftar Anda.
              </p>
            </div>

            {/* Recipient Email Pill Card */}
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
                  {submittedEmail}
                </span>
              </div>
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={16}
                strokeWidth={1.8}
                className="shrink-0 text-success"
                aria-hidden="true"
              />
            </div>

            {/* Icon Checklist Instructions */}
            <ul className="space-y-2.5 rounded-2xl border border-base-content/10 bg-base-200/70 p-4 text-xs leading-relaxed text-base-content/75">
              <li className="flex items-start gap-2.5">
                <HugeiconsIcon
                  icon={Clock01Icon}
                  size={15}
                  strokeWidth={1.6}
                  className="mt-0.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>
                  Tautan pemulihan aktif selama 60 menit sejak dikirimkan.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <HugeiconsIcon
                  icon={Mail01Icon}
                  size={15}
                  strokeWidth={1.6}
                  className="mt-0.5 shrink-0 text-base-content/60"
                  aria-hidden="true"
                />
                <span>
                  Periksa folder Spam atau Promosi bila email belum terlihat di
                  kotak masuk utama.
                </span>
              </li>
            </ul>

            <div className="space-y-2.5 pt-1">
              <Button
                href="/login"
                variant="primary"
                size="lg"
                fullWidth
                leftIcon={
                  <HugeiconsIcon
                    icon={ArrowLeft01Icon}
                    size={16}
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                }
              >
                Kembali ke halaman masuk
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="lg"
                fullWidth
                onClick={handleResetState}
                leftIcon={
                  <HugeiconsIcon
                    icon={RefreshIcon}
                    size={16}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                }
              >
                Gunakan alamat email lain
              </Button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={FAST_TRANSITION}
          >
            <div>
              <h2 className="font-sans text-2xl font-medium tracking-tight text-base-content">
                Pulihkan Kata Sandi
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-base-content/65">
                Masukkan email terdaftar untuk menerima tautan pengaturan ulang
                kata sandi akun Anda.
              </p>
            </div>

            <form method="post" onSubmit={handleSubmit} noValidate className="mt-6">
              <div className="space-y-4">
                <InputField
                  ref={emailRef}
                  id="reset-email"
                  name="email"
                  type="email"
                  label="Email terdaftar"
                  autoComplete="username"
                  spellCheck={false}
                  enterKeyHint="done"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (serverError) setServerError(null);
                  }}
                  onBlur={(e) => {
                    if (
                      e.relatedTarget instanceof HTMLElement &&
                      e.relatedTarget.closest("a[href]")
                    ) {
                      return;
                    }
                    setTouched(true);
                  }}
                  error={emailError ?? undefined}
                  errorId="reset-email-error"
                  placeholder="nadira@hsrtech.id"
                  size="lg"
                  leadingIcon={
                    <HugeiconsIcon
                      icon={Mail01Icon}
                      size={16}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  }
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={isSubmitting}
                  loadingText="Mengirim tautan"
                  className="mt-2"
                  leftIcon={
                    <HugeiconsIcon
                      icon={Mail01Icon}
                      size={16}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  }
                >
                  Kirim tautan pemulihan
                </Button>
              </div>
            </form>

            <div className="mt-6 flex items-center justify-between gap-2 text-sm">
              <Link
                href="/login"
                className="inline-flex h-9 items-center gap-2 font-medium text-base-content transition-colors duration-150 hover:text-primary"
              >
                <HugeiconsIcon
                  icon={ArrowLeft01Icon}
                  size={15}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span>Kembali ke masuk</span>
              </Link>
              <Link
                href="/register"
                className="inline-flex h-9 items-center text-base-content/70 underline-offset-4 transition-colors duration-150 hover:text-base-content hover:underline"
              >
                Buat akun baru
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
