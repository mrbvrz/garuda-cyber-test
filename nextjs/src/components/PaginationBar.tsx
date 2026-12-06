"use client";

interface PaginationBarProps {
  currentPage: number;
  lastPage: number;
  total: number;
  isLoading?: boolean;
  itemLabel?: string;
  showSummary?: boolean;
  align?: "between" | "center";
  onPageChange: (page: number) => void;
}

type PageToken = number | "ellipsis-left" | "ellipsis-right";

function buildPageTokens(currentPage: number, lastPage: number): PageToken[] {
  if (lastPage <= 7) {
    return Array.from({ length: lastPage }, (_, idx) => idx + 1);
  }

  const tokens: PageToken[] = [1];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(lastPage - 1, currentPage + 1);

  if (windowStart > 2) {
    tokens.push("ellipsis-left");
  }

  for (let page = windowStart; page <= windowEnd; page += 1) {
    tokens.push(page);
  }

  if (windowEnd < lastPage - 1) {
    tokens.push("ellipsis-right");
  }

  tokens.push(lastPage);
  return tokens;
}

export default function PaginationBar({
  currentPage,
  lastPage,
  total,
  isLoading = false,
  itemLabel = "artikel",
  showSummary = true,
  align = "between",
  onPageChange,
}: PaginationBarProps) {
  const safeLastPage = Math.max(1, lastPage);
  const safeCurrentPage = Math.min(Math.max(1, currentPage), safeLastPage);
  const pageTokens = buildPageTokens(safeCurrentPage, safeLastPage);

  return (
    <div
      className={`flex flex-col items-center gap-4 sm:flex-row ${
        align === "center" || !showSummary ? "justify-center" : "justify-between"
      }`}
    >
      {showSummary && (
        <p className="font-mono text-xs text-base-content/65 tabular-nums">
          Halaman{" "}
          <span className="font-medium text-base-content">
            {safeCurrentPage}
          </span>{" "}
          dari{" "}
          <span className="font-medium text-base-content">{safeLastPage}</span> (
          {total} {itemLabel})
        </p>
      )}

      <div
        className="join"
        role="navigation"
        aria-label={`Navigasi halaman ${itemLabel}`}
      >
        <button
          type="button"
          disabled={safeCurrentPage <= 1 || isLoading}
          onClick={() => onPageChange(safeCurrentPage - 1)}
          className="join-item btn btn-sm border-base-content/15 bg-base-200 text-xs font-medium text-base-content hover:bg-base-300 disabled:opacity-45"
        >
          Prev
        </button>

        {pageTokens.map((token) =>
          typeof token === "number" ? (
            <button
              key={token}
              type="button"
              disabled={isLoading}
              onClick={() => onPageChange(token)}
              aria-current={token === safeCurrentPage ? "page" : undefined}
              className={`join-item btn btn-sm font-mono text-xs font-medium tabular-nums ${
                token === safeCurrentPage
                  ? "btn-primary"
                  : "border-base-content/15 bg-base-200 text-base-content/80 hover:bg-base-300 hover:text-base-content"
              }`}
            >
              {token}
            </button>
          ) : (
            <button
              key={token}
              type="button"
              disabled
              aria-hidden="true"
              className="join-item btn btn-sm btn-disabled border-base-content/15 bg-base-200 font-mono text-xs text-base-content/50"
            >
              ...
            </button>
          ),
        )}

        <button
          type="button"
          disabled={safeCurrentPage >= safeLastPage || isLoading}
          onClick={() => onPageChange(safeCurrentPage + 1)}
          className="join-item btn btn-sm border-base-content/15 bg-base-200 text-xs font-medium text-base-content hover:bg-base-300 disabled:opacity-45"
        >
          Next
        </button>
      </div>
    </div>
  );
}
