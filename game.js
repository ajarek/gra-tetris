;(() => {
  "use strict"
  const $ = (id) => document.getElementById(id)
  document
    .querySelector(".layout")
    .insertAdjacentHTML(
      "beforebegin",
      '<div id="stats"><span>Wynik <b id="ms">0</b></span><span>Poziom <b id="ml">1</b></span><span>Linie <b id="mn">0</b></span></div>',
    )
  const shapes = [
    [[1, 1, 1, 1]],
    [
      [1, 1],
      [1, 1],
    ],
    [
      [0, 1, 0],
      [1, 1, 1],
    ],
    [
      [0, 1, 1],
      [1, 1, 0],
    ],
    [
      [1, 1, 0],
      [0, 1, 1],
    ],
    [
      [1, 0, 0],
      [1, 1, 1],
    ],
    [
      [0, 0, 1],
      [1, 1, 1],
    ],
  ]
  const colors = [
    "#39e9fa",
    "#ffe04b",
    "#b875ff",
    "#48f59a",
    "#ff5278",
    "#538bff",
    "#ff9e43",
  ]
  const board = $("board"),
    ctx = board.getContext("2d")
  const empty = () => Array.from({ length: 20 }, () => Array(10).fill(-1))
  let grid = empty(),
    piece = null,
    queue = [],
    held = null,
    canHold = true,
    state = "ready",
    score = 0,
    lines = 0,
    level = 1,
    best = 0,
    muted = false,
    audioCtx = null,
    last = 0,
    elapsed = 0,
    flash = 0,
    particles = []
  try {
    best = Number(localStorage.getItem("neon-best")) || 0
    muted = localStorage.getItem("neon-muted") === "1"
  } catch {}
  function sound(freq, dur = 0.07, type = "sine") {
    if (muted) return
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)()
      if (audioCtx.state === "suspended") audioCtx.resume()
      const o = audioCtx.createOscillator(),
        g = audioCtx.createGain(),
        t = audioCtx.currentTime
      o.type = type
      o.frequency.value = freq
      g.gain.setValueAtTime(0.055, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + dur)
      o.connect(g)
      g.connect(audioCtx.destination)
      o.start(t)
      o.stop(t + dur)
    } catch {}
  }
  function refill() {
    if (queue.length >= 7) return
    let bag = [0, 1, 2, 3, 4, 5, 6]
    for (let i = 6; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1))
      ;[bag[i], bag[j]] = [bag[j], bag[i]]
    }
    queue.push(...bag)
  }
  function create(id) {
    let m = shapes[id].map((r) => r.slice())
    return { id, m, x: Math.floor((10 - m[0].length) / 2), y: 0 }
  }
  function valid(m, x, y) {
    return m.every((r, dy) =>
      r.every(
        (v, dx) =>
          !v ||
          (x + dx >= 0 &&
            x + dx < 10 &&
            y + dy < 20 &&
            (y + dy < 0 || grid[y + dy][x + dx] === -1)),
      ),
    )
  }
  function spawn() {
    refill()
    piece = create(queue.shift())
    refill()
    canHold = true
    if (!valid(piece.m, piece.x, piece.y)) finish()
  }
  function finish() {
    state = "over"
    if (score > best) {
      best = score
      try {
        localStorage.setItem("neon-best", best)
      } catch {}
    }
    update()
    overlay("Koniec gry", "Wynik: " + score, "Zagraj ponownie")
    sound(180, 0.4, "triangle")
  }
  function overlay(title, hint, button) {
    $("message").textContent = title
    $("hint").textContent = hint
    $("start").textContent = button
    $("overlay").hidden = false
  }
  function start() {
    if (state === "paused") {
      state = "playing"
    } else {
      grid = empty()
      queue = []
      held = null
      score = 0
      lines = 0
      level = 1
      particles = []
      flash = 0
      state = "playing"
      spawn()
    }
    elapsed = 0
    last = 0
    $("overlay").hidden = true
    $("pause").textContent = "Ⅱ Pauza"
    update()
    sound(520)
  }
  function update() {
    if (score > best) {
      best = score
      try {
        localStorage.setItem("neon-best", best)
      } catch {}
    }
    for (const [id, v] of Object.entries({
      score,
      best,
      level,
      lines,
      ms: score,
      ml: level,
      mn: lines,
    }))
      $(id).textContent = v.toLocaleString("pl-PL")
  }
  function move(dx) {
    if (valid(piece.m, piece.x + dx, piece.y)) {
      piece.x += dx
      sound(290, 0.035)
      return true
    }
    return false
  }
  function rotate() {
    let m = piece.m[0].map((_, i) => piece.m.map((r) => r[i]).reverse())
    for (const [dx, dy] of [
      [0, 0],
      [-1, 0],
      [1, 0],
      [-2, 0],
      [2, 0],
      [0, -1],
    ]) {
      if (valid(m, piece.x + dx, piece.y + dy)) {
        piece.m = m
        piece.x += dx
        piece.y += dy
        sound(420, 0.06)
        return
      }
    }
  }
  function lock() {
    for (let y = 0; y < piece.m.length; y++)
      for (let x = 0; x < piece.m[y].length; x++)
        if (piece.m[y][x]) {
          if (piece.y + y < 0) {
            finish()
            return
          }
          grid[piece.y + y][piece.x + x] = piece.id
        }
    let cleared = 0
    for (let y = 19; y >= 0; y--) {
      if (grid[y].every((v) => v >= 0)) {
        for (let x = 0; x < 10; x++)
          for (let k = 0; k < 3; k++)
            particles.push({
              x: x * 30 + 15,
              y: y * 30 + 15,
              vx: (Math.random() - 0.5) * 140,
              vy: -Math.random() * 160,
              life: 0.55,
              c: colors[grid[y][x]],
            })
        grid.splice(y, 1)
        grid.unshift(Array(10).fill(-1))
        cleared++
        y++
      }
    }
    if (cleared) {
      score += [0, 100, 300, 500, 800][cleared] * level
      lines += cleared
      level = 1 + Math.floor(lines / 10)
      flash = 0.15
      sound(600 + cleared * 120, 0.22, "triangle")
    } else sound(210, 0.06)
    spawn()
    update()
  }
  function down(manual) {
    if (valid(piece.m, piece.x, piece.y + 1)) {
      piece.y++
      if (manual) {
        score++
        update()
      }
    } else lock()
  }
  function action(a) {
    if (a === "pause") {
      if (state === "playing") {
        state = "paused"
        overlay("Pauza", "Odpocznij chwilę.", "Wznów")
        $("pause").textContent = "▶ Wznów"
      } else if (state === "paused") start()
      return
    }
    if (state !== "playing") return
    if (a === "left") move(-1)
    if (a === "right") move(1)
    if (a === "rotate") rotate()
    if (a === "down") down(true)
    if (a === "drop") {
      let d = 0
      while (valid(piece.m, piece.x, piece.y + 1)) {
        piece.y++
        d++
      }
      score += d * 2
      lock()
    }
    if (a === "hold" && canHold) {
      let old = piece.id
      if (held === null) {
        spawn()
      } else {
        piece = create(held)
        if (!valid(piece.m, piece.x, piece.y)) finish()
      }
      held = old
      canHold = false
      sound(360, 0.1)
    }
  }
  function block(c, x, y, s, id, alpha = 1) {
    const col = colors[id], gap = s * 0.045, d = s * 0.22
    const l = x + gap, r = x + s - gap - d, top = y + gap + d, bottom = y + s - gap
    function face(points, fill) {
      c.beginPath()
      c.moveTo(...points[0])
      points.slice(1).forEach(p => c.lineTo(...p))
      c.closePath()
      c.fillStyle = fill
      c.fill()
      c.strokeStyle = "#10152b88"
      c.lineWidth = Math.max(0.7, s * 0.025)
      c.stroke()
    }
    c.save()
    c.globalAlpha = alpha
    face([[l,top],[l+d,top-d],[r+d,top-d],[r,top]], col)
    face([[l,top],[l+d,top-d],[r+d,top-d],[r,top]], "#ffffff55")
    face([[r,top],[r+d,top-d],[r+d,bottom-d],[r,bottom]], col)
    face([[r,top],[r+d,top-d],[r+d,bottom-d],[r,bottom]], "#090d30aa")
    face([[l,top],[r,top],[r,bottom],[l,bottom]], col)
    const shine = c.createLinearGradient(l, top, r, bottom)
    shine.addColorStop(0, "#ffffff44")
    shine.addColorStop(0.55, "#ffffff00")
    shine.addColorStop(1, "#10123b55")
    face([[l,top],[r,top],[r,bottom],[l,bottom]], shine)
    c.restore()
  }  function drawM(c, m, x, y, s, id, alpha) {
    m.forEach((r, dy) =>
      r.forEach((v, dx) => {
        if (v) block(c, (x + dx) * s, (y + dy) * s, s, id, alpha)
      }),
    )
  }
  function preview(id, t) {
    let c = $(id).getContext("2d")
    c.clearRect(0, 0, 120, 96)
    if (t == null) return
    let m = shapes[t],
      s = 24
    drawM(c, m, (120 / s - m[0].length) / 2, (96 / s - m.length) / 2, s, t, 1)
  }
  function frame(t) {
    let dt = last ? Math.min((t - last) / 1000, 0.05) : 0
    last = t
    if (state === "playing") {
      elapsed += dt
      let speed = Math.max(0.075, 0.8 * Math.pow(0.82, level - 1))
      if (elapsed >= speed) {
        elapsed = 0
        down(false)
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, board.width, board.height)
    ctx.fillStyle = "#10172c"
    ctx.fillRect(0, 0, board.width, board.height)
    function wall(points, color) {
      ctx.beginPath()
      ctx.moveTo(...points[0])
      points.slice(1).forEach(p => ctx.lineTo(...p))
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
      ctx.strokeStyle = "#49648a"
      ctx.lineWidth = 1
      ctx.stroke()
    }
    wall([[18,24],[30,12],[330,12],[318,24]], "#354769")
    wall([[318,24],[330,12],[330,612],[318,624]], "#202f50")
    wall([[18,624],[30,612],[330,612],[318,624]], "#293958")
    ctx.save()
    ctx.translate(18,24)
    ctx.fillStyle = "#0b1021"
    ctx.fillRect(0, 0, 300, 600)
    ctx.strokeStyle = "#26314a"
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = 0; x <= 300; x += 30) {
      ctx.moveTo(x + 0.5, 0)
      ctx.lineTo(x + 0.5, 600)
    }
    for (let y = 0; y <= 600; y += 30) {
      ctx.moveTo(0, y + 0.5)
      ctx.lineTo(300, y + 0.5)
    }
    ctx.stroke()
    grid.forEach((r, y) =>
      r.forEach((v, x) => {
        if (v >= 0) block(ctx, x * 30, y * 30, 30, v)
      }),
    )
    if (piece && state !== "ready" && state !== "over") {
      let y = piece.y
      while (valid(piece.m, piece.x, y + 1)) y++
      drawM(ctx, piece.m, piece.x, y, 30, piece.id, 0.2)
      drawM(ctx, piece.m, piece.x, piece.y, 30, piece.id, 1)
    }
    particles = particles.filter((p) => p.life > 0)
    for (let p of particles) {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 300 * dt
      ctx.globalAlpha = Math.max(0, p.life / 0.55)
      ctx.fillStyle = p.c
      ctx.fillRect(p.x, p.y, 5, 5)
    }
    ctx.globalAlpha = 1
    if (flash > 0) {
      flash -= dt
      ctx.fillStyle = "#ffffff33"
      ctx.fillRect(0, 0, 300, 600)
    }
    ctx.restore()
    preview("next", queue[0])
    preview("hold", held)
    requestAnimationFrame(frame)
  }
  $("start").onclick = start
  $("pause").onclick = () => action("pause")
  function soundLabel() {
    $("sound").textContent = muted ? "♫ Wyłączony" : "♫ Dźwięk"
  }
  $("sound").onclick = () => {
    muted = !muted
    try {
      localStorage.setItem("neon-muted", muted ? "1" : "0")
    } catch {}
    soundLabel()
    if (!muted) sound(500)
  }
  const keys = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "rotate",
    ArrowDown: "down",
    " ": "drop",
    c: "hold",
    C: "hold",
    p: "pause",
    P: "pause",
    Escape: "pause",
  }
  document.addEventListener("keydown", (e) => {
    let a = keys[e.key]
    if (a && !(e.target.tagName === "BUTTON" && e.key === " ")) {
      e.preventDefault()
      if (e.repeat && ["drop", "hold", "pause", "rotate"].includes(a)) return
      action(a)
    }
  })
  document.querySelectorAll("[data-act]").forEach((b) =>
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault()
      action(b.dataset.act)
    }),
  )
  soundLabel()
  update()
  requestAnimationFrame(frame)
})()


