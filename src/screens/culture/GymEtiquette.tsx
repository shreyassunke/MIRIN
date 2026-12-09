import { CultureFrame, bodyText, sectionTitle } from "./CultureFrame";
const topics = [
  {title:"Share equipment", summary:"Make room for other people's workouts.", actions:["Ask how many sets remain instead of hovering or interrupting a set.","Offer to alternate sets when it is practical and safe for both lifters.","Return weights and attachments, wipe down equipment, and keep walkways clear."], why:"Relationality means recognizing that our actions shape the shared space. Your workout matters, and so does the next person's."},
  {title:"Make the gym welcoming",summary:"Different bodies, abilities, and goals belong here.",actions:["Avoid staring, mocking, or commenting on someone's body or strength.","Give people time to learn and space to use equipment in ways that meet their needs.","Ask what assistance someone wants rather than assuming what they can or cannot do."],why:"Psychological safety and accessibility allow people to ask questions, learn, and participate without fear of judgment."},
  {title:"Respect privacy and space",summary:"Express yourself without overriding others' boundaries.",actions:["Follow the gym's filming policy and keep others out of recordings unless they consent.","Leave enough room for people to move safely, especially around active lifts.","Respect headphones, requests for space, and someone's decision not to socialize."],why:"Professionalism is not suppressing who you are. It is expressing yourself while considering how that expression affects others."},
  {title:"Give feedback with care",summary:"Support people without taking over their workout.",actions:["Ask whether advice is wanted before offering technique suggestions.","Speak privately and constructively; focus on the movement, not the person's ability.","If there is an immediate safety concern, alert gym staff or give an appropriate warning."],why:"Right relationships support growth while respecting agency. Feedback should help people feel capable, not embarrassed."},
  {title:"Respect different motivations",summary:"Progress does not have one definition.",actions:["Avoid assuming everyone wants to build muscle, lose weight, or lift heavier.","Respect rest, modified movements, and someone's decision to stop a set.","Celebrate progress in ways that matter to the person making it."],why:"Our values shape what we see as success. Recognizing that difference creates room for self-expression instead of imposing a single standard."},
  {title:"Improve the gym together",summary:"Culture changes through collective effort.",actions:["Listen to members affected by inaccessible facilities, harassment, or exclusion.","Ask what change would help and whether they want your support.","Work with other members and gym staff to advocate for a practical improvement."],why:"Changework is a relational practice. Listening and building a coalition can be more effective than trying to make change alone."},
];
export function GymEtiquette() {
  return <CultureFrame title="Gym etiquette" subtitle="Fitness is personal. The gym is shared.">
    <p className={bodyText}>A strong workout does not have to come at someone else's expense. Explore everyday ways to create a gym where people can train, learn, and feel welcome.</p>
    <section aria-label="Etiquette guide" className="divide-y divide-hairline border-y border-hairline">
      {topics.map(topic=><details key={topic.title} className="group py-1">
        <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden">
          <span><span className="block text-[16px] font-semibold">{topic.title}</span><span className="mt-1 block text-[13px] leading-relaxed text-muted">{topic.summary}</span></span>
          <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"><path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </summary>
        <div className="space-y-4 pb-5 pr-2">
          <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed">{topic.actions.map(action=><li key={action}>{action}</li>)}</ul>
          <div><h2 className="text-sm font-semibold">Why it matters</h2><p className={`mt-1 ${bodyText}`}>{topic.why}</p></div>
        </div>
      </details>)}
    </section>
    <section><h2 className={sectionTitle}>Beyond the lift</h2><p className={`mt-2 ${bodyText}`}>Small everyday actions make the gym more welcoming. Treat these practices as ways to support others, not as a way to rank or judge fellow gym members.</p></section>
  </CultureFrame>;
}
