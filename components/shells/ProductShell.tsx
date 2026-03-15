"use client";

import type { ReactNode } from "react";
import ProductNav from "@/components/layout/ProductNav";

type ProductShellProps = {
  children: ReactNode;
  containerClassName?: string;
};

export default function ProductShell({
  children,
  containerClassName = "",
}: ProductShellProps) {
  return (
    <main className="oa-shell oa-shell-product px-4 py-8 sm:px-6 lg:px-8">
      <div aria-hidden="true" className="oa-shell-blur" />
      <div className={`oa-container-product relative z-10 ${containerClassName}`}>
        <ProductNav />
        {children}
      </div>
    </main>
  );
}
