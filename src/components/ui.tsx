import * as React from "react";

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/* -------------------------------------------------------------------------- */

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
};

const BUTTON_VARIANTS: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-cobalt text-white hover:brightness-110 active:brightness-95 disabled:bg-slate/40",
  secondary:
    "bg-surface text-ink border border-hairline hover:border-cobalt/50 active:bg-sunk",
  ghost: "text-slate hover:text-ink hover:bg-sunk",
  danger: "bg-clay text-white hover:brightness-110 active:brightness-95",
};

const BUTTON_SIZES: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-4 text-[15px]",
  lg: "h-13 px-5 text-base",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-[10px] font-medium",
        "transition-[filter,background-color,border-color] duration-150",
        "disabled:cursor-not-allowed disabled:opacity-60",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
    />
  );
}

/* -------------------------------------------------------------------------- */

export function Tile({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={cx(
        "rounded-2xl bg-surface shadow-tile",
        className,
      )}
    />
  );
}

/** Mono, uppercase, letterspaced — the label above a column on a receipt. */
export function Stamp({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return <span {...props} className={cx("stamp", className)} />;
}

/* -------------------------------------------------------------------------- */

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      {...props}
      className={cx(
        "h-11 w-full rounded-[10px] border border-hairline bg-surface px-3",
        "text-[15px] text-ink placeholder:text-slate/60",
        "focus:border-cobalt focus:outline-none",
        className,
      )}
    />
  );
});

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, ...props }, ref) {
  return (
    <select
      ref={ref}
      {...props}
      className={cx(
        "h-11 w-full appearance-none rounded-[10px] border border-hairline bg-surface",
        "px-3 pr-8 text-[15px] text-ink focus:border-cobalt focus:outline-none",
        className,
      )}
    />
  );
});

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <Stamp className="mb-1.5 block">{label}</Stamp>
      {children}
      {hint ? <p className="mt-1.5 text-[13px] text-slate">{hint}</p> : null}
    </label>
  );
}

/* -------------------------------------------------------------------------- */

/**
 * A name on the left, a figure on the right, joined by the dotted leader that
 * every till receipt uses. The leader is what makes a column of these read as
 * a ticket rather than a table.
 */
export function LeaderRow({
  label,
  value,
  sub,
  strong,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  sub?: React.ReactNode;
  strong?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("flex items-end", className)}>
      <div className="min-w-0">
        <div className={cx("truncate", strong && "font-medium")}>{label}</div>
        {sub ? <div className="text-[13px] text-slate">{sub}</div> : null}
      </div>
      <div className="leader" aria-hidden />
      <div className={cx("tnum shrink-0", strong && "font-medium")}>{value}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="display text-xl text-ink">{title}</p>
      {children ? (
        <p className="mx-auto mt-2 max-w-[34ch] text-[15px] leading-relaxed text-slate">
          {children}
        </p>
      ) : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Working"
      className={cx(
        "inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent",
        className,
      )}
    />
  );
}

/** Non-blocking inline error. Says what happened and what to do about it. */
export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-[10px] bg-clay/10 px-3 py-2 text-[14px] text-clay"
    >
      {children}
    </p>
  );
}

export function Avatar({
  emoji,
  name,
  size = 32,
}: {
  emoji: string;
  name: string;
  size?: number;
}) {
  return (
    <span
      title={name}
      style={{ width: size, height: size, fontSize: size * 0.5 }}
      className="inline-flex shrink-0 select-none items-center justify-center rounded-full bg-cobalt-tint"
    >
      <span aria-hidden>{emoji}</span>
      <span className="sr-only">{name}</span>
    </span>
  );
}
