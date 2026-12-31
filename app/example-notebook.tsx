"use client";

import { useState } from "react";
import { Icon } from "./header";
import { localReview } from "./local-review";
import { outputs, questions } from "./outputs";
import { applyReply, currentAnswers, matchReply } from "./replies";
import { assess } from "./rules";

const excerpt = "I need a modern website for my pottery studio. My budget is ₹25,000. No blog.";
export const sampleRequest = excerpt + "\n\nIt should work on mobile and include a contact form. Launch in 15 days. Actually, launch tomorrow. I'll supply the photos. Maybe add booking later.";
const reply = [
  "Launch in 15 days.", "No booking.", "5 pages.", "I will provide the text.",
  "Accepted when the contact form works on mobile.",
].join("\n");

// Only the fixed fictional example is analysed here. Nothing reads the user's editor.
const base = assess(sampleRequest, localReview(sampleRequest));
const answers = currentAnswers([{ text: reply, answers: matchReply(base, reply).matches }]);
const resolved = applyReply(base, answers);
const before = outputs(base, {}, []);
const after = outputs(resolved, {}, [], answers);
const prompts = questions(base).message.split("\n\n").slice(1, 3);
const steps = [
  { name: "Review", icon: "review", title: "Client message", hint: "Select a label to find its source" },
  { name: "Questions", icon: "chat", title: "Questions to send", hint: "Two suggested questions" },
  { name: "Client reply", icon: "reply", title: "Sample client reply", hint: "Approvals affect only this example" },
  { name: "Brief", icon: "document", title: "Project brief", hint: "A few lines from the example brief" },
  { name: "Checklist", icon: "list", title: "Deliverables", hint: "Try ticking a sample task" },
] as const;

const symbols = { Unclear: "?", Confirmed: "✓", Excluded: "−" };

// Use exact offsets from the same verifier as the full review. An unmatched
// or ambiguous quote stays plain text even if the extraction rules change.
const examples = ["modern", "budget is ₹25,000", "No blog"].flatMap(quote => {
  const match = base.items.find(item => item.quote === quote);
  if (!match) return [];
  const { start, end, status } = match;
  if (start === null || end === null || excerpt.slice(start, end) !== quote ||
      (status !== "Unclear" && status !== "Confirmed" && status !== "Excluded")) return [];
  return [{ start, end, quote, status } as const];
});

function ExampleReview() {
  const [selected, select] = useState<number | null>(null);
  return (
    <div className="sample-review" data-filtered={selected !== null}>
      <blockquote>“{examples.map((item, i) => (
        <span key={item.start}>
          {excerpt.slice(i ? examples[i-1].end : 0, item.start)}
          <mark data-status={item.status} data-active={selected === item.start}>{item.quote}</mark>
        </span>
      ))}{excerpt.slice(examples.at(-1)?.end ?? 0)}”</blockquote>
      <div className="sample-labels">
        {examples.map(item => (
          <button key={item.start} data-status={item.status} aria-pressed={selected === item.start}
            aria-label={item.status + " · " + item.quote}
            onClick={() => select(selected === item.start ? null : item.start)}>
            <span aria-hidden="true">{symbols[item.status]}</span>{item.status}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ExampleNotebook() {
  const [index, go] = useState(0);
  const [approved, approve] = useState(false);
  const [checked, setChecked] = useState<number[]>([]);
  const step = steps[index];
  const next = (index + 1) % steps.length;
  const review = approved ? resolved : base;
  const docs = approved ? after : before;
  const budget = docs.rows.find(row => row.quote.includes("₹"));

  return (
    <section className="notebook" aria-label="Interactive example">
      <div className="notebook-heading">
        <h2>Interactive example</h2>
        <span>0{index+1} / 0{steps.length}</span>
      </div>
      <div className="sample-page" id="sample-page">
        <header>
          <h3 aria-live="polite"><Icon name={step.icon}/>{step.title}</h3>
          <span>Kora Ceramics</span>
        </header>
        <div key={step.name} className="sample-content">
          {step.name === "Review" && <ExampleReview/>}
          {step.name === "Questions" && prompts.map(prompt => <p key={prompt}>{prompt}</p>)}
          {step.name === "Client reply" && <>
            <p>“{reply.replaceAll("\n", " ")}”</p>
            <div className="sample-reply">
              <button className="primary" onClick={() => approve(!approved)}>
                {approved ? "Undo approvals" : "Approve example"}
              </button>
              <span role="status">{review.blockers.length} open blockers</span>
            </div>
          </>}
          {step.name === "Brief" && <>
            <strong>{review.status}</strong>
            {budget && <p>{budget.line}</p>}
            <p>{docs.answerLines[0] ?? review.blockers[0]}</p>
          </>}
          {step.name === "Checklist" && docs.tasks.slice(0, 3).map(task => (
            <label key={task.id}>
              <input type="checkbox" checked={checked.includes(task.id)}
                onChange={() => setChecked(ids => ids.includes(task.id)
                  ? ids.filter(id => id !== task.id) : [...ids, task.id])}/>
              <span>{task.text}</span>
            </label>
          ))}
        </div>
        <footer>
          <span>{step.hint}</span>
          <button onClick={() => go(next)}>
            {next === 0 ? "Back to review" : "Next · " + steps[next].name} <Icon name="arrow"/>
          </button>
        </footer>
      </div>
      <div className="sample-steps" role="group" aria-label="Example steps">
        {steps.map(({ name, icon }, i) => (
          <button key={name} aria-pressed={index === i} aria-controls="sample-page" onClick={() => go(i)}>
            <Icon name={icon}/>{name}
          </button>
        ))}
      </div>
    </section>
  );
}
