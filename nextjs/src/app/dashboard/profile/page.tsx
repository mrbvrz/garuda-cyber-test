"use client";

import { LaptopIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MotionConfig, motion } from "framer-motion";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import AuthGuard from "@/components/AuthGuard";
import AvatarCropModal from "@/components/AvatarCropModal";
import FieldErrorMessage from "@/components/FieldErrorMessage";
import {
  Camera01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Delete02Icon,
  RefreshIcon,
  Shield02Icon,
  SquareLock01Icon,
  UserCircleIcon,
} from "@/components/hugeicons-animated";
import PasswordRequirementIndicator from "@/components/PasswordRequirementIndicator";
import { Button, InputField } from "@/components/ui";
import {
  ApiError,
  updateUserAvatar,
  updateUserPassword,
  updateUserProfile,
  uploadImage,
} from "@/lib/api";
import {
  getServerNullSnapshot,
  getStoredUser,
  getUserRawSnapshot,
  isAdminUser,
  subscribeAuth,
  updateStoredUser,
} from "@/lib/auth";
import { formatIndonesianDateTime } from "@/lib/format";
import { fadeUpVariants, staggerContainerVariants } from "@/lib/motion";
import { notifyApiError, notifyApiSuccess } from "@/lib/notify";
import { useProfileLoginHistory } from "@/lib/swr";
import type { User } from "@/lib/types";
import { GLASS_BTN_SECONDARY, ROUNDED_TEXTAREA } from "@/lib/ui";
import { evaluatePasswordRequirements } from "@/lib/validations";

function formatLoginDeviceLabel(userAgent: string | null): string {
  if (!userAgent) return "Perangkat / Browser";
  const ua = userAgent;

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = "Google Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Mozilla Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";
  else if (/curl|Postman|Insomnia|HttpClient/i.test(ua)) browser = "API Client";

  let os = "";
  if (/Macintosh|Mac OS X/i.test(ua)) os = "macOS";
  else if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Linux/i.test(ua)) os = "Linux";

  return os ? `${browser} · ${os}` : browser;
}

