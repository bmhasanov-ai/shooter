export function setupScreen(canvas, player, weapons, game, sound) {
  const menu = document.querySelector('main');
  const start = menu.querySelector('button');
  const label = start.querySelector('span');
  const status = menu.querySelector('p');
  const hint = status.textContent;
  const crosshair = document.querySelector('#crosshair');
  const hud = document.querySelector('#hud');
  const weapon = hud.querySelector('#weapon');
  const name = hud.querySelector('#weapon-name');
  const count = hud.querySelector('#rounds strong');
  const ammo = hud.querySelector('#ammo');
  const reload = hud.querySelector('#reload');
  const prompt = reload.querySelector('span');
  const progress = hud.querySelector('#progress');
  const marker = hud.querySelector('#marker');
  const state = { playing: false, started: false, over: false, updateHud, finish };
  const id = name => document.getElementById(name);
  const write = (node,value) => {
    if (node.textContent!==String(value)) node.textContent=value;
  };
  const grenadeCount=id('grenades').querySelector('strong');
  const volume=id('volume');
  function showVolume() {
    volume.value=sound.volume;
    volume.style.setProperty('--level',sound.volume+'%');
    id('volume-level').value=sound.volume+'%';
    volume.setAttribute('aria-valuetext',sound.volume+'%');
  }
  showVolume();
  volume.addEventListener('input',()=>{
    sound.setVolume(volume.valueAsNumber);
    showVolume();
  });
  function finish() {
    state.over=true;
    write(id('total'),game.score);
    write(id('record'),game.best);
    write(id('last-wave'),game.wave);
    write(id('kills'),game.kills);
    showMenu();
    if (document.pointerLockElement===canvas) document.exitPointerLock();
  }
  let lastCount, lastIndex;

  function updateHud() {
    for(const key of ['health','armor']) {
      const field=id(key);
      write(field,game[key]);
      field.nextElementSibling.firstElementChild.style.width=game[key]+'%';
    }
    write(grenadeCount,game.grenades);
    write(id('wave'),game.wave);
    write(id('left'),game.pending+game.active.length);
    write(id('score'),game.score);
    id('danger').style.opacity=game.hurt/.48;
    id('vitals').classList.toggle('critical',game.health<=30);
    write(id('bonus'),game.bonusTime>0?game.bonus:'');
    const banner=game.wait ? 'Следующая волна через '+Math.ceil(game.wait) :
      game.announce>0 ? 'Волна '+game.wave+(game.boss?'   /   Босс':'') : '';
    write(id('announcement'),banner);
    const boss=id('boss');
    boss.hidden=!game.boss;
    if(game.boss) {
      write(boss.firstElementChild,'Босс   '+game.boss.hp+' / '+game.wave);
      boss.lastElementChild.style.width=100*game.boss.hp/game.wave+'%';
    }
    const {index, aim, kick, hitMarker, reloadLeft} = weapons;
    const left = weapons.ammo[index];
    if (left !== lastCount || index !== lastIndex) {
      name.textContent = index ? 'АВТОМАТ' : 'ПИСТОЛЕТ';
      count.textContent = left;
      ammo.style.transform = 'scaleX(' + left / 30 + ')';
      weapon.classList.toggle('low',left <= 5);
      lastCount = left;
      lastIndex = index;
    }
    crosshair.style.setProperty('--gap', (7 - 4*aim + 12*kick) + 'px');
    crosshair.style.setProperty('--length', (8 - 8*aim) + 'px');
    crosshair.classList.toggle('ads',aim > .85);
    marker.hidden = hitMarker <= 0;
    reload.hidden = !reloadLeft && left !== 0;
    if (!reload.hidden) {
      const caption = reloadLeft ? 'ПЕРЕЗАРЯДКА' : '[R] ПЕРЕЗАРЯДИТЬ';
      if (prompt.textContent !== caption) prompt.textContent = caption;
      progress.style.transform = 'scaleX(' + (reloadLeft ? 1-reloadLeft/1.5 : 0) + ')';
    }
  }

  function showMenu() {
    state.playing = false;
    if (!state.over) sound.stop();
    player.clear();
    menu.hidden = false;
    weapons.clear();
    hud.hidden = true;
    id('result').hidden=!state.over;
    id('instructions').hidden=id('controls').hidden=state.over;
    label.textContent = state.over ? 'Ещё раз' : state.started ? 'Продолжить' : 'Начать игру';
    status.textContent=state.over ? 'Новая игра начнётся с первой волны.' : hint;
  }
  function failed() {
    showMenu();
    status.textContent = 'Браузер не захватил мышь. Нажмите кнопку ещё раз.';
  }

  start.disabled = false;
  showMenu();
  start.onclick = async () => {
    sound.stop();
    sound.unlock();
    try {
      await canvas.requestPointerLock();
    } catch { failed(); }
  };
  document.addEventListener('pointerlockerror', failed);
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas) return showMenu();
    if(!state.started || state.over) {
      // The first input can be delivered before the pointerlockchange event.
      const {held,press,aiming}=weapons;
      game.reset();
      Object.assign(weapons,{held,press,aiming});
    }
    state.over=false;
    state.playing = state.started = true;
    menu.hidden = true;
    updateHud();
    hud.hidden = false;
    status.textContent = hint;
  });
  window.addEventListener('blur', () => {
    player.clear();
    if (state.playing) document.exitPointerLock();
  });
  window.addEventListener('mousemove', e => {
    const scale = 1 - weapons.aim*.35;
    if (state.playing) player.look(e.movementX*scale, e.movementY*scale);
  });
  document.addEventListener('mousedown', e => {
    // Capture the first click even if pointerlockchange is still queued.
    if (document.pointerLockElement !== canvas) return;
    if (e.button === 0) weapons.trigger(true);
    if (e.button === 2) weapons.aiming = true;
  });
  document.addEventListener('mouseup', e => {
    if (e.button === 0) weapons.trigger(false);
    if (e.button === 2) weapons.aiming = false;
  });
  window.addEventListener('wheel', e => {
    if (!state.playing || !e.deltaY) return;
    e.preventDefault();
    weapons.select(1-weapons.index);
  }, {passive:false});
  window.addEventListener('keydown', e => {
    if (state.playing) {
      if (e.code === 'Escape') document.exitPointerLock();
      if (e.code === 'KeyG' && !e.repeat) game.shots.grenade();
      if (['Digit1','Digit2','KeyR'].includes(e.code)) {
        e.preventDefault();
        if (e.repeat) return;
        if (e.code === 'KeyR') weapons.reload();
        else weapons.select(e.code === 'Digit1' ? 0 : 1);
      }
      if (/^(Key[WASD]|Space|Shift|Control)/.test(e.code)) {
        e.preventDefault();
        player.key(e.code, true);
      }
    } else if (e.code === 'Enter' && !e.repeat) {
      e.preventDefault();
      start.click();
    }
  });
  window.addEventListener('keyup', e => player.key(e.code, false));
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  return state;
}
