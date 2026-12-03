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

/* Landing hero: a field of floating glass cubes drawn on a canvas with plain
   perspective maths. No libraries, no network. The scene is still until the user
   drags it: no autoplay, no pulsing, no automatic rotation, no hover tilt.
   Reduced-motion safe by construction. Guarded: does nothing on pages without #scene. */
(function(){
  var cv = document.getElementById('scene');
  if (!cv || !cv.getContext) { return; }
  var ctx = cv.getContext('2d');
  var hero = cv.parentNode;
  var seed = 11;
  function rnd(){ seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var LIME = [213,255,64], ICE = [228,238,255], DIM = [120,130,110];
  // unit cube vertices and faces (two triangles-worth of indices per face)
  var V = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
  var F = [[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,3,7,4]];
  var cubes = [];
  // one bright "changed" cube near the middle of the field
  cubes.push({ x: 0, y: -10, z: 0, s: 46, rx: .5, ry: .7, rz: .2, tone: 'root' });
  for (var i = 0; i < 24; i++) {
    var ang = rnd() * 6.283, rr = 170 + rnd() * 300, h = (rnd() - .5) * 320;
    var tone = rnd() < .30 ? 'ice' : (rnd() < .58 ? 'lime' : 'dim');
    cubes.push({
      x: Math.cos(ang) * rr, y: h, z: Math.sin(ang) * rr,
      s: 22 + rnd() * 48,
      rx: rnd() * 3.14, ry: rnd() * 3.14, rz: rnd() * 3.14,
      tone: tone
    });
  }
  var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, scale = 1, mobile = false;
  function size(){
    var r = hero.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    cv.width = W * dpr; cv.height = H * dpr; mobile = W < 820;
    cx = mobile ? W * .5 : W * .60; cy = H * .46; scale = Math.min(1.15, Math.max(.6, W / 1250));
    if (typeof draw === 'function') { draw(); }
  }
  var yaw = .35, pitch = .28, userYaw = 0, tpitch = 0, drag = null;
  var D = 720;
  function proj(p, cyaw, syaw, cp, sp){
    var x = p.x * cyaw - p.z * syaw, z = p.x * syaw + p.z * cyaw, y = p.y;
    var y2 = y * cp - z * sp, z2 = y * sp + z * cp;
    var f = 860 * scale / (z2 + D);
    return { x: cx + x * f, y: cy + y2 * f, z: z2, f: f };
  }
  function rot(v, rx, ry, rz){
    var c1 = Math.cos(rx), s1 = Math.sin(rx), c2 = Math.cos(ry), s2 = Math.sin(ry), c3 = Math.cos(rz), s3 = Math.sin(rz);
    var y = v[1] * c1 - v[2] * s1, z = v[1] * s1 + v[2] * c1;
    var x = v[0] * c2 + z * s2; z = -v[0] * s2 + z * c2;
    var x2 = x * c3 - y * s3; y = x * s3 + y * c3;
    return [x2, y, z];
  }
  function toneCol(tone){
    if (tone === 'root') return LIME;
    if (tone === 'ice') return ICE;
    if (tone === 'lime') return LIME;
    return DIM;
  }
  function draw(){
    var a0 = yaw + userYaw, p0 = pitch + tpitch;
    var cyaw = Math.cos(a0), syaw = Math.sin(a0), cp = Math.cos(p0), sp = Math.sin(p0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    // floor grid (static), lime tinted like the old scene
    var fy = 250; ctx.lineWidth = 1;
    for (var g = -8; g <= 8; g++) {
      var gg = g * 70;
      [[ -560, gg, 560, gg ], [ gg, -560, gg, 560 ]].forEach(function(s){
        var A = proj({ x: s[0], y: fy, z: s[1] }, cyaw, syaw, cp, sp), B = proj({ x: s[2], y: fy, z: s[3] }, cyaw, syaw, cp, sp);
        var al = Math.max(0, .15 - Math.abs(g) * .016);
        ctx.strokeStyle = 'rgba(213,255,64,' + al + ')'; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
      });
    }
    // collect all faces across cubes for one painter's sort
    var faces = [];
    cubes.forEach(function(cb){
      var col = toneCol(cb.tone);
      var pts = V.map(function(v){
        var r = rot([v[0] * cb.s, v[1] * cb.s, v[2] * cb.s], cb.rx + userYaw * .15, cb.ry, cb.rz);
        return proj({ x: cb.x + r[0], y: cb.y + r[1], z: cb.z + r[2] }, cyaw, syaw, cp, sp);
      });
      F.forEach(function(f, fi){
        // face normal from three rotated verts (pre-projection, approximate with screen z)
        var zAvg = (pts[f[0]].z + pts[f[1]].z + pts[f[2]].z + pts[f[3]].z) / 4;
        // shading from face index and depth
        var light = .35 + .65 * Math.max(0, Math.cos(fi * 1.05 + cb.rx));
        var depth = .35 + .65 * Math.min(1, Math.max(.12, 1 - zAvg / 750));
        faces.push({ pts: [pts[f[0]], pts[f[1]], pts[f[2]], pts[f[3]]], z: zAvg, col: col, light: light, depth: depth, root: cb.tone === 'root' });
      });
    });
    faces.sort(function(a, b){ return b.z - a.z; });
    faces.forEach(function(fc){
      var c = fc.col, d = fc.depth;
      var fillA = (fc.root ? .45 : (fc.col === ICE ? .22 : (fc.col === LIME ? .14 : .07))) * fc.light * d;
      var edgeA = (fc.root ? 1 : .95) * fc.light * d;
      ctx.beginPath();
      ctx.moveTo(fc.pts[0].x, fc.pts[0].y);
      for (var i = 1; i < 4; i++) { ctx.lineTo(fc.pts[i].x, fc.pts[i].y); }
      ctx.closePath();
      ctx.fillStyle = 'rgba(' + c.join(',') + ',' + fillA.toFixed(3) + ')';
      ctx.fill();
      // soft wide edge, then crisp edge
      ctx.strokeStyle = 'rgba(' + c.join(',') + ',' + (edgeA * .30).toFixed(3) + ')'; ctx.lineWidth = 3.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(' + c.join(',') + ',' + edgeA.toFixed(3) + ')'; ctx.lineWidth = 1.1; ctx.stroke();
    });
    // glow core on the root cube
    var rp = proj(cubes[0], cyaw, syaw, cp, sp);
    var grd = ctx.createRadialGradient(rp.x, rp.y, 0, rp.x, rp.y, 90 * rp.f);
    grd.addColorStop(0, 'rgba(213,255,64,.5)'); grd.addColorStop(1, 'rgba(213,255,64,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = grd; ctx.fillRect(rp.x - 90 * rp.f, rp.y - 90 * rp.f, 180 * rp.f, 180 * rp.f);
    ctx.globalCompositeOperation = 'source-over';
    ctx.font = '600 11px ui-monospace,Menlo,Consolas,monospace'; ctx.fillStyle = 'rgba(244,245,239,.85)'; ctx.textAlign = 'center';
    ctx.fillText('CHANGED', rp.x, rp.y + 60 * scale);
    /* Keep the text column quiet: erase scene pixels over it, in every drag state. */
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'destination-out';
    var lg = hero.querySelector('.legend, [class*=legend]'), maskY = .6;
    if (lg) { maskY = Math.min(.95, (lg.getBoundingClientRect().bottom - hero.getBoundingClientRect().top + 20) / H); }
    var g2 = mobile ? ctx.createLinearGradient(0, 0, 0, H * dpr) : ctx.createLinearGradient(0, 0, W * dpr * .40, 0);
    if (mobile) { g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(maskY, 'rgba(0,0,0,1)'); g2.addColorStop(Math.min(1, maskY + .06), 'rgba(0,0,0,0)'); }
    else { g2.addColorStop(0, 'rgba(0,0,0,.96)'); g2.addColorStop(.72, 'rgba(0,0,0,.88)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); }
    ctx.fillStyle = g2; ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore();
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
