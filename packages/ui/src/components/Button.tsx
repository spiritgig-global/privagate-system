import type { ButtonHTMLAttributes, PropsWithChildren } from "react";

type ButtonProps = PropsWithChildren<
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "primary" | "secondary";
  }
>;

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonProps) {
  const variantClasses =
    variant === "primary"
      ? "bg-security text-white hover:bg-accent"
      : "border border-midnight/15 bg-white text-midnight hover:bg-surface";

  return (
    <button
      className={`inline-flex min-h-10 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition ${variantClasses} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
