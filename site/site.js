(function(){
  // Hosted scan status comes from the server's own capabilities answer. No hardcoded flag.
  var tag=document.getElementById('hosted-tag'), st=document.getElementById('hosted-status');
  var stag=document.getElementById('share-tag'), sst=document.getElementById('share-status');
  var setH=function(cls,t,msg){if(!tag)return;tag.className='tag '+cls;tag.textContent=t;st.textContent=msg;};
  var setS=function(cls,t,msg){if(!stag)return;stag.className='tag '+cls;stag.textContent=t;sst.textContent=msg;};
  if(tag||stag){
    if(location.protocol==='file:'){setH('warn','Not here','Hosted scanning needs the deployed site.');setS('warn','Not here','Share links need the deployed site.');}
    else{fetch('/api/capabilities',{headers:{accept:'application/json'}}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(c){
      if(c&&c.github===true){setH('ok','Live','Hosted scanning is on. Public repos only, size and time limits apply, shown in the scan panel.');}
      else{setH('warn','Not switched on yet','Hosted scanning is not switched on. You can still scan a public repo from the local server.');}
      if(c&&c.share===true){setS('ok','Live','Share links are on. Each link shows when it expires. Anyone with the link can open the result.');}
      else{setS('warn','Not switched on yet','Share links are not switched on yet.');}
    }).catch(function(){setH('warn','Unavailable','Could not reach the scanner, so we are not claiming it works. Try the local server.');setS('warn','Unavailable','Could not check share links, so we are not claiming they work.');});}
  }
  // Step 4: Copy stays inert until both path inputs hold a usable value.
  // render() owns this flag; the click handler only reads it.
  var cfgReady = false;
  document.querySelectorAll('.code button').forEach(function(b){
    b.addEventListener('click', function(){
      var pre = b.parentNode.querySelector('pre'); if(/^Fix the paths/.test(pre.textContent)){return;}
      if (pre.id === 'config-out' && !cfgReady) { return; }
      var done = function(ok){ b.textContent = ok ? 'Copied' : 'Select + copy'; b.classList.toggle('setup-copied', ok); setTimeout(function(){ b.textContent = 'Copy'; b.classList.remove('setup-copied'); }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(pre.textContent).then(function(){done(true);}, function(){selectAll(pre);done(false);});
      } else { selectAll(pre); done(false); }
    });
  });
  function selectAll(el){ var r=document.createRange(); r.selectNodeContents(el); var s=getSelection(); s.removeAllRanges(); s.addRange(r); }

  var repo = document.getElementById('repo-path');
  var node = document.getElementById('node-path');
  var out = document.getElementById('config-out');
  var warn = document.getElementById('config-warn');
  var cfgBtn = out && out.parentNode ? out.parentNode.querySelector('button') : null;
  if (repo && node && out) {
    var render = function(){
      var r = repo.value.trim().replace(/\/+$/, ''), n = node.value.trim();
      var bad = (r && r.charAt(0) !== '/') || (n && n.charAt(0) !== '/') || /["\\\n]/.test(r + n);
      var ready = !bad && r !== '' && n !== '';
      cfgReady = ready;
      if (cfgBtn) { cfgBtn.setAttribute('aria-disabled', ready ? 'false' : 'true'); }
      warn.textContent = bad ? 'Use absolute paths that start with / and have no quotes or backslashes.' : (ready ? '' : 'Fill in both paths above to copy your config entry.');
      if(bad){out.textContent='Fix the paths above to see your config entry.';return;}
      var R = r || '<ABS_PATH_TO_REPO>', N = n || '<ABS_PATH_TO_NODE>';
      out.textContent = JSON.stringify({mcpServers:{'before-it-breaks':{command:N,args:[R+'/dist/src/m4/cli.js'],env:{PS04_SNAPSHOT_PATH:R+'/snapshot.json',PS04_VIEW_HTML:R+'/dist/web/index.html',FAULTLINE_ALLOWED_ROOTS:R}}}}, null, 2);
    };
    repo.addEventListener('input', render); node.addEventListener('input', render); render();
  }
})();

/* Step progress interaction: /setup only. Fills the pill as you scroll,
   marks the current step .setup-active, keeps aria-valuenow in sync.
   Guarded: returns immediately on any page without .setup-progress. */
(function(){
  var bar = document.querySelector('.setup-progress');
  var steps = document.querySelectorAll('.setup-page ol.steps > li');
  if (!bar || !steps.length || !('IntersectionObserver' in window)) { return; }
  var fill = bar.querySelector('.setup-progress-fill');
  var label = bar.querySelector('.setup-progress-text');
  var total = steps.length;
  var setStep = function(n){
    bar.setAttribute('aria-valuenow', n);
    fill.style.width = (n / total * 100) + '%';
    label.textContent = 'Step ' + n + ' of ' + total;
    steps.forEach(function(li, i){ li.classList.toggle('setup-active', i === n - 1); });
  };
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if (en.isIntersecting) {
        var idx = Array.prototype.indexOf.call(steps, en.target);
        if (idx > -1) { setStep(idx + 1); }
      }
    });
  }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
  steps.forEach(function(li){ io.observe(li); });
  setStep(1);
})();

