"use client";

import {
  Cancel01Icon,
  ViewIcon,
  ViewOffSlashIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  useId,
  useState,
} from "react";
import FieldErrorMessage from "@/components/FieldErrorMessage";

export type InputFieldSize = "sm" | "md" | "lg";
export type InputFieldShape = "rounded" | "pill";
export type InputFieldSurface = "base-100" | "base-200";

export interface InputFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: ReactNode;
  labelRight?: ReactNode;
  requiredMark?: boolean;
  hint?: ReactNode;
  hintRight?: ReactNode;
  hintId?: string;
  error?: string;
  errorId?: string;
  leadingIcon?: ReactNode;
  trailingSlot?: ReactNode;
  clearable?: boolean;
  clearLabel?: string;
  onClear?: () => void;
  size?: InputFieldSize;
  shape?: InputFieldShape;
  surface?: InputFieldSurface;
  containerClassName?: string;
  wrapperClassName?: string;
  inputClassName?: string;
}

const SIZE_CLASSES: Record<InputFieldSize, string> = {
  sm: "h-9 min-h-9 px-3 text-xs",
  md: "h-10 min-h-10 px-3.5 text-xs",
  lg: "h-11 min-h-11 px-3.5 text-sm",
};

const SURFACE_CLASSES: Record<InputFieldSurface, string> = {
  "base-100": "bg-base-100",
  "base-200": "bg-base-200",
};

const InputField = forwardRef<HTMLInputElement, InputFieldProps>(
  function InputField(
    {
      id,
      type = "text",
      label,
      labelRight,
      requiredMark = false,
      hint,
      hintRight,
      hintId,
      error,
      errorId,
      leadingIcon,
      trailingSlot,
      clearable = false,
      clearLabel = "Hapus isian",
      onClear,
      size = "lg",
      shape = "rounded",
      surface = "base-200",
      containerClassName = "",
      wrapperClassName = "",
      inputClassName = "",
      className = "",
      value,
      disabled = false,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...rest
    },
    ref,
  ) {
    const generatedId = useId();
    const [showPassword, setShowPassword] = useState(false);

    const inputId = id ?? `input-${generatedId}`;
    const resolvedHintId = hintId ?? `${inputId}-hint`;
    const resolvedErrorId = errorId ?? `${inputId}-error`;
    const isPassword = type === "password";
    const resolvedType = isPassword ? (showPassword ? "text" : "password") : type;
    const hasValue = typeof value === "string" ? value.length > 0 : Boolean(value);
    const hasError = Boolean(error && error.trim().length > 0);

    const mergedDescribedBy =
      [
        ariaDescribedBy,
        hint ? resolvedHintId : null,
        hasError ? resolvedErrorId : null,
      ]
        .filter(Boolean)
        .join(" ") || undefined;

    const shapeClass = shape === "pill" ? "rounded-full" : "rounded-xl";
    const stateClass = hasError
      ? "border-error focus-within:border-error"
      : "border-base-content/15 focus-within:border-primary";

    return (
      <div className={`flex flex-col gap-1.5 ${containerClassName}`.trim()}>
        {(label || labelRight) && (
          <div className="flex items-center justify-between gap-2">
            {label ? (
              <label
                htmlFor={inputId}
                className="text-xs font-medium text-base-content/80"
              >
                {label}
                {requiredMark && (
                  <span aria-hidden="true" className="text-error">
                    {" "}
                    *
                  </span>
                )}
              </label>
            ) : (
              <span />
            )}
            {labelRight}
          </div>
        )}

        {(hint || hintRight) && (
          <div className="flex items-center justify-between gap-2 text-xs text-base-content/60">
            {hint ? <span id={resolvedHintId}>{hint}</span> : <span />}
            {hintRight}
          </div>
        )}

        <div
          className={[
            "flex w-full items-center gap-2 border transition-[border-color,box-shadow,background-color] duration-150",
            SIZE_CLASSES[size],
            shapeClass,
            SURFACE_CLASSES[surface],
            stateClass,
            disabled ? "cursor-not-allowed opacity-60" : "",
            wrapperClassName,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {leadingIcon && (
            <span className="flex shrink-0 items-center text-base-content/50">
              {leadingIcon}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            type={resolvedType}
            value={value}
            disabled={disabled}
            aria-invalid={ariaInvalid ?? (hasError ? "true" : "false")}
            aria-describedby={mergedDescribedBy}
            className={`min-w-0 flex-1 bg-transparent text-base-content placeholder:text-base-content/45 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none ${inputClassName} ${className}`.trim()}
            {...rest}
          />

          {clearable && hasValue && onClear && !disabled && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onClear}
              aria-label={clearLabel}
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-base-content/55 transition-colors duration-150 hover:bg-base-300 hover:text-base-content"
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={14}
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </button>
          )}

          {trailingSlot}

          {isPassword && (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
              }
              aria-pressed={showPassword}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-base-content/55 transition-colors duration-150 hover:bg-base-300/70 hover:text-base-content focus-visible:outline-2 focus-visible:outline-primary"
            >
              <HugeiconsIcon
                icon={showPassword ? ViewOffSlashIcon : ViewIcon}
                size={16}
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        <FieldErrorMessage id={resolvedErrorId} error={error} />
      </div>
    );
  },
);

InputField.displayName = "InputField";

export default InputField;
