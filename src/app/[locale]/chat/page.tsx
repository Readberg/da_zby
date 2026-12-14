import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";
import { ChatView } from "@/features/chat/components/chat-view";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/server/services/current-user";
import { listChat } from "@/server/services/chat";
import { getMessages, initLocale, messagesFor } from "@/i18n/server";

export async function generateMetadata({ params }: PageProps<"/[locale]/chat">): Promise<Metadata> {
  const t = await messagesFor(params);
  return { title: t.chat.title, description: t.chat.description, robots: { index: false } };
}

/** The common chat: a signed-in page, messages of the last 3 days, live through Realtime. */
async function ChatContent() {
  const user = await requireProfile("/chat");
  const supabase = await createClient();
  const [initial, profile] = await Promise.all([
    listChat(supabase, user.id),
    supabase.from("profiles").select("utc_offset_minutes").eq("id", user.id).maybeSingle(),
  ]);
  return (
    <ChatView
      initial={initial}
      currentUserId={user.id}
      isAdmin={user.role === "admin"}
      utcOffsetMinutes={profile.data?.utc_offset_minutes ?? 180}
    />
  );
}

export default async function ChatPage(props: PageProps<"/[locale]/chat">) {
  await initLocale(props.params);
  const t = getMessages();
  return (
    <Container
      size="chat"
      className="flex h-[calc(100dvh-7.5rem)] min-h-96 flex-col gap-2.5 py-3 lg:h-[calc(100dvh-4rem)] lg:py-4"
    >
      <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2.5">
        <h1 className="text-h2 font-bold text-ink">{t.chat.title}</h1>
        <p className="text-xs text-muted">{t.chat.lead}</p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <Suspense fallback={<Skeleton className="h-full min-h-72 flex-1" />}>
          <ChatContent />
        </Suspense>
      </div>
    </Container>
  );
}
