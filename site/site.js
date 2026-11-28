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
