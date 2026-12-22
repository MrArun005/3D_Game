import { defineConfig } from 'vite';
import { rmSync } from 'node:fs';
import { join } from 'node:path';

/* What ships is what the game can load. public/ also holds things the game
   never asks for, and Vite copies the whole folder: the two avatar wardrobe
   GLBs (22 MB, ?me=6/7 only, and unlicensed dev fixtures per NOTICE.md -- do
   not ship). Measured 2026-09-16: dist 185 -> ~152 MB
   with these gone and the source map off. Everything else in public/ is
   referenced by manifest.json, textures/library.json or a loader path in src/;
   the next 80 MB is the Sketchfab cars and props themselves, which is a
   compression job (KTX2 / meshopt), not a pruning one. */
const DIST_PRUNE = ['models/avatar'];
const pruneDist = () => ({
  name: 'prune-dist',
  apply: 'build',
  closeBundle() { for (const f of DIST_PRUNE) rmSync(join('dist', f), { recursive: true, force: true }); },
});

/* main.js waits at its top level, some of it for lazy chunks. A lazy chunk that
   imports anything back from the entry chunk then waits for main.js, main.js for
   it, and the boot hangs for ever with no error (2026-12-22, the built cars; the
   dev server has no chunks and never shows it). Such a build fails here: give
   the shared module its own chunk in manualChunks. */
const noEntryCycle = {
  name: 'no-entry-cycle',
  generateBundle(_, bundle) {
    const entry = Object.values(bundle).filter((c) => c.isEntry).map((c) => c.fileName);
    for (const c of Object.values(bundle)) if (c.type === 'chunk' && !c.isEntry) for (const f of c.imports) if (entry.includes(f)) this.error(`${c.fileName} imports from the entry chunk ${f}: the boot would deadlock`);
  },
};

export default defineConfig({
  plugins: [pruneDist(), noEntryCycle],
  /* Tier 0.3: the whole app builds against three/webgpu.
     `three/webgpu` is a SEPARATE module identity from `three` -- classes from
     one are not instanceof the other -- so there is no way to run both side
     by side behind a flag. An exact-match alias is the migration: every
     `import ... from 'three'` in src/ and in three's own examples/jsm
     resolves to the node-based build, and WebGPURenderer falls back to a
     WebGL2 backend on its own where WebGPU is unavailable.
     The regex matters: a plain string alias would also rewrite
     'three/examples/...' and 'three/tsl'. */
  resolve: { alias: [{ find: /^three$/, replacement: 'three/webgpu' }] },
  /* Pre-bundle every three entry the app touches. Vite's dep optimizer
     otherwise DISCOVERS them while the page loads -- each examples/jsm file is
     its own entry under the alias -- re-bundles, and reloads the page; with a
     dozen such entries added in one day that became a reload loop at the boot
     screen (2026-09-03). Listing them here means one bundle at server start
     and no mid-load reloads. Add any new 'three/...' import path to this list. */
  optimizeDeps: {
    include: [
      'three/webgpu', 'three/tsl',
      'three/examples/jsm/loaders/GLTFLoader.js',
      'three/examples/jsm/loaders/OBJLoader.js',
      'three/examples/jsm/loaders/MTLLoader.js',
      'three/examples/jsm/utils/BufferGeometryUtils.js',
      'three/examples/jsm/utils/SkeletonUtils.js',
      'three/examples/jsm/libs/meshopt_decoder.module.js',
      'three/examples/jsm/csm/CSMShadowNode.js',
      'three/examples/jsm/tsl/display/BloomNode.js',
      'three/examples/jsm/tsl/display/GTAONode.js',
      'three/examples/jsm/tsl/display/DenoiseNode.js',
      'three/examples/jsm/tsl/display/SMAANode.js',
    ],
    holdUntilCrawlEnd: true,
  },
  server: { port: 5173, open: false, warmup: { clientFiles: ['./src/main.js'] } },
  /* Split vendor code from game code (2026-09-22). One 1.86 MB chunk meant any
     one-line game change re-downloaded three.js too; a separate `three` chunk
     stays cached across deploys, and the browser parses the chunks in
     parallel. `three` is ~1.3 MB on its own, so the warning limit is set to
     what it honestly is rather than silenced. */
  build: {
    target: 'es2022', outDir: 'dist', sourcemap: false,
    chunkSizeWarningLimit: 1400,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/examples')) return 'three-addons';
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/trystero')) return 'net';
          if (/src\/vehicle\/(config|carRig|livery|bodySpecs)\.js$/.test(id)) return 'car-parts';   // main.js and the lazy bodies.js both use them: see noEntryCycle
        },
      },
    },
  },
});
