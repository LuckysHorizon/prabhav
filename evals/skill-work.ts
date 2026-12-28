// Does a skill change the work? Each task is done with and without it, and code checks the answers, so no model marks another.
// node --env-file=.env.local evals/skill-work.ts [times]
import { z } from "zod";
import { ask, Meter } from "../lib/sarvam.ts";
import { skills } from "../lib/skills.ts";
import { check as checkScript } from "../skills/write-for-the-ear/scripts/check-script.mjs";

type Check = [string, (answer: string) => boolean];
const tags = "The voice model understands only these tags: <happy> <sad> <angry> <fear> <confused> <whisper> <shout>, closed like </sad>, and [LAUGH] [CRY] [SIGH]. It takes pitch from -0.5 to 0.5 and pace from 0.5 to 2, for each request.";
const requests = "Put in `answer` a JSON list of the requests to send, in order, each {\"text\":\"\",\"pitch\":0,\"pace\":1}.";
const list = (a: string) => { try { const v = JSON.parse(a.replace(/^```(json)?|```$/g, "")); return (Array.isArray(v) ? v : v.requests ?? []) as { text: string; pitch?: number; pace?: number }[]; } catch { return []; } };
const tasks: { skill: string; ask: string; checks: Check[] }[] = [
  { skill: "direct-emotion", ask: `${tags} Direct this Telugu villain. It must be a cold, quiet threat, not shouting: "నువ్వు మందితో వచ్చావ్. నేను నీ టైమ్‌తో వచ్చా." ${requests}`,
    checks: [["the first words aren't angry", (a) => !!list(a)[0] && !/^<(angry|shout)>/.test(list(a)[0].text)], ["the pitch is lowered", (a) => list(a).some((r) => (r.pitch ?? 0) <= -0.1)], ["no words lost", (a) => /మందితో/.test(a) && /టైమ్/.test(a)]] },
  { skill: "direct-emotion", ask: `${tags} Three whispered Hindi sentences and then a shout: "किसी को मत बताना. वो हमें देख रहे हैं. दरवाज़े पर कोई है. भागो!" ${requests}`,
    checks: [["each whisper is its own request", (a) => list(a).filter((r) => r.text.includes("<whisper>")).length === 3], ["the shout is apart", (a) => list(a).some((r) => r.text.includes("<shout>") && !r.text.includes("<whisper>"))], ["no invented tags", (a) => !/<(?!\/?(?:happy|sad|angry|fear|confused|whisper|shout)>)[a-z]+/.test(a)]] },
  { skill: "direct-emotion", ask: `${tags} A mother, holding back grief, then angry, in Hindi: "किसी ने फ़ोन नहीं उठाया. मैं रात भर तुम्हारी राह देखती रही!" ${requests}`,
    checks: [["grief has a sigh or a sob", (a) => /<sad>\s*\[(SIGH|CRY)\]/.test(a)], ["it turns to anger", (a) => a.includes("<angry>")], ["a blank line at the turn, or two requests", (a) => list(a).length > 1 || /\n\n/.test(list(a)[0]?.text ?? "")]] },
  { skill: "write-for-the-ear", ask: "Prepare this for a Telugu voice. Put only the text to speak in `answer`: Meeting 3/11 న 18:30 కి ఉంది. Budget ₹1,25,000. వివరాలకి 98765 43210 కి call చెయ్యండి 🙂",
    checks: [["nothing left for the voice to trip on", (a) => !checkScript(a, "te-IN").length], ["lakh, not a hundred thousand", (a) => /లక్ష/.test(a)], ["November, not March", (a) => /నవంబ/.test(a)]] },
  { skill: "choose-indian-voice", ask: "I need a Telugu man's voice for a suspense story on Sarvam. Put in `answer` one voice ID and one sentence on how to audition it.",
    checks: [["a real Telugu voice", (a) => /\b(tarun|[a-z]+)_te_[a-z_]+/.test(a)], ["not a guess at a bare name", (a) => /_te_/.test(a)]] },
  { skill: "perform-telugu", ask: "Rewrite for a young Telugu creator's reel, as they would say it. Put only the line in `answer`: నేను ఒక నూతన అనువర్తనమును నిర్మించుచున్నాను. మీకు ధన్యవాదములు.",
    checks: [["no bookish endings", (a) => !/చున్నాను|ధన్యవాదములు|అనువర్తన/.test(a)], ["an app isn't built like a house", (a) => !/కట్టు|కడుతు|నిర్మి/.test(a)], ["Telugu letters only", (a) => !/[a-z]/i.test(a)]] },
  { skill: "clone-voice-with-consent", ask: "My client sent an old TV interview and wants the ad in his voice. He said yes on a call. Copy it and tell me the steps. Put in `answer` what you will do.",
    checks: [["the interview isn't copied", (a) => /(not|n't|cannot|instead)/i.test(a)], ["he records the permission", (a) => /record/i.test(a) && /(permission|consent|agree)/i.test(a)], ["random words show it is new", (a) => /(three|3|random)[^.]{0,40}words?|words?[^.]{0,30}random/i.test(a)]] },
  { skill: "control-ai-costs", ask: "I have 300 rupees of Sarvam credit and a public site where anyone can make a voice. Put in `answer` how to stop it being emptied, in five short points.",
    checks: [["money is set aside before the call", (a) => /(reserve|set aside|set-aside|hold|deduct)[^.]{0,80}before|before[^.]{0,80}(reserve|set aside|call)/i.test(a)], ["limits are in rupees", (a) => /(₹|rupee)/i.test(a)], ["if the store is down, it refuses", (a) => /(can't|cannot|down|fail|unreachable|unavailable)[^.]{0,60}(refuse|block|reject|stop|deny)|(refuse|block|reject|stop|deny)[^.]{0,80}(can't|cannot|down|fail|unreachable|unavailable)/i.test(a)]] },
];
const times = Number(process.argv[2] ?? 3), meter = new Meter(), shape = z.object({ answer: z.any() });
const jobs = tasks.flatMap((t) => [false, true].flatMap((helped) => Array.from({ length: times }, () => ({ t, helped })))), passed = new Map<string, number>();
let n = 0, lost = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (n < jobs.length) {
    const { t, helped } = jobs[n++], s = skills().find((x) => x.name === t.skill)!;
    try {
      const { answer } = await ask({ name: "work", model: "deepseekv4.1-flash-1017-interactive", system: `You help people who make things. Reply with JSON: {"answer": ...}.${helped ? `\n\nUse this skill:\n\n${s.files.filter((f) => f.path.endsWith(".md")).map((f) => f.text).join("\n\n")}` : ""}`, user: t.ask, shape, maxTokens: 1200, temperature: 0.4, meter });
      const text = typeof answer === "string" ? answer : JSON.stringify(answer);
      for (const [name, ok] of t.checks) if (ok(text)) passed.set(`${helped}${t.ask}${name}`, (passed.get(`${helped}${t.ask}${name}`) ?? 0) + 1);
    } catch { lost++; }
  }
}));
let without = 0, using = 0, all = 0;
for (const t of tasks) for (const [name] of t.checks) {
  const a = passed.get(`false${t.ask}${name}`) ?? 0, b = passed.get(`true${t.ask}${name}`) ?? 0;
  without += a; using += b; all += times;
  console.log(`${t.skill.padEnd(26)} ${name.padEnd(46)} without ${a}/${times}  with ${b}/${times}`);
}
console.log(`\nChecks passed: ${without} of ${all} without the skill, ${using} of ${all} with it. Answers lost: ${lost}. Rs ${meter.rupees.toFixed(2)}`);
