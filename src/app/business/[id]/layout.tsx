import { CartProvider } from "@/app/components/CartProvider";
import type { ReactNode } from "react";

export default function BusinessMenuLayout({
  children,
}: { children: ReactNode }) {
  return <CartProvider>{children}</CartProvider>;
}