/* Landing hero: a small 3D scene drawn on a canvas with plain perspective maths.
   No libraries, no network. The scene is still until the user drags it: no autoplay
   wave, no pulsing, no automatic rotation, no hover tilt. Reduced-motion safe by
   construction. Guarded: does nothing on pages without #scene. */
(function(){
  var cv = document.getElementById('scene');
  if (!cv || !cv.getContext) { return; }
  var ctx = cv.getContext('2d');
  var hero = cv.parentNode;
  var seed = 7;
  function rnd(){ seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var COL = { high: [248,113,113], warn: [251,191,36], unc: [167,139,250], root: [213,255,64], idle: [120,130,110] };
  var layers = [1, 6, 14, 22, 26], radii = [0, 120, 215, 300, 380];
  var nodes = [], edges = [], byLayer = [];
  function add(layer, r, i, n){
    var gold = 2.399963, y = 1 - (i + .5) / n * 2, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = i * gold + layer;
    var R = r * (0.9 + rnd() * 0.2);
    var nd = { x: Math.cos(th) * rr * R, y: y * R * 0.62, z: Math.sin(th) * rr * R, layer: layer, kind: 'idle', size: 1 };
    if (layer === 0) { nd.x = nd.y = nd.z = 0; nd.kind = 'root'; nd.size = 2.6; }
    else {
      var q = rnd();
      if (layer === 1) { nd.kind = 'high'; }
      else if (layer === 2) { nd.kind = q < .7 ? 'high' : 'warn'; }
      else if (layer === 3) { nd.kind = q < .6 ? 'warn' : (q < .85 ? 'unc' : 'high'); }
      else { nd.kind = q < .65 ? 'unc' : 'warn'; }
      nd.size = 1.15 - layer * 0.09 + rnd() * .25;
    }
    nodes.push(nd); (byLayer[layer] = byLayer[layer] || []).push(nd); return nd;
  }
  for (var L = 0; L < layers.length; L++) { for (var i = 0; i < layers[L]; i++) { add(L, radii[L], i, layers[L]); } }
  function d2(a, b){ var x = a.x - b.x, y = a.y - b.y, z = a.z - b.z; return x * x + y * y + z * z; }
  function nearest(nd, list, k){ return list.slice().sort(function(a, b){ return d2(nd, a) - d2(nd, b); }).slice(0, k); }
  for (var l = 1; l < layers.length; l++) {
    byLayer[l].forEach(function(nd){
      nearest(nd, byLayer[l - 1], rnd() < .35 ? 2 : 1).forEach(function(p, idx){ edges.push({ a: p, b: nd, tree: idx === 0 }); });
    });
  }
  var idle = [];
  for (var k = 0; k < 20; k++) {
    var ang = rnd() * 6.283, h = (rnd() - .5) * 220, rr2 = 260 + rnd() * 170;
    var bn = { x: Math.cos(ang) * rr2, y: h, z: Math.sin(ang) * rr2, layer: -1, kind: 'idle', size: .7 + rnd() * .3 };
    nodes.push(bn); idle.push(bn);
    var tgt = nearest(bn, nodes.filter(function(n){ return n.layer > 0; }), 1)[0];
    edges.push({ a: tgt, b: bn, tree: false, idle: true });
  }
  var sprites = {};
  function sprite(c){
    var s = document.createElement('canvas'); s.width = s.height = 64; var g = s.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(' + c.join(',') + ',1)'); gr.addColorStop(.25, 'rgba(' + c.join(',') + ',.55)'); gr.addColorStop(1, 'rgba(' + c.join(',') + ',0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return s;
  }
  Object.keys(COL).forEach(function(key){ sprites[key] = sprite(COL[key]); });
  var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, scale = 1, mobile = false;
  function size(){
    var r = hero.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    cv.width = W * dpr; cv.height = H * dpr; mobile = W < 820;
    cx = mobile ? W * .5 : W * .75; cy = mobile ? H - 190 : H * .55;
    scale = mobile ? Math.min(W / 760, 0.5) : Math.min(W / 1500, H / 780) * 0.82;
    draw();
  }
  var yaw = .6, pitch = .38, tpitch = 0, drag = null, userYaw = 0;
  var D = 640;
  function proj(p, cyaw, syaw, cp, sp){
    var x = p.x * cyaw - p.z * syaw, z = p.x * syaw + p.z * cyaw, y = p.y;
    var y2 = y * cp - z * sp, z2 = y * sp + z * cp;
    var f = 820 * scale / (z2 + D);
    return { x: cx + x * f, y: cy + y2 * f, z: z2, f: f };
  }
  function draw(){
    var a0 = yaw + userYaw, p0 = pitch + tpitch;
    var cyaw = Math.cos(a0), syaw = Math.sin(a0), cp = Math.cos(p0), sp = Math.sin(p0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    var P = new Map(); nodes.forEach(function(n){ P.set(n, proj(n, cyaw, syaw, cp, sp)); });
    // floor grid (static)
    var fy = 260; ctx.lineWidth = 1;
    for (var g = -8; g <= 8; g++) {
      var gg = g * 70;
      [[ -560, gg, 560, gg ], [ gg, -560, gg, 560 ]].forEach(function(s){
        var A = proj({ x: s[0], y: fy, z: s[1] }, cyaw, syaw, cp, sp), B = proj({ x: s[2], y: fy, z: s[3] }, cyaw, syaw, cp, sp);
        var al = Math.max(0, .17 - Math.abs(g) * .018);
        ctx.strokeStyle = 'rgba(213,255,64,' + al + ')'; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
      });
    }
    var r0 = P.get(nodes[0]), fl = proj({ x: 0, y: fy, z: 0 }, cyaw, syaw, cp, sp);
    ctx.strokeStyle = 'rgba(213,255,64,.25)'; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(r0.x, r0.y); ctx.lineTo(fl.x, fl.y); ctx.stroke(); ctx.setLineDash([]);
    // edges, fully lit (end state of the old wave)
    ctx.globalCompositeOperation = 'lighter';
    edges.forEach(function(e){
      var A = P.get(e.a), B = P.get(e.b), depth = Math.min(1, Math.max(.12, 1 - (A.z + B.z) / 2 / 700));
      if (e.idle) { ctx.strokeStyle = 'rgba(120,130,110,' + .12 * depth + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); return; }
      var c = COL[e.b.kind];
      ctx.strokeStyle = 'rgba(120,130,110,' + .1 * depth + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(' + c.join(',') + ',' + (.55 * depth) + ')'; ctx.lineWidth = 1.2 + depth; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    });
    // nodes far to near, fully lit, no flash or pulse
    var order = nodes.slice().sort(function(a, b){ return P.get(b).z - P.get(a).z; });
    order.forEach(function(n){
      var p = P.get(n), depth = Math.min(1, Math.max(.15, 1 - p.z / 700)), kind = n.kind;
      var sz = (n.size * 22 + 6) * p.f / (scale * 1.25 + .01) * scale * 0.9;
      if (n.layer === -1) { kind = 'idle'; }
      var al = (kind === 'idle' ? .45 : .95) * depth;
      var s = sz * (n.layer === 0 ? 1.5 : 1);
      ctx.globalAlpha = Math.min(1, al);
      ctx.drawImage(sprites[kind], p.x - s, p.y - s, s * 2, s * 2);
      ctx.globalAlpha = Math.min(1, al + .1);
      var core = Math.max(1.5, s * .22);
      ctx.fillStyle = kind === 'root' ? '#f4f5ef' : 'rgba(' + COL[kind].join(',') + ',1)';
      ctx.beginPath(); ctx.arc(p.x, p.y, core, 0, 6.2832); ctx.fill();
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.font = '600 11px ui-monospace,Menlo,Consolas,monospace'; ctx.fillStyle = 'rgba(244,245,239,.9)'; ctx.textAlign = 'center';
    var rp = P.get(nodes[0]); ctx.fillText('CHANGED', rp.x, rp.y + 34 * scale * 1.4 + 6);
    /* Keep the text column quiet: erase scene pixels over it, in every drag state. */
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'destination-out';
    var lg = hero.querySelector('.legend, [class*=legend]'), maskY = .6;
    if (lg) { maskY = Math.min(.95, (lg.getBoundingClientRect().bottom - hero.getBoundingClientRect().top + 20) / H); }
    var g = mobile ? ctx.createLinearGradient(0, 0, 0, H * dpr) : ctx.createLinearGradient(0, 0, W * dpr, 0);
    if (mobile) { g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(maskY, 'rgba(0,0,0,1)'); g.addColorStop(Math.min(1, maskY + .06), 'rgba(0,0,0,0)'); }
    else { g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.56, 'rgba(0,0,0,1)'); g.addColorStop(.67, 'rgba(0,0,0,0)'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore();
  }
  size(); window.addEventListener('resize', size);
  if (typeof ResizeObserver !== 'undefined') { new ResizeObserver(size).observe(hero); }
  hero.addEventListener('pointermove', function(e){
    if (!drag) { return; }
    userYaw += (e.clientX - drag.x) * .006;
    tpitch = Math.max(-.5, Math.min(.5, tpitch + (e.clientY - drag.y) * .004));
    drag = { x: e.clientX, y: e.clientY };
    draw();
  });
  cv.addEventListener('pointerdown', function(e){ drag = { x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
  function end(){ drag = null; }
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  window.__sceneDraw = draw;
  draw();
})();

/* Waitlist form: /pricing only. Posts to /api/waitlist; falls back to mailto when the
   waitlist endpoint is not switched on, so the page never pretends a signup was saved. */
(function(){
  var box=document.getElementById('waitlist'); if(!box) return;
  var input=document.getElementById('wl-email'), hint=box.querySelector('.hint'), btn=document.getElementById('wl-button');
  if(!input||!hint||!btn) return;
  btn.addEventListener('click',function(){
    var email=input.value.trim();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){hint.className='hint err';hint.textContent='Enter a valid email address.';return;}
    btn.disabled=true; hint.className='hint'; hint.textContent='Saving...';
    fetch('/api/waitlist',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({email:email})})
      .then(function(r){ if(!r.ok) throw 0; hint.className='hint ok'; hint.textContent='Saved. We will only email you if a paid tier launches.'; })
      .catch(function(){ btn.disabled=false; hint.className='hint err'; hint.innerHTML='Could not save right now. Email us instead: <a href="mailto:devj2311@gmail.com?subject=Faultline%20waitlist">devj2311@gmail.com</a>'; });
  });
})();
