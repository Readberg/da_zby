import type { Metadata } from "next";
import { ManagerShell } from "@/features/manager/components/manager-shell";
import { MatchSimulatorDemo } from "@/features/manager/components/match-simulator-demo";
import { getMessages, initLocale, messagesFor } from "@/i18n/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/manager/simulator">): Promise<Metadata> {
  const t = await messagesFor(params);
  return { title: t.manager.hub.simulator, description: t.manager.description };
}

/** Interactive 2D match simulator & test matches; open to everybody for testing. */
export default async function ManagerSimulatorPage(
  props: PageProps<"/[locale]/manager/simulator">,
) {
  await initLocale(props.params);
  const t = getMessages().manager;
  return (
    <ManagerShell title={t.hub.simulator}>
      <MatchSimulatorDemo matchPage={t.matchPage} lineupPage={t.lineupPage} />
    </ManagerShell>
  );
}
