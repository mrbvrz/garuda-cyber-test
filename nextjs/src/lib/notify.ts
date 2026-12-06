import { toast } from "sonner";
import { ApiError, resolveApiMessage } from "./api";
import type { ApiMessagePayload } from "./types";

const DEFAULT_SUCCESS_FALLBACK: ApiMessagePayload = {
  header: "Berhasil",
  body: "Permintaan Anda telah diproses.",
};

const DEFAULT_ERROR_FALLBACK: ApiMessagePayload = {
  header: "Terjadi Gangguan",
  body: "Terjadi gangguan tak terduga. Silakan coba beberapa saat lagi.",
};

/**
 * Display a Sonner success toast using the API response's structured `{ header, body }`.
 */
export function notifyApiSuccess(
  payload: unknown,
  fallback: ApiMessagePayload = DEFAULT_SUCCESS_FALLBACK,
): void {
  const { header, body } = resolveApiMessage(payload, fallback);
  toast.success(header, { description: body });
}

/**
 * Display a Sonner error toast for actual API failures, skipping 422 field-validation errors.
 */
export function notifyApiError(
  error: unknown,
  fallback: ApiMessagePayload = DEFAULT_ERROR_FALLBACK,
): void {
  if (error instanceof ApiError) {
    if (error.status === 422) {
      return;
    }

    const { header, body } = resolveApiMessage(error, fallback);
    toast.error(header, { description: body });
    return;
  }

  if (error instanceof Error) {
    toast.error(fallback.header, { description: fallback.body });
    return;
  }

  const { header, body } = resolveApiMessage(error, fallback);
  toast.error(header, { description: body });
}
