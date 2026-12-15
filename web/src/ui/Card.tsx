import { forwardRef } from "react";

type Props = {
  children: React.ReactNode;
  className?: string;
};

export const Card = forwardRef<HTMLElement, Props>(function Card({ children, className }, ref) {
  return (
    <section ref={ref} className={["card", className].filter(Boolean).join(" ")}>
      {children}
    </section>
  );
});
