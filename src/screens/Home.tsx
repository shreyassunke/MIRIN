import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";

const training = [
  { to: "/today", title: "Today", description: "Log sets, track weights and reps, and follow your workout rotation.", icon: "M4 7v10 M7 4v16 M17 4v16 M20 7v10 M7 12h10 M2 10v4 M22 10v4" },
  { to: "/history", title: "History", description: "Review past sessions, consistency, and personal records.", icon: "M12 22a10 10 0 1 0 0-20a10 10 0 0 0 0 20 M12 6v6l4 2" },
  { to: "/log", title: "Daily log", description: "Track body weight, calories, protein, and changes over time.", icon: "M5 3h14v18H5z M9 7h6 M9 11h6 M9 15h4" },
  { to: "/split", title: "Workout split", description: "Organize exercises and customize the order of your training days.", icon: "M3 4h18v5H3z M3 15h18v5H3z" },
  { to: "/profile", title: "Profile & progress", description: "Explore volume trends and muscle-specific progress, and manage your account.", icon: "M12 22a10 10 0 1 0 0-20a10 10 0 0 0 0 20 M12 12a3 3 0 1 0 0-6a3 3 0 0 0 0 6 M5 19a7 7 0 0 1 14 0" },
];
const culture = [
  { to: "/profile/culture/etiquette", title: "Gym etiquette", description: "Share equipment, respect boundaries, and create a welcoming gym for everyone.", color: "var(--home-teal)", icon: "M12 5v15 M12 5C9 3 5 3 3 4v15c3-1 6-1 9 1 M12 5c3-2 7-2 9-1v15c-3-1-6-1-9 1" },
  { to: "/profile/culture/reflection", title: "Personal reflection", description: "Check in with yourself after training, explore your motivations, and keep a private journal.", color: "var(--home-purple)", icon: "M4 4h12v16H4z M7 8h6 M7 12h6 M7 16h4 M18 13l4-4" },
  { to: "/profile/culture/together", title: "Training together", description: "Start meaningful conversations and create shared agreements with your workout partner.", color: "var(--home-blue)", icon: "M10 7a3 3 0 1 0-6 0a3 3 0 0 0 6 0 M2 21v-3a5 5 0 0 1 10 0v3 M16 4a3 3 0 1 1 0 6 M16 13a5 5 0 0 1 6 5v3" },
];

type Feature = {to:string;title:string;description:string;icon:string;color?:string};
function FeatureLink({item}:{item:Feature}) {
  return <Link to={item.to} className="mirin-home-feature flex items-start gap-3 rounded-xl border border-hairline bg-surface p-4 transition-colors hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{color:item.color ?? "var(--color-ink)"}}>
    <svg viewBox="0 0 24 24" className="mt-0.5 h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.icon}/></svg>
    <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold tracking-tight">{item.title}</span><span className="mt-1 block text-[13px] leading-relaxed text-muted">{item.description}</span></span>
    <svg viewBox="0 0 16 16" className="mt-1 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>
  </Link>;
}
export function Home() {
  const { user } = useAuth();
  const name = typeof user?.user_metadata?.full_name === "string" ? user.user_metadata.full_name.trim().split(/\s+/)[0] : "";
  return <div className="mirin-home space-y-7">
    <header className="space-y-3 border-b border-hairline pb-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted">Your fitness journey</p>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{name ? `Welcome, ${name}.` : "Welcome to MIRIN."}</h1>
      <p className="text-[15px] leading-relaxed text-muted">Build strength, track your progress, and make the gym a better place for yourself and others.</p>
      <p className="text-[15px] font-medium" style={{color:"var(--home-teal)"}}>Stronger as individuals. Better together.</p>
      <Link to="/today" className="btn-primary inline-flex min-h-12 items-center justify-center rounded-pill px-6 text-[15px] font-semibold">Go to today's workout <span className="ml-2" aria-hidden="true">→</span></Link>
    </header>
    <section aria-labelledby="home-training" className="space-y-3">
      <div><h2 id="home-training" className="text-xl font-semibold tracking-tight">Your training</h2><p className="mt-1 text-sm text-muted">Plan, log, and understand your progress.</p></div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{training.map(item=><FeatureLink key={item.to} item={item}/>)}</div>
    </section>
    <section aria-labelledby="home-culture" className="space-y-3 border-t border-hairline pt-6">
      <div><h2 id="home-culture" className="text-xl font-semibold tracking-tight">Beyond the lift</h2><p className="mt-1 text-sm leading-relaxed text-muted">Take care of yourself, your relationships, and the space you share.</p></div>
      <div className="grid grid-cols-1 gap-3">{culture.map(item=><FeatureLink key={item.to} item={item}/>)}</div>
    </section>
    <p className="border-t border-hairline pt-5 text-sm leading-relaxed text-muted">Progress is more than a number. Train at your own pace and support others along the way.</p>
  </div>;
}
