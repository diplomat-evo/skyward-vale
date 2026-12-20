"use strict";
/* Mission ladder, objectives, cargo and landing assessment. */
(function (global) {
  function dist3(a, b) {
    var dx = a.x - b.x, dy = a.y - (b.y || 0), dz = a.z - b.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  function createState(world) {
    return {
      index: 0,
      step: 0,
      score: 0,
      message: "Follow the gold marker through the first ring.",
      messageTime: 6,
      complete: false,
      cargoDrops: [],
      missions: [
        {
          title: "Mission 1 · Ring Runner",
          brief: "Thread all five gold rings over the vale.",
          targets: world.rings, kind: "rings", reward: 500
        },
        {
          title: "Mission 2 · River Run",
          brief: "Stay low and pass the three river checkpoints.",
          targets: world.checkpoints, kind: "rings", reward: 650
        },
        {
          title: "Mission 3 · Cargo Drop",
          brief: "Press SPACE over the orange target field. Lead the drop!",
          targets: [{ x: world.cargoTarget.x, y: 0, z: world.cargoTarget.z, r: world.cargoTarget.r }],
          kind: "cargo", reward: 800
        },
        {
          title: "Mission 4 · Mountain Pass",
          brief: "Climb east and clear the three high pass rings.",
          targets: world.mountainRings, kind: "rings", reward: 1000
        },
        {
          title: "Mission 5 · Bring Her Home",
          brief: "Land gently on runway 36, gear down, wings level.",
          targets: [{ x: 0, y: 0, z: -250, r: 500 }],
          kind: "landing", reward: 1200
        }
      ]
    };
  }

  function current(state) { return state.missions[state.index] || null; }
  function target(state) {
    var m = current(state);
    if (!m) return null;
    return m.targets[Math.min(state.step, m.targets.length - 1)];
  }

  function say(state, text, seconds) {
    state.message = text;
    state.messageTime = seconds || 5;
  }

  function advance(state) {
    var m = current(state);
    state.score += m.reward;
    state.index += 1;
    state.step = 0;
    if (state.index >= state.missions.length) {
      state.complete = true;
      say(state, "All missions complete. Skyward Vale is yours, pilot!", 12);
    } else {
      say(state, m.title + " complete! +" + m.reward + " pts. " + current(state).brief, 8);
    }
  }

  function dropCargo(state, plane) {
    if (plane.cargo <= 0 || plane.cargoCooldown > 0 || plane.landed) return false;
    plane.cargo -= 1;
    plane.cargoCooldown = 1.2;
    state.cargoDrops.push({
      x: plane.x, y: plane.y - 8, z: plane.z,
      vx: Math.sin(plane.heading) * plane.speed * 0.82,
      vy: plane.verticalSpeed,
      vz: Math.cos(plane.heading) * plane.speed * 0.82,
      landed: false, scored: false
    });
    say(state, "Cargo away! Watch the orange target field.", 4);
    return true;
  }

  function updateCargo(state, world, dt) {
    state.cargoDrops.forEach(function (c) {
      if (c.landed) return;
      c.vy -= 26 * dt;
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      c.vx *= Math.pow(0.55, dt); c.vz *= Math.pow(0.55, dt);
      if (c.y <= 4) {
        c.y = 4; c.landed = true;
        var d = Math.hypot(c.x - world.cargoTarget.x, c.z - world.cargoTarget.z);
        var m = current(state);
        if (m && m.kind === "cargo" && !c.scored) {
          c.scored = true;
          if (d <= world.cargoTarget.r) {
            var bonus = Math.round(400 * (1 - d / world.cargoTarget.r));
            state.score += bonus;
            say(state, "Bullseye cargo delivery, " + Math.round(d) + " m from centre! +" + bonus + " bonus.", 7);
            advance(state);
          } else {
            say(state, "Cargo landed " + Math.round(d) + " m from the target. " +
              (state.cargoDrops.length >= 3 ? "Press R to retry the sortie." : "Line up and drop again."), 6);
          }
        }
      }
    });
  }

  function assessLanding(plane, world) {
    var onRunway = Math.abs(plane.x - world.runway.x) < world.runway.width * 0.75 &&
      Math.abs(plane.z - world.runway.z) < world.runway.length / 2;
    var headingError = Math.abs(Math.atan2(Math.sin(plane.heading), Math.cos(plane.heading)));
    var aligned = headingError < 0.28 || headingError > Math.PI - 0.28;
    if (!plane.gear) return { grade: "crash", text: "Belly landing! Gear was up. Press R to retry." };
    if (plane.verticalSpeed < -16 || plane.speed > 96 || Math.abs(plane.roll) > 0.55) {
      return { grade: "crash", text: "Hard impact. The vale wins this round. Press R to retry." };
    }
    if (onRunway && aligned && plane.verticalSpeed > -6 && plane.speed < 72 && Math.abs(plane.roll) < 0.22) {
      return { grade: "gentle", text: "Butter-smooth touchdown on runway 36. Beautiful flying!", onRunway: true };
    }
    if (plane.verticalSpeed > -10 && plane.speed < 84) {
      return {
        grade: "hard",
        text: onRunway ? "Firm arrival on the runway. Roll out and take off again." :
          "Rough field landing. Taxi clear, build speed and climb away.",
        onRunway: onRunway
      };
    }
    return { grade: "crash", text: "Too fast and too steep. Press R to retry." };
  }

  function update(state, plane, world, dt) {
    state.messageTime = Math.max(0, state.messageTime - dt);
    updateCargo(state, world, dt);
    var m = current(state);
    if (!m || plane.crashed) return;
    if (m.kind === "rings") {
      var t = target(state);
      if (t && dist3(plane, t) < t.r) {
        state.step += 1;
        state.score += 150;
        if (state.step >= m.targets.length) advance(state);
        else say(state, "Ring cleared! " + state.step + " of " + m.targets.length + ". Next marker ahead.", 4);
      }
    }
  }

  function onLanding(state, result) {
    var m = current(state);
    if (result.grade === "gentle") state.score += 350;
    else if (result.grade === "hard") state.score += 120;
    say(state, result.text, 8);
    if (m && m.kind === "landing" && result.onRunway && result.grade !== "crash") advance(state);
  }

  global.SVMissions = {
    createState: createState,
    current: current,
    target: target,
    update: update,
    dropCargo: dropCargo,
    assessLanding: assessLanding,
    onLanding: onLanding,
    say: say,
    dist3: dist3
  };
})(window);
