import Link from "next/link";
import { costs, inr, reduction, writing } from "../lib/tool-costs.ts";
import { places } from "./places.ts";
import "./costs.css";

const entries = [...places, { id: "lab", name: "Voice Lab" }, { id: "agents", name: "Agent connector" }] as const;

export function Costs() {
  return <section id="costs" aria-labelledby="cost-title">
    <div className="cost-intro">
      <div>
        <h2 id="cost-title">What each tool costs us</h2>
        <p>You pay ₹0 to try Prabhav. We share one AI budget across all visitors. Here’s what a small task uses and how we keep it low.</p>
      </div>
      <aside aria-label="Scene writing savings">
        <strong>{reduction}% less</strong>
        <p>Writing a scene dropped from {inr(writing.before)} to {inr(writing.now)} in two test scenes. We only ask a third writer when the first two need help.</p>
      </aside>
    </div>
    <p className="cost-guide">Select a tool to see how it saves. Figures cover the task shown. Longer scripts, retries and extra steps can cost more.</p>
    <ul className="cost-list">
      {entries.map(({ id, name }) => {
        const { task, cost, high, basis, saving } = costs[id];
        return <li key={id}>
          <details>
            <summary>
              <span><strong>{name}</strong><span>{task}</span></span>
              <span className="cost-value">{inr(cost)}{high && "–" + inr(high)}<small>{basis}</small></span>
            </summary>
            <div><p>{saving}</p><Link href={`/${id}`}>Open {name}</Link></div>
          </details>
        </li>;
      })}
    </ul>
    <p className="cost-note">Test runs show estimated API spend from our samples. Estimates use the app’s rates for a single step. Local tasks use ₹0 in AI calls. Hosting and device costs are excluded.</p>
  </section>;
}
