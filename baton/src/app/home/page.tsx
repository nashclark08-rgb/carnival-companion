import { requireMemberView, athletesInView } from "@/lib/data";
import { AppShell, PageTitle } from "@/components/AppShell";
import { AthleteCard } from "@/components/AthleteCard";
import { InstallPrompt } from "@/components/InstallPrompt";

export default async function Home() {
  const v = await requireMemberView();
  const athletes = await athletesInView(v);
  const title = v.view.kind === "parent" ? v.view.familyName : v.view.kind === "athlete" ? v.view.athleteName : "";

  return (
    <AppShell viewer={v}>
      <PageTitle sub={v.view.kind === "athlete" ? "Athlete view" : "Your athletes"}>{title}</PageTitle>

      {!(v.view.kind !== "none" && v.view.masquerade) && <InstallPrompt />}

      <section className="card border-accent bg-accent-soft">
        <h2 className="font-semibold">Meets</h2>
        <p className="mt-1 text-sm text-muted">
          No meets yet. When the team manager shares a meet link or code, it will appear here with
          {v.view.kind === "athlete" ? " your" : " your children's"} events and reminders.
        </p>
      </section>

      <section className="space-y-3">
        {athletes.map((a) => <AthleteCard key={a.id} a={a} />)}
        {athletes.length === 0 && <p className="text-sm text-muted">No athletes yet.</p>}
      </section>
    </AppShell>
  );
}
