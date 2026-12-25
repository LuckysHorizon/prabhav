// Copies the person cut-out that the Poster look uses, so the browser loads it from our own site. MediaPipe is Apache 2.0.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";

const from = "node_modules/@mediapipe/selfie_segmentation", to = "public/vision";
mkdirSync(to, { recursive: true });
for (const file of readdirSync(from)) if (/^selfie_segmentation(_solution|\.)/.test(file)) copyFileSync(`${from}/${file}`, `${to}/${file}`);
