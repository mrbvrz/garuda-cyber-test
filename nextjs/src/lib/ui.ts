const BTN_TRANSITION =
  "transition-[background-color,border-color,color,box-shadow,transform,filter] duration-150";

export const GLASS_BTN_PRIMARY =
  `btn btn-primary rounded-xl border border-white/20 bg-primary bg-linear-to-b from-white/12 to-black/10 text-primary-content shadow-[inset_0_1px_0_rgba(255,255,255,0.32),inset_0_-1.5px_0_rgba(0,0,0,0.22),0_1px_2px_rgba(0,0,0,0.14)] backdrop-blur-sm ${BTN_TRANSITION} hover:brightness-105 active:translate-y-px`;

export const GLASS_BTN_SECONDARY =
  `btn btn-ghost rounded-xl border border-base-content/14 bg-base-200 bg-linear-to-b from-white/12 to-black/4 text-base-content shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.05)] backdrop-blur-sm ${BTN_TRANSITION} hover:border-base-content/25 hover:bg-base-300/70 active:translate-y-px`;

export const GLASS_BTN_DARK =
  `btn rounded-xl border border-white/14 bg-[#1E1B19] bg-linear-to-b from-white/10 to-black/20 text-[#E0D8D0] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.35),0_1px_3px_rgba(0,0,0,0.3)] backdrop-blur-sm ${BTN_TRANSITION} hover:border-white/24 hover:bg-[#26221F] active:translate-y-px`;

export const GLASS_BTN_DANGER =
  `btn btn-error rounded-xl border border-white/20 bg-error bg-linear-to-b from-white/12 to-black/12 text-error-content shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1.5px_0_rgba(0,0,0,0.22),0_1px_2px_rgba(0,0,0,0.14)] backdrop-blur-sm ${BTN_TRANSITION} hover:brightness-105 active:translate-y-px`;

export const TABLE_BTN_SECONDARY =
  `btn btn-ghost h-8 min-h-8 rounded-lg border border-base-content/14 bg-base-200 bg-linear-to-b from-white/10 to-black/4 px-2.5 text-xs font-medium text-base-content shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_1px_2px_rgba(0,0,0,0.04)] ${BTN_TRANSITION} hover:border-base-content/25 hover:bg-base-300/80 active:translate-y-px disabled:cursor-not-allowed disabled:border-base-content/10 disabled:bg-transparent disabled:text-base-content/30 disabled:shadow-none`;

export const TABLE_BTN_DANGER =
  `btn btn-ghost h-8 min-h-8 rounded-lg border border-error/25 bg-error/10 px-2.5 text-xs font-medium text-error shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] ${BTN_TRANSITION} hover:border-error/40 hover:bg-error hover:text-error-content active:translate-y-px disabled:cursor-not-allowed disabled:border-base-content/10 disabled:bg-transparent disabled:text-base-content/30 disabled:shadow-none`;

export const ROUNDED_INPUT =
  "input input-bordered h-11 min-h-11 w-full max-w-none rounded-xl border border-base-content/15 bg-base-200 px-3.5 text-sm text-base-content placeholder:text-base-content/45 shadow-none transition-[border-color,box-shadow,background-color] duration-150 focus:border-primary focus:outline-none";

export const ROUNDED_TEXTAREA =
  "textarea textarea-bordered w-full max-w-none rounded-xl border border-base-content/15 bg-base-200 px-3.5 py-3 text-sm text-base-content placeholder:text-base-content/45 shadow-none transition-[border-color,box-shadow,background-color] duration-150 focus:border-primary focus:outline-none";
