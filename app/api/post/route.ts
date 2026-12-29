import { enter, refuse } from "../../../lib/gate.ts";
import { note, problem, readJson, sorry } from "../../../lib/http.ts";
import { postInput, writePost } from "../../../lib/post.ts";

export const maxDuration = 60;

/** Titles, a post and tags for a video. It gets the words said in it, never the video. */
export async function POST(request: Request) {
  const stop = await refuse(request);
  if (stop) return stop;
  const input = postInput.safeParse(await readJson(request, 60_000));
  if (!input.success) return problem("There are no words to go on yet. Tell us what your video is about.", 400);
  let pass: Awaited<ReturnType<typeof enter>> | undefined;
  try {
    pass = await enter(request, "post");
    const { meter } = pass;
    const post = await writePost(input.data, meter);
    note("post", meter, { language: input.data.language, titles: post.titles.length });
    return Response.json(post, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return sorry(error, "The titles couldn't be written. Try again, or write your own.");
  } finally {
    await pass?.done();
  }
}
