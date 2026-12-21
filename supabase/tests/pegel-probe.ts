// Pegel-Probe über das DevTools-Protokoll (siehe pegel-probe.sh): Seite laden, warten, Balkenhöhen lesen, Screenshot.
const port = 9333, url = Deno.args[0], out = Deno.args[1], wait = +(Deno.args[2] || 3500);
const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(list[0].webSocketDebuggerUrl);
let id = 0; const pend = new Map<number, (v: any) => void>();
const call = (method: string, params: any = {}) => new Promise<any>(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)!(m.result ?? m.error); pend.delete(m.id); } };
await new Promise(r => ws.onopen = r);
await call("Page.enable"); await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await call("Page.navigate", { url }); await new Promise(r => setTimeout(r, wait));
const r = await call("Runtime.evaluate", { expression: "JSON.stringify({pegel: document.body.getAttribute('data-pegel'), heights: [...document.querySelectorAll('.welle i')].map(b => b.style.height), live: !!document.querySelector('.welle.live'), ring: document.querySelector('.sp-mic')?.style.getPropertyValue('--pegel')})", returnByValue: true });
console.log(r.result?.value ?? JSON.stringify(r));
const shot = await call("Page.captureScreenshot", { format: "png" }); await Deno.writeFile(out, Uint8Array.from(atob(shot.data), c => c.charCodeAt(0)));
await call("Browser.close"); ws.close();