function getInitials(name?: string | null): string {
  if (!name) return "HR";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "HR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function ProfileEditor({ initialUser }: { initialUser: User }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<"profile" | "security">("profile");

  const [name, setName] = useState(initialUser.name);
  const [email, setEmail] = useState(initialUser.email);
  const [jobTitle, setJobTitle] = useState(initialUser.job_title ?? "");
  const [bio, setBio] = useState(initialUser.bio ?? "");
  const [avatar, setAvatar] = useState<string | null>(
    initialUser.avatar ?? null,
  );
  const [cropDraft, setCropDraft] = useState<{
    url: string;
    fileName: string;
    isObjectUrl: boolean;
  } | null>(null);
  const [isSavingCroppedAvatar, setIsSavingCroppedAvatar] = useState(false);
  const [profileErrors, setProfileErrors] = useState<Record<string, string[]>>(
    {},
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordErrors, setPasswordErrors] = useState<
    Record<string, string[]>
  >({});
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const {
    data: loginHistoryRes,
    isLoading: isLoadingLogins,
    mutate: mutateLoginHistory,
  } = useProfileLoginHistory(activeTab === "security");
  const recentLogins = loginHistoryRes?.data ?? [];

  const isAdmin = isAdminUser(initialUser);
  const initials = getInitials(name || initialUser.name);

  useEffect(() => {
    return () => {
      if (cropDraft?.isObjectUrl) {
        URL.revokeObjectURL(cropDraft.url);
      }
    };
  }, [cropDraft]);

  const closeCropModal = () => {
    setCropDraft((prev) => {
      if (prev?.isObjectUrl) {
        URL.revokeObjectURL(prev.url);
      }
      return null;
    });
  };

  const handleAvatarFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Format Tidak Didukung", {
        description: "Pilih berkas gambar PNG, JPG, atau WebP untuk avatar.",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran Terlalu Besar", {
        description: "Maksimal ukuran berkas foto avatar adalah 5 MB.",
      });
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setCropDraft((prev) => {
      if (prev?.isObjectUrl) {
        URL.revokeObjectURL(prev.url);
      }
      return {
        url: objectUrl,
        fileName: file.name,
        isObjectUrl: true,
      };
    });
  };

  const handleConfirmCroppedAvatar = async (croppedBlob: Blob) => {
    setIsSavingCroppedAvatar(true);
    try {
      const mimeType = croppedBlob.type || "image/webp";
      const extension =
        mimeType === "image/png"
          ? "png"
          : mimeType === "image/jpeg"
            ? "jpg"
            : "webp";
      const file = new File([croppedBlob], `avatar.${extension}`, {
        type: mimeType,
      });
      const avatarUrl = await uploadImage(file, "avatar");
      const res = await updateUserAvatar({
        avatar: avatarUrl,
        source: "upload",
      });
      const savedAvatar = res.user.avatar ?? avatarUrl;
      setAvatar(savedAvatar);
      updateStoredUser({ ...res.user, avatar: savedAvatar });
      closeCropModal();
      notifyApiSuccess(res, {
        header: "Avatar Diperbarui",
        body: "Foto avatar hasil potong 1:1 telah diterapkan ke akun dan sidebar.",
      });
    } catch (error) {
      if (error instanceof ApiError) {
        notifyApiError(error);
      } else {
        toast.error("Gagal Menyimpan Foto", {
          description: "Tidak dapat menyimpan hasil pemotongan foto avatar.",
        });
      }
    } finally {
      setIsSavingCroppedAvatar(false);
    }
  };

  const handleResetAvatar = async () => {
    try {
      const res = await updateUserAvatar({ avatar: null, source: "reset" });
      setAvatar(null);
      updateStoredUser({ ...res.user, avatar: null });
      notifyApiSuccess(res, {
        header: "Avatar Direset",
        body: "Avatar dikembalikan ke inisial nama default.",
      });
    } catch (error) {
      notifyApiError(error);
    }
  };

  const handleSaveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileErrors({});

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const clientErrors: Record<string, string[]> = {};
    if (trimmedName.length < 3) {
      clientErrors.name = ["Nama lengkap minimal 3 karakter."];
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      clientErrors.email = ["Format alamat email tidak valid."];
    }

    if (Object.keys(clientErrors).length > 0) {
      setProfileErrors(clientErrors);
      return;
    }

    setIsSavingProfile(true);
    try {
      const res = await updateUserProfile({
        name: trimmedName,
        email: trimmedEmail,
        job_title: jobTitle.trim(),
        bio: bio.trim(),
      });
      updateStoredUser({
        ...res.user,
        job_title: res.user.job_title ?? jobTitle.trim(),
        bio: res.user.bio ?? bio.trim(),
        avatar: res.user.avatar ?? avatar,
      });
      notifyApiSuccess(res, {
        header: "Profil Diperbarui",
        body: "Informasi profil akun Anda berhasil disimpan.",
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 422 && error.errors) {
        setProfileErrors(error.errors);
      } else {
        notifyApiError(error, {
          header: "Gagal Memperbarui Profil",
          body: "Terjadi kendala saat menyimpan perubahan profil.",
        });
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSavePassword = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setPasswordErrors({});

    const nextErrors: Record<string, string[]> = {};
    if (!currentPassword) {
      nextErrors.current_password = ["Kata sandi saat ini wajib diisi."];
    }
    const evalPass = evaluatePasswordRequirements(newPassword);
    if (!evalPass.isComplete) {
      nextErrors.password = [
        "Kata sandi baru minimal 12 karakter dengan huruf besar, huruf kecil, angka, dan simbol.",
      ];
    }
    if (newPassword !== confirmPassword) {
      nextErrors.password_confirmation = ["Konfirmasi kata sandi tidak cocok."];
    }

    if (Object.keys(nextErrors).length > 0) {
      setPasswordErrors(nextErrors);
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await updateUserPassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notifyApiSuccess(res, {
        header: "Kata Sandi Diperbarui",
        body: "Kata sandi akun Anda berhasil diperbarui.",
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 422 && error.errors) {
        setPasswordErrors(error.errors);
      } else {
        notifyApiError(error, {
          header: "Gagal Mengubah Kata Sandi",
          body: "Terjadi kendala saat memperbarui kata sandi akun.",
        });
      }
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={staggerContainerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-4xl space-y-6"
      >
        {/* Page Header */}
        <motion.div
          variants={fadeUpVariants}
          className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
        >
          <div>
            <h1 className="font-headline text-2xl leading-[1.12] font-normal tracking-tight text-base-content sm:text-3xl">
              Profil
            </h1>
            <p className="mt-1.5 text-sm text-base-content/70">
              Kelola foto avatar, biodata penulis, kata sandi, dan pantau 5 login
              terakhir akun Anda
            </p>
          </div>
        </motion.div>

        <div className="grid gap-6 md:grid-cols-[224px_minmax(0,1fr)] md:items-start">
          {/* Side Tab Navigation */}
          <aside className="md:sticky md:top-20">
            <div
              role="tablist"
              aria-label="Navigasi bagian profil"
              aria-orientation="vertical"
              className="grid grid-cols-2 gap-1.5 rounded-2xl border border-base-content/12 bg-base-200 p-2 md:grid-cols-1"
            >
              <button
                id="tab-profile"
                type="button"
                role="tab"
                aria-selected={activeTab === "profile"}
                aria-controls="panel-profile"
                onClick={() => setActiveTab("profile")}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 ${
                  activeTab === "profile"
                    ? "border border-primary/25 bg-primary/10 text-primary"
                    : "border border-transparent text-base-content/75 hover:bg-base-300/60 hover:text-base-content"
                }`}
              >
                <UserCircleIcon
                  size={18}
                  aria-hidden="true"
                  className="shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm leading-tight font-semibold">Profil</p>
                  <p className="mt-0.5 truncate text-[11px] opacity-75">
                    Avatar &amp; biodata akun
                  </p>
                </div>
              </button>

              <button
                id="tab-security"
                type="button"
                role="tab"
                aria-selected={activeTab === "security"}
                aria-controls="panel-security"
                onClick={() => setActiveTab("security")}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 ${
                  activeTab === "security"
                    ? "border border-primary/25 bg-primary/10 text-primary"
                    : "border border-transparent text-base-content/75 hover:bg-base-300/60 hover:text-base-content"
                }`}
              >
                <Shield02Icon
                  size={18}
                  aria-hidden="true"
                  className="shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm leading-tight font-semibold">Keamanan</p>
                  <p className="mt-0.5 truncate text-[11px] opacity-75">
                    Sandi &amp; 5 login terakhir
                  </p>
                </div>
              </button>
            </div>
          </aside>

          {/* Right Panel */}
          <div className="min-w-0">
            {activeTab === "profile" ? (
              <div
                id="panel-profile"
                role="tabpanel"
                aria-labelledby="tab-profile"
                className="space-y-6"
              >
                {/* Avatar & Visual Identity Card */}
                <section className="rounded-2xl border border-base-content/12 bg-base-200 p-5 sm:p-6">
                  <h2 className="font-sans text-lg font-medium tracking-tight text-base-content">
                    Avatar &amp; Identitas Visual
                  </h2>
                  <p className="mt-0.5 text-xs text-base-content/60">
                    Unggah foto profil Anda dan sesuaikan bingkai persegi 1:1
                    secara langsung
                  </p>

                  <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
                    {avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatar}
                        alt={`Avatar ${name}`}
                        className="h-20 w-20 shrink-0 rounded-xl border border-base-content/15 object-cover shadow-xs"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/15 font-sans text-2xl font-bold text-primary"
                      >
                        {initials}
                      </span>
                    )}

                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleAvatarFileChange}
                          className="sr-only"
                          aria-label="Unggah berkas foto avatar"
                        />
                        <Button
                          type="button"
                          variant="primary"
                          size="xs"
                          onClick={() => fileInputRef.current?.click()}
                          leftIcon={<Camera01Icon size={13} aria-hidden="true" />}
                        >
                          Unggah foto avatar
                        </Button>
                        {avatar && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="xs"
                            onClick={handleResetAvatar}
                            leftIcon={<Delete02Icon size={13} aria-hidden="true" />}
                          >
                            Hapus avatar
                          </Button>
                        )}
                      </div>
                      <p className="text-xs text-base-content/55">
                        PNG, JPG, atau WebP maksimal 5 MB. Dilengkapi editor
                        potong 1:1 (400×400 px) sebelum diterapkan.
                      </p>
                    </div>
                  </div>
                </section>

                {/* Account & Bio Information Form */}
                <section className="rounded-2xl border border-base-content/12 bg-base-200 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-sans text-lg font-medium tracking-tight text-base-content">
                        Informasi Profil &amp; Penulis
                      </h2>
                      <p className="mt-0.5 text-xs text-base-content/60">
                        Nama dan email disinkronkan langsung ke server Laravel
                        API
                      </p>
                    </div>
                    <span className="rounded-lg border border-base-content/12 bg-base-100 px-2.5 py-1 text-xs font-medium text-base-content/80">
                      Peran: {isAdmin ? "Admin Redaksi" : "Penulis"}
                    </span>
                  </div>

                  <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <InputField
                        label="Nama lengkap"
                        requiredMark
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        error={profileErrors.name?.[0]}
                        surface="base-100"
                        placeholder="Masukkan nama lengkap"
                      />

                      <InputField
                        label="Alamat email"
                        requiredMark
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        error={profileErrors.email?.[0]}
                        surface="base-100"
                        placeholder="nama@hsrtech.id"
                      />
                    </div>

                    <InputField
                      label="Jabatan atau spesialisasi redaksi"
                      type="text"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      surface="base-100"
                      placeholder="Contoh: Editor Arsitektur & Backend"
                    />

                    <div className="space-y-1.5">
                      <label
                        htmlFor="profile-bio-textarea"
                        className="block text-xs font-medium text-base-content/80"
                      >
                        Bio singkat penulis
                      </label>
                      <textarea
                        id="profile-bio-textarea"
                        rows={3}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="Ceritakan fokus penulisan atau catatan rekayasa Anda..."
                        className={`${ROUNDED_TEXTAREA} bg-base-100`}
                      />
                      <FieldErrorMessage error={profileErrors.bio?.[0]} />
                    </div>

                    <div className="flex justify-end pt-1">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        loading={isSavingProfile}
                        loadingText="Menyimpan profil..."
                        leftIcon={
                          <CheckmarkCircle02Icon size={15} aria-hidden="true" />
                        }
                      >
                        Simpan perubahan profil
                      </Button>
                    </div>
                  </form>
                </section>
              </div>
            ) : (
              <div
                id="panel-security"
                role="tabpanel"
                aria-labelledby="tab-security"
                className="space-y-6"
              >
                {/* Password Change Card */}
                <section className="rounded-2xl border border-base-content/12 bg-base-200 p-5 sm:p-6">
                  <div className="flex items-center gap-2">
                    <SquareLock01Icon
                      size={18}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <h2 className="font-sans text-lg font-medium tracking-tight text-base-content">
                      Ganti Kata Sandi
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-base-content/60">
                    Gunakan minimal 12 karakter dengan kombinasi huruf besar,
                    huruf kecil, angka, dan simbol
                  </p>

                  <form
                    onSubmit={handleSavePassword}
                    className="mt-5 space-y-4"
                  >
                    <InputField
                      label="Kata sandi saat ini"
                      requiredMark
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      error={passwordErrors.current_password?.[0]}
                      surface="base-100"
                      placeholder="Masukkan kata sandi saat ini"
                    />

                    <div>
                      <InputField
                        label="Kata sandi baru"
                        requiredMark
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        error={passwordErrors.password?.[0]}
                        surface="base-100"
                        placeholder="Minimal 12 karakter kompleks"
                      />
                      <PasswordRequirementIndicator
                        password={newPassword}
                        hasError={Boolean(passwordErrors.password?.length)}
                      />
                    </div>

                    <InputField
                      label="Konfirmasi kata sandi baru"
                      requiredMark
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      error={passwordErrors.password_confirmation?.[0]}
                      surface="base-100"
                      placeholder="Ulangi kata sandi baru"
                    />

                    <div className="flex justify-end pt-1">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        loading={isSavingPassword}
                        loadingText="Memperbarui kata sandi..."
                        leftIcon={
                          <SquareLock01Icon size={15} aria-hidden="true" />
                        }
                      >
                        Perbarui kata sandi
                      </Button>
                    </div>
                  </form>
                </section>

                {/* 5 Recent Logins Card */}
                <section className="rounded-2xl border border-base-content/12 bg-base-200 p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Clock01Icon
                          size={18}
                          className="text-primary"
                          aria-hidden="true"
                        />
                        <h2 className="font-sans text-lg font-medium tracking-tight text-base-content">
                          5 Login Terakhir
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-base-content/60">
                        Riwayat 5 sesi masuk terbaru ke akun Anda beserta IP dan
                        perangkat
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isLoadingLogins}
                      onClick={() => void mutateLoginHistory()}
                      aria-label="Muat ulang riwayat login"
                      className={`${GLASS_BTN_SECONDARY} btn-xs h-8 min-h-8 gap-1.5 px-2.5 text-xs font-medium`}
                    >
                      <RefreshIcon size={13} aria-hidden="true" />
                      <span>Muat ulang</span>
                    </button>
                  </div>

                  {isLoadingLogins ? (
                    <div className="mt-5 space-y-2.5">
                      {Array.from({ length: 4 }).map((_, index) => (
                        <div
                          key={index}
                          className="skeleton h-16 w-full rounded-xl"
                        />
                      ))}
                    </div>
                  ) : recentLogins.length === 0 ? (
                    <div className="mt-5 rounded-xl border border-base-content/10 bg-base-100 p-6 text-center">
                      <p className="text-sm font-medium text-base-content/75">
                        Belum ada catatan login tercatat
                      </p>
                      <p className="mt-1 text-xs text-base-content/55">
                        Aktivitas masuk baru akan muncul otomatis di daftar ini.
                      </p>
                    </div>
                  ) : (
                    <ol
                      aria-label="Daftar 5 login terakhir"
                      className="mt-5 space-y-2.5"
                    >
                      {recentLogins.map((entry, idx) => (
                        <li
                          key={entry.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-base-content/10 bg-base-100 px-3.5 py-3"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-base-content/12 bg-base-200 text-base-content/70">
                              <HugeiconsIcon
                                icon={LaptopIcon}
                                size={15}
                                strokeWidth={1.6}
                                aria-hidden="true"
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  title={entry.user_agent ?? undefined}
                                  className="truncate text-xs font-semibold text-base-content"
                                >
                                  {formatLoginDeviceLabel(entry.user_agent)}
                                </span>
                                {idx === 0 && (
                                  <span className="badge badge-xs badge-success badge-soft">
                                    Terbaru
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 font-mono text-[11px] text-base-content/60">
                                IP: {entry.ip_address ?? "—"}
                              </p>
                            </div>
                          </div>

                          <span className="shrink-0 font-mono text-[11px] text-base-content/65 tabular-nums">
                            {entry.created_at
                              ? formatIndonesianDateTime(entry.created_at)
                              : "—"}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {cropDraft && (
        <AvatarCropModal
          key={cropDraft.url}
          imageSrc={cropDraft.url}
          fileName={cropDraft.fileName}
          isSaving={isSavingCroppedAvatar}
          onCancel={closeCropModal}
          onConfirm={handleConfirmCroppedAvatar}
        />
      )}
    </MotionConfig>
  );
}

function DashboardProfileContent() {
  const userRaw = useSyncExternalStore(
    subscribeAuth,
    getUserRawSnapshot,
    getServerNullSnapshot,
  );

  const currentUser = useMemo<User | null>(() => {
    if (!userRaw) return getStoredUser();
    try {
      return JSON.parse(userRaw) as User;
    } catch {
      return getStoredUser();
    }
  }, [userRaw]);

  if (!currentUser) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-10 w-56 rounded-xl" />
        <div className="skeleton h-64 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <ProfileEditor
      key={`${currentUser.id}-${currentUser.email}`}
      initialUser={currentUser}
    />
  );
}

export default function DashboardProfilePage() {
  return (
    <AuthGuard>
      <DashboardProfileContent />
    </AuthGuard>
  );
}
