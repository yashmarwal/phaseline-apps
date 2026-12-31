import Icon from "./Icon";
import LogoutForm from "./LogoutForm";
import LegalLinks from "./LegalLinks";
import InstallButton from "./InstallButton";
import { initials } from "@/lib/format";

/** Who is logged in, the log out button, and the legal links. Used at the bottom of the phone menu and the desktop sidebar. */
/** `stacked`: the log out button goes under the name (for the narrow desktop sidebar). */
export default function AccountPanel({ name, role, stacked = false, installable = false }: { name: string; role: string; stacked?: boolean; installable?: boolean }) {
  return (
    <div className="space-y-3">
      <div className={`rounded-xl border border-line bg-canvas p-3 ${stacked ? "space-y-3" : "flex items-center gap-3"}`}>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-card text-sm font-semibold text-accent-text ring-1 ring-line">{initials(name)}</span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-medium">{name}</p>
            <p className="mt-0.5 text-xs text-mute">{role === "owner" ? "Owner" : "Front desk"}</p>
          </div>
        </div>
        <LogoutForm><button className={`btn btn-sm ${stacked ? "w-full" : ""}`}><Icon name="logout" size={16} />Log out</button></LogoutForm>
      </div>
      {installable && <InstallButton className="btn btn-sm w-full" />}
      <LegalLinks grid className="px-1" />
    </div>
  );
}
