"use strict";
/* Skyward Vale main loop: input, pseudo-3D scene rendering and demo scenes. */
(function () {
  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var W = canvas.width, H = canvas.height;
  var params = new URLSearchParams(window.location.search);
  var seed = parseInt(params.get("seed") || "1", 10) || 1;
  var shot = params.get("shot") || params.get("scene") || "";
  var demo = params.get("demo") === "1" || shot !== "";
  var showHud = params.get("hud") !== "0";
  var sceneMap = { start: "chase", play: "mission", end: "landing" };
  var scene = sceneMap[shot] || shot || "chase";

  SVWorld.seedWorld(seed);
  var world = SVWorld.data;
  var plane = SVAircraft.createPlane();
  var missions = SVMissions.createState(world);
  var view = scene === "cockpit" ? "cockpit" : "chase";
  var paused = false, showHelp = false, time = 0, last = 0;
  var demoHeading = 0, demoAltitude = 345;
  var keys = {};
  var mouse = { down: false, x: W / 2, y: H / 2 };

  function placeForScene(name) {
    plane = SVAircraft.createPlane();
    missions = SVMissions.createState(world);
    if (name === "landing") {
      plane.x = 0; plane.y = 152; plane.z = -2150;
      plane.heading = 0; plane.pitch = -0.055; plane.roll = 0.03;
      plane.speed = 46; plane.throttle = 0.47; plane.gear = true;
      missions.index = 4;
      SVMissions.say(missions, "Final approach, runway 36. Gear down, gentle descent.", 9);
    } else if (name === "mission") {
      plane.x = -380; plane.y = 275; plane.z = 620;
      plane.heading = 0.08; plane.pitch = 0.015; plane.roll = -0.18;
      plane.speed = 62; plane.throttle = 0.7; plane.gear = false;
      SVMissions.say(missions, "Mission 1: thread the gold ring ahead.", 9);
    } else if (name === "cockpit") {
      plane.x = -1050; plane.y = 385; plane.z = -2350;
      plane.heading = 0.34; plane.pitch = 0.02; plane.roll = -0.1;
      plane.speed = 64; plane.throttle = 0.72; plane.gear = false;
      view = "cockpit";
    } else {
      plane.x = -980; plane.y = 345; plane.z = -2250;
      plane.heading = 0.33; plane.pitch = 0.025; plane.roll = -0.16;
      plane.speed = 62; plane.throttle = 0.7; plane.gear = false;
      SVMissions.say(missions, "Welcome to Skyward Vale. Follow the gold marker.", 9);
    }
  }
  placeForScene(scene);
  demoHeading = plane.heading;
  demoAltitude = plane.y;

  function inputState() {
    var input = {
      left: !!(keys.ArrowLeft || keys.KeyA),
      right: !!(keys.ArrowRight || keys.KeyD),
      up: !!(keys.ArrowUp || keys.KeyW),
      down: !!(keys.ArrowDown || keys.KeyS),
      throttleUp: !!(keys.ShiftLeft || keys.ShiftRight || keys.Equal || keys.NumpadAdd),
      throttleDown: !!(keys.ControlLeft || keys.ControlRight || keys.Minus || keys.NumpadSubtract),
      mouseSteer: mouse.down,
      mouseRoll: SVAircraft.clamp((mouse.x / W - 0.5) * 2.2, -1, 1),
      mousePitch: SVAircraft.clamp((0.5 - mouse.y / H) * 0.85, -0.45, 0.42)
    };
    if (demo && !mouse.down) {
      /* Gentle autopilot for staged scenes: hold the scene heading and
         altitude so screenshots stay composed, with a hint of life. */
      input.mouseSteer = true;
      var headingError = Math.atan2(Math.sin(demoHeading - plane.heading),
        Math.cos(demoHeading - plane.heading));
      input.mouseRoll = SVAircraft.clamp(headingError * 1.4, -0.28, 0.28) +
        Math.sin(time * 0.5) * 0.035;
      if (scene === "landing") {
        var glideAlt = SVAircraft.clamp((-750 - plane.z) * 0.075, 4, 170);
        input.mousePitch = SVAircraft.clamp((glideAlt - plane.y) * 0.004 - 0.045, -0.14, 0.06);
        if (plane.landed) { input.mousePitch = 0; plane.throttle = Math.max(0.1, plane.throttle - 0.003); }
      } else {
        input.mousePitch = SVAircraft.clamp((demoAltitude - plane.y) * 0.0016, -0.05, 0.06) +
          Math.sin(time * 0.6) * 0.008;
      }
    }
    return input;
  }

  function camera() {
    var fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
    if (view === "cockpit") {
      return { x: plane.x + fx * 10, y: plane.y + 7, z: plane.z + fz * 10,
        heading: plane.heading, pitch: plane.pitch, roll: plane.roll };
    }
    return { x: plane.x - fx * 58, y: plane.y + 24, z: plane.z - fz * 58,
      heading: plane.heading, pitch: plane.pitch * 0.55, roll: plane.roll };
  }

  function drawSky(cam) {
    var grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    grad.addColorStop(0, "#2f7fc4");
    grad.addColorStop(0.45, "#79b9e6");
    grad.addColorStop(0.78, "#cfeaf7");
    grad.addColorStop(1, "#f6e8c8");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    /* Sun fixed in the north-east sky. */
    var rel = Math.atan2(Math.sin(0.72 - cam.heading), Math.cos(0.72 - cam.heading));
    if (Math.abs(rel) < 1.25) {
      var sx = W / 2 + rel * W * 0.72;
      var sy = H * 0.2 + Math.sin(cam.pitch) * 120;
      var glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 150);
      glow.addColorStop(0, "rgba(255,248,205,.98)");
      glow.addColorStop(0.18, "rgba(255,224,130,.75)");
      glow.addColorStop(1, "rgba(255,224,130,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(sx, sy, 150, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff7cf";
      ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fill();
    }
    /* Distant birds for life and scale. */
    ctx.strokeStyle = "rgba(35,55,70,.65)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    for (var i = 0; i < 7; i++) {
      var bx = ((i * 173 + time * 13) % (W + 160)) - 80;
      var by = 105 + (i % 3) * 34 + Math.sin(time * 2 + i) * 5;
      var flap = Math.sin(time * 7 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
      ctx.stroke();
    }
  }

  function drawMountains(project) {
    var items = world.mountains.map(function (m) {
      return { m: m, d: Math.hypot(m.x - plane.x, m.z - plane.z) };
    }).sort(function (a, b) { return b.d - a.d; });
    items.forEach(function (item) {
      var m = item.m;
      var left = project(m.x - m.w / 2, 0, m.z);
      var right = project(m.x + m.w / 2, 0, m.z);
      var peak = project(m.x, m.h, m.z);
      if (!left || !right || !peak) return;
      var fog = Math.min(0.55, item.d / 16000);
      SVWorld.polygon(ctx, [left, peak, right], "#546b7d");
      SVWorld.polygon(ctx, [peak, right, { x: (peak.x + right.x) / 2, y: right.y }], "#43596b");
      var snowL = { x: peak.x + (left.x - peak.x) * m.snow * 0.22, y: peak.y + (left.y - peak.y) * m.snow * 0.22 };
      var snowR = { x: peak.x + (right.x - peak.x) * m.snow * 0.22, y: peak.y + (right.y - peak.y) * m.snow * 0.22 };
      SVWorld.polygon(ctx, [snowL, peak, snowR], "#f4f9fc");
      ctx.fillStyle = "rgba(210,232,245," + fog + ")";
      ctx.beginPath();
      ctx.moveTo(left.x, left.y); ctx.lineTo(peak.x, peak.y); ctx.lineTo(right.x, right.y);
      ctx.closePath(); ctx.fill();
    });
  }

  function drawFields(project) {
    /* Base ground so the near field never shows sky below the horizon. */
    var base = ctx.createLinearGradient(0, H * 0.4, 0, H);
    base.addColorStop(0, "#8db56a"); base.addColorStop(1, "#527d3d");
    ctx.fillStyle = base;
    ctx.fillRect(0, H * 0.42, W, H * 0.58);

    var patch = 700, cells = [];
    for (var ix = -14; ix <= 14; ix++) {
      for (var iz = -14; iz <= 14; iz++) {
        var cx = ix * patch + patch / 2, cz = iz * patch + patch / 2;
        var centre = project(cx, 0, cz);
        if (!centre || centre.forward > 12500) continue;
        if (centre.x < -500 || centre.x > W + 500) continue;
        cells.push({ ix: ix, iz: iz, d: centre.forward });
      }
    }
    cells.sort(function (a, b) { return b.d - a.d; });
    cells.forEach(function (cell) {
      var x1 = cell.ix * patch, z1 = cell.iz * patch;
      var pts = [project(x1, 0, z1), project(x1 + patch, 0, z1),
        project(x1 + patch, 0, z1 + patch), project(x1, 0, z1 + patch)];
      if (pts.indexOf(null) >= 0) return;
      SVWorld.polygon(ctx, pts, SVWorld.fieldColor(cell.ix, cell.iz));
      var fog = Math.max(0, Math.min(0.5, (cell.d - 2600) / 11000));
      if (fog > 0.02) {
        ctx.fillStyle = "rgba(205,231,246," + fog + ")";
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        pts.slice(1).forEach(function (p) { ctx.lineTo(p.x, p.y); });
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = "rgba(70,95,45,.28)"; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      pts.slice(1).forEach(function (p) { ctx.lineTo(p.x, p.y); });
      ctx.closePath(); ctx.stroke();
    });
  }

  function drawWater(project) {
    /* Northern sea beyond the coast. */
    for (var z = world.coastZ; z < 7000; z += 350) {
      SVWorld.groundQuad(ctx, project, -7000, z, 7000, z + 350, z === world.coastZ ? "#e4d29a" : "#3d86b8", 1);
    }
    /* Lake with a pale shore. */
    [1.08, 1].forEach(function (k, idx) {
      var pts = [];
      for (var i = 0; i < 36; i++) {
        var a = i / 36 * Math.PI * 2;
        var p = project(world.lake.x + Math.cos(a) * world.lake.rx * k, 2,
          world.lake.z + Math.sin(a) * world.lake.rz * k);
        if (p) pts.push(p);
      }
      if (pts.length > 8) SVWorld.polygon(ctx, pts, idx === 0 ? "#e7d6a4" : "#4593c4");
    });
    /* River ribbon with bright banks. */
    for (var pass = 0; pass < 2; pass++) {
      var half = pass === 0 ? 86 : 62;
      for (var s = 0; s < world.river.length - 1; s++) {
        var a2 = world.river[s], b2 = world.river[s + 1];
        var dx = b2[0] - a2[0], dz = b2[1] - a2[1];
        var len = Math.hypot(dx, dz) || 1;
        var px = -dz / len * half, pz = dx / len * half;
        var pts2 = [project(a2[0] + px, 3, a2[1] + pz), project(a2[0] - px, 3, a2[1] - pz),
          project(b2[0] - px, 3, b2[1] - pz), project(b2[0] + px, 3, b2[1] + pz)];
        if (pts2.indexOf(null) < 0) SVWorld.polygon(ctx, pts2, pass === 0 ? "#dccb96" : "#4b9fd2");
      }
    }
  }

  function drawRunway(project) {
    var r = world.runway;
    SVWorld.groundQuad(ctx, project, -r.width * 0.85, -r.length / 2 - 90, r.width * 0.85, r.length / 2 + 90, "#7d8a72", 4);
    SVWorld.groundQuad(ctx, project, -r.width / 2, -r.length / 2, r.width / 2, r.length / 2, "#3c454d", 6);
    /* Threshold piano keys at both ends. */
    [-1, 1].forEach(function (end) {
      for (var i = -3; i <= 3; i++) {
        if (i === 0) continue;
        var z1 = end * (r.length / 2 - 120), z2 = end * (r.length / 2 - 25);
        SVWorld.groundQuad(ctx, project, i * 11 - 4, Math.min(z1, z2), i * 11 + 4, Math.max(z1, z2), "#f5f7f2", 8);
      }
    });
    for (var z = -r.length / 2 + 170; z < r.length / 2 - 140; z += 150) {
      SVWorld.groundQuad(ctx, project, -3, z, 3, z + 78, "#ffffff", 8);
    }
    /* Edge lights and approach lights. */
    for (var lz = -r.length / 2 - 420; lz <= r.length / 2; lz += 105) {
      [-r.width / 2 - 14, r.width / 2 + 14].forEach(function (lx) {
        var p = project(lx, 10, lz);
        if (!p) return;
        ctx.fillStyle = lz < -r.length / 2 ? "#7ee7ff" : "#ffe28a";
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.min(7, Math.max(1.6, 5 * p.scale)), 0, 7); ctx.fill();
      });
    }
    /* Hangars and tower beside the strip. */
    drawBuilding(project, 360, -420, 190, 58, "#a8543f");
    drawBuilding(project, 380, -140, 150, 46, "#7b8b96");
    drawBuilding(project, -350, 300, 120, 88, "#d8cfb8");
  }

  function drawBuilding(project, x, z, w, h, color) {
    var a = project(x - w / 2, 0, z), b = project(x + w / 2, 0, z);
    var c = project(x + w / 2, h, z), d = project(x - w / 2, h, z);
    var peak = project(x, h * 1.38, z);
    if (!a || !b || !c || !d || !peak) return;
    SVWorld.polygon(ctx, [a, b, c, d], color);
    SVWorld.polygon(ctx, [d, peak, c], "#5b4636");
    ctx.fillStyle = "rgba(190,230,250,.85)";
    for (var i = 0; i < 4; i++) {
      var wx = a.x + (b.x - a.x) * (0.18 + i * 0.2);
      var wy = a.y + (d.y - a.y) * 0.55;
      ctx.fillRect(wx - 4, wy - 5, 8, 10);
    }
  }

  function drawVillageAndTrees(project) {
    var houses = world.houses.map(function (h) {
      return { h: h, d: Math.hypot(h.x - plane.x, h.z - plane.z) };
    }).filter(function (i) { return i.d < 5200; })
      .sort(function (a, b) { return b.d - a.d; });
    houses.forEach(function (item) {
      var h = item.h;
      drawBuilding(project, h.x, h.z, h.w, h.h, h.tone > 0.5 ? "#e3d3ae" : "#c99b72");
    });

    var trees = world.trees.map(function (t) {
      return { t: t, d: Math.hypot(t.x - plane.x, t.z - plane.z) };
    }).filter(function (i) { return i.d > 90 && i.d < 4600; })
      .sort(function (a, b) { return b.d - a.d; });
    trees.forEach(function (item) {
      var t = item.t;
      var base = project(t.x, 0, t.z);
      var top = project(t.x, t.s * 2.1, t.z);
      if (!base || !top || base.x < -60 || base.x > W + 60) return;
      var wdt = Math.max(2, t.s * base.scale * 0.9);
      ctx.strokeStyle = "#5a4230"; ctx.lineWidth = Math.max(1, wdt * 0.12);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y + wdt * 0.5); ctx.stroke();
      ctx.fillStyle = t.tone > 0.55 ? "#2f6b35" : "#3f7d3a";
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(top.x + wdt, base.y - wdt * 0.25);
      ctx.lineTo(top.x - wdt, base.y - wdt * 0.25);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(120,190,90,.75)";
      ctx.beginPath(); ctx.arc(top.x - wdt * 0.25, top.y + wdt * 0.65, wdt * 0.38, 0, 7); ctx.fill();
    });
  }

  function drawCargoTarget(project) {
    [1, 0.68, 0.36].forEach(function (k, i) {
      var pts = [];
      for (var j = 0; j < 32; j++) {
        var a = j / 32 * Math.PI * 2;
        var p = project(world.cargoTarget.x + Math.cos(a) * world.cargoTarget.r * k, 7,
          world.cargoTarget.z + Math.sin(a) * world.cargoTarget.r * k);
        if (p) pts.push(p);
      }
      if (pts.length > 8) SVWorld.polygon(ctx, pts, i % 2 ? "#fff3d6" : "#f39c3c");
    });
    missions.cargoDrops.forEach(function (c) {
      var p = project(c.x, c.y, c.z);
      if (!p) return;
      var s = Math.max(4, 26 * p.scale);
      if (!c.landed) {
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.5, s * 1.15, Math.PI, 0); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x - s * 1.15, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
        ctx.moveTo(p.x + s * 1.15, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.fillStyle = "#9a6a38"; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      ctx.strokeStyle = "#5f3f20"; ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
    });
  }

  function drawRings(project) {
    var m = SVMissions.current(missions);
    if (!m || m.kind === "landing") return;
    m.targets.forEach(function (t, i) {
      var p = project(t.x, t.y, t.z);
      var ground = project(t.x, 0, t.z);
      if (!p) return;
      var active = i === missions.step;
      var done = i < missions.step;
      var radius = Math.max(7, t.r * p.scale);
      if (ground && active) {
        ctx.strokeStyle = "rgba(255,209,102,.55)"; ctx.lineWidth = 3;
        ctx.setLineDash([8, 9]);
        ctx.beginPath(); ctx.moveTo(p.x, p.y + radius); ctx.lineTo(ground.x, ground.y); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.save();
      ctx.globalAlpha = done ? 0.28 : active ? 1 : 0.58;
      ctx.strokeStyle = done ? "#9fe870" : "#ffd166";
      ctx.lineWidth = active ? Math.max(5, radius * 0.09) : Math.max(3, radius * 0.06);
      ctx.shadowColor = active ? "#ffb703" : "transparent";
      ctx.shadowBlur = active ? 24 + Math.sin(time * 5) * 8 : 0;
      ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, 7); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255,255,255,.9)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, radius * 0.88, 0, 7); ctx.stroke();
      if (active) {
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - radius - 26 + Math.sin(time * 4) * 5);
        ctx.lineTo(p.x - 13, p.y - radius - 48 + Math.sin(time * 4) * 5);
        ctx.lineTo(p.x + 13, p.y - radius - 48 + Math.sin(time * 4) * 5);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawClouds(project) {
    var clouds = world.clouds.map(function (c) {
      return { c: c, d: Math.hypot(c.x - plane.x, c.z - plane.z) };
    }).sort(function (a, b) { return b.d - a.d; });
    clouds.forEach(function (item) {
      var c = item.c;
      var drift = (time * 7) % 400;
      var p = project(c.x + drift, c.y, c.z);
      if (!p || p.x < -420 || p.x > W + 420) return;
      var s = Math.min(360, c.s * p.scale);
      if (s < 12) return;
      ctx.save();
      ctx.globalAlpha = Math.max(0.35, Math.min(0.92, 1.15 - item.d / 9000));
      ctx.fillStyle = "#ffffff";
      [[0, 0, 1], [-0.62, 0.12, 0.68], [0.62, 0.1, 0.74], [-0.25, -0.24, 0.62], [0.3, -0.2, 0.58]]
        .forEach(function (blob) {
          ctx.beginPath();
          ctx.ellipse(p.x + blob[0] * s, p.y + blob[1] * s * 0.42,
            s * 0.52 * blob[2], s * 0.2 * blob[2], 0, 0, 7);
          ctx.fill();
        });
      ctx.fillStyle = "rgba(180,205,225,.24)";
      ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.14, s * 0.72, s * 0.13, 0, 0, 7); ctx.fill();
      ctx.restore();
    });
  }

  function drawShadow(project) {
    var p = project(plane.x, 5, plane.z);
    if (!p || plane.y > 900) return;
    var s = Math.max(12, 150 * p.scale * Math.max(0.25, 1 - plane.y / 1100));
    ctx.save();
    ctx.globalAlpha = Math.max(0.08, 0.34 - plane.y / 2600);
    ctx.fillStyle = "#10231a";
    ctx.beginPath(); ctx.ellipse(p.x, p.y, s, s * 0.2, -plane.roll * 0.4, 0, 7); ctx.fill();
    ctx.restore();
  }

  function render() {
    var cam = camera();
    var project = SVWorld.makeProjector(cam, W, H);
    drawSky(cam);
    drawMountains(project);
    drawFields(project);
    drawWater(project);
    drawCargoTarget(project);
    drawRunway(project);
    drawVillageAndTrees(project);
    drawShadow(project);
    drawRings(project);
    drawClouds(project);

    /* Speed streaks sell velocity in chase view. */
    if (view === "chase" && plane.speed > 72 && !plane.landed) {
      ctx.strokeStyle = "rgba(255,255,255,.34)"; ctx.lineWidth = 2;
      for (var i = 0; i < 18; i++) {
        var a = SVWorld.hash(i * 9 + Math.floor(time * 8)) * Math.PI * 2;
        var r1 = 300 + SVWorld.hash(i * 13) * 260;
        var x = W / 2 + Math.cos(a) * r1, y = H / 2 + Math.sin(a) * r1 * 0.55;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * 46, y + Math.sin(a) * 25); ctx.stroke();
      }
    }

    if (view === "cockpit") {
      SVAircraft.drawCockpitShell(ctx, plane, W, H);
    } else {
      SVAircraft.drawChasePlane(ctx, plane, W / 2, H * 0.66, 0.8, time);
    }
    if (showHud) SVHUD.draw(ctx, plane, missions, world, view, W, H, showHelp, paused);
  }

  function update(dt) {
    if (paused) return;
    time += dt;
    var input = inputState();
    if (plane.landed && plane.speed > 4) {
      if (input.left) plane.heading -= dt * 0.32;
      if (input.right) plane.heading += dt * 0.32;
    }
    var wasAirborne = !plane.landed && !plane.crashed;
    var fallSpeed = plane.verticalSpeed;
    SVAircraft.step(plane, input, dt);
    if (wasAirborne && plane.y <= 4) {
      plane.y = 4;
      var check = { gear: plane.gear, verticalSpeed: fallSpeed, speed: plane.speed,
        roll: plane.roll, x: plane.x, z: plane.z, heading: plane.heading };
      var result = SVMissions.assessLanding(check, world);
      if (result.grade === "crash") {
        plane.crashed = true;
        plane.speed *= 0.25;
        SVMissions.say(missions, result.text, 10);
      } else {
        plane.landed = true;
        SVMissions.onLanding(missions, result);
      }
    }
    if (plane.crashed) plane.speed *= Math.pow(0.2, dt);
    SVMissions.update(missions, plane, world, dt);
  }

  function frame(now) {
    var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    update(dt);
    render();
    window.requestAnimationFrame(frame);
  }

  window.addEventListener("keydown", function (e) {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].indexOf(e.code) >= 0) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === "KeyC") view = view === "chase" ? "cockpit" : "chase";
    if (e.code === "KeyH") showHelp = !showHelp;
    if (e.code === "KeyP") paused = !paused;
    if (e.code === "KeyG" && !plane.landed) {
      plane.gear = !plane.gear;
      SVMissions.say(missions, "Landing gear " + (plane.gear ? "down and locked." : "up. Cleaner, faster flight."), 3);
    }
    if (e.code === "Space") SVMissions.dropCargo(missions, plane);
    if (e.code === "KeyR") { placeForScene(scene); demoHeading = plane.heading; demoAltitude = plane.y; paused = false; }
  });
  window.addEventListener("keyup", function (e) { keys[e.code] = false; });

  function setMouse(e) {
    var rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) / rect.width * W;
    mouse.y = (e.clientY - rect.top) / rect.height * H;
  }
  canvas.addEventListener("mousedown", function (e) { mouse.down = true; setMouse(e); });
  window.addEventListener("mouseup", function () { mouse.down = false; });
  canvas.addEventListener("mousemove", setMouse);
  canvas.addEventListener("touchstart", function (e) {
    mouse.down = true; setMouse(e.touches[0]); e.preventDefault();
  }, { passive: false });
  canvas.addEventListener("touchmove", function (e) { setMouse(e.touches[0]); e.preventDefault(); }, { passive: false });
  canvas.addEventListener("touchend", function () { mouse.down = false; });

  render();
  window.requestAnimationFrame(frame);
})();
