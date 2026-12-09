import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { HeaderBack, PageHeader } from "../../components/PageHeader";
export const CULTURE_BASE = "/profile/culture";
export const bodyText = "text-[15px] leading-relaxed text-muted";
export const field = "w-full rounded-md border border-hairline bg-bg p-3 text-[16px] text-ink placeholder:text-muted";
export const secondary = "glass-btn inline-flex min-h-11 items-center justify-center rounded-pill px-4 text-sm font-medium";
export const primary = "btn-primary min-h-12 w-full rounded-pill px-4 text-[15px] font-semibold disabled:opacity-40";
export const sectionTitle = "text-lg font-semibold tracking-tight";
const tabs = [{path:"etiquette",label:"Etiquette"},{path:"reflection",label:"Reflection"},{path:"together",label:"Together"}];
export function CultureFrame({title, subtitle, children}: {title:string;subtitle:string;children:ReactNode}) {
  return <div data-culture={title} className="space-y-6 md:[&_.page-header-back]:hidden">
    <PageHeader title={title} subtitle={subtitle} back={<HeaderBack to="/profile" label="Profile"/>}/>
    <nav aria-label="Gym culture" className="md:hidden flex gap-1 rounded-pill border border-hairline bg-surface p-1">
      {tabs.map(tab => <NavLink key={tab.path} end to={`${CULTURE_BASE}/${tab.path}`} className={({isActive})=>`flex min-h-11 flex-1 items-center justify-center rounded-pill px-2 text-[13px] font-medium ${isActive ? "bg-wash-strong text-ink" : "text-muted hover:text-ink"}`}>{tab.label}</NavLink>)}
    </nav>
    {children}
  </div>;
}
