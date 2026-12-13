"""Page de suivi de la génération des images, à ouvrir dans un navigateur pendant que generate.py tourne.

  python suivi.py            puis ouvrir http://localhost:8765

Elle lit data/generation.log (la sortie de generate.py) et montre l'avancement, l'heure de fin estimée
et les dernières cartes terminées, avec leur ancienne version à côté.
"""
import json
import re
import time
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOG = ROOT / "data" / "generation.log"
NEW = ROOT / "data" / "card-images"
OLD = ROOT / "data" / "card-images-ancien"
PORT = 8765

DONE = re.compile(r"^\[(\d+)/(\d+)\] (\S+) \((.*)\)(?: - reste environ (\d+) min)?")
DRAWN = re.compile(r"^  dessin (\d+)/(\d+)")
TOTAL = re.compile(r"^(\d+) image\(s\) à générer")


def status() -> dict:
    if not LOG.exists():
        return {"state": "absent"}
    text = LOG.read_text(encoding="utf-8", errors="replace").splitlines()
    total, done, drawn, recent, left_min = 0, 0, 0, [], None
    for line in text:
        if m := TOTAL.match(line):
            total = int(m.group(1))
        elif m := DONE.match(line):
            done, total = int(m.group(1)), int(m.group(2))
            recent.append({"id": m.group(3), "name": m.group(4)})
            left_min = int(m.group(5)) if m.group(5) else left_min
        elif m := DRAWN.match(line):
            drawn = int(m.group(1))
    finished = any(l.startswith("Terminé") or l.startswith("fin code") for l in text)
    error = next((l for l in text if "Traceback" in l or l.startswith("RuntimeError") or "Error:" in l), None)
    # The log is rewritten only when a line is added: a long silence means the generator stopped
    silent = time.time() - LOG.stat().st_mtime
    # The generator's own estimate ("reste environ N min") is the most reliable: it knows when it started
    eta, elapsed = None, 0
    if left_min is not None and not finished:
        eta = (datetime.fromtimestamp(LOG.stat().st_mtime) + timedelta(minutes=left_min)).strftime("%H:%M")
    if done and left_min is not None and total > done:
        elapsed = left_min * 60 * done / (total - done)  # same pace as the estimate
    return {
        "state": "error" if error else "finished" if finished else "running",
        "error": error,
        "total": total,
        "done": done,
        "drawn": max(drawn, done),
        "elapsed": int(elapsed),
        "per_image": round(elapsed / done, 1) if done and elapsed else None,
        "eta": eta,
        "silent": int(silent),
        "recent": recent[-12:][::-1],
    }


PAGE = """<!doctype html><html lang="fr"><meta charset="utf-8"><title>Génération des images</title>
<style>
body{margin:0;font:15px system-ui,sans-serif;background:#16130f;color:#eee4d0}
main{max-width:1100px;margin:auto;padding:24px}
h1{font:600 24px Georgia,serif;margin:0 0 16px}
.bar{height:26px;background:#2c261e;border-radius:13px;overflow:hidden;border:1px solid #5a4a32}
.fill{height:100%;background:linear-gradient(90deg,#9c6b1e,#e0b050);transition:width .8s}
.stats{display:flex;gap:28px;flex-wrap:wrap;margin:16px 0 24px}
.stats b{display:block;font-size:24px;color:#f1c96b}
.state{padding:10px 14px;border-radius:8px;margin-bottom:16px;background:#2c261e}
.state.error{background:#5a1d1d}.state.finished{background:#1f4a2a}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
.card{background:#221d17;border-radius:8px;padding:8px}
.card img{width:100%;border-radius:4px;display:block}
.pair{display:grid;grid-template-columns:1fr 2fr;gap:6px;align-items:end}
.pair img:first-child{opacity:.75}
.card small{color:#b9a988}
</style>
<main>
<h1>Génération des images de cartes</h1>
<div id="state" class="state">Chargement…</div>
<div class="bar"><div id="fill" class="fill" style="width:0"></div></div>
<div class="stats">
 <div><b id="count">–</b>cartes terminées</div>
 <div><b id="pct">–</b>avancement</div>
 <div><b id="eta">–</b>fin estimée</div>
 <div><b id="per">–</b>par image</div>
 <div><b id="elapsed">–</b>écoulé</div>
</div>
<h2 style="font:600 18px Georgia,serif">Dernières cartes (petite : avant, grande : après)</h2>
<div id="grid" class="grid"></div>
</main>
<script>
const fmt=s=>{const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+' h '+String(m).padStart(2,'0'):m+' min'};
let shown='';
async function tick(){
 try{
  const s=await (await fetch('/status')).json();
  const st=document.getElementById('state');
  if(s.state==='absent'){st.textContent='Aucune génération en cours (data/generation.log introuvable).';return}
  const pct=s.total?s.done/s.total*100:0;
  document.getElementById('fill').style.width=pct+'%';
  document.getElementById('count').textContent=s.done+' / '+s.total;
  document.getElementById('pct').textContent=pct.toFixed(1)+' %';
  document.getElementById('eta').textContent=s.eta||(s.state==='finished'?'terminé':'calcul…');
  document.getElementById('per').textContent=s.per_image?s.per_image+' s':'–';
  document.getElementById('elapsed').textContent=fmt(s.elapsed);
  st.className='state '+s.state;
  st.textContent= s.state==='error'?'Erreur : '+s.error
   : s.state==='finished'?'Terminé : toutes les images sont faites.'
   : s.silent>600?'Rien de nouveau depuis '+fmt(s.silent)+' : le générateur est peut-être arrêté ou bloqué.'
   : s.done?'En cours. Les cartes arrivent par lots de 24 : le modèle dessine le lot, puis la passe de détail le termine.'
   : 'Démarrage : chargement du modèle puis premier lot de 24 cartes (quelques minutes avant la première).';
  const key=s.recent.map(r=>r.id).join();
  if(key!==shown){shown=key;
   document.getElementById('grid').innerHTML=s.recent.map(r=>
    `<div class="card"><div class="pair"><img src="/old/${r.id}.jpg" onerror="this.style.visibility='hidden'"><img src="/new/${r.id}.jpg?${Date.now()}"></div><small>${r.name}</small></div>`).join('');
  }
 }catch(e){document.getElementById('state').textContent='Page de suivi arrêtée ?'}
}
tick();setInterval(tick,5000);
</script></html>"""


class Handler(BaseHTTPRequestHandler):
    def send(self, body: bytes, kind: str, code: int = 200):
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/":
            return self.send(PAGE.encode(), "text/html; charset=utf-8")
        if path == "/status":
            return self.send(json.dumps(status()).encode(), "application/json")
        for prefix, folder in (("/new/", NEW), ("/old/", OLD)):
            if path.startswith(prefix):
                name = Path(path[len(prefix):]).name  # no way out of the folder
                file = folder / name
                if file.suffix == ".jpg" and file.is_file() and file.stat().st_size > 0:
                    return self.send(file.read_bytes(), "image/jpeg")
        self.send(b"", "text/plain", 404)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    print(f"Suivi de la génération : http://localhost:{PORT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
