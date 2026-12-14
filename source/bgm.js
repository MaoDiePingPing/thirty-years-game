/* ============================================================
   三十年 · 国乐
   按国家放各自的曲子，政体一变，曲子跟着变调。
   全部用 Web Audio 现场合成：不依赖任何音频文件，也就不存在版权和加载问题。
   民主国家是原调；军政府、独裁、神权会降成小调、放慢，再加上一层压着的低音。
   ============================================================ */
(function(){
  if(typeof document === 'undefined' || typeof window === 'undefined') return;
  var AC = window.AudioContext || window.webkitAudioContext;
  if(!AC) return;

  var ctx = null, master = null, droneGain = null;
  var playing = false, timer = null, step = 0, tune = null, mood = 'plain';
  var lastKey = '';

  /* ---------- 音高 ---------- */
  var SCALE = [0, 2, 4, 5, 7, 9, 11];
  function sem(d){
    var s = String(d), oct = 0, flat = false;
    if(s.indexOf('^') >= 0){ oct = 12; s = s.replace(/\^/g, ''); }
    if(s.indexOf('v') >= 0){ oct = -12; s = s.replace(/v/g, ''); }
    if(s.charAt(0) === 'b'){ flat = true; s = s.slice(1); }
    var n = (parseInt(s, 10) - 1) % 7;
    if(n < 0) n += 7;
    var v = SCALE[n] + oct;
    if(flat) v -= 1;
    if(mood === 'dark'){
      // 小调化：三、六、七级降半音，同一段旋律听起来就沉下去了
      if(n === 2 || n === 5 || n === 6) v -= 1;
    }
    return v;
  }
  function hz(midi){ return 440 * Math.pow(2, (midi - 69) / 12); }

  /* ---------- 曲子 ----------
     每个曲子只记骨干音，节奏也写得粗。这是背景，不是录音。 */
  var TUNES = {
    cn: { root: 60, bpm: 66, name: '茉莉花',
      n: '3 3 5 6 1^ 1^ 6 5 5 6 5 3 3 5 6 1^ 1^ 6 5 5 6 5 5 6 5 3 2 3 5 3 2 1 2 1',
      d: [1,1,1,1,1.5,0.5,1,1,0.5,0.5,2, 1,1,1,1,1.5,0.5,1,1,0.5,0.5,2, 1,1,1,1,1,2, 1,1,1,1,2,2,4] },
    us: { root: 60, bpm: 74, name: '星条旗',
      n: '5 3 3 4 5 1^ 7 5 3 2 1 2 3 4 5 3 3 2 1 5v 5 6 7 1^ 2^ 1^ 7 5',
      d: [1,2,1,1,1,3,1.5,0.5,2,1,1,1,1,1,2, 1,1,1,2,2, 1,1,1,1,1,1,1.5,0.5,3] },
    fr: { root: 62, bpm: 86, name: '马赛曲',
      n: '1 1 1 5 1^ 1^ 1^ 5 3 2 1 1 1 5 1^ 1^ 1^ 5 3 2',
      d: [1,1,1,1,1.5,0.5,1,1,1,1,2, 1,1,1,1,1.5,0.5,1,1,3] },
    de: { root: 58, bpm: 70, name: '德意志之歌',
      n: '3 3 4 5 5 4 3 2 1 1 2 3 3 2 2',
      d: [1,1,1,2,1,1,1,1,2,1,1,1,2,1,3] },
    gb: { root: 60, bpm: 68, name: '天佑国王',
      n: '1 2 3 1 2 3 4 3 2 1 2 3 2v 5 4 3 2 1',
      d: [1,1,2,1,1,1,1,1,1,2,1,1,2,1,1,1,1,3] },
    jp: { root: 62, bpm: 54, name: '君之代',
      n: '3 2 1 2 3 3 2 1 2 2 1 2 3 2 1 2 1',
      d: [2,1,1,4, 1,1,1,1,4, 1,1,1,1,1,1,2,4] },
    ru: { root: 57, bpm: 62, name: '三套车',
      n: '6v 1 2 3 3 2 1 6v 5v 6v 1 2 3 2 1',
      d: [2,1,1,2,1,1,1,2,2, 1,1,1,2,1,3] },
    in: { root: 60, bpm: 60, name: '人民的意志',
      n: '5 5 6 5 3 2 1 2 3 5 6 5 3 2 3 5 3 2 1',
      d: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,1,1,1,3] },
    br: { root: 62, bpm: 78, name: '巴西国歌',
      n: '1 1 2 3 5 3 2 1 2 3 2 1 1v 5 3 2 1',
      d: [1,1,1,2,1,1,1,1,1,1,1,2,1,1,1,1,3] },
    def: { root: 60, bpm: 64, name: '公文',
      n: '1 2 3 2 1 5v 1 3 5 3 2 1 2 1',
      d: [1,1,2,1,2,2,1,1,2,1,1,2,1,3] }
  };

  var BY_NAME = {
    '乾国':'cn', '美国':'us', '法国':'fr', '德国':'de', '英国':'gb',
    '日本':'jp', '俄罗斯':'ru', '印度':'in', '巴西':'br'
  };
  // 名字相近但世界表里写法不同的，再补一层
  var BY_HINT = [
    [/乾国|中华/, 'cn'], [/美国|美利坚/, 'us'], [/俄罗斯|苏联|俄国/, 'ru'],
    [/法国/, 'fr'], [/德国/, 'de'], [/英国/, 'gb'], [/日本/, 'jp'],
    [/印度/, 'in'], [/巴西/, 'br']
  ];

  var GOOD_REGIME = {'民主宪政':1, '自由放任':1, '技术官僚':1, '世袭君主':1};
  var DARK_REGIME = {'军政府':1, '神权国家':1, '独裁':1, 'unitary_syncretic':0};

  function tuneFor(name){
    if(!name) return 'def';
    if(BY_NAME[name]) return BY_NAME[name];
    for(var i = 0; i < BY_HINT.length; i++) if(BY_HINT[i][0].test(name)) return BY_HINT[i][1];
    return 'def';
  }
  function moodFor(regime){
    if(DARK_REGIME[regime]) return 'dark';
    if(GOOD_REGIME[regime]) return 'plain';
    return 'plain';
  }

  /* ---------- 声音 ---------- */
  function ensure(){
    if(ctx) return ctx;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.18;
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    master.connect(lp);
    lp.connect(ctx.destination);

    droneGain = ctx.createGain();
    droneGain.gain.value = 0;
    droneGain.connect(master);
    return ctx;
  }

  function voice(f, t, dur, gain, type){
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'triangle';
    o.frequency.value = f;
    var a = 0.02, r = Math.min(0.5, dur * 0.5);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + a);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur + r);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + r + 0.05);
  }

  function setDrone(rootMidi, on){
    if(!ctx) return;
    if(!on){ droneGain.gain.setTargetAtTime(0, ctx.currentTime, 0.6); return; }
    droneGain.gain.setTargetAtTime(0.05, ctx.currentTime, 1.2);
  }

  function startDrone(rootMidi){
    ensure();
    // 低音持续音：一层压着的底噪，让小调的曲子更像压着人
    var f = hz(rootMidi - 24);
    var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    var o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 1.5;
    var o2g = ctx.createGain(); o2g.gain.value = 0.35;
    o.connect(droneGain); o2.connect(o2g); o2g.connect(droneGain);
    o.start(); o2.start();
    droneGain.gain.value = 0;
  }

  function loop(){
    if(!playing || !tune || !ctx) return;
    var i = step % tune.d.length;
    var deg = tune.n.split(/\s+/)[i];
    var beats = tune.d[i];
    var bpm = tune.bpm * (mood === 'dark' ? 0.78 : 1);
    var beat = 60 / bpm;
    var dur = beats * beat * 0.92;
    var t = ctx.currentTime + 0.02;

    if(deg && deg !== '0'){
      var m = tune.root + sem(deg);
      voice(hz(m), t, dur, 0.30);
      // 弱一点的上八度泛音，像老唱片
      voice(hz(m + 12), t, dur * 0.9, 0.06, 'sine');
    }
    step++;
    var gap = beats * beat;
    timer = setTimeout(loop, gap * 1000);
  }

  function stop(){
    playing = false;
    if(timer){ clearTimeout(timer); timer = null; }
    if(droneGain) droneGain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    var b = document.getElementById('bgmBtn');
    if(b) b.innerHTML = '乐 · 停';
  }

  function play(key, m){
    ensure();
    if(ctx.state === 'suspended') ctx.resume();
    tune = TUNES[key] || TUNES.def;
    mood = m || 'plain';
    if(!playing){
      playing = true;
      startDrone(tune.root);
      loop();
    } else {
      if(timer){ clearTimeout(timer); timer = null; }
      loop();
    }
    setDrone(tune.root, mood === 'dark');
    var b = document.getElementById('bgmBtn');
    if(b) b.innerHTML = '乐 · ' + tune.name + (mood === 'dark' ? '（变调）' : '');
  }

  /* ---------- 挂上界面 ---------- */
  var css = '#bgmBtn{position:fixed;right:12px;bottom:12px;z-index:60;background:var(--paper);' +
    'border:1px solid var(--ink);padding:5px 9px;font-family:var(--serif);font-size:11px;' +
    'color:var(--ink2);cursor:pointer;letter-spacing:.06em;box-shadow:2px 2px 0 var(--line)}' +
    '#bgmBtn:hover{background:var(--paper2);color:var(--ink)}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  var btn = document.createElement('div');
  btn.id = 'bgmBtn';
  btn.textContent = '乐 · 停';
  document.body.appendChild(btn);

  btn.addEventListener('click', function(){
    if(playing){ stop(); return; }
    var g = (typeof G !== 'undefined') ? G : null;
    if(!g || !g.countries || !g.countries[0]){ play('def', 'plain'); return; }
    var c = g.countries[0];
    play(tuneFor(c.name), moodFor(c.regime));
  });

  // 换国家 / 换政体，曲子跟着换。不主动出声，等玩家点。
  setInterval(function(){
    var g = (typeof G !== 'undefined') ? G : null;
    if(!g || !g.countries || !g.countries[0]) return;
    var c = g.countries[0];
    var k = c.name + '|' + c.regime;
    if(k === lastKey) return;
    lastKey = k;
    if(!playing) return;
    play(tuneFor(c.name), moodFor(c.regime));
  }, 1200);

  window.BGM = { play: play, stop: stop, isOn: function(){ return playing; } };
})();