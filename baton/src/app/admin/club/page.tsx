import { requireAdmin } from "@/lib/viewer";
import { PageTitle, ClubLogo } from "@/components/AppShell";
import { ActionForm } from "@/components/ActionForm";
import { resetLogo, saveClub, uploadLogo } from "@/app/actions/admin";
import { contrast } from "@/lib/color";
import { ColorInput } from "@/components/ColorInput";

export default async function ClubSettings() {
  const v = await requireAdmin();
  const c = v.club;
  const accentOnWhite = contrast(c.brand_accent, "#FFFFFF");

  return (
    <>
      <PageTitle sub="Your logo and colours set the look of Baton for every family.">Club</PageTitle>

      <section className="card space-y-3">
        <h2 className="font-semibold">Logo</h2>
        <div className="flex items-center gap-4">
          <ClubLogo club={c} size={72} />
          <ActionForm action={uploadLogo} className="flex-1 space-y-2">
            <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" required className="block text-sm" />
            <button className="btn-secondary">Upload logo</button>
          </ActionForm>
        </div>
        <p className="text-xs text-muted">PNG, JPG or WebP, square, at least 512 × 512 px, under 2 MB. It is shown as a circle.</p>
        {c.logo_url && (
          <ActionForm action={resetLogo}>
            <button className="inline-flex min-h-11 items-center px-1 text-sm text-muted underline">Go back to the default logo</button>
          </ActionForm>
        )}
      </section>

      <ActionForm action={saveClub} className="card space-y-4">
        <h2 className="font-semibold">Details and colours</h2>
        <div>
          <label className="label" htmlFor="name">Club name</label>
          <input id="name" name="name" defaultValue={c.name} className="input" required maxLength={120} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="brand_primary">Main colour</label>
            <ColorInput name="brand_primary" defaultValue={c.brand_primary} />
            <p className="mt-1 text-xs text-muted">Top bar and main buttons</p>
          </div>
          <div>
            <label className="label" htmlFor="brand_accent">Accent colour</label>
            <ColorInput name="brand_accent" defaultValue={c.brand_accent} />
            <p className="mt-1 text-xs text-muted">Highlights and badges</p>
          </div>
        </div>
        {accentOnWhite < 3 && (
          <p className="text-xs text-muted">
            The accent is light, so Baton uses a darker shade of it for text on white. That&apos;s automatic.
          </p>
        )}
        <div>
          <label className="label" htmlFor="athlete_login_min_age">Minimum age for an athlete&apos;s own login</label>
          <input id="athlete_login_min_age" name="athlete_login_min_age" type="number" min={8} max={18}
            defaultValue={c.athlete_login_min_age} className="input w-28" required />
          <p className="mt-1 text-xs text-muted">Age reached this calendar year. Parents set up the login.</p>
        </div>
        <button className="btn-primary">Save</button>
      </ActionForm>
    </>
  );
}

