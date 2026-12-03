import type { ReactNode } from "react";
import { PwaRegister } from "@/components/pwa-register";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col">
      <PwaRegister />
      {children}
    </div>
  );
}
