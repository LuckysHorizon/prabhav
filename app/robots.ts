import { site } from "../lib/skills.ts";

export default () => ({ rules: { userAgent: "*", allow: ["/", "/api/mcp"], disallow: ["/api/", "/judges/"] }, sitemap: `${site}/sitemap.xml` });
