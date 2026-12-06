"use client";

import {
  AlertCircleIcon,
  FilterResetIcon,
  MoreVerticalIcon,
  Search01Icon,
  UserMultiple02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import Link from "next/link";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import AuthGuard from "@/components/AuthGuard";
import AvatarCropModal from "@/components/AvatarCropModal";
import {
  Camera01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Delete02Icon,
  Edit02Icon,
  MailSend01Icon,
  Shield02Icon,
  UserAdd01Icon,
  UserCheck01Icon,
  UserRemove01Icon,
} from "@/components/hugeicons-animated";
import PaginationBar from "@/components/PaginationBar";
import StatKpiCard, { toOverlaySeries } from "@/components/StatKpiCard";
import UserAvatar from "@/components/UserAvatar";
import { Button, InputField } from "@/components/ui";
import DataTable, {
  DataTableDateTimeCell,
  DataTableSortHeader,
  type DataTableSortDirection,
} from "@/components/ui/DataTable";
import {
  FilterChoice,
  FilterPopover,
} from "@/components/ui/DataTableFilterPopover";
import DropdownSelect, {
  type DropdownOption,
} from "@/components/ui/DropdownSelect";
import {
  ModalActions,
  ModalButton,
  ModalHeader,
  ModalShell,
} from "@/components/ui/ModalShell";
import {
  ApiError,
  approveUserAccount,
  deactivateUserAccount,
  deleteUserAccount,
  inviteUserAccount,
  reactivateUserAccount,
  resendUserInvitation,
  updateUserAccount,
  uploadImage,
} from "@/lib/api";
import {
  getServerNullSnapshot,
  getStoredUser,
  getUserRawSnapshot,
  isAdminUser,
  resolveUserRole,
  subscribeAuth,
  updateStoredUser,
} from "@/lib/auth";
import {
  fadeUpVariants,
  FAST_TRANSITION,
  staggerContainerVariants,
} from "@/lib/motion";
import { notifyApiError, notifyApiSuccess } from "@/lib/notify";
import { useUsersDirectory } from "@/lib/swr";
import type {
  AuthorDirectoryItem,
  MutateUserResponse,
  PaginationMeta,
  User,
  UserRole,
  UserStatus,
} from "@/lib/types";
import { GLASS_BTN_PRIMARY, GLASS_BTN_SECONDARY } from "@/lib/ui";
import { adminUserFormSchema, extractZodFieldErrors } from "@/lib/validations";

type UserColumnSortKey =
  | "user"
  | "role"
  | "status"
  | "created_at"
  | "last_login_at";

const USER_PER_PAGE_OPTIONS: DropdownOption<number>[] = [
  { value: 5, label: "5 per halaman" },
  { value: 10, label: "10 per halaman" },
];

const STATUS_FILTER_OPTIONS: readonly {
  value: UserStatus | "all";
  label: string;
}[] = [
  { value: "all", label: "Semua" },
  { value: "active", label: "Aktif" },
  { value: "pending_approval", label: "Menunggu Persetujuan" },
  { value: "invited", label: "Diundang" },
  { value: "inactive", label: "Nonaktif" },
];

const ROLE_FILTER_OPTIONS: readonly {
  value: UserRole | "all";
  label: string;
}[] = [
  { value: "all", label: "Semua peran" },
  { value: "admin", label: "Admin" },
  { value: "author", label: "Penulis" },
];

const ROLE_SELECT_OPTIONS: DropdownOption<UserRole>[] = [
  {
    value: "author",
    label: "Penulis",
    description: "Menulis dan mengelola artikel miliknya sendiri.",
    icon: <Edit02Icon size={15} aria-hidden="true" />,
  },
  {
    value: "admin",
    label: "Administrator",
    description: "Akses penuh ke artikel, pengguna, dan pengaturan.",
    icon: <Shield02Icon size={15} aria-hidden="true" />,
  },
];

function getUserStatusMeta(status?: UserStatus): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case "pending_approval":
      return {
        label: "Menunggu Persetujuan",
        badgeClass: "badge-warning badge-soft",
        dotClass: "bg-warning",
      };
    case "invited":
      return {
        label: "Menunggu Aktivasi",
        badgeClass: "badge-info badge-soft",
        dotClass: "bg-info",
      };
    case "inactive":
      return {
        label: "Nonaktif",
        badgeClass:
          "badge-ghost border border-base-content/15 text-base-content/65",
        dotClass: "bg-base-content/45",
      };
    case "active":
    default:
      return {
        label: "Aktif",
        badgeClass: "badge-success badge-soft",
        dotClass: "bg-success",
      };
  }
}

function ModalAvatarField({
  displayName,
  avatar,
  error,
  inputAriaLabel,
  onSelectFile,
  onClear,
}: {
  displayName: string;
  avatar: string | null;
  error?: string;
  inputAriaLabel: string;
  onSelectFile: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-base-content/10 bg-base-100/75 p-3">
      <UserAvatar
        name={displayName}
        avatar={avatar}
        sizeClass="h-14 w-14"
        highlightPrimary
        alt={`Pratinjau avatar ${displayName}`}
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-xs font-medium text-base-content">
          Foto profil{" "}
          <span className="font-normal text-base-content/55">(opsional)</span>
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={onSelectFile}
            className="sr-only"
            aria-label={inputAriaLabel}
          />
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => inputRef.current?.click()}
            leftIcon={<Camera01Icon size={13} aria-hidden="true" />}
          >
            {avatar ? "Ganti foto" : "Unggah avatar"}
          </Button>
          {avatar && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onClear}
              leftIcon={<Delete02Icon size={13} aria-hidden="true" />}
              className="text-base-content/65 hover:text-error"
            >
              Hapus
            </Button>
          )}
        </div>
        <p className="text-[11px] text-base-content/55">
          PNG, JPG, atau WebP maks. 5 MB (rasio 1:1).
        </p>
        {error && <p className="text-xs text-error">{error}</p>}
      </div>
    </div>
  );
}

