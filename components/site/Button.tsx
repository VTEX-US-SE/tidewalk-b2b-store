import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "light" | "dark" | "square" | "link";
export type ButtonSize = "sm" | "md" | "lg";

type Common = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  className?: string;
  children: ReactNode;
};

export type ButtonProps = Common &
  (
    | ({ href: string; prefetch?: boolean } & { type?: never; disabled?: never; onClick?: never })
    | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>)
  );

/** Pill button: red primary, outlined secondary. Renders a Link when `href` is set. */
export function Button(props: ButtonProps) {
  const { variant = "primary", size = "md", block, className, children } = props;
  const cls = cx("tw-btn", `tw-btn--${variant}`, size !== "md" && `tw-btn--${size}`, block && "tw-btn--block", className);
  if (props.href !== undefined) {
    return (
      <Link href={props.href} prefetch={props.prefetch} className={cls}>
        {children}
      </Link>
    );
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { variant: _v, size: _s, block: _b, className: _c, children: _ch, href: _h, type = "button", ...rest } = props;
  return (
    <button type={type} className={cls} {...rest}>
      {children}
    </button>
  );
}
