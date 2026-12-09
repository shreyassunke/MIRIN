import { useState } from "react";
import { useAuth } from "../../auth/AuthProvider";
import { readCulture, writeCulture, type TrainingAgreement } from "../../lib/cultureStorage";
import { CultureFrame, bodyText, field, primary, secondary, sectionTitle } from "./CultureFrame";
const principles = [
  {id:"goals",title:"Understand each other's goals",text:"We can support each other without pursuing identical goals."},
  {id:"limits",title:"Respect individual limits",text:"We ask before spotting, respect a decision to stop, and never pressure each other to lift more."},
  {id:"communication",title:"Communicate expectations",text:"We discuss pacing, schedules, intensity, and what support feels helpful."},
  {id:"feedback",title:"Give feedback with care",text:"We ask before offering advice and listen without judgment."},
  {id:"progress",title:"Celebrate different forms of progress",text:"We value confidence, learning, enjoyment, and consistency alongside strength."},
  {id:"responsibility",title:"Share responsibility",text:"We both help make our workouts safe and welcoming, and work together on problems in the gym."},
];
const conversations = ["What do you want to get out of working out?","How do you want me to support you when a set feels difficult?","When does encouragement start to feel like pressure?","How do you prefer to receive feedback?","What can we change together to make the gym more welcoming?"];
function AgreementEditor({userId}:{userId:string}) {
  const [draft,setDraft]=useState(()=>readCulture<TrainingAgreement>(userId,"agreement",{selected:[],custom:""}));
  const [message,setMessage]=useState("");
  const [conversation,setConversation]=useState(0);
  const [showCopy,setShowCopy]=useState(false);
  const chosen=principles.filter(item=>draft.selected.includes(item.id));
  const agreementText=["Our training agreement",...chosen.map(item=>`${item.title}: ${item.text}`),draft.custom.trim()?`Our own agreement: ${draft.custom.trim()}`:""].filter(Boolean).join("\n\n");
  const hasContent=chosen.length>0||!!draft.custom.trim();
  async function share() {
    setShowCopy(false);
    try {
      if(navigator.share) {await navigator.share({title:"Our training agreement",text:agreementText});setMessage("Agreement shared.");return;}
      if(navigator.clipboard) {await navigator.clipboard.writeText(agreementText);setMessage("Agreement copied.");return;}
      setShowCopy(true);
    } catch(error) {
      if(error instanceof DOMException && error.name==="AbortError") return;
      setShowCopy(true);
    }
  }
  return <CultureFrame title="Training together" subtitle="Build relationships, not just strength.">
    <p className={bodyText}>A good training partnership is a relationship built through mutual respect, communication, and care. You do not have to train the same way to support each other.</p>
    <section className="space-y-3"><h2 className={sectionTitle}>Start a conversation</h2><p className="text-[17px] font-medium leading-relaxed">{conversations[conversation]}</p><button type="button" className={secondary} onClick={()=>setConversation((conversation+1)%conversations.length)}>Next question</button></section>
    <section className="space-y-4 border-t border-hairline pt-5"><div><h2 className={sectionTitle}>Our training agreement</h2><p className={`mt-2 ${bodyText}`}>Choose these together, not on behalf of your partner. Revisit them as your goals and circumstances change.</p></div>
      <div className="divide-y divide-hairline border-y border-hairline">{principles.map(item=><label key={item.id} className="flex cursor-pointer items-start gap-3 py-4"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-accent)]" checked={draft.selected.includes(item.id)} onChange={event=>{const checked=event.target.checked;setDraft(old=>({...old,selected:checked?[...old.selected,item.id]:old.selected.filter(id=>id!==item.id)}));setMessage("");}}/><span><span className="block text-[15px] font-semibold">{item.title}</span><span className={`mt-1 block ${bodyText}`}>{item.text}</span></span></label>)}</div>
      <div><label htmlFor="culture-custom" className="block text-sm font-medium">Add your own agreement (optional)</label><textarea id="culture-custom" className={`mt-2 ${field}`} rows={3} maxLength={2000} value={draft.custom} placeholder="Something important to both of us…" onChange={event=>{setDraft(old=>({...old,custom:event.target.value}));setMessage("");}}/></div>
      <button type="button" className={primary} onClick={()=>setMessage(writeCulture(userId,"agreement",draft)?"Agreement saved on this device.":"Could not save. You can still copy your draft.")}>Save agreement</button>
      <div className="flex flex-wrap gap-2"><button type="button" className={secondary} disabled={!hasContent} onClick={()=>void share()}>Share or copy agreement</button><button type="button" className={secondary} onClick={()=>{if(window.confirm("Clear this agreement on this device?")){const empty={selected:[],custom:""};if(writeCulture(userId,"agreement",empty)){setDraft(empty);setMessage("Agreement cleared.");setShowCopy(false);}else setMessage("Could not clear saved agreement.");}}}>Clear agreement</button></div>
      {showCopy&&<div><label htmlFor="culture-copy" className="text-sm text-muted">Select and copy your agreement manually.</label><textarea id="culture-copy" className={`mt-2 ${field}`} rows={7} readOnly value={agreementText} onFocus={event=>event.target.select()}/></div>}
      {message&&<p role="status" className={bodyText}>{message}</p>}
      <p className="text-[13px] leading-relaxed text-muted">Saved on this device for your account. Nothing is sent to a partner unless you choose to share it.</p>
    </section>
    <section className="border-t border-hairline pt-5"><h2 className={sectionTitle}>Building trust</h2><p className={`mt-2 ${bodyText}`}>A strong training partnership gives both people a voice. Listen to each other, offer feedback with care, and share responsibility for making your workouts supportive.</p></section>
  </CultureFrame>;
}
export function TrainingTogether(){const {user}=useAuth();return user?<AgreementEditor key={user.id} userId={user.id}/>:null;}
