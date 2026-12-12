import { startViewAs } from "@/app/actions/view-as";

/** "View as" for admins: see the app exactly as this family or athlete does. */
export function ViewAsButton({ target, label }: { target: `family:${string}` | `athlete:${string}`; label?: string }) {
  return (
    <form action={startViewAs}>
      <input type="hidden" name="target" value={target} />
      <button className="btn-secondary min-h-11 px-3 text-xs">{label ?? "View as"}</button>
    </form>
  );
}
