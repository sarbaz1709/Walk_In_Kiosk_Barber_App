import type { ComponentProps } from "react";

const base =
  "inline-flex items-center justify-center text-large touch-manipulation active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

// Sizes from spec section 4: full-width buttons 56 px tall, ghost 48 x 48 px.
const variants = {
  primary: "h-14 w-full rounded-tile bg-ink text-bg disabled:bg-line disabled:text-muted",
  secondary: "h-14 w-full rounded-tile border border-line bg-bg text-ink",
  ghost: "h-12 min-w-12 gap-2 rounded-tile px-2 text-ink",
  danger: "h-14 w-full rounded-tile border border-line bg-bg text-danger",
};

export type ButtonVariant = keyof typeof variants;

// For links that look like buttons (e.g. "Add to calendar").
export function buttonClass(variant: ButtonVariant = "primary") {
  return `${base} ${variants[variant]}`;
}

type ButtonProps = ComponentProps<"button"> & { variant?: ButtonVariant };

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  return <button type="button" className={`${buttonClass(variant)} ${className}`} {...props} />;
}
