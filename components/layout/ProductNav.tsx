"use client";

import ProductNavClient from "@/components/layout/ProductNavClient";

type ProductNavProps = {
  mode?: "default" | "activation";
};

export default function ProductNav({ mode = "default" }: ProductNavProps) {
  return <ProductNavClient mode={mode} account={null} />;
}
