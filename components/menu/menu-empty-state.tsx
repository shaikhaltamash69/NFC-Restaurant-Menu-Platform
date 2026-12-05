import * as React from "react";

interface MenuEmptyStateProps {
  onClearFilters: () => void;
}

export function MenuEmptyState({ onClearFilters }: MenuEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      {/* Illustration */}
      <svg
        className="w-32 h-32 mb-6 text-text-muted opacity-40"
        viewBox="0 0 128 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="64" cy="64" r="48" stroke="currentColor" strokeWidth="2" />
        <path
          d="M44 54h8m16 0h16m-32 20h40"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="52" cy="54" r="2" fill="currentColor" />
        <circle cx="76" cy="54" r="2" fill="currentColor" />
      </svg>

      {/* Message */}
      <h3 className="text-lg font-semibold text-text mb-2">
        No items found
      </h3>
      <p className="text-sm text-text-muted mb-6 max-w-xs">
        Try adjusting your filters or search query to find what you're looking for
      </p>

      {/* Clear button */}
      <button
        type="button"
        onClick={onClearFilters}
        className="px-6 py-2.5 rounded-xl bg-brand text-white font-medium hover:bg-brand/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 active:scale-95"
      >
        Clear filters
      </button>
    </div>
  );
}
