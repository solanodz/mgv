import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Footer } from "../_landing/footer";
import { Nav } from "../_landing/nav";
import { Sidebar } from "./_parts/sidebar";

export const metadata: Metadata = {
  title: { default: "Docs", template: "%s · Cutside docs" },
};

/** The docs: their pages on the left, the one being read beside them. */
export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-clip">
      <Nav />
      <div className="mx-auto grid w-full max-w-[1400px] gap-x-12 gap-y-10 px-4 pt-24 pb-28 sm:px-8 lg:grid-cols-[216px_minmax(0,1fr)] lg:pt-32 xl:gap-x-16">
        <aside className="min-w-0">
          <Sidebar />
        </aside>
        {children}
      </div>
      <Footer />
    </div>
  );
}