function DashboardUsersContent() {
  const searchId = useId();
  const inviteTitleId = useId();
  const editTitleId = useId();
  const deleteTitleId = useId();
  const statusTitleId = useId();

  const [perPage, setPerPage] = useState<5 | 10>(5);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<UserStatus | "all">("all");
  const [roleFilter, setRoleFilter] = useState<UserRole | "all">("all");
  const [columnSort, setColumnSort] = useState<{
    key: UserColumnSortKey;
    dir: "asc" | "desc";
  } | null>(null);

  // Invite modal state
  const inviteDialogRef = useRef<HTMLDialogElement>(null);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<UserRole>("author");
  const [inviteAvatar, setInviteAvatar] = useState<string | null>(null);
  const [inviteErrors, setInviteErrors] = useState<Record<string, string>>({});
  const [isInviting, setIsInviting] = useState(false);

  // Shared 1:1 crop modal draft for Invite & Edit modals
  const [avatarCropDraft, setAvatarCropDraft] = useState<{
    target: "invite" | "edit";
    url: string;
    fileName: string;
  } | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Latest activation URL banner (useful in local dev when MAIL_MAILER=log)
  const [latestInviteBanner, setLatestInviteBanner] = useState<{
    email: string;
    url: string;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Edit modal state
  const editDialogRef = useRef<HTMLDialogElement>(null);
  const [editingUser, setEditingUser] = useState<AuthorDirectoryItem | null>(
    null,
  );
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("author");
  const [editAvatar, setEditAvatar] = useState<string | null>(null);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Delete modal state
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const [deletingUser, setDeletingUser] = useState<AuthorDirectoryItem | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  // Approve / activate / deactivate confirmation modal
  const statusDialogRef = useRef<HTMLDialogElement>(null);
  const [statusTarget, setStatusTarget] = useState<AuthorDirectoryItem | null>(
    null,
  );
  const [statusAction, setStatusAction] = useState<
    "approve" | "reactivate" | "deactivate"
  >("approve");

  // Row inline action loading states & 3-dot menu
  const [mutatingStatusId, setMutatingStatusId] = useState<number | null>(null);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const [rowMenuState, setRowMenuState] = useState<{
    user: AuthorDirectoryItem;
    top: number;
    right: number;
    openUp: boolean;
  } | null>(null);
  const rowMenuRef = useRef<HTMLDivElement>(null);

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

  const isAdmin = isAdminUser(currentUser);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return;

    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setCurrentPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  useEffect(() => {
    if (!rowMenuState) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-row-menu-trigger="true"]')) {
        return;
      }
      if (rowMenuRef.current && !rowMenuRef.current.contains(target)) {
        setRowMenuState(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setRowMenuState(null);
      }
    };

    const handleViewportChange = () => {
      setRowMenuState(null);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleViewportChange);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [rowMenuState]);

  const {
    data: usersResponse,
    error: usersError,
    isLoading: isUsersSWRLoading,
    isValidating: isUsersValidating,
    mutate: mutateUsers,
  } = useUsersDirectory(
    currentPage,
    perPage,
    {
      search: debouncedSearch,
      status: statusFilter,
      role: roleFilter,
      sort: "latest",
    },
    {
      enabled: isAdmin,
      onSuccess: (res) => {
        if (
          res.data.length === 0 &&
          res.meta.last_page >= 1 &&
          currentPage > res.meta.last_page
        ) {
          setCurrentPage(res.meta.last_page);
        }
      },
    },
  );

  const users: AuthorDirectoryItem[] = useMemo(
    () => usersResponse?.data ?? [],
    [usersResponse?.data],
  );
  const meta: PaginationMeta | null = usersResponse?.meta ?? null;
  const summary = usersResponse?.summary ?? null;
  const isLoading = isUsersSWRLoading || (!usersResponse && isUsersValidating);

  const toggleColumnSort = (key: UserColumnSortKey) => {
    setColumnSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };

  const sortedUsers = useMemo(() => {
    if (!columnSort) return users;
    const factor = columnSort.dir === "asc" ? 1 : -1;
    return [...users].sort((a, b) => {
      switch (columnSort.key) {
        case "user":
          return a.name.localeCompare(b.name, "id", { sensitivity: "base" }) * factor;
        case "role":
          return (
            resolveUserRole(a).localeCompare(resolveUserRole(b), "id") * factor
          );
        case "status":
          return (
            (a.status ?? "active").localeCompare(b.status ?? "active", "id") *
            factor
          );
        case "created_at":
          return (
            (new Date(a.created_at ?? 0).getTime() -
              new Date(b.created_at ?? 0).getTime()) *
            factor
          );
        case "last_login_at":
          return (
            (new Date(a.last_login_at ?? 0).getTime() -
              new Date(b.last_login_at ?? 0).getTime()) *
            factor
          );
      }
    });
  }, [users, columnSort]);

  const getAriaSort = (key: UserColumnSortKey): DataTableSortDirection => {
    if (columnSort?.key !== key) return "none";
    return columnSort.dir === "asc" ? "ascending" : "descending";
  };

  const renderSortHeader = (label: string, key: UserColumnSortKey) => (
    <DataTableSortHeader
      label={label}
      sortDirection={getAriaSort(key)}
      onToggle={() => toggleColumnSort(key)}
    />
  );

  const errorMessage = usersError
    ? usersError instanceof ApiError
      ? usersError.body
      : "Gagal memuat daftar pengguna. Silakan coba beberapa saat lagi."
    : null;

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed !== debouncedSearch) {
      setDebouncedSearch(trimmed);
      setCurrentPage(1);
    }
  };

  const handleClearSearch = () => {
    setSearchInput("");
    if (debouncedSearch !== "") {
      setDebouncedSearch("");
      setCurrentPage(1);
    }
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setRoleFilter("all");
    setCurrentPage(1);
    if (errorMessage) {
      void mutateUsers();
    }
  };

  const handlePerPageChange = (value: number) => {
    const nextPerPage = value === 10 ? 10 : 5;
    if (nextPerPage === perPage && currentPage === 1) return;
    setPerPage(nextPerPage);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (nextStatus: UserStatus | "all") => {
    setStatusFilter(nextStatus);
    setCurrentPage(1);
  };

  const handleRoleFilterChange = (nextRole: UserRole | "all") => {
    setRoleFilter(nextRole);
    setCurrentPage(1);
  };

  useEffect(() => {
    return () => {
      if (avatarCropDraft?.url) {
        URL.revokeObjectURL(avatarCropDraft.url);
      }
    };
  }, [avatarCropDraft]);

  const closeAvatarCropModal = () => {
    setAvatarCropDraft((prev) => {
      if (prev?.url) {
        URL.revokeObjectURL(prev.url);
      }
      return null;
    });
  };

  const handleAvatarFileSelect = (
    target: "invite" | "edit",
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
    setAvatarCropDraft((prev) => {
      if (prev?.url) {
        URL.revokeObjectURL(prev.url);
      }
      return {
        target,
        url: objectUrl,
        fileName: file.name,
      };
    });
  };

  const handleConfirmAvatarCrop = async (croppedBlob: Blob) => {
    if (!avatarCropDraft) return;
    const cropTarget = avatarCropDraft.target;
    setIsUploadingAvatar(true);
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
      if (cropTarget === "invite") {
        setInviteAvatar(avatarUrl);
        setInviteErrors((prev) => ({ ...prev, avatar: "" }));
      } else {
        setEditAvatar(avatarUrl);
        setEditErrors((prev) => ({ ...prev, avatar: "" }));
      }
      closeAvatarCropModal();
    } catch (error) {
      if (error instanceof ApiError) {
        notifyApiError(error);
      } else {
        toast.error("Gagal Mengunggah Avatar", {
          description: "Tidak dapat mengunggah foto avatar pengguna.",
        });
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const scheduleDialogOpen = (
    dialogRef: React.RefObject<HTMLDialogElement | null>,
  ) => {
    window.requestAnimationFrame(() => {
      const dialog = dialogRef.current;
      if (dialog && !dialog.open) {
        dialog.showModal();
      }
    });
  };

  const openInviteModal = () => {
    setInviteName("");
    setInviteEmail("");
    setInviteRole("author");
    setInviteAvatar(null);
    closeAvatarCropModal();
    setInviteErrors({});
    scheduleDialogOpen(inviteDialogRef);
  };

  const handleInviteSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setInviteErrors({});

    const parsed = adminUserFormSchema.safeParse({
      name: inviteName,
      email: inviteEmail,
      role: inviteRole,
    });

    if (!parsed.success) {
      setInviteErrors(extractZodFieldErrors(parsed.error));
      return;
    }

    setIsInviting(true);
    try {
      const response = await inviteUserAccount({
        ...parsed.data,
        avatar: inviteAvatar,
      });
      inviteDialogRef.current?.close();
      notifyApiSuccess(response, {
        header: "Undangan Terkirim",
        body: `Email undangan dikirim ke ${parsed.data.email}.`,
      });
      if (response.activation_url) {
        setLatestInviteBanner({
          email: parsed.data.email,
          url: response.activation_url,
        });
        setCopiedUrl(false);
      }
      await mutateUsers();
    } catch (error) {
      if (error instanceof ApiError && error.status === 422 && error.errors) {
        setInviteErrors({
          name: error.errors.name?.[0] ?? "",
          email: error.errors.email?.[0] ?? "",
          role: error.errors.role?.[0] ?? "",
          avatar: error.errors.avatar?.[0] ?? "",
        });
      } else {
        notifyApiError(error, {
          header: "Gagal Mengundang Pengguna",
          body: "Terjadi kesalahan saat mengirim undangan pengguna.",
        });
      }
    } finally {
      setIsInviting(false);
    }
  };

  const openEditModal = (target: AuthorDirectoryItem) => {
    setEditingUser(target);
    setEditName(target.name);
    setEditEmail(target.email);
    setEditRole(resolveUserRole(target));
    setEditAvatar(target.avatar ?? null);
    closeAvatarCropModal();
    setEditErrors({});
    scheduleDialogOpen(editDialogRef);
  };

  const handleEditSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingUser) return;
    setEditErrors({});

    const parsed = adminUserFormSchema.safeParse({
      name: editName,
      email: editEmail,
      role: editRole,
    });

    if (!parsed.success) {
      setEditErrors(extractZodFieldErrors(parsed.error));
      return;
    }

    setIsSavingEdit(true);
    try {
      const response = await updateUserAccount(editingUser.id, {
        ...parsed.data,
        avatar: editAvatar,
      });
      if (editingUser.is_current_user && response.user) {
        updateStoredUser(response.user);
      }
      editDialogRef.current?.close();
      notifyApiSuccess(response, {
        header: "Pengguna Diperbarui",
        body: `Data akun ${parsed.data.name} berhasil disimpan.`,
      });
      await mutateUsers();
    } catch (error) {
      if (error instanceof ApiError && error.status === 422 && error.errors) {
        setEditErrors({
          name: error.errors.name?.[0] ?? "",
          email: error.errors.email?.[0] ?? "",
          role: error.errors.role?.[0] ?? "",
          avatar: error.errors.avatar?.[0] ?? "",
        });
      } else {
        notifyApiError(error, {
          header: "Gagal Memperbarui Pengguna",
          body: "Terjadi kesalahan saat memperbarui data akun.",
        });
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  const openDeleteModal = (target: AuthorDirectoryItem) => {
    setDeletingUser(target);
    scheduleDialogOpen(deleteDialogRef);
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    setIsDeleting(true);
    try {
      const response = await deleteUserAccount(deletingUser.id);
      deleteDialogRef.current?.close();
      if (latestInviteBanner?.email === deletingUser.email) {
        setLatestInviteBanner(null);
      }
      setDeletingUser(null);
      notifyApiSuccess(response, {
        header: "Pengguna Dihapus",
        body: "Akun pengguna berhasil dihapus dari sistem.",
      });
      await mutateUsers();
    } catch (error) {
      notifyApiError(error, {
        header: "Gagal Menghapus Pengguna",
        body: "Tidak dapat menghapus pengguna tersebut.",
      });
      await mutateUsers();
    } finally {
      setIsDeleting(false);
    }
  };

  const runUserStatusMutation = async (
    target: AuthorDirectoryItem,
    action: () => Promise<MutateUserResponse>,
    successFallback: { header: string; body: string },
    errorFallback: { header: string; body: string },
  ) => {
    setMutatingStatusId(target.id);
    try {
      const response = await action();
      notifyApiSuccess(response, successFallback);
      await mutateUsers();
    } catch (error) {
      notifyApiError(error, errorFallback);
    } finally {
      setMutatingStatusId(null);
    }
  };

  const handleApproveUser = async (target: AuthorDirectoryItem) =>
    runUserStatusMutation(
      target,
      () => approveUserAccount(target.id),
      {
        header: "Pengguna Disetujui",
        body: `Akun ${target.name} kini aktif dan email pemberitahuan telah dikirim.`,
      },
      {
        header: "Gagal Menyetujui Pengguna",
        body: "Tidak dapat menyetujui pendaftaran pengguna tersebut.",
      },
    );

  const handleDeactivateUser = async (target: AuthorDirectoryItem) =>
    runUserStatusMutation(
      target,
      () => deactivateUserAccount(target.id),
      {
        header: "Pengguna Dinonaktifkan",
        body: `Akun ${target.name} dinonaktifkan dan tidak dapat lagi masuk.`,
      },
      {
        header: "Gagal Menonaktifkan Pengguna",
        body: "Tidak dapat menonaktifkan pengguna tersebut.",
      },
    );

  const handleReactivateUser = async (target: AuthorDirectoryItem) =>
    runUserStatusMutation(
      target,
      () => reactivateUserAccount(target.id),
      {
        header: "Pengguna Diaktifkan Kembali",
        body: `Akun ${target.name} kini aktif kembali dan dapat masuk ke meja redaksi.`,
      },
      {
        header: "Gagal Mengaktifkan Pengguna",
        body: "Tidak dapat mengaktifkan kembali pengguna tersebut.",
      },
    );

  const openStatusModal = (
    target: AuthorDirectoryItem,
    action: "approve" | "reactivate" | "deactivate",
  ) => {
    setStatusTarget(target);
    setStatusAction(action);
    scheduleDialogOpen(statusDialogRef);
  };

  const handleConfirmStatusAction = async () => {
    if (!statusTarget) return;
    const target = statusTarget;
    if (statusAction === "approve") await handleApproveUser(target);
    else if (statusAction === "reactivate") await handleReactivateUser(target);
    else await handleDeactivateUser(target);
    statusDialogRef.current?.close();
    setStatusTarget(null);
  };

  const handleResendInvitation = async (target: AuthorDirectoryItem) => {
    setResendingId(target.id);
    try {
      const response = await resendUserInvitation(target.id);
      notifyApiSuccess(response, {
        header: "Undangan Dikirim Ulang",
        body: `Tautan aktivasi baru dikirim ke ${target.email}.`,
      });
      if (response.activation_url) {
        setLatestInviteBanner({
          email: target.email,
          url: response.activation_url,
        });
        setCopiedUrl(false);
      }
      await mutateUsers();
    } catch (error) {
      notifyApiError(error, {
        header: "Gagal Mengirim Ulang Undangan",
        body: "Tidak dapat mengirim ulang email undangan.",
      });
    } finally {
      setResendingId(null);
    }
  };

  const handleCopyInviteUrl = async () => {
    if (!latestInviteBanner) return;
    try {
      await navigator.clipboard.writeText(latestInviteBanner.url);
      setCopiedUrl(true);
    } catch {
      setCopiedUrl(false);
    }
  };

  const totalCount = summary?.total_users ?? 0;
  const activeCount = summary?.active_users ?? 0;
  const pendingCount = summary?.pending_approval_users ?? 0;
  const invitedCount = summary?.invited_users ?? 0;
  const activeRatio =
    totalCount > 0 ? Math.min(1, activeCount / totalCount) : 0;

  const statCards = [
    {
      label: "Total pengguna",
      value: isLoading && !summary ? "—" : String(totalCount),
      desc: summary
        ? `${summary.admin_users} admin · ${summary.author_users} penulis`
        : "Seluruh akun terdaftar",
      colorClass: "text-base-content",
      chartStroke: "var(--color-base-content)",
      chartStrokeOpacity: 0.32,
      chartFillOpacity: 0.14,
      chartData: toOverlaySeries(
        totalCount > 0
          ? [28, 46, 38, 62, 54, 78, 86]
          : [22, 34, 26, 40, 32, 38, 30],
      ),
    },
    {
      label: "Pengguna aktif",
      value: isLoading && !summary ? "—" : String(activeCount),
      desc: "Akun terverifikasi & aktif",
      colorClass: "text-success",
      chartStroke: "var(--color-success)",
      chartStrokeOpacity: 0.68,
      chartFillOpacity: 0.24,
      chartData: toOverlaySeries(
        activeCount > 0
          ? [30, 52, 42, 70, 58, 84, 78].map((v) =>
              Math.round(v * (0.45 + 0.55 * activeRatio)),
            )
          : [20, 32, 24, 38, 28, 34, 26],
      ),
    },
    {
      label: "Menunggu persetujuan",
      value: isLoading && !summary ? "—" : String(pendingCount),
      desc:
        pendingCount > 0
          ? "Membutuhkan tinjauan admin"
          : "Tidak ada antrean persetujuan",
      colorClass: pendingCount > 0 ? "text-warning" : "text-base-content",
      chartStroke: "var(--color-warning)",
      chartStrokeOpacity: pendingCount > 0 ? 0.72 : 0.45,
      chartFillOpacity: pendingCount > 0 ? 0.24 : 0.16,
      chartData: toOverlaySeries(
        pendingCount > 0
          ? [28, 48, 38, 64, 56, 78, 86]
          : [24, 42, 28, 48, 32, 44, 30],
      ),
    },
    {
      label: "Undangan tertunda",
      value: isLoading && !summary ? "—" : String(invitedCount),
      desc: "Menunggu klik tautan aktivasi",
      colorClass: "text-primary",
      chartStroke: "var(--color-primary)",
      chartStrokeOpacity: invitedCount > 0 ? 0.72 : 0.45,
      chartFillOpacity: invitedCount > 0 ? 0.24 : 0.16,
      chartData: toOverlaySeries(
        invitedCount > 0
          ? [26, 44, 62, 50, 72, 66, 86]
          : [26, 38, 52, 34, 46, 32, 40],
      ),
    },
  ];

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) + (roleFilter !== "all" ? 1 : 0);

  const hasActiveFilters =
    searchInput.trim() !== "" ||
    debouncedSearch !== "" ||
    activeFilterCount > 0;

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-base-content/12 bg-base-200 p-8 text-center">
        <span className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-warning/25 bg-warning/10 text-warning">
          <HugeiconsIcon
            icon={AlertCircleIcon}
            size={22}
            strokeWidth={1.6}
            aria-hidden="true"
          />
        </span>
        <h1 className="font-headline text-2xl font-normal tracking-tight text-base-content">
          Halaman Khusus Administrator
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-base-content/70">
          Menu Pengguna hanya dapat diakses oleh akun administrator redaksi.
          Akun Anda aktif sebagai Penulis.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Link
            href="/dashboard"
            className={`${GLASS_BTN_PRIMARY} btn-sm h-9 min-h-9 gap-1.5 px-4 text-xs font-medium`}
          >
            <span>Kembali ke Dasbor</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={staggerContainerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        {/* Page Header (User-focused actions only) */}
        <motion.div
          variants={fadeUpVariants}
          className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
        >
          <div>
            <h1
              id="users-directory-heading"
              className="font-headline text-2xl leading-[1.12] font-normal tracking-tight text-base-content sm:text-3xl"
            >
              Pengguna
            </h1>
            <p className="mt-1.5 text-sm text-base-content/70">
              Undang pengguna baru lewat email, tinjau pendaftaran masuk, dan
              kelola peran akun tim redaksi
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openInviteModal}
              className={`${GLASS_BTN_PRIMARY} btn-sm h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
            >
              <UserAdd01Icon size={15} aria-hidden="true" />
              <span>Tambah pengguna</span>
            </button>
          </div>
        </motion.div>

        {/* Latest Local Invitation Helper Banner */}
        {latestInviteBanner && (
          <motion.div
            variants={fadeUpVariants}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/8 p-4 sm:flex-row sm:items-center"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-base-content">
                Tautan aktivasi undangan untuk{" "}
                <span className="font-mono text-primary">
                  {latestInviteBanner.email}
                </span>
              </p>
              <p className="mt-1 truncate font-mono text-[11px] text-base-content/70">
                {latestInviteBanner.url}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyInviteUrl}
                className={`${GLASS_BTN_SECONDARY} btn-xs h-8 min-h-8 gap-1.5 px-3 text-xs`}
              >
                {copiedUrl ? (
                  <CheckmarkCircle02Icon size={13} aria-hidden="true" />
                ) : (
                  <Copy01Icon size={13} aria-hidden="true" />
                )}
                <span>{copiedUrl ? "Disalin" : "Salin tautan"}</span>
              </button>
              <a
                href={latestInviteBanner.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`${GLASS_BTN_PRIMARY} btn-xs h-8 min-h-8 gap-1.5 px-3 text-xs`}
              >
                <span>Buka aktivasi</span>
              </a>
              <button
                type="button"
                aria-label="Tutup banner tautan undangan"
                onClick={() => setLatestInviteBanner(null)}
                className="btn btn-ghost btn-xs btn-square h-8 w-8"
              >
                <Cancel01Icon size={14} aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        )}

        {/* 4-Card User-Only KPI Grid */}
        <motion.div
          variants={fadeUpVariants}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {statCards.map((stat) => (
            <StatKpiCard
              key={stat.label}
              label={stat.label}
              value={stat.value}
              desc={stat.desc}
              valueClassName={stat.colorClass}
              chartData={stat.chartData}
              chartStroke={stat.chartStroke}
              chartStrokeOpacity={stat.chartStrokeOpacity}
              chartFillOpacity={stat.chartFillOpacity}
            />
          ))}
        </motion.div>

        {/* Users Table Container */}
        <motion.div variants={fadeUpVariants}>
          <DataTable
            labelledBy="users-directory-heading"
            isLoading={isLoading}
            error={
              errorMessage
                ? {
                    title: "Gagal memuat daftar pengguna",
                    message: errorMessage,
                    onRetry: () => void mutateUsers(),
                  }
                : null
            }
            empty={
              users.length === 0
                ? {
                    icon: (
                      <HugeiconsIcon
                        icon={UserMultiple02Icon}
                        size={18}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    ),
                    title: hasActiveFilters
                      ? "Pengguna tidak ditemukan"
                      : "Belum ada pengguna terdaftar",
                    message: hasActiveFilters
                      ? "Tidak ada pengguna yang cocok dengan filter atau kata kunci saat ini."
                      : "Mulai dengan mengundang anggota tim redaksi melalui tombol Tambah pengguna.",
                    action: hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className={`${GLASS_BTN_PRIMARY} btn-sm h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
                      >
                        <HugeiconsIcon
                          icon={FilterResetIcon}
                          size={15}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>Reset filter</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={openInviteModal}
                        className={`${GLASS_BTN_PRIMARY} btn-sm h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
                      >
                        <UserAdd01Icon size={15} aria-hidden="true" />
                        <span>Tambah pengguna</span>
                      </button>
                    ),
                  }
                : null
            }
            columns={[
              {
                header: renderSortHeader("Pengguna", "user"),
                className: "pl-5",
                sortDirection: getAriaSort("user"),
              },
              {
                header: renderSortHeader("Peran", "role"),
                sortDirection: getAriaSort("role"),
              },
              {
                header: renderSortHeader("Status Akun", "status"),
                sortDirection: getAriaSort("status"),
              },
              {
                header: renderSortHeader("Terdaftar", "created_at"),
                sortDirection: getAriaSort("created_at"),
              },
              {
                header: renderSortHeader("Terakhir Login", "last_login_at"),
                sortDirection: getAriaSort("last_login_at"),
              },
              {
                header: <span className="sr-only">Aksi</span>,
                className: "w-14 pr-5 text-right",
              },
            ]}
            toolbar={
              <search aria-label="Filter dan pencarian pengguna">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                    <form
                      onSubmit={handleSearchSubmit}
                      className="w-full sm:w-64 lg:w-72"
                    >
                      <label htmlFor={searchId} className="sr-only">
                        Cari nama atau email pengguna
                      </label>
                      <InputField
                        id={searchId}
                        name="search"
                        type="search"
                        size="sm"
                        shape="rounded"
                        surface="base-200"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Cari nama atau email pengguna..."
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        enterKeyHint="search"
                        clearable
                        clearLabel="Hapus kata kunci pencarian"
                        onClear={handleClearSearch}
                        leadingIcon={
                          <HugeiconsIcon
                            icon={Search01Icon}
                            size={15}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                        }
                      />
                    </form>

                    <FilterPopover
                      title="Filter pengguna"
                      ariaLabel="Menu filter pengguna"
                      activeCount={activeFilterCount}
                      onReset={() => {
                        handleStatusFilterChange("all");
                        handleRoleFilterChange("all");
                      }}
                    >
                      <div className="mb-2">
                        <p className="mb-1.5 flex items-center gap-1.5 px-0.5 text-[10px] font-semibold tracking-[0.08em] text-base-content/50 uppercase">
                          <CheckmarkCircle02Icon size={12} aria-hidden="true" />
                          Status Akun
                        </p>
                        <div
                          role="radiogroup"
                          aria-label="Filter status akun pengguna"
                          className="grid grid-cols-2 gap-1"
                        >
                          {STATUS_FILTER_OPTIONS.map((opt) => {
                            const pendingBadgeCount =
                              summary?.pending_approval_users ?? 0;
                            return (
                              <FilterChoice
                                key={opt.value}
                                label={opt.label}
                                active={statusFilter === opt.value}
                                badge={
                                  opt.value === "pending_approval" &&
                                  pendingBadgeCount > 0 ? (
                                    <span className="badge badge-xs badge-warning font-mono">
                                      {pendingBadgeCount}
                                    </span>
                                  ) : undefined
                                }
                                onClick={() =>
                                  handleStatusFilterChange(opt.value)
                                }
                              />
                            );
                          })}
                        </div>
                      </div>

                      <div className="mb-2.5">
                        <p className="mb-1.5 flex items-center gap-1.5 px-0.5 text-[10px] font-semibold tracking-[0.08em] text-base-content/50 uppercase">
                          <Shield02Icon size={12} aria-hidden="true" />
                          Peran
                        </p>
                        <div
                          role="radiogroup"
                          aria-label="Filter peran pengguna"
                          className="grid grid-cols-2 gap-1"
                        >
                          {ROLE_FILTER_OPTIONS.map((opt) => (
                            <FilterChoice
                              key={opt.value}
                              label={opt.label}
                              active={roleFilter === opt.value}
                              onClick={() => handleRoleFilterChange(opt.value)}
                            />
                          ))}
                        </div>
                      </div>
                    </FilterPopover>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <DropdownSelect<number>
                      options={USER_PER_PAGE_OPTIONS}
                      value={perPage}
                      onChange={handlePerPageChange}
                      ariaLabel="Jumlah pengguna per halaman"
                      size="sm"
                      shape="rounded"
                    />
                  </div>
                </div>
              </search>
            }
            footer={
              meta ? (
                <PaginationBar
                  currentPage={meta.current_page}
                  lastPage={meta.last_page}
                  total={meta.total}
                  isLoading={isLoading}
                  itemLabel="pengguna"
                  onPageChange={(page) => setCurrentPage(page)}
                />
              ) : null
            }
          >
            {sortedUsers.map((item) => {
              const isCurrentUser = Boolean(item.is_current_user);
              const isOnline = Boolean(item.is_online) || isCurrentUser;
              const role = resolveUserRole(item);
              const isItemAdmin = role === "admin";
              const status = item.status ?? "active";
              const statusMeta = getUserStatusMeta(status);

              return (
                <tr
                  key={item.id}
                  className="border-b border-base-content/10 transition-colors duration-150 last:border-b-0 hover:bg-base-300/35"
                >
                  <th
                    scope="row"
                    className="pl-5 font-medium whitespace-nowrap"
                  >
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        name={item.name}
                        avatar={item.avatar}
                        isActive={isOnline && status === "active"}
                        highlightPrimary={isCurrentUser}
                        alt={`Avatar ${item.name}`}
                        activeLabel="Sedang aktif"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-base-content">
                            {item.name}
                          </span>
                          {isCurrentUser && (
                            <span className="badge badge-xs badge-primary badge-soft">
                              Anda
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[11px] font-normal text-base-content/60">
                          {item.email}
                        </p>
                      </div>
                    </div>
                  </th>

                  <td className="whitespace-nowrap text-xs">
                    <span
                      className={`badge badge-sm font-medium ${
                        isItemAdmin
                          ? "badge-primary badge-soft"
                          : "badge-secondary badge-soft"
                      }`}
                    >
                      {isItemAdmin ? "Admin" : "Penulis"}
                    </span>
                  </td>

                  <td className="whitespace-nowrap text-xs">
                    <span
                      className={`badge badge-sm gap-1.5 font-medium ${statusMeta.badgeClass}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                        aria-hidden="true"
                      />
                      <span>{statusMeta.label}</span>
                    </span>
                  </td>

                  <td className="whitespace-nowrap">
                    <DataTableDateTimeCell value={item.created_at} />
                  </td>

                  <td className="whitespace-nowrap">
                    <DataTableDateTimeCell
                      value={item.last_login_at}
                      fallback="Belum pernah"
                    />
                  </td>

                  <td className="pr-5 text-right">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        data-row-menu-trigger="true"
                        aria-haspopup="menu"
                        aria-expanded={rowMenuState?.user.id === item.id}
                        aria-label={`Menu aksi ${item.name}`}
                        onClick={(event) => {
                          if (rowMenuState?.user.id === item.id) {
                            setRowMenuState(null);
                            return;
                          }
                          const rect =
                            event.currentTarget.getBoundingClientRect();
                          const estimatedHeight = 144;
                          const openUpward =
                            window.innerHeight - rect.bottom <
                            estimatedHeight + 16;
                          setRowMenuState({
                            user: item,
                            top: openUpward
                              ? Math.max(12, rect.top - estimatedHeight - 6)
                              : rect.bottom + 6,
                            right: Math.max(12, window.innerWidth - rect.right),
                            openUp: openUpward,
                          });
                        }}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent transition-colors duration-150 ${
                          rowMenuState?.user.id === item.id
                            ? "border-base-content/15 bg-base-300/60 text-base-content"
                            : "text-base-content/65 hover:border-base-content/15 hover:bg-base-300/60 hover:text-base-content"
                        }`}
                      >
                        <HugeiconsIcon
                          icon={MoreVerticalIcon}
                          size={16}
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </DataTable>
        </motion.div>
      </motion.div>

      {/* Floating 3-Dot Row Action Menu */}
      <AnimatePresence>
        {rowMenuState && (
          <motion.div
            ref={rowMenuRef}
            role="menu"
            aria-label={`Opsi untuk ${rowMenuState.user.name}`}
            initial={{ opacity: 0, scale: 0.96, y: rowMenuState.openUp ? 4 : -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: rowMenuState.openUp ? 4 : -4 }}
            transition={FAST_TRANSITION}
            style={{
              top: `${rowMenuState.top}px`,
              right: `${rowMenuState.right}px`,
            }}
            className="fixed z-40 w-48 rounded-2xl border border-base-content/14 bg-base-200 p-1.5 shadow-[0_20px_44px_-16px_rgba(0,0,0,0.45)]"
          >
          {(() => {
            const target = rowMenuState.user;
            const targetStatus = target.status ?? "active";
            const targetIsSelf = Boolean(target.is_current_user);

            return (
              <div className="space-y-0.5">
                {targetStatus === "pending_approval" && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={mutatingStatusId === target.id}
                    onClick={() => {
                      setRowMenuState(null);
                      openStatusModal(target, "approve");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-success transition-colors duration-150 hover:bg-success/12"
                  >
                    <UserCheck01Icon size={14} aria-hidden="true" />
                    <span>Terima pendaftaran</span>
                  </button>
                )}

                {targetStatus === "inactive" && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={mutatingStatusId === target.id}
                    onClick={() => {
                      setRowMenuState(null);
                      openStatusModal(target, "reactivate");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-success transition-colors duration-150 hover:bg-success/12"
                  >
                    <UserCheck01Icon size={14} aria-hidden="true" />
                    <span>Aktifkan pengguna</span>
                  </button>
                )}

                {targetStatus === "invited" && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={resendingId === target.id}
                    onClick={() => {
                      setRowMenuState(null);
                      void handleResendInvitation(target);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-base-content/85 transition-colors duration-150 hover:bg-base-300/80 hover:text-base-content"
                  >
                    <MailSend01Icon size={14} aria-hidden="true" />
                    <span>Kirim ulang undangan</span>
                  </button>
                )}

                {(targetStatus === "active" || targetStatus === "inactive") && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRowMenuState(null);
                      openEditModal(target);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-base-content/85 transition-colors duration-150 hover:bg-base-300/80 hover:text-base-content"
                  >
                    <Edit02Icon size={14} aria-hidden="true" />
                    <span>Edit pengguna</span>
                  </button>
                )}

                {targetStatus === "active" && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={targetIsSelf || mutatingStatusId === target.id}
                    onClick={() => {
                      setRowMenuState(null);
                      openStatusModal(target, "deactivate");
                    }}
                    title={
                      targetIsSelf
                        ? "Tidak dapat menonaktifkan akun yang sedang digunakan"
                        : undefined
                    }
                    className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors duration-150 ${
                      targetIsSelf
                        ? "cursor-not-allowed text-base-content/35"
                        : "text-warning hover:bg-warning/12"
                    }`}
                  >
                    <UserRemove01Icon size={14} aria-hidden="true" />
                    <span>Nonaktifkan pengguna</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  disabled={targetIsSelf}
                  onClick={() => {
                    setRowMenuState(null);
                    openDeleteModal(target);
                  }}
                  title={
                    targetIsSelf
                      ? "Tidak dapat menghapus akun yang sedang digunakan"
                      : undefined
                  }
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors duration-150 ${
                    targetIsSelf
                      ? "cursor-not-allowed text-base-content/35"
                      : "text-error hover:bg-error/12"
                  }`}
                >
                  <Delete02Icon size={14} aria-hidden="true" />
                  <span>
                    {targetStatus === "pending_approval"
                      ? "Tolak & hapus"
                      : "Hapus pengguna"}
                  </span>
                </button>
              </div>
            );
          })()}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Tambah / Undang Pengguna */}
      <ModalShell
        dialogRef={inviteDialogRef}
        id="invite-user-modal"
        labelledBy={inviteTitleId}
        widthClassName="max-w-md"
      >
        <ModalHeader
          titleId={inviteTitleId}
          icon={<UserAdd01Icon size={18} aria-hidden="true" />}
          title="Tambah & undang pengguna"
          description="Masukkan data pengguna baru. Sistem akan mengirimkan undangan aktivasi melalui email."
          onClose={() => inviteDialogRef.current?.close()}
          closeLabel="Tutup modal tambah pengguna"
        />

        <form
          onSubmit={handleInviteSubmit}
          noValidate
          className="mt-5 space-y-4"
        >
          <ModalAvatarField
            displayName={inviteName.trim() || "Pengguna Baru"}
            avatar={inviteAvatar}
            error={inviteErrors.avatar}
            inputAriaLabel="Unggah foto avatar pengguna baru"
            onSelectFile={(e) => handleAvatarFileSelect("invite", e)}
            onClear={() => setInviteAvatar(null)}
          />

          <div>
            <label
              htmlFor="invite-user-name"
              className="mb-1.5 block text-xs font-medium text-base-content"
            >
              Nama lengkap
            </label>
            <input
              id="invite-user-name"
              type="text"
              value={inviteName}
              onChange={(e) => {
                setInviteName(e.target.value);
                if (inviteErrors.name) {
                  setInviteErrors((prev) => ({ ...prev, name: "" }));
                }
              }}
              placeholder="Raka Wijaya"
              className={`input input-bordered w-full rounded-xl bg-base-100 text-sm ${
                inviteErrors.name ? "input-error" : ""
              }`}
            />
            {inviteErrors.name && (
              <p className="mt-1 text-xs text-error">{inviteErrors.name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="invite-user-email"
              className="mb-1.5 block text-xs font-medium text-base-content"
            >
              Alamat email
            </label>
            <input
              id="invite-user-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => {
                setInviteEmail(e.target.value);
                if (inviteErrors.email) {
                  setInviteErrors((prev) => ({ ...prev, email: "" }));
                }
              }}
              placeholder="raka@hsrtech.id"
              className={`input input-bordered w-full rounded-xl bg-base-100 font-mono text-sm ${
                inviteErrors.email ? "input-error" : ""
              }`}
            />
            {inviteErrors.email && (
              <p className="mt-1 text-xs text-error">{inviteErrors.email}</p>
            )}
          </div>

          <div>
            <DropdownSelect<UserRole>
              id="invite-user-role"
              label="Peran akun"
              ariaLabel="Peran akun"
              options={ROLE_SELECT_OPTIONS}
              value={inviteRole}
              onChange={setInviteRole}
              size="md"
              surface="field"
              fullWidth
              invalid={Boolean(inviteErrors.role)}
            />
            {inviteErrors.role && (
              <p className="mt-1.5 text-xs text-error">{inviteErrors.role}</p>
            )}
          </div>

          <div className="rounded-xl border border-base-content/10 bg-base-100/80 p-3 text-xs leading-relaxed text-base-content/70">
            Pengguna baru berstatus{" "}
            <strong className="text-base-content">Menunggu Aktivasi</strong> dan
            tidak perlu diberi kata sandi sekarang — sistem akan mengirim
            tautan aktivasi ke email agar pengguna mengatur kata sandinya sendiri.
          </div>

          <ModalActions>
            <ModalButton onClick={() => inviteDialogRef.current?.close()}>
              Batal
            </ModalButton>
            <ModalButton
              type="submit"
              variant="primary"
              loading={isInviting}
              disabled={isInviting}
              icon={<MailSend01Icon size={14} aria-hidden="true" />}
            >
              {isInviting ? "Mengirim undangan..." : "Kirim undangan"}
            </ModalButton>
          </ModalActions>
        </form>
      </ModalShell>

      {/* Modal Edit Pengguna */}
      <ModalShell
        dialogRef={editDialogRef}
        id="edit-user-modal"
        labelledBy={editTitleId}
        widthClassName="max-w-md"
        preventClose={isSavingEdit}
      >
        <ModalHeader
          titleId={editTitleId}
          icon={<Edit02Icon size={18} aria-hidden="true" />}
          title="Ubah data pengguna"
          description="Perbarui nama, email, atau peran akun di meja redaksi."
          onClose={() => {
            if (!isSavingEdit) {
              editDialogRef.current?.close();
            }
          }}
          closeLabel="Tutup modal ubah pengguna"
        />

        <form
          key={editingUser?.id ?? "empty"}
          onSubmit={handleEditSubmit}
          noValidate
          className="mt-5 space-y-4"
        >
          <ModalAvatarField
            displayName={editName.trim() || editingUser?.name || "Pengguna"}
            avatar={editAvatar}
            error={editErrors.avatar}
            inputAriaLabel="Unggah foto avatar pengguna"
            onSelectFile={(e) => handleAvatarFileSelect("edit", e)}
            onClear={() => setEditAvatar(null)}
          />

          <div>
            <label
              htmlFor="edit-user-name"
              className="mb-1.5 block text-xs font-medium text-base-content"
            >
              Nama lengkap
            </label>
            <input
              id="edit-user-name"
              type="text"
              value={editName}
              onChange={(e) => {
                setEditName(e.target.value);
                if (editErrors.name) {
                  setEditErrors((prev) => ({ ...prev, name: "" }));
                }
              }}
              className={`input input-bordered w-full rounded-xl bg-base-100 text-sm ${
                editErrors.name ? "input-error" : ""
              }`}
            />
            {editErrors.name && (
              <p className="mt-1 text-xs text-error">{editErrors.name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-user-email"
              className="mb-1.5 block text-xs font-medium text-base-content"
            >
              Alamat email
            </label>
            <input
              id="edit-user-email"
              type="email"
              value={editEmail}
              onChange={(e) => {
                setEditEmail(e.target.value);
                if (editErrors.email) {
                  setEditErrors((prev) => ({ ...prev, email: "" }));
                }
              }}
              className={`input input-bordered w-full rounded-xl bg-base-100 font-mono text-sm ${
                editErrors.email ? "input-error" : ""
              }`}
            />
            {editErrors.email && (
              <p className="mt-1 text-xs text-error">{editErrors.email}</p>
            )}
          </div>

          <div>
            <DropdownSelect<UserRole>
              id="edit-user-role"
              label="Peran akun"
              ariaLabel="Peran akun"
              options={ROLE_SELECT_OPTIONS}
              value={editRole}
              disabled={Boolean(editingUser?.is_current_user)}
              onChange={setEditRole}
              size="md"
              surface="field"
              fullWidth
              invalid={Boolean(editErrors.role)}
            />
            {editingUser?.is_current_user && (
              <p className="mt-1.5 text-[11px] text-base-content/55">
                Peran akun yang sedang digunakan tidak dapat diubah.
              </p>
            )}
            {editErrors.role && (
              <p className="mt-1.5 text-xs text-error">{editErrors.role}</p>
            )}
          </div>

          <ModalActions>
            <ModalButton onClick={() => editDialogRef.current?.close()}>
              Batal
            </ModalButton>
            <ModalButton
              type="submit"
              variant="primary"
              loading={isSavingEdit}
              disabled={isSavingEdit}
            >
              {isSavingEdit ? "Menyimpan..." : "Simpan perubahan"}
            </ModalButton>
          </ModalActions>
        </form>
      </ModalShell>

      {/* Modal Konfirmasi Setujui / Aktifkan / Nonaktifkan */}
      <ModalShell
        dialogRef={statusDialogRef}
        id="user-status-modal"
        labelledBy={statusTitleId}
        tone={statusAction === "deactivate" ? "warning" : "success"}
        preventClose={
          Boolean(statusTarget) && mutatingStatusId === statusTarget?.id
        }
        onClose={() => setStatusTarget(null)}
      >
        <ModalHeader
          titleId={statusTitleId}
          tone={statusAction === "deactivate" ? "warning" : "success"}
          icon={
            statusAction === "deactivate" ? (
              <UserRemove01Icon size={18} aria-hidden="true" />
            ) : (
              <UserCheck01Icon size={18} aria-hidden="true" />
            )
          }
          title={
            statusAction === "approve"
              ? "Setujui pendaftaran pengguna?"
              : statusAction === "reactivate"
                ? "Aktifkan kembali pengguna?"
                : "Nonaktifkan pengguna?"
          }
          description={
            <>
              Akun{" "}
              <strong className="font-semibold text-base-content">
                {statusTarget?.name}
              </strong>{" "}
              (<span className="font-mono text-xs">{statusTarget?.email}</span>){" "}
              {statusAction === "approve" &&
                "akan disetujui dan diaktifkan. Email pemberitahuan akan dikirim ke alamat tersebut."}
              {statusAction === "reactivate" &&
                "akan diaktifkan kembali dan dapat masuk ke meja redaksi."}
              {statusAction === "deactivate" &&
                "akan dinonaktifkan dan tidak dapat lagi masuk ke meja redaksi. Artikel miliknya tetap tersimpan."}
            </>
          }
        />

        <ModalActions>
          <ModalButton
            disabled={
              Boolean(statusTarget) && mutatingStatusId === statusTarget?.id
            }
            onClick={() => statusDialogRef.current?.close()}
          >
            Batal
          </ModalButton>
          <ModalButton
            variant={statusAction === "deactivate" ? "danger" : "primary"}
            loading={
              Boolean(statusTarget) && mutatingStatusId === statusTarget?.id
            }
            disabled={
              Boolean(statusTarget) && mutatingStatusId === statusTarget?.id
            }
            onClick={() => void handleConfirmStatusAction()}
            icon={
              statusAction === "deactivate" ? (
                <UserRemove01Icon size={14} aria-hidden="true" />
              ) : (
                <UserCheck01Icon size={14} aria-hidden="true" />
              )
            }
          >
            {statusAction === "approve"
              ? "Ya, setujui"
              : statusAction === "reactivate"
                ? "Ya, aktifkan"
                : "Ya, nonaktifkan"}
          </ModalButton>
        </ModalActions>
      </ModalShell>

      {/* Modal Konfirmasi Hapus Pengguna / Guard Artikel */}
      {(() => {
        const blockingPostsCount = deletingUser?.posts_count ?? 0;
        const hasBlockingPosts = blockingPostsCount > 0;

        return (
          <ModalShell
            dialogRef={deleteDialogRef}
            id="delete-user-modal"
            labelledBy={deleteTitleId}
            tone={hasBlockingPosts ? "warning" : "danger"}
            preventClose={isDeleting}
          >
            <ModalHeader
              titleId={deleteTitleId}
              tone={hasBlockingPosts ? "warning" : "danger"}
              icon={
                hasBlockingPosts ? (
                  <HugeiconsIcon
                    icon={AlertCircleIcon}
                    size={18}
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                ) : (
                  <Delete02Icon size={18} aria-hidden="true" />
                )
              }
              title={
                hasBlockingPosts
                  ? "Tidak dapat menghapus pengguna"
                  : deletingUser?.status === "pending_approval"
                    ? "Tolak & hapus pendaftaran?"
                    : "Hapus akun pengguna?"
              }
              description={
                hasBlockingPosts ? (
                  <>
                    Akun{" "}
                    <strong className="font-semibold text-base-content">
                      {deletingUser?.name}
                    </strong>{" "}
                    (
                    <span className="font-mono text-xs">
                      {deletingUser?.email}
                    </span>
                    ) tidak dapat dihapus karena sudah memiliki{" "}
                    <strong className="font-semibold text-base-content">
                      {blockingPostsCount.toLocaleString("id-ID")} artikel
                    </strong>
                    . Hapus seluruh artikel miliknya terlebih dahulu sebelum
                    menghapus pengguna ini.
                  </>
                ) : (
                  <>
                    Akun{" "}
                    <strong className="font-semibold text-base-content">
                      {deletingUser?.name}
                    </strong>{" "}
                    (
                    <span className="font-mono text-xs">
                      {deletingUser?.email}
                    </span>
                    ) akan dihapus permanen dari sistem. Tindakan ini tidak
                    dapat dibatalkan.
                  </>
                )
              }
            />

            <ModalActions>
              {hasBlockingPosts ? (
                <>
                  <Link
                    href="/dashboard/posts"
                    onClick={() => deleteDialogRef.current?.close()}
                    className={`${GLASS_BTN_SECONDARY} btn-sm h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
                  >
                    <span>Lihat artikel</span>
                  </Link>
                  <ModalButton
                    variant="primary"
                    onClick={() => deleteDialogRef.current?.close()}
                  >
                    Mengerti
                  </ModalButton>
                </>
              ) : (
                <>
                  <ModalButton
                    disabled={isDeleting}
                    onClick={() => deleteDialogRef.current?.close()}
                  >
                    Batal
                  </ModalButton>
                  <ModalButton
                    variant="danger"
                    loading={isDeleting}
                    disabled={isDeleting}
                    onClick={() => void handleConfirmDelete()}
                    icon={<Delete02Icon size={14} aria-hidden="true" />}
                  >
                    {isDeleting ? "Menghapus..." : "Ya, hapus pengguna"}
                  </ModalButton>
                </>
              )}
            </ModalActions>
          </ModalShell>
        );
      })()}

      {avatarCropDraft && (
        <AvatarCropModal
          imageSrc={avatarCropDraft.url}
          fileName={avatarCropDraft.fileName}
          isSaving={isUploadingAvatar}
          onCancel={closeAvatarCropModal}
          onConfirm={handleConfirmAvatarCrop}
        />
      )}
    </MotionConfig>
  );
}

export default function DashboardUsersPage() {
  return (
    <AuthGuard>
      <DashboardUsersContent />
    </AuthGuard>
  );
}
