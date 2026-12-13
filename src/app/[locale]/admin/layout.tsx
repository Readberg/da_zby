import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminNav } from "@/features/admin/components/admin-nav";
import { ru } from "@/messages/ru";
import { requireStaff } from "@/server/services/current-user";

export const metadata: Metadata = { title: ru.admin.title, robots: { index: false } };

async function AdminGate({ children }: { children: ReactNode }) {
  const admin = await requireStaff("/admin");
  if (!admin) {
    return (
      <Container className="flex flex-col gap-3 py-10 sm:py-16">
        <h1 className="text-h3 sm:text-h2">{ru.admin.forbidden.title}</h1>
        <p className="max-w-prose text-muted">{ru.admin.forbidden.text}</p>
        <Link href="/" className="inline-flex min-h-11 w-fit items-center underline">
          {ru.admin.forbidden.home}
        </Link>
      </Container>
    );
  }

  return (
    <Container wide className="py-5 sm:py-6">
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <aside className="flex flex-col gap-2 lg:sticky lg:top-20">
          <Link
            href="/admin"
            className="w-fit px-3 text-xs font-semibold uppercase tracking-wider text-muted hover:text-ink"
          >
            {ru.admin.title}
          </Link>
          <Suspense fallback={<div className="h-9" aria-hidden="true" />}>
            <AdminNav role={admin.role} />
          </Suspense>
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </Container>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <Container wide className="py-5 sm:py-6">
          <Skeleton className="h-64 max-w-xl" />
        </Container>
      }
    >
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}
