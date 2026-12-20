"use strict";
/* Skyward Vale world: deterministic terrain data and projection helpers. */
(function (global) {
  var WORLD = {
    size: 14000,
    runway: { x: 0, z: 0, length: 1500, width: 90, heading: 0 },
    lake: { x: 2600, z: 3400, rx: 1500, rz: 950 },
    coastZ: 5600,
    river: [
      [-5200, 5200], [-3900, 3900], [-3100, 2500], [-2300, 1200],
      [-1500, 100], [-900, -1300], [-300, -2700], [500, -4300], [900, -6000]
    ],
    cargoTarget: { x: 1900, z: 1500, r: 180 },
    rings: [
      { x: 0, y: 260, z: 1900, r: 95 },
      { x: -850, y: 330, z: 3100, r: 90 },
      { x: -1750, y: 430, z: 4250, r: 90 },
      { x: -650, y: 560, z: 5450, r: 95 },
      { x: 900, y: 640, z: 4700, r: 100 }
    ],
    checkpoints: [
      { x: -1500, y: 190, z: 100, r: 130 },
      { x: -2300, y: 220, z: 1200, r: 130 },
      { x: -3100, y: 280, z: 2500, r: 140 }
    ],
    mountainRings: [
      { x: 3300, y: 780, z: 5200, r: 110 },
      { x: 4300, y: 920, z: 3900, r: 110 },
      { x: 3900, y: 760, z: 2300, r: 105 }
    ],
    clouds: [],
    trees: [],
    houses: [],
    mountains: []
  };

  function hash(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function seedWorld(seed) {
    var i, a, r;
    WORLD.clouds = [];
    WORLD.trees = [];
    WORLD.houses = [];
    WORLD.mountains = [];
    for (i = 0; i < 90; i++) {
      WORLD.clouds.push({
        x: -6500 + hash(seed + i * 3 + 1) * 13000,
        y: 950 + hash(seed + i * 3 + 2) * 650,
        z: -6500 + hash(seed + i * 3 + 3) * 13000,
        s: 180 + hash(seed + i * 7) * 340
      });
    }
    for (i = 0; i < 520; i++) {
      var tx = -6200 + hash(seed + 1000 + i * 2) * 12400;
      var tz = -6200 + hash(seed + 2000 + i * 2) * 12400;
      if (Math.abs(tx) < 340 && tz > -2700 && tz < 1150) continue;
      WORLD.trees.push({ x: tx, z: tz, s: 16 + hash(seed + i) * 26, tone: hash(seed + i * 11) });
    }
    for (i = 0; i < 42; i++) {
      a = hash(seed + 3000 + i) * Math.PI * 2;
      r = 700 + hash(seed + 4000 + i) * 900;
      WORLD.houses.push({
        x: 1050 + Math.cos(a) * r * 0.42,
        z: -450 + Math.sin(a) * r * 0.42,
        w: 55 + hash(seed + i * 13) * 70,
        h: 28 + hash(seed + i * 17) * 42,
        tone: hash(seed + i * 19)
      });
    }
    for (i = 0; i < 26; i++) {
      WORLD.mountains.push({
        x: -6800 + i * 540 + hash(seed + 5000 + i) * 260,
        z: 6600 + hash(seed + 6000 + i) * 900,
        h: 850 + hash(seed + 7000 + i) * 950,
        w: 900 + hash(seed + 8000 + i) * 900,
        snow: 0.45 + hash(seed + 9000 + i) * 0.3
      });
      WORLD.mountains.push({
        x: 6100 + hash(seed + 10000 + i) * 800,
        z: -5200 + i * 470,
        h: 700 + hash(seed + 11000 + i) * 900,
        w: 850 + hash(seed + 12000 + i) * 800,
        snow: 0.4 + hash(seed + 13000 + i) * 0.35
      });
    }
  }

  function fieldColor(ix, iz) {
    var palette = ["#79a94e", "#8fbc58", "#c9b264", "#6f9c4a", "#a8c46a", "#d6c47c", "#5f9450", "#93ad55"];
    return palette[Math.floor(hash(ix * 31 + iz * 57) * palette.length)];
  }

  function makeProjector(cam, width, height) {
    var sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
    var focal = height * 1.18;
    var horizon = height * 0.46 + Math.sin(cam.pitch) * height * 0.55;
    return function project(x, y, z) {
      var dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
      var forward = dx * sinH + dz * cosH;
      var right = dx * cosH - dz * sinH;
      if (forward < 18) return null;
      var sx = width / 2 + (right / forward) * focal;
      var sy = horizon - (dy / forward) * focal;
      /* Roll the whole view around screen centre. */
      var rx = sx - width / 2, ry = sy - height / 2;
      var cr = Math.cos(-cam.roll * 0.72), sr = Math.sin(-cam.roll * 0.72);
      return {
        x: width / 2 + rx * cr - ry * sr,
        y: height / 2 + rx * sr + ry * cr,
        forward: forward,
        scale: focal / forward
      };
    };
  }

  function polygon(ctx, points, fill) {
    if (points.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (var i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function groundQuad(ctx, project, x1, z1, x2, z2, fill, y) {
    y = y || 0;
    var pts = [project(x1, y, z1), project(x2, y, z1), project(x2, y, z2), project(x1, y, z2)];
    if (pts.indexOf(null) >= 0) return false;
    polygon(ctx, pts, fill);
    return true;
  }

  global.SVWorld = {
    data: WORLD,
    hash: hash,
    seedWorld: seedWorld,
    fieldColor: fieldColor,
    makeProjector: makeProjector,
    polygon: polygon,
    groundQuad: groundQuad
  };
})(window);
