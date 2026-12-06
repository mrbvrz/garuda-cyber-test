type BrandLogoSize = "sm" | "md" | "lg";

interface BrandLogoProps {
  size?: BrandLogoSize;
  className?: string;
}

const SIZE_STYLES: Record<BrandLogoSize, string> = {
  sm: "text-[25px]",
  md: "text-[33px]",
  lg: "text-[40px]",
};

/** Logo typographic minimalis HSRTECH hanya teks menggunakan Bebas Neue tanpa garis atau stroke tambahan. */
export default function BrandLogo({
  size = "sm",
  className = "",
}: BrandLogoProps) {
  const wordmarkSize = SIZE_STYLES[size];

  return (
    <span className={`inline-flex items-center select-none ${className}`}>
      <span className="sr-only">HSRTECH</span>
      <span
        aria-hidden="true"
        className={`inline-flex items-baseline font-headline font-normal leading-none tracking-[0.05em] ${wordmarkSize}`}
      >
        <span className="text-base-content">HSR</span>
        <span className="text-primary">TECH</span>
      </span>
    </span>
  );
}
