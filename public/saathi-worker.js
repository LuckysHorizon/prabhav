// Takes a video that someone shares to Prabhav from their gallery, and hands it to Saathi. It stays on the device: nothing is sent.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "POST" || new URL(request.url).pathname !== "/saathi/share") return;
  event.respondWith((async () => {
    try {
      const video = (await request.formData()).get("video");
      if (video instanceof File) {
        const shelf = await caches.open("saathi-shared");
        await shelf.put("/saathi/shared-video", new Response(video, { headers: { "Content-Type": video.type || "video/mp4", "X-Name": encodeURIComponent(video.name) } }));
        return Response.redirect("/saathi?shared", 303);
      }
    } catch { /* Saathi then asks for a video as usual. */ }
    return Response.redirect("/saathi", 303);
  })());
});
