// rendu par segments de 2 s, plus rapide que `npm run render` sans carte graphique, et qui reprend où il s'est arrêté
// node capture.cjs <dossier> <processus> [première image] [dernière image] ; il faut Playwright et ffmpeg
const { chromium } = require('playwright'), { spawn } = require('child_process'), { once } = require('events'), fs = require('fs'), path = require('path');
const [, , out, jobs = 2, from = 0, to = 1800] = process.argv, FPS = 30, SEG = 60; fs.mkdirSync(out, { recursive: true });
const todo = []; for (let f = +from; f < +to; f += SEG) { const file = path.join(out, `seg${String(f).padStart(4, '0')}.mp4`); if (!fs.existsSync(file)) todo.push([f, Math.min(f + SEG, +to), file]); }
async function worker() {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 4 / 3 });
  p.on('pageerror', e => { console.error(e); process.exit(1); }); await p.goto('file://' + path.join(__dirname, 'dist/index.html')); await p.evaluate(() => document.fonts.ready);
  for (let s; (s = todo.shift());) {
    const [a, z, file] = s, t0 = Date.now(), ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', FPS, '-i', '-', '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', 8, '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709', file + '.part.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] }), done = once(ff, 'close');
    for (let f = a; f < z; f++) { await p.evaluate(t => { film.render(t); window.__timelines.main.seek(t); }, f / FPS); const img = await p.screenshot({ type: 'jpeg', quality: 100 }); if (!ff.stdin.write(img)) await once(ff.stdin, 'drain'); }
    ff.stdin.end(); const [code] = await done; if (code) throw new Error('ffmpeg ' + code); fs.renameSync(file + '.part.mp4', file); console.log(path.basename(file), ((Date.now() - t0) / 1000 / (z - a)).toFixed(2) + ' s/image', 'reste', todo.length);
  }
  await b.close();
}
Promise.all(Array.from({ length: +jobs }, worker)).catch(e => { console.error(e); process.exit(1); });
