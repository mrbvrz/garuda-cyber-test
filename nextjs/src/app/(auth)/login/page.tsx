"use client";

import { Login01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, InputField } from "@/components/ui";
import { ApiError, loginUser } from "@/lib/api";
import { getStoredToken, setAuthSession } from "@/lib/auth";
import { fadeUpVariants } from "@/lib/motion";
import { notifyApiError, notifyApiSuccess } from "@/lib/notify";
import { clearAllSWRCache } from "@/lib/swr";
import {
  extractZodFieldErrors,
  loginSchema,
  validateLoginField,
} from "@/lib/validations";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [emailInteracted, setEmailInteracted] = useState(false);
  const [passwordInteracted, setPasswordInteracted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string[]>>(
    {},
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (getStoredToken()) {
      router.replace("/dashboard");
    }
  }, [router]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setEmailInteracted(false);
        setPasswordInteracted(false);
        setServerErrors({});
        setLiveAnnouncement("");
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      if (announceTimerRef.current) {
        clearTimeout(announceTimerRef.current);
      }
    };
  }, []);

  const emailClientError = emailInteracted
    ? validateLoginField("email", email)
    : null;
  const passwordClientError = passwordInteracted
    ? validateLoginField("password", password)
    : null;

  const emailError = serverErrors.email?.[0] ?? emailClientError ?? "";
  const passwordError = serverErrors.password?.[0] ?? passwordClientError ?? "";

  const scheduleAnnouncement = (label: string, message: string) => {
    if (announceTimerRef.current) {
      clearTimeout(announceTimerRef.current);
    }
    setLiveAnnouncement("");
    announceTimerRef.current = setTimeout(() => {
      setLiveAnnouncement(`${label}: ${message}`);
    }, 500);
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (serverErrors.email) {
      setServerErrors((prev) => {
        const next = { ...prev };
        delete next.email;
        return next;
      });
    }
    if (emailInteracted && !validateLoginField("email", value)) {
      setLiveAnnouncement("");
    }
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    if (serverErrors.password) {
      setServerErrors((prev) => {
        const next = { ...prev };
        delete next.password;
        return next;
      });
    }
    if (passwordInteracted && !validateLoginField("password", value)) {
      setLiveAnnouncement("");
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerErrors({});
    setEmailInteracted(true);
    setPasswordInteracted(true);

    const parsed = loginSchema.safeParse({ email, password });

    if (!parsed.success) {
      const clientErrors = extractZodFieldErrors(parsed.error);
      if (clientErrors.email) {
        emailRef.current?.focus();
      } else if (clientErrors.password) {
        passwordRef.current?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginUser(parsed.data.email, parsed.data.password);
      await clearAllSWRCache();
      setAuthSession(result.token, result.user);
      const welcomeMessage = `Selamat datang kembali, ${result.user.name}. Anda berhasil masuk ke akun Anda.`;
      notifyApiSuccess(result, {
        header: "Berhasil Masuk",
        body: welcomeMessage,
      });
      router.push("/dashboard");
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 422 && error.errors) {
          setServerErrors(error.errors);
          if (error.errors.email) {
            emailRef.current?.focus();
          } else if (error.errors.password) {
            passwordRef.current?.focus();
          }
        } else {
          notifyApiError(error);
        }
      } else {
        notifyApiError(error, {
          header: "Gagal Masuk",
          body: "Terjadi gangguan tak terduga saat mencoba masuk.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <motion.div variants={fadeUpVariants}>
        <h2 className="font-sans text-2xl font-medium tracking-tight text-base-content">
          Masuk ke Akun
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-base-content/65">
          Masuk ke akun HSRTECH Anda untuk menulis dan mengelola artikel.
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
            ref={emailRef}
            id="email"
            name="email"
            type="email"
            label="Email Anda"
            labelRight={undefined}
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="next"
            required
            value={email}
            onChange={(e) => handleEmailChange(e.target.value)}
            onBlur={(e) => {
              if (e.relatedTarget instanceof HTMLElement && e.relatedTarget.closest("a[href]")) {
                return;
              }
              setEmailInteracted(true);
              const err = validateLoginField("email", email);
              if (err) scheduleAnnouncement("Email", err);
            }}
            error={emailError}
            errorId="email-error"
            placeholder="nadira@hsrtech.id"
            size="lg"
          />

          <InputField
            ref={passwordRef}
            id="current-password"
            name="password"
            type="password"
            label="Kata sandi"
            labelRight={
              <Link
                href="/forget-password"
                tabIndex={-1}
                className="text-xs font-medium text-base-content/65 underline-offset-4 transition-colors duration-150 hover:text-primary hover:underline"
              >
                Lupa kata sandi?
              </Link>
            }
            autoComplete="current-password"
            enterKeyHint="done"
            required
            value={password}
            onChange={(e) => handlePasswordChange(e.target.value)}
            onBlur={(e) => {
              if (e.relatedTarget instanceof HTMLElement && e.relatedTarget.closest("a[href]")) {
                return;
              }
              setPasswordInteracted(true);
              const err = validateLoginField("password", password);
              if (err) scheduleAnnouncement("Kata sandi", err);
            }}
            error={passwordError}
            errorId="password-error"
            placeholder="Masukkan kata sandi"
            size="lg"
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={isSubmitting}
            loadingText="Memproses"
            leftIcon={
              !isSubmitting ? (
                <HugeiconsIcon
                  icon={Login01Icon}
                  size={17}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              ) : undefined
            }
            className="mt-2"
          >
            Masuk sekarang
          </Button>
        </div>
      </motion.form>

      <motion.p
        variants={fadeUpVariants}
        className="mt-6 text-center text-sm text-base-content/70"
      >
        Belum memiliki akun?{" "}
        <Link
          href="/register"
          className="font-medium text-base-content underline underline-offset-4 transition-colors duration-150 hover:text-primary"
        >
          Daftar penulis
        </Link>
      </motion.p>
    </>
  );
}
