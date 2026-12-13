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
    <Container className="flex flex-col gap-3 py-5 sm:py-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
        <h1 className="text-h1 font-bold text-ink">{t.chat.title}</h1>
        <p className="text-xs text-muted">{t.chat.lead}</p>
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ChatContent />
      </Suspense>
    </Container>
  );
}
