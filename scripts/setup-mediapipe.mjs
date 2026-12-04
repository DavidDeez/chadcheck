import fs from "node:fs";
import path from "node:path";
import https from "node:https";

const root = process.cwd();
const wasmSrc = path.join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const wasmDest = path.join(root, "public", "mediapipe", "wasm");
const modelsDest = path.join(root, "public", "models");

function copyDir(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn(`[setup-mediapipe] Source not found: ${src}`);
    return;
  }
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
  console.log(`[setup-mediapipe] Copied MediaPipe WASM runtime to ${dest}`);
}

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const file = fs.createWriteStream(dest);
    const req = https.get(url, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close();
        fs.unlinkSync(dest);
        downloadFile(res.headers.location, dest).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode !== 200) {
        file.close();
        fs.unlinkSync(dest);
        reject(new Error(`HTTP ${res.statusCode} downloading ${url}`));
        return;
      }
      res.pipe(file);
      file.on("finish", () => {
        file.close(() => resolve());
      });
    });
    req.on("error", (err) => {
      file.close();
      if (fs.existsSync(dest)) fs.unlinkSync(dest);
      reject(err);
    });
    req.setTimeout(30000, () => {
      req.destroy(new Error("Download timeout"));
    });
  });
}

async function main() {
  copyDir(wasmSrc, wasmDest);

  const models = [
    {
      name: "face_landmarker.task",
      url: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
    },
    {
      name: "pose_landmarker_lite.task",
      url: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
    },
  ];

  for (const model of models) {
    const target = path.join(modelsDest, model.name);
    if (fs.existsSync(target) && fs.statSync(target).size > 100000) {
      console.log(`[setup-mediapipe] Model already exists: ${model.name}`);
      continue;
    }
    try {
      console.log(`[setup-mediapipe] Downloading ${model.name}...`);
      await downloadFile(model.url, target);
      console.log(`[setup-mediapipe] Saved ${target}`);
    } catch (err) {
      console.warn(
        `[setup-mediapipe] Could not download ${model.name} locally (${err.message}). App will fall back to official Google MediaPipe CDN at runtime.`
      );
    }
  }
}

main();
