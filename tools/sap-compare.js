/* SAP compatibility check: paste into the browser console on a page served
   from the project root (python -m http.server), e.g. http://localhost:8767/index.html
     await SAPCMP.baseline('../css/_base.css');   // reference render, no SAP CSS
     await SAPCMP.compare();                       // current CSS inside SAP sim
   Renders every page at 1024 and 375px in hidden iframes and diffs computed
   styles + geometry element by element. Test harness only. */
window.SAPCMP = (() => {
  const PAGES = ['rad-u-atlanticu','kako-zaposljavamo','benefiti','okusi-dobrostanja','okusi-izvrsnosti','okusi-povezanosti','okusi-priznanja','okusi-ukljucenosti','prodaja','sezona','skladistar','unapredjivac-prodaje','farmacia','farmaceut','farmaceutski-tehnicar'];
  const PROPS = ['fontSize','lineHeight','fontWeight','fontFamily','color','backgroundColor','marginTop','marginBottom','paddingTop','paddingBottom','paddingLeft','paddingRight','textTransform','textDecorationLine','textAlign','display','borderTopWidth','opacity'];
  const TEXTP = ['fontSize','lineHeight','fontFamily','color','textDecorationLine','fontWeight','textTransform','textAlign'];
  let BASE = {};
  async function render(page, w, css, sim) {
    let html = await (await fetch('/pages/' + page + '.html?' + Date.now())).text();
    html = html.replace(/(src|href)="https?:\/\/[^"]*\.(jpg|jpeg|png|gif|webp|svg|mp4)[^"]*"/gi, '$1=""')
               .replace(/url\(['"]?https?:[^)]*\.(jpg|jpeg|png|webp)['"]?\)/gi, 'none')
               .replace(/ alt="[^"]*"/g, ' alt=""')
               .replace(/<style>\s*@font-face[\s\S]*?<\/style>/, '<style>body{margin:0}</style>')
               .replace('<link rel="stylesheet" href="../css/atl-global.css">',
                 (sim ? '<link rel="stylesheet" href="/tools/sap-sim.css">' : '') + '<link rel="stylesheet" href="' + css + '?' + Date.now() + '">')
               .replace('<head>', '<head><base href="/pages/">');
    if (sim) html = html.replace(/<body>/, '<body class="coreCSB"><div class="outershell"><div class="customPlugin display linkcolor7b94cfc9 linkhovercolor7b94cfc9">').replace('</body>', '</div></div></body>');
    const f = document.createElement('iframe');
    f.style.cssText = 'width:' + w + 'px;height:900px;position:absolute;left:-5000px';
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    await new Promise(r => { const t = setInterval(() => { if (f.contentDocument.readyState === 'complete') { clearInterval(t); r(); } }, 100); setTimeout(r, 8000); });
    await new Promise(r => setTimeout(r, 300));
    const win = f.contentWindow, d = f.contentDocument;
    const root = sim ? d.body.firstElementChild.firstElementChild : d.body;
    const els = [...root.querySelectorAll('*')].filter(e => !['SCRIPT','STYLE'].includes(e.tagName) && !e.closest('svg'));
    const snap = els.map(e => { const c = win.getComputedStyle(e), r = e.getBoundingClientRect();
      return { k: e.tagName + '.' + (typeof e.className === 'string' ? e.className : ''),
               txt: [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()),
               p: PROPS.map(p => c[p]).join('|'), r: [r.x, r.y, r.width, r.height].map(Math.round).join(',') }; });
    f.remove(); return snap;
  }
  async function baseline(css) { BASE = {}; for (const p of PAGES) for (const w of [1024, 375]) BASE[p + '@' + w] = await render(p, w, css, false); return Object.keys(BASE).length + ' renders'; }
  async function compare(css = '../css/atl-global.css', sim = true) {
    const out = [], agg = {};
    for (const p of PAGES) for (const w of [1024, 375]) {
      const a = BASE[p + '@' + w], b = await render(p, w, css, sim); let n = 0;
      if (a.length !== b.length) { out.push(p + '@' + w + ' LEN ' + a.length + '/' + b.length); continue; }
      a.forEach((x, i) => { const y = b[i], pa = x.p.split('|'), pb = y.p.split('|');
        const d = PROPS.filter((pr, j) => pa[j] !== pb[j] && (x.txt || !TEXTP.includes(pr)));
        if (d.length || x.r !== y.r) { n++; const key = d.join(',') || 'rect';
          (agg[key] = agg[key] || []).push(p + '@' + w + ' ' + x.k.slice(0, 45) + ' ' + (d.map(pr => { const j = PROPS.indexOf(pr); return pr + ':' + pa[j] + '>' + pb[j]; }).join(' ') || x.r + '>' + y.r).slice(0, 170)); } });
      if (n) out.push(p + '@' + w + ':' + n);
    }
    return (out.join(' ') || 'NO DIFFS') + '\n' + Object.entries(agg).map(([k, v]) => '## ' + k + ' (' + v.length + ')\n' + v.slice(0, 6).join('\n')).join('\n');
  }
  return { baseline, compare, render, PAGES };
})();
