import type { HTMLAttributes, PropsWithChildren } from "react";

export function Card({
  children,
  className = "",
  ...props
}: PropsWithChildren<HTMLAttributes<HTMLDivElement>>) {
  return (
    <div
      className={`rounded-xl border border-midnight/10 bg-white p-6 shadow-[0_12px_35px_rgba(16,34,53,0.06)] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
