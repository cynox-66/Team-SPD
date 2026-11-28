(function(){
  // Hosted scan status comes from the server's own capabilities answer. No hardcoded flag.
  var tag=document.getElementById('hosted-tag'), st=document.getElementById('hosted-status');
  if(tag&&st){
    var set=function(cls,t,msg){tag.className='tag '+cls;tag.textContent=t;st.textContent=msg;};
    if(location.protocol==='file:'){set('warn','Not here','Hosted scanning needs the deployed site.');}
    else{fetch('/api/capabilities',{headers:{accept:'application/json'}}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(c){
      if(c&&c.github===true){set('ok','Live','Hosted scanning is on. Public repos only, size and time limits apply, shown in the scan panel.');}
      else{set('warn','Not switched on yet','Hosted scanning is not switched on. You can still scan a public repo from the local server.');}
    }).catch(function(){set('warn','Unavailable','Could not reach the scanner, so we are not claiming it works. Try the local server.');});}
  }
  document.querySelectorAll('.code button').forEach(function(b){
    b.addEventListener('click', function(){
      var pre = b.parentNode.querySelector('pre'); if(/^Fix the paths/.test(pre.textContent)){return;}
      var done = function(ok){ b.textContent = ok ? 'Copied' : 'Select + copy'; setTimeout(function(){ b.textContent = 'Copy'; }, 1800); };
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
  if (repo && node && out) {
    var render = function(){
      var r = repo.value.trim().replace(/\/+$/, ''), n = node.value.trim();
      var bad = (r && r.charAt(0) !== '/') || (n && n.charAt(0) !== '/') || /["\\\n]/.test(r + n);
      warn.textContent = bad ? 'Use absolute paths that start with / and have no quotes or backslashes.' : '';
      if(bad){out.textContent='Fix the paths above to see your config entry.';return;}
      var R = r || '<ABS_PATH_TO_REPO>', N = n || '<ABS_PATH_TO_NODE>';
      out.textContent = JSON.stringify({mcpServers:{'before-it-breaks':{command:N,args:[R+'/dist/src/m4/cli.js'],env:{PS04_SNAPSHOT_PATH:R+'/snapshot.json',PS04_VIEW_HTML:R+'/dist/web/index.html',FAULTLINE_ALLOWED_ROOTS:R}}}}, null, 2);
    };
    repo.addEventListener('input', render); node.addEventListener('input', render); render();
  }
})();
