import { useState } from "react";
import { useAuth } from "../../auth/AuthProvider";
import { readCulture, writeCulture, type Reflection } from "../../lib/cultureStorage";
import { CultureFrame, bodyText, field, primary, secondary, sectionTitle } from "./CultureFrame";
const moods = ["Rough", "Off", "Neutral", "Good", "Great"];
const prompts = [
  "Did I enjoy today's workout, or did I feel pressured to perform?",
  "How did my actions affect the people around me today?",
  "Did comparison with others change how I felt about my progress?",
  "Am I pursuing goals that matter to me or someone else's expectations?",
  "What did another person contribute to my workout today?",
  "How did I respond to frustration or feedback today?",
  "What would I like to do differently for myself or others next time?",
];
function ReflectionEditor({userId}:{userId:string}) {
  const [entries,setEntries] = useState(()=>readCulture<Reflection[]>(userId,"reflections",[]));
  const [mood,setMood] = useState("");
  const [prompt,setPrompt] = useState(0);
  const [text,setText] = useState("");
  const [message,setMessage] = useState("");
  function persist(next:Reflection[]) {
    if (!writeCulture(userId,"reflections",next)) {setMessage("Could not save on this device. Your current draft has not been cleared.");return false;}
    setEntries(next);return true;
  }
  function save() {
    if (!text.trim() && !mood) return;
    const entry = {id:globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,date:new Date().toISOString(),mood,prompt:prompts[prompt],text:text.trim()};
    if (persist([entry,...entries])) {setText("");setMood("");setMessage("Reflection saved on this device.");}
  }
  return <CultureFrame title="Personal reflection" subtitle="Beyond the numbers.">
    <p className={bodyText}>Strength is only one part of your experience. Take a moment after training to explore how you felt, what mattered, and how you related to others. This is optional.</p>
    <section className="space-y-4" aria-labelledby="reflection-mood">
      <h2 id="reflection-mood" className={sectionTitle}>How did your workout feel?</h2>
      <div role="group" aria-label="Workout mood" className="flex flex-wrap gap-2">
        {moods.map(value=><button key={value} type="button" aria-pressed={mood===value} onClick={()=>{setMood(mood===value?"":value);setMessage("");}} className={`min-h-11 flex-1 rounded-pill border px-2 text-[13px] ${mood===value?"border-ink bg-wash-strong text-ink":"border-hairline text-muted"}`}>{value}</button>)}
      </div>
      <div className="border-t border-hairline pt-4">
        <div className="flex items-center justify-between gap-3"><h2 className={sectionTitle}>Reflect</h2><button type="button" className={secondary} onClick={()=>setPrompt((prompt+1)%prompts.length)}>New prompt</button></div>
        <label htmlFor="culture-note" className="mt-4 block text-[15px] leading-relaxed">{prompts[prompt]}</label>
        <textarea id="culture-note" rows={5} maxLength={5000} className={`mt-3 ${field}`} placeholder="Write whatever comes to mind…" value={text} onChange={event=>{setText(event.target.value);setMessage("");}}/>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">Saved only in this browser or device for your account. Not shared or synced. Device storage is not encrypted by MIRIN.</p>
      </div>
      <button type="button" className={primary} disabled={!mood&&!text.trim()} onClick={save}>Save reflection</button>
      {message && <p role="status" className={bodyText}>{message}</p>}
    </section>
    <section className="space-y-3 border-t border-hairline pt-5"><h2 className={sectionTitle}>Previous reflections</h2>
      {entries.length===0?<p className={bodyText}>Nothing saved yet. There is no streak or target to maintain.</p>:entries.map(entry=><article key={entry.id} className="space-y-2 border-b border-hairline pb-4">
        <div className="flex items-center justify-between gap-2"><span className="text-[13px] text-muted">{new Date(entry.date).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}{entry.mood?` · ${entry.mood}`:""}</span><button type="button" className="min-h-11 px-2 text-sm text-muted" aria-label={`Delete reflection from ${new Date(entry.date).toLocaleString()}`} onClick={()=>{if(window.confirm("Delete this reflection?")) {if(persist(entries.filter(item=>item.id!==entry.id)))setMessage("Reflection deleted.");}}}>Delete</button></div>
        <p className="text-[15px] font-medium">{entry.prompt}</p>{entry.text&&<p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{entry.text}</p>}
      </article>)}
    </section>
    <p className={bodyText}>Your fitness journey is your own. Make room for enjoyment, self-expression, and the people who support you.</p>
  </CultureFrame>;
}
export function PersonalReflection(){const {user}=useAuth();return user?<ReflectionEditor key={user.id} userId={user.id}/>:null;}
