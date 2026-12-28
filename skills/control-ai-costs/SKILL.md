---
name: control-ai-costs
description: >-
  Keeps an app built on paid AI APIs inside a fixed budget: setting money aside before each call, caps per device and network, choosing cheaper paths, caching and honest limit messages. Use this before putting a Sarvam-powered app online, when credits run out, when bots or loops could spend money, or when estimating the cost of speech, transcription and translation.
license: Apache-2.0
metadata:
  author: prabhav
  version: "1.1"
  group: Agents and cost
---

# Control AI costs

## Count money, not requests

A request for a voice and a request for a label differ a hundred times in cost. Put every limit in rupees.

1. **Set aside** the highest likely cost before the call, in one atomic step in a shared store. Checking first and counting later lets many requests slip past together.
2. **Make the call.**
3. **Settle** with the real cost, also when it fails.

```js
// Set aside first. One atomic step, so two requests can't both take the last rupee.
const left = await redis.eval(`
  local used = redis.call("INCRBYFLOAT", KEYS[1], ARGV[1])
  if tonumber(used) > tonumber(ARGV[2]) then redis.call("INCRBYFLOAT", KEYS[1], -ARGV[1]) return 0 end
  return 1`, ["spent:total"], [highest, cap]);
if (!left) throw new Error("limit");
let cost = highest;
try { cost = (await call()).cost; } finally { await redis.incrbyfloat("spent:total", cost - highest); }
```

A call that times out may still be charged, which is why `cost` starts at the highest.

Have four caps: everything, for good. Each network, each day. Each device, each day. Requests each minute. If the store can't be reached, refuse paid work. Carrying on without it can empty the account.

## Know the price of a thing

Work out what one finished result costs, such as one re-voiced minute. Public prices in December 2026, before tax, which you should check at https://docs.sarvam.ai:

| Job | About |
|---|---|
| Speech from text | ₹2 for 1,000 letters |
| Speech to text | ₹30 an hour |
| Dictate | ₹0.50 a minute |
| Reading a page | ₹0.50 |
| Prism | ₹4 for a million tokens |

## Spend less

- Do on the device what the device can do: finding silence, cutting, mixing, making the video.
- Record previews and fixed sentences once, and serve them as files.
- Remember results on the page by their exact input. People press Play again and again.
- Put the parts of a prompt that never change first, so they can be cached.
- Send many lines in one request, not one request a line.
- Try again once at most, and only when a cheap check says the first result is poor.
- Score in one request, with all candidates together.

## Keep others from spending it

- Check for bots before any paid route that a browser calls.
- Check sizes and lengths before the call, not after.
- Sign what the server made, such as a line to be voiced, so a stranger can't have their own text voiced.
- Give agents and partners their own small allowance.

## Tell people

Say which limit was reached, that their work is safe, and when to try again. "Something went wrong" makes them press the button ten more times.
