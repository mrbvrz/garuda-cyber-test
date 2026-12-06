"use client";

import {
  Globe02Icon,
  InstagramIcon,
  Mail01Icon,
  ThreadsIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";

const SOCIAL_LINKS = [
  {
    href: "https://mrbvrz.web.id/",
    label: "Situs web mrbvrz",
    icon: Globe02Icon,
    external: true,
  },
  {
    href: "mailto:hasan.suryaman@gmail.com",
    label: "Email ke hasan.suryaman@gmail.com",
    icon: Mail01Icon,
    external: false,
  },
  {
    href: "https://www.threads.com/@mrbvrz",
    label: "Threads @mrbvrz",
    icon: ThreadsIcon,
    external: true,
  },
  {
    href: "https://www.instagram.com/mrbvrz/",
    label: "Instagram @mrbvrz",
    icon: InstagramIcon,
    external: true,
  },
] as const;

export default function PublicFooter() {
  return (
    <footer className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-8 md:px-7">
      <div className="flex flex-col items-center justify-between gap-4 pt-6 sm:flex-row">
        <Link href="/" className="inline-flex items-center">
          <BrandLogo size="sm" />
        </Link>

        <nav
          aria-label="Tautan media sosial"
          className="flex items-center gap-3"
        >
          {SOCIAL_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noopener noreferrer" : undefined}
              aria-label={item.label}
              title={item.label}
              className="inline-flex p-1.5 text-base-content/65 transition-colors duration-150 hover:text-primary"
            >
              <HugeiconsIcon
                icon={item.icon}
                size={18}
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
