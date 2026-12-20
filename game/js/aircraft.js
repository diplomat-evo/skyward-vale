"use strict";
/* Aircraft state, flight model, chase-view plane and cockpit shell. */
(function (global) {
  function createPlane() {
    return {
      x: 0, y: 320, z: -1500,
      heading: 0, pitch: 0.02, roll: 0,
      speed: 62, throttle: 0.68, fuel: 86,
      verticalSpeed: 0, gear: true, landed: false, crashed: false,
      propAngle: 0, cargo: 3, cargoCooldown: 0
    };
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function step(plane, input, dt) {
    if (plane.crashed) { plane.propAngle += dt * 2; return; }
    var authority = clamp(plane.speed / 55, 0.35, 1.25);
    if (input.left) plane.roll -= dt * 1.9 * authority;
    if (input.right) plane.roll += dt * 1.9 * authority;
    if (!input.left && !input.right && !input.mouseSteer) plane.roll *= Math.pow(0.18, dt);
    if (input.mouseSteer) plane.roll += (input.mouseRoll - plane.roll) * Math.min(1, dt * 5);
    plane.roll = clamp(plane.roll, -1.05, 1.05);

    if (input.up) plane.pitch += dt * 0.72 * authority;
    if (input.down) plane.pitch -= dt * 0.78 * authority;
    if (input.mouseSteer) plane.pitch += (input.mousePitch - plane.pitch) * Math.min(1, dt * 4);
    if (!input.up && !input.down && !input.mouseSteer) plane.pitch *= Math.pow(0.35, dt);
    plane.pitch = clamp(plane.pitch, -0.52, 0.46);

    if (input.throttleUp) plane.throttle = clamp(plane.throttle + dt * 0.42, 0, 1);
    if (input.throttleDown) plane.throttle = clamp(plane.throttle - dt * 0.48, 0, 1);
    if (plane.fuel <= 0) plane.throttle = 0;
    plane.fuel = Math.max(0, plane.fuel - plane.throttle * dt * 0.22);

    var targetSpeed = 14 + plane.throttle * 68 - Math.sin(plane.pitch) * 26;
    plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.55);
    plane.speed = clamp(plane.speed, 0, 132);

    var turnRate = Math.sin(plane.roll) * 0.62 * clamp(plane.speed / 60, 0.25, 1.3);
    if (!plane.landed) plane.heading += turnRate * dt;

    var liftSink = plane.speed < 34 ? (34 - plane.speed) * 0.55 : 0;
    plane.verticalSpeed = Math.sin(plane.pitch) * plane.speed - liftSink;
    if (plane.landed) {
      plane.verticalSpeed = 0;
      plane.y = 4;
      plane.pitch *= Math.pow(0.05, dt);
      plane.roll *= Math.pow(0.05, dt);
      if (plane.speed > 42 && plane.pitch > 0.08) plane.landed = false;
    } else {
      plane.y += plane.verticalSpeed * dt;
    }
    var groundSpeed = Math.cos(plane.pitch) * plane.speed;
    plane.x += Math.sin(plane.heading) * groundSpeed * dt;
    plane.z += Math.cos(plane.heading) * groundSpeed * dt;
    plane.x = clamp(plane.x, -6800, 6800);
    plane.z = clamp(plane.z, -6800, 6800);
    plane.y = Math.min(plane.y, 2400);
    plane.propAngle += dt * (8 + plane.throttle * 55);
    plane.cargoCooldown = Math.max(0, plane.cargoCooldown - dt);
  }

  function rounded(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* Detailed procedural propeller aircraft, seen from behind and slightly above. */
  function drawChasePlane(ctx, plane, cx, cy, scale, time) {
    var bob = Math.sin(time * 2.1) * 3;
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.rotate(plane.roll * 0.92);
    ctx.scale(scale, scale);

    /* Tailplane and fin, behind the fuselage. */
    ctx.fillStyle = "#b63a2e";
    ctx.beginPath(); ctx.moveTo(-118, 34); ctx.lineTo(-28, 18); ctx.lineTo(28, 18); ctx.lineTo(118, 34);
    ctx.lineTo(104, 52); ctx.lineTo(-104, 52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#d84b38";
    ctx.beginPath(); ctx.moveTo(-14, 28); ctx.lineTo(0, -62); ctx.lineTo(18, 28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath(); ctx.moveTo(-5, -28); ctx.lineTo(0, -58); ctx.lineTo(7, -28); ctx.closePath(); ctx.fill();

    /* Main wing with dihedral, aileron lines and navigation lights. */
    var wingGrad = ctx.createLinearGradient(-330, 0, 330, 0);
    wingGrad.addColorStop(0, "#8f2f28"); wingGrad.addColorStop(0.5, "#e0523d"); wingGrad.addColorStop(1, "#8f2f28");
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-338, -22); ctx.lineTo(-92, 16); ctx.lineTo(92, 16); ctx.lineTo(338, -22);
    ctx.lineTo(326, 16); ctx.lineTo(96, 48); ctx.lineTo(-96, 48); ctx.lineTo(-326, 16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(80,20,16,.55)"; ctx.lineWidth = 3;
    [-250, -170, 170, 250].forEach(function (x) {
      ctx.beginPath(); ctx.moveTo(x, -8 + Math.abs(x) * -0.03); ctx.lineTo(x * 0.96, 28); ctx.stroke();
    });
    ctx.fillStyle = "#ffe9a8";
    ctx.fillRect(-330, -18, 58, 13); ctx.fillRect(272, -18, 58, 13);
    ctx.fillStyle = "#ff3b30"; ctx.beginPath(); ctx.arc(-338, -4, 8, 0, 7); ctx.fill();
    ctx.fillStyle = "#2ee66b"; ctx.beginPath(); ctx.arc(338, -4, 8, 0, 7); ctx.fill();

    /* Fuselage. */
    var body = ctx.createLinearGradient(-58, 0, 58, 0);
    body.addColorStop(0, "#9c332a"); body.addColorStop(0.38, "#f2e3c2");
    body.addColorStop(0.62, "#fff7df"); body.addColorStop(1, "#9c332a");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-34, 58); ctx.quadraticCurveTo(-58, -10, -38, -88);
    ctx.quadraticCurveTo(-24, -142, 0, -150);
    ctx.quadraticCurveTo(24, -142, 38, -88);
    ctx.quadraticCurveTo(58, -10, 34, 58);
    ctx.quadraticCurveTo(0, 76, -34, 58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#c74334";
    ctx.fillRect(-42, 24, 84, 15);
    ctx.fillStyle = "#24425e";
    ctx.font = "bold 17px Verdana, Geneva, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("SV-1", 0, 62);

    /* Canopy with pilot silhouette and glass highlight. */
    var glass = ctx.createLinearGradient(-34, -112, 34, -30);
    glass.addColorStop(0, "#bfe8ff"); glass.addColorStop(0.55, "#39779e"); glass.addColorStop(1, "#173d59");
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(-31, -28); ctx.quadraticCurveTo(-34, -96, 0, -112);
    ctx.quadraticCurveTo(34, -96, 31, -28); ctx.quadraticCurveTo(0, -14, -31, -28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(20,35,50,.82)";
    ctx.beginPath(); ctx.arc(0, -66, 17, 0, 7); ctx.fill();
    ctx.fillRect(-18, -52, 36, 28);
    ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-20, -96); ctx.quadraticCurveTo(-8, -58, -16, -34); ctx.stroke();

    /* Engine cowling, exhausts and spinning propeller disc. */
    ctx.fillStyle = "#7e2a23";
    ctx.beginPath(); ctx.ellipse(0, -142, 38, 24, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(35,30,28,.32)"; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.ellipse(0, -151, 98, 20, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.34)"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, -151, 98, 20, 0, 0, 7); ctx.stroke();
    ctx.save(); ctx.translate(0, -151); ctx.rotate(plane.propAngle);
    ctx.fillStyle = "rgba(42,34,30,.88)";
    ctx.beginPath(); ctx.ellipse(0, -56, 9, 58, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 56, 9, 58, 0, 0, 7); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#f4c95d"; ctx.beginPath(); ctx.arc(0, -151, 14, 0, 7); ctx.fill();

    /* Landing gear. */
    if (plane.gear) {
      ctx.strokeStyle = "#26313a"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(-44, 42); ctx.lineTo(-72, 92); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(44, 42); ctx.lineTo(72, 92); ctx.stroke();
      [-72, 72].forEach(function (x) {
        ctx.fillStyle = "#151a1e"; ctx.beginPath(); ctx.ellipse(x, 100, 17, 24, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#c8d2d8"; ctx.beginPath(); ctx.arc(x, 100, 8, 0, 7); ctx.fill();
      });
    }
    ctx.restore();
  }

  /* Cockpit frame; gauges themselves are drawn by hud.js. */
  function drawCockpitShell(ctx, plane, w, h) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(plane.roll * 0.08);
    ctx.translate(-w / 2, -h / 2);
    var panelY = h * 0.66;
    var grad = ctx.createLinearGradient(0, panelY, 0, h);
    grad.addColorStop(0, "#33424e"); grad.addColorStop(0.25, "#1d2933"); grad.addColorStop(1, "#0e161d");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, h); ctx.lineTo(0, panelY + 70);
    ctx.quadraticCurveTo(w * 0.22, panelY - 18, w * 0.5, panelY + 8);
    ctx.quadraticCurveTo(w * 0.78, panelY - 18, w, panelY + 70);
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#0a1117"; ctx.lineWidth = 10; ctx.stroke();

    /* Window pillars and top frame. */
    ctx.fillStyle = "#1b2833";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(120, 0); ctx.lineTo(42, panelY + 60); ctx.lineTo(0, panelY + 80); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w - 120, 0); ctx.lineTo(w - 42, panelY + 60); ctx.lineTo(w, panelY + 80); ctx.closePath(); ctx.fill();
    ctx.fillRect(0, 0, w, 34);
    ctx.strokeStyle = "rgba(190,225,245,.28)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(112, 38); ctx.lineTo(52, panelY + 52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w - 112, 38); ctx.lineTo(w - 52, panelY + 52); ctx.stroke();

    /* Nose cowling visible ahead of the panel. */
    ctx.fillStyle = "#b63a2e";
    ctx.beginPath();
    ctx.moveTo(w * 0.40, panelY + 34);
    ctx.quadraticCurveTo(w * 0.5, panelY - 52, w * 0.60, panelY + 34);
    ctx.quadraticCurveTo(w * 0.5, panelY + 62, w * 0.40, panelY + 34);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(30,28,26,.18)"; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(w / 2, panelY - 48, 118, 22, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = "#f4c95d"; ctx.beginPath(); ctx.arc(w / 2, panelY - 48, 13, 0, 7); ctx.fill();

    /* Yoke. */
    ctx.strokeStyle = "#0b1116"; ctx.lineWidth = 16; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(w / 2, h - 18); ctx.lineTo(w / 2 + plane.roll * 42, h - 108); ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2 + plane.roll * 42, h - 122, 58, Math.PI * 0.12, Math.PI * 0.88, false);
    ctx.stroke();
    ctx.restore();
  }

  global.SVAircraft = {
    createPlane: createPlane,
    step: step,
    clamp: clamp,
    rounded: rounded,
    drawChasePlane: drawChasePlane,
    drawCockpitShell: drawCockpitShell
  };
})(window);
