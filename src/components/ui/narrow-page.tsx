import type { ReactNode } from "react";
import { Container } from "@/components/ui/container";

/**
 * Centred single-task page (sign-in, choosing a nickname): a big heading, one line of context and
 * the form in a soft card. One screen, one main action.
 */
export function NarrowPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <Container className="flex flex-col items-center gap-3 py-10 text-center sm:py-16">
      <h1 className="text-h1 font-bold">{title}</h1>
      {intro && <p className="max-w-md text-sm text-muted">{intro}</p>}
      <div className="mt-3 flex w-full max-w-md flex-col items-center rounded-md border border-line bg-surface p-5 text-left sm:p-6">
        {children}
      </div>
    </Container>
  );
}
