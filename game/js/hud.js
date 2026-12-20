"use strict";
/* Heads-up display, cockpit gauges, compass and minimap. */
(function (global) {
  var A = global.SVAircraft;

  function panel(ctx, x, y, w, h, alpha) {
    ctx.save();
    ctx.fillStyle = "rgba(9,25,38," + (alpha || 0.72) + ")";
    A.rounded(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = "rgba(170,220,245,.55)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }

  function text(ctx, value, x, y, size, color, align, weight) {
    ctx.fillStyle = color || "#fff";
    ctx.font = (weight || "bold") + " " + size + "px Verdana, Geneva, sans-serif";
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  function headingDeg(plane) {
    var d = plane.heading * 180 / Math.PI;
    return ((d % 360) + 360) % 360;
  }

  function compass(ctx, plane, w) {
    var cx = w / 2, y = 42, deg = headingDeg(plane);
    panel(ctx, cx - 210, 14, 420, 56, 0.88);
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - 198, 18, 396, 48); ctx.clip();
    for (var d = -60; d <= 60; d += 5) {
      var value = ((Math.round(deg / 5) * 5 + d) % 360 + 360) % 360;
      var x = cx + d * 3.1 - ((deg % 5) * 3.1);
      var major = value % 30 === 0;
      ctx.strokeStyle = major ? "#fff" : "rgba(255,255,255,.55)";
      ctx.lineWidth = major ? 2.5 : 1.2;
      ctx.beginPath(); ctx.moveTo(x, 58); ctx.lineTo(x, major ? 40 : 49); ctx.stroke();
      if (major) {
        var label = value === 0 ? "N" : value === 90 ? "E" : value === 180 ? "S" :
          value === 270 ? "W" : String(value / 10);
        text(ctx, label, x, 31, 15, value === 0 ? "#ffd166" : "#fff", "center");
      }
    }
    ctx.restore();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.moveTo(cx - 9, 72); ctx.lineTo(cx + 9, 72); ctx.lineTo(cx, 58); ctx.closePath(); ctx.fill();
    text(ctx, String(Math.round(deg)).padStart(3, "0") + "°", cx, 88, 16, "#fff", "center");
  }

  function tape(ctx, x, y, h, value, step, label, unit, color) {
    panel(ctx, x, y, 92, h, 0.66);
    text(ctx, label, x + 46, y + 20, 13, "#bfe3f5", "center");
    ctx.save();
    ctx.beginPath(); ctx.rect(x + 4, y + 34, 84, h - 68); ctx.clip();
    var base = Math.round(value / step) * step;
    for (var i = -3; i <= 3; i++) {
      var v = base + i * step;
      if (v < 0) continue;
      var yy = y + h / 2 - (v - value) * (h / (step * 11));
      ctx.strokeStyle = "rgba(255,255,255,.65)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x + 12, yy); ctx.lineTo(x + 30, yy); ctx.stroke();
      text(ctx, String(v), x + 58, yy, 14, "#fff", "center", "normal");
    }
    ctx.restore();
    ctx.fillStyle = color;
    A.rounded(ctx, x + 8, y + h / 2 - 20, 76, 40, 8); ctx.fill();
    text(ctx, String(Math.round(value)), x + 46, y + h / 2 - 3, 22, "#10202e", "center");
    text(ctx, unit, x + 46, y + h / 2 + 14, 10, "#10202e", "center");
  }

  function bar(ctx, x, y, w, label, fraction, color, valueText) {
    text(ctx, label, x, y, 13, "#cfeaf8", "left");
    text(ctx, valueText, x + w, y, 13, "#fff", "right");
    ctx.fillStyle = "rgba(255,255,255,.18)";
    A.rounded(ctx, x, y + 12, w, 13, 6); ctx.fill();
    ctx.fillStyle = color;
    if (fraction > 0.01) { A.rounded(ctx, x, y + 12, w * Math.max(0.03, fraction), 13, 6); ctx.fill(); }
  }

  function missionCard(ctx, state, plane, target) {
    panel(ctx, 22, 92, 360, 118, 0.9);
    var m = global.SVMissions.current(state);
    text(ctx, "SKYWARD VALE", 42, 116, 13, "#ffd166", "left");
    if (!m) {
      text(ctx, "Free flight", 42, 145, 23, "#fff", "left");
      text(ctx, "All five missions complete.", 42, 176, 15, "#d9eef8", "left", "normal");
    } else {
      text(ctx, m.title, 42, 145, 21, "#fff", "left");
      wrap(ctx, m.brief, 42, 172, 272, 19, 14, "#d9eef8");
      if (m.kind === "rings") {
        text(ctx, "Progress  " + state.step + " / " + m.targets.length, 42, 198, 14, "#9fe870", "left");
      }
    }
    text(ctx, "SCORE " + state.score, 362, 116, 16, "#fff", "right");
    if (target) {
      var d = global.SVMissions.dist3(plane, target);
      var bearing = Math.atan2(target.x - plane.x, target.z - plane.z);
      var rel = Math.atan2(Math.sin(bearing - plane.heading), Math.cos(bearing - plane.heading));
      ctx.save(); ctx.translate(332, 176); ctx.rotate(rel);
      ctx.fillStyle = "#ffd166";
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(10, 12); ctx.lineTo(0, 5); ctx.lineTo(-10, 12); ctx.closePath(); ctx.fill();
      ctx.restore();
      text(ctx, (d / 1000).toFixed(1) + " km", 332, 202, 13, "#fff", "center");
    }
  }

  function wrap(ctx, value, x, y, maxWidth, lineHeight, size, color) {
    ctx.font = size + "px Verdana, Geneva, sans-serif"; ctx.fillStyle = color; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    var words = value.split(" "), line = "", yy = y;
    words.forEach(function (word) {
      var test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, yy); yy += lineHeight; line = word;
      } else line = test;
    });
    if (line) ctx.fillText(line, x, yy);
  }

  function minimap(ctx, plane, world, target, w) {
    var x = w - 226, y = 92, size = 204;
    panel(ctx, x - 8, y - 8, size + 16, size + 42, 0.9);
    ctx.save();
    A.rounded(ctx, x, y, size, size, 10); ctx.clip();
    ctx.fillStyle = "#6f9c4a"; ctx.fillRect(x, y, size, size);
    function mx(wx) { return x + (wx + 7000) / 14000 * size; }
    function mz(wz) { return y + size - (wz + 7000) / 14000 * size; }
    ctx.fillStyle = "#3d7ea6";
    ctx.fillRect(x, y, size, mz(world.coastZ) - y);
    ctx.beginPath(); ctx.ellipse(mx(world.lake.x), mz(world.lake.z), 24, 15, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "#55a7d6"; ctx.lineWidth = 5; ctx.lineJoin = "round";
    ctx.beginPath();
    world.river.forEach(function (p, i) { if (i === 0) ctx.moveTo(mx(p[0]), mz(p[1])); else ctx.lineTo(mx(p[0]), mz(p[1])); });
    ctx.stroke();
    ctx.fillStyle = "#8a7a68";
    ctx.beginPath(); ctx.moveTo(mx(-6800), mz(6800)); ctx.lineTo(mx(6800), mz(6800)); ctx.lineTo(mx(6800), mz(5900));
    ctx.lineTo(mx(4200), mz(6400)); ctx.lineTo(mx(1800), mz(5850)); ctx.lineTo(mx(-600), mz(6450));
    ctx.lineTo(mx(-3000), mz(5900)); ctx.lineTo(mx(-6800), mz(6400)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e8e2d2"; ctx.fillRect(mx(-45), mz(750), 3, mz(-750) - mz(750));
    ctx.fillStyle = "#f39c3c";
    ctx.beginPath(); ctx.arc(mx(world.cargoTarget.x), mz(world.cargoTarget.z), 6, 0, 7); ctx.fill();
    if (target) {
      ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(mx(target.x), mz(target.z), 9 + Math.sin(Date.now() / 180) * 2, 0, 7); ctx.stroke();
    }
    ctx.save();
    ctx.translate(mx(plane.x), mz(plane.z)); ctx.rotate(plane.heading);
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#b63a2e"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.restore();
    text(ctx, "VALE MAP · N ↑", x + size / 2, y + size + 20, 13, "#cfeaf8", "center");
  }

  function gauge(ctx, cx, cy, r, label, fraction, valueText, color) {
    ctx.save();
    ctx.fillStyle = "#101c25"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = "#9fb6c4"; ctx.lineWidth = 4; ctx.stroke();
    for (var i = 0; i <= 10; i++) {
      var a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
      ctx.strokeStyle = i > 8 ? "#ff6b5e" : "#e8f3f8"; ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
      ctx.lineTo(cx + Math.cos(a) * (r - 24), cy + Math.sin(a) * (r - 24));
      ctx.stroke();
    }
    var na = Math.PI * 0.75 + A.clamp(fraction, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = color || "#ffd166"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(na) * (r - 20), cy + Math.sin(na) * (r - 20)); ctx.stroke();
    ctx.fillStyle = "#d9e4ea"; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 7); ctx.fill();
    text(ctx, label, cx, cy + r * 0.48, 12, "#bfe3f5", "center");
    text(ctx, valueText, cx, cy + r * 0.72, 15, "#fff", "center");
    ctx.restore();
  }

  function attitude(ctx, plane, cx, cy, r) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
    ctx.translate(cx, cy); ctx.rotate(-plane.roll);
    var pitchPx = plane.pitch * r * 1.5;
    ctx.fillStyle = "#5ea9dd"; ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
    ctx.fillStyle = "#8a6a45"; ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "#9fb6c4"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(cx - 42, cy); ctx.lineTo(cx - 13, cy); ctx.lineTo(cx, cy + 9);
    ctx.lineTo(cx + 13, cy); ctx.lineTo(cx + 42, cy); ctx.stroke();
    text(ctx, "ATTITUDE", cx, cy + r * 0.8, 11, "#ffffff", "center");
  }

  function cockpitGauges(ctx, plane, w, h) {
    var y = h - 124;
    gauge(ctx, w * 0.20, y, 72, "AIRSPEED km/h", plane.speed * 2.4 / 300, String(Math.round(plane.speed * 2.4)));
    attitude(ctx, plane, w * 0.36, y - 8, 70);
    gauge(ctx, w * 0.52, y, 72, "ALTITUDE m", plane.y / 1600, String(Math.round(plane.y)), "#9fe870");
    gauge(ctx, w * 0.68, y, 72, "THROTTLE", plane.throttle, Math.round(plane.throttle * 100) + "%", "#ff9f43");
    gauge(ctx, w * 0.83, y, 72, "FUEL", plane.fuel / 100, Math.round(plane.fuel) + "%", plane.fuel < 20 ? "#ff6b5e" : "#55c7e8");
    text(ctx, "GEAR " + (plane.gear ? "DOWN" : "UP"), w * 0.52, h - 30, 15, plane.gear ? "#9fe870" : "#ffd166", "center");
  }

  function draw(ctx, plane, state, world, view, w, h, showHelp, paused) {
    var target = global.SVMissions.target(state);
    compass(ctx, plane, w);
    missionCard(ctx, state, plane, target);
    minimap(ctx, plane, world, target, w);

    if (view === "cockpit") {
      cockpitGauges(ctx, plane, w, h);
    } else {
      tape(ctx, 24, 238, 250, plane.speed * 2.4, 40, "SPEED", "km/h", "#ffd166");
      tape(ctx, w - 116, 330, 250, plane.y, 100, "ALTITUDE", "metres", "#9fe870");
      panel(ctx, 24, h - 142, 270, 112, 0.68);
      bar(ctx, 44, h - 118, 230, "THROTTLE", plane.throttle, "#ff9f43", Math.round(plane.throttle * 100) + "%");
      bar(ctx, 44, h - 76, 230, "FUEL", plane.fuel / 100, plane.fuel < 20 ? "#ff6b5e" : "#55c7e8", Math.round(plane.fuel) + "%");
      text(ctx, "GEAR " + (plane.gear ? "DOWN" : "UP") + "   CARGO " + plane.cargo,
        44, h - 42, 14, plane.gear ? "#9fe870" : "#ffd166", "left");
      panel(ctx, w - 294, h - 142, 270, 112, 0.68);
      text(ctx, "VERTICAL SPEED", w - 274, h - 118, 13, "#cfeaf8", "left");
      text(ctx, (plane.verticalSpeed >= 0 ? "+" : "") + plane.verticalSpeed.toFixed(1) + " m/s",
        w - 44, h - 118, 17, "#fff", "right");
      text(ctx, "PITCH " + Math.round(plane.pitch * 57.3) + "°   BANK " + Math.round(plane.roll * 57.3) + "°",
        w - 274, h - 82, 15, "#fff", "left");
      text(ctx, plane.landed ? "ON GROUND" : plane.speed < 36 ? "STALL WARNING" : "AIRBORNE",
        w - 274, h - 46, 16, plane.speed < 36 && !plane.landed ? "#ff6b5e" : "#9fe870", "left");
    }

    if (state.messageTime > 0 && state.message) {
      var msgY = view === "cockpit" ? h - 300 : h - 76;
      panel(ctx, w / 2 - 315, msgY, 630, 50, 0.88);
      text(ctx, state.message, w / 2, msgY + 25, 16, "#fff", "center");
    }
    if (view !== "cockpit") text(ctx, "C cockpit · H help · P pause · R reset", w / 2, h - 14, 12, "rgba(255,255,255,.82)", "center", "normal");

    if (showHelp) {
      panel(ctx, w / 2 - 360, 130, 720, 430, 0.9);
      text(ctx, "HOW TO FLY SKYWARD VALE", w / 2, 172, 28, "#ffd166", "center");
      var lines = [
        "W / ↑ climb        S / ↓ descend",
        "A D / ← → bank and turn",
        "Shift or + throttle up · Ctrl or − throttle down",
        "Hold mouse button and move to steer",
        "SPACE drop cargo · G landing gear · C cockpit view",
        "P pause · R reset sortie · H close help",
        "",
        "Fly the gold rings, run the river, drop cargo on the",
        "orange field, cross the mountain pass, then land gently",
        "on runway 36. Slow flight stalls: keep speed above 95 km/h",
        "on approach, gear down, wings level, gentle descent."
      ];
      lines.forEach(function (line, i) {
        text(ctx, line, w / 2, 222 + i * 29, 18, "#fff", "center", i < 6 ? "bold" : "normal");
      });
    }
    if (paused) {
      ctx.fillStyle = "rgba(5,15,24,.45)"; ctx.fillRect(0, 0, w, h);
      text(ctx, "PAUSED", w / 2, h / 2 - 18, 54, "#fff", "center");
      text(ctx, "Press P to keep flying", w / 2, h / 2 + 34, 20, "#d9eef8", "center", "normal");
    }
  }

  global.SVHUD = { draw: draw, panel: panel, text: text };
})(window);
