// WhosWho · Winter Wonderland: the Christmas village the animals hop around in.
// WWXmas.village(ctx, {zones}) builds it into the map's scene and returns
// {update(t, dt)}. Zones come from public/js/village.js (x east, y north, km);
// in the scene that's (x, height, -y). Each zone's landmark stands a little
// north of the zone's centre, so the animals gather in front of it.
(function () {
  var X = window.WWXmas = {};
  var OFF = 3.4; // landmark distance north of the zone's centre (km)

  X.village = function (ctx, opts) {
    var T = ctx.T, S = ctx.scene, zones = opts.zones || [];
    var top = function (x, y) { var h = ctx.topAt(x, y); return h < 0 ? ctx.maxTop : h; };
    var mats = {};
    var mat = function (c, o) {
      o = o || {};
      var k = c + JSON.stringify(o);
      if (!mats[k]) {
        mats[k] = new T.MeshStandardMaterial({ color: new T.Color(c), roughness: o.rough != null ? o.rough : 0.85, metalness: o.metal || 0, flatShading: !o.smooth, emissive: new T.Color(o.glow || 0x000000), emissiveIntensity: o.glowI != null ? o.glowI : (o.glow ? 1 : 0), transparent: !!o.op, opacity: o.op || 1 });
      }
      return mats[k];
    };
    var sh = function (o) { o.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
    var add = function (par, geo, c, x, y, z, o) { var m = new T.Mesh(geo, mat(c, o)); m.position.set(x || 0, y || 0, z || 0); par.add(m); return m; };
    var box = function (par, w, h, d, c, x, y, z, o) { return add(par, new T.BoxGeometry(w, h, d), c, x, (y || 0) + h / 2, z, o); };
    var cyl = function (par, rt, rb, h, c, x, y, z, o, seg) { return add(par, new T.CylinderGeometry(rt, rb, h, seg || 16), c, x, (y || 0) + h / 2, z, o); };
    var cone = function (par, r, h, c, x, y, z, o, seg) { return add(par, new T.ConeGeometry(r, h, seg || 16), c, x, (y || 0) + h / 2, z, o); };
    var ball = function (par, r, c, x, y, z, o) { return add(par, new T.SphereGeometry(r, 16, 12), c, x, y, z, o); };
    var spots = [];
    var place = function (g, x, y, ry, scale) { g.position.set(x, top(x, y), -y); g.rotation.y = ry || 0; if (scale) g.scale.setScalar(scale); S.add(sh(g)); spots.push([x, y, 1.6 * (scale || 1)]); return g; };
    var near = function (x, y, pad) { for (var i = 0; i < spots.length; i++) { if (Math.hypot(x - spots[i][0], y - spots[i][1]) < spots[i][2] + (pad || 0)) return true; } return false; };
    var twinkles = [], spinners = [], bobbers = [], puffers = [];
    var RED = '#D7263D', GREEN = '#1E7A4C', DKGREEN = '#135C3A', GOLD = '#F4C430', SNOW = '#FFFFFF', WOOD = '#8B5A3C', ICE = '#BFE6FF';
    var bulb = function (par, c, x, y, z, r) { var m = ball(par, r || 0.07, c, x, y, z, { glow: c, glowI: 1.4, smooth: true }); twinkles.push({ m: m, ph: Math.random() * 6.28, sp: 1.5 + Math.random() * 2 }); return m; };
    var snowRoof = function (par, w, d, y, h) { // a pitched roof with a snowy top
      var g = new T.Group(); g.position.y = y;
      var r = new T.Mesh(new T.ConeGeometry(Math.max(w, d) * 0.75, h, 4), mat(SNOW)); r.rotation.y = Math.PI / 4; r.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); r.position.y = h / 2; g.add(r);
      par.add(g); return g;
    };
    var windows = function (par, w, h, z, n, y0) { for (var k = 0; k < n; k++) box(par, 0.16, 0.2, 0.02, '#FFD27A', -w / 2 + (k + 0.5) * (w / n), y0 || h * 0.45, z, { glow: '#FFB347', glowI: 1.2 }); };

    // ------------------------------------------------------------ landmarks
    var build = {
      tree: function () { // the giant Christmas tree, lit up, with a star
        var g = new T.Group();
        cyl(g, 0.25, 0.32, 0.6, WOOD);
        box(g, 1.1, 0.35, 1.1, RED, 0, 0, 0);
        var tiers = [[1.9, 1.7, 0.5], [1.55, 1.5, 1.5], [1.15, 1.35, 2.4], [0.75, 1.2, 3.25]];
        tiers.forEach(function (t, i) {
          cone(g, t[0], t[1], i % 2 ? GREEN : DKGREEN, 0, t[2], 0, null, 10);
          cone(g, t[0] * 0.55, t[1] * 0.22, SNOW, 0, t[2] + t[1] * 0.78, 0, null, 10);
          var n = 10 - i * 2;
          for (var k = 0; k < n; k++) {
            var a = k / n * 6.283 + i, rr = t[0] * 0.82, yy = t[2] + 0.25;
            bulb(g, ['#FF4D6D', '#FFD84D', '#4DD4FF', '#FFFFFF', '#7CFF8A'][(k + i) % 5], Math.cos(a) * rr, yy, Math.sin(a) * rr, 0.11);
          }
        });
        var star = new T.Group(); star.position.y = 4.75;
        var sg = new T.OctahedronGeometry(0.42, 0); var sm = new T.Mesh(sg, mat(GOLD, { glow: '#FFC93C', glowI: 1.6, metal: 0.3 })); sm.scale.set(1, 1, 0.35); star.add(sm);
        var sm2 = sm.clone(); sm2.rotation.z = Math.PI / 4; sm2.scale.set(0.7, 0.7, 0.3); star.add(sm2);
        g.add(star); spinners.push({ o: star, sp: 0.8 });
        var glow = new T.PointLight(0xFFC46B, 1.2, 14, 2); glow.position.y = 2.5; g.add(glow);
        // presents round the base
        [[0.9, 0.3, RED, GOLD], [-0.8, 0.5, '#2E86DE', SNOW], [0.3, -0.95, GOLD, RED], [-0.4, 0.95, '#8E44AD', GOLD]].forEach(function (p) {
          box(g, 0.38, 0.32, 0.38, p[2], p[0], 0, p[1]); box(g, 0.4, 0.33, 0.08, p[3], p[0], 0, p[1]); box(g, 0.08, 0.33, 0.4, p[3], p[0], 0, p[1]);
        });
        return g;
      },
      workshop: function () { // Santa's workshop: red walls, snowy roof, a chimney that smokes
        var g = new T.Group();
        box(g, 2.4, 1.2, 1.6, '#B3202E'); box(g, 2.5, 0.12, 1.7, WOOD);
        snowRoof(g, 2.7, 1.9, 1.2, 1.0);
        cyl(g, 0.16, 0.16, 0.9, '#7A3B2E', 0.7, 1.3, 0.2); cyl(g, 0.2, 0.2, 0.12, SNOW, 0.7, 2.2, 0.2);
        box(g, 0.45, 0.7, 0.04, GREEN, 0, 0, 0.81); windows(g, 2.0, 1.2, 0.81, 4, 0.55);
        box(g, 1.3, 0.3, 0.05, '#FFF4D6', 0, 1.25, 0.86, { glow: '#FFE7A3', glowI: 0.4 });
        [-1.35, 1.35].forEach(function (x) { for (var k = 0; k < 6; k++) cyl(g, 0.07, 0.07, 0.18, k % 2 ? SNOW : RED, x, k * 0.18, 0.9, null, 8); });
        for (var k = 0; k < 9; k++) bulb(g, ['#FF4D6D', '#FFD84D', '#4DD4FF'][k % 3], -1.2 + k * 0.3, 1.18 - Math.sin(k / 8 * Math.PI) * 0.12, 0.86, 0.05);
        puffers.push({ g: g, x: 0.7, y: 2.4, z: 0.2 });
        return g;
      },
      stables: function () { // a wooden barn and some reindeer
        var g = new T.Group();
        box(g, 2.0, 1.0, 1.4, '#9C5B3B'); snowRoof(g, 2.2, 1.6, 1.0, 0.8);
        box(g, 0.7, 0.75, 0.04, '#6B3A22', 0, 0, 0.71); box(g, 0.05, 0.75, 0.05, SNOW, 0, 0, 0.73);
        windows(g, 1.6, 1, 0.71, 2, 0.6);
        [[-1.3, 1.2, 0.5], [1.3, 1.3, -0.4], [0.4, 1.6, 2.4]].forEach(function (p) { var d = reindeer(); d.position.set(p[0], 0, p[1]); d.rotation.y = p[2]; g.add(d); bobbers.push({ o: d, base: 0, amp: 0.05, sp: 3 + Math.random() }); });
        return g;
      },
      gingerbread: function () { // gingerbread houses with icing and sweets
        var g = new T.Group();
        [[-0.9, 0, 0.2, 1], [0.8, 0.3, -0.3, 0.85], [0.1, -1.0, 0.1, 0.7]].forEach(function (p) {
          var hg = new T.Group(); hg.position.set(p[0], 0, p[1]); hg.rotation.y = p[2]; hg.scale.setScalar(p[3]);
          box(hg, 1.1, 0.8, 0.9, '#B5651D'); snowRoof(hg, 1.3, 1.1, 0.8, 0.7);
          box(hg, 1.15, 0.06, 0.95, SNOW, 0, 0.8, 0);
          box(hg, 0.28, 0.45, 0.03, '#6B3A12', 0, 0, 0.46);
          [[-0.35, 0.5], [0.35, 0.5]].forEach(function (w) { box(hg, 0.18, 0.18, 0.03, '#FFD27A', w[0], w[1], 0.46, { glow: '#FFB347', glowI: 1 }); });
          for (var k = 0; k < 7; k++) ball(hg, 0.05, ['#FF4D6D', '#7CFF8A', '#FFD84D', '#4DD4FF'][k % 4], -0.45 + k * 0.15, 0.82, 0.48, { smooth: true });
          g.add(hg);
        });
        var man = gingerMan(); man.position.set(1.4, 0, 0.9); g.add(man); bobbers.push({ o: man, base: 0, amp: 0.12, sp: 4 });
        return g;
      },
      rink: function () { // the frozen lake, with skaters going round
        var g = new T.Group();
        var ice = add(g, new T.CylinderGeometry(1.9, 1.9, 0.06, 40), ICE, 0, 0.03, 0, { rough: 0.08, metal: 0.1, smooth: true }); ice.receiveShadow = true;
        add(g, new T.TorusGeometry(1.92, 0.07, 6, 48).rotateX(Math.PI / 2), SNOW, 0, 0.06, 0);
        for (var k = 0; k < 10; k++) { var a = k / 10 * 6.283; cyl(g, 0.03, 0.03, 0.5, '#5B3A29', Math.cos(a) * 2.05, 0, Math.sin(a) * 2.05, null, 6); bulb(g, k % 2 ? '#FFD84D' : '#FF4D6D', Math.cos(a) * 2.05, 0.55, Math.sin(a) * 2.05, 0.07); }
        var skaters = new T.Group(); g.add(skaters);
        for (var j = 0; j < 4; j++) { var s = skater(['#D7263D', '#2E86DE', '#1E7A4C', '#8E44AD'][j]); var a2 = j / 4 * 6.283; s.position.set(Math.cos(a2) * 1.25, 0.06, Math.sin(a2) * 1.25); s.rotation.y = -a2; skaters.add(s); }
        spinners.push({ o: skaters, sp: 0.5 });
        return g;
      },
      cocoa: function () { // the café and a giant steaming mug
        var g = new T.Group();
        box(g, 1.6, 0.9, 1.2, '#F3E2C7'); snowRoof(g, 1.8, 1.4, 0.9, 0.6);
        box(g, 1.62, 0.18, 0.2, RED, 0, 0.8, 0.62); windows(g, 1.3, 0.9, 0.61, 3, 0.35);
        var mug = new T.Group(); mug.position.set(1.4, 0, 0.6);
        cyl(mug, 0.45, 0.4, 0.9, RED, 0, 0, 0, { smooth: true }, 24); cyl(mug, 0.4, 0.4, 0.04, '#5C3317', 0, 0.86, 0, null, 24);
        add(mug, new T.TorusGeometry(0.25, 0.07, 8, 16), RED, 0.48, 0.45, 0);
        for (var k = 0; k < 4; k++) box(mug, 0.12, 0.12, 0.12, SNOW, Math.cos(k) * 0.2, 0.88, Math.sin(k * 2) * 0.2);
        g.add(mug); puffers.push({ g: g, x: 1.4, y: 1.1, z: 0.6 });
        return g;
      },
      snowman: function () { // a big friendly snowman
        var g = new T.Group();
        ball(g, 0.75, SNOW, 0, 0.7, 0, { smooth: true }); ball(g, 0.55, SNOW, 0, 1.7, 0, { smooth: true }); ball(g, 0.4, SNOW, 0, 2.45, 0, { smooth: true });
        cone(g, 0.07, 0.45, '#FF8C1A', 0, 2.42, 0.38, null, 8).rotation.x = Math.PI / 2;
        [-0.13, 0.13].forEach(function (x) { ball(g, 0.05, '#1A1A1A', x, 2.55, 0.35); });
        [1.95, 1.7, 1.45].forEach(function (y) { ball(g, 0.05, '#1A1A1A', 0, y, 0.53); });
        cyl(g, 0.32, 0.32, 0.05, '#1A1A1A', 0, 2.75, 0); cyl(g, 0.22, 0.22, 0.42, '#1A1A1A', 0, 2.78, 0); cyl(g, 0.225, 0.225, 0.08, RED, 0, 2.82, 0);
        add(g, new T.TorusGeometry(0.42, 0.08, 8, 20).rotateX(Math.PI / 2), RED, 0, 2.12, 0);
        box(g, 0.14, 0.5, 0.05, RED, 0.25, 1.65, 0.4);
        [-1, 1].forEach(function (m) { var arm = cyl(g, 0.025, 0.03, 0.8, '#5B3A29', m * 0.75, 1.65, 0, null, 5); arm.rotation.z = -m * 1.0; });
        // little snowmen friends on the hill
        [[-1.6, 0.6], [1.5, 0.9]].forEach(function (p) { ball(g, 0.3, SNOW, p[0], 0.3, p[1], { smooth: true }); ball(g, 0.2, SNOW, p[0], 0.7, p[1], { smooth: true }); cone(g, 0.03, 0.15, '#FF8C1A', p[0], 0.68, p[1] + 0.2, null, 6).rotation.x = Math.PI / 2; });
        return g;
      },
      post: function () { // the elf post office and a giant post box
        var g = new T.Group();
        box(g, 1.7, 1.0, 1.2, '#3C6E9F'); snowRoof(g, 1.9, 1.4, 1.0, 0.7);
        box(g, 0.4, 0.6, 0.04, '#F4C430', 0, 0, 0.61); windows(g, 1.4, 1, 0.61, 2, 0.6);
        var pb = new T.Group(); pb.position.set(1.3, 0, 0.7);
        cyl(pb, 0.28, 0.28, 1.0, RED, 0, 0, 0, { smooth: true }, 20); ball(pb, 0.28, RED, 0, 1.0, 0, { smooth: true }); box(pb, 0.3, 0.05, 0.05, '#222', 0, 0.75, 0.27);
        g.add(pb);
        var letters = new T.Group(); letters.position.set(0, 1.9, 0); g.add(letters);
        for (var k = 0; k < 6; k++) { var a = k / 6 * 6.283; box(letters, 0.28, 0.02, 0.2, k % 2 ? '#FFF7E0' : '#FFE0E6', Math.cos(a) * 0.9, Math.sin(k * 1.7) * 0.2, Math.sin(a) * 0.9); }
        spinners.push({ o: letters, sp: 0.7 });
        return g;
      },
      candycane: function () { // a forest of giant candy canes
        var g = new T.Group();
        [[0, 0, 1.4], [-0.9, 0.5, 1.0], [0.9, 0.3, 1.15], [-0.4, -0.8, 0.9], [0.6, -0.7, 0.8], [1.5, -0.4, 0.7], [-1.5, -0.3, 0.75]].forEach(function (p, i) {
          var c = new T.Group(); c.position.set(p[0], 0, p[1]); c.rotation.y = i * 1.3; c.scale.setScalar(p[2]);
          for (var k = 0; k < 8; k++) cyl(c, 0.09, 0.09, 0.2, k % 2 ? SNOW : RED, 0, k * 0.2, 0, null, 10);
          var hook = new T.Group(); hook.position.set(0.25, 1.6, 0);
          for (var j = 0; j < 8; j++) { var a = j / 7 * Math.PI; var s = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), mat(j % 2 ? SNOW : RED)); s.position.set(-Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0); hook.add(s); }
          c.add(hook); g.add(c);
        });
        return g;
      },
      bakery: function () { // the mince pie bakery
        var g = new T.Group();
        box(g, 1.6, 0.9, 1.2, '#F7D6E0'); snowRoof(g, 1.8, 1.4, 0.9, 0.65);
        for (var k = 0; k < 6; k++) box(g, 0.27, 0.14, 0.12, k % 2 ? SNOW : '#E05A7A', -0.68 + k * 0.27, 0.78, 0.62);
        windows(g, 1.3, 0.9, 0.61, 3, 0.35);
        var pie = new T.Group(); pie.position.set(-1.3, 0, 0.7);
        cyl(pie, 0.55, 0.45, 0.3, '#D9A15B', 0, 0, 0, null, 14); cyl(pie, 0.5, 0.5, 0.04, '#E9B872', 0, 0.3, 0, null, 14);
        var st = new T.Mesh(new T.OctahedronGeometry(0.22, 0), mat('#C98A3E')); st.scale.set(1, 0.25, 1); st.position.y = 0.36; pie.add(st);
        g.add(pie);
        for (var j = 0; j < 3; j++) ball(g, 0.06, '#E9DCC8', -1.3 + (j - 1) * 0.25, 0.5 + j * 0.05, 0.7);
        puffers.push({ g: g, x: 0.5, y: 1.5, z: 0 });
        return g;
      },
      aurora: function () { // a lookout tower with a telescope (the lights are in the sky)
        var g = new T.Group();
        cyl(g, 0.45, 0.6, 1.8, '#E8EEF8', 0, 0, 0, null, 10); cyl(g, 0.7, 0.7, 0.12, '#5B6C8F', 0, 1.8, 0, null, 12);
        for (var k = 0; k < 10; k++) { var a = k / 10 * 6.283; cyl(g, 0.02, 0.02, 0.3, '#5B6C8F', Math.cos(a) * 0.65, 1.9, Math.sin(a) * 0.65, null, 4); }
        var tel = cyl(g, 0.07, 0.1, 0.8, '#C9A227', 0, 2.1, 0, { metal: 0.6, rough: 0.3 }); tel.rotation.x = -0.9;
        windows(g, 0.6, 1.8, 0.52, 1, 0.9);
        return g;
      },
      wrapping: function () { // a mountain of presents
        var g = new T.Group();
        var cols = [[RED, GOLD], ['#2E86DE', SNOW], [GREEN, RED], [GOLD, '#2E86DE'], ['#8E44AD', GOLD], [SNOW, RED], ['#FF7AA8', SNOW]];
        var k = 0;
        [[0, 0, 0, 0.8], [0.9, 0, 0.3, 0.6], [-0.85, 0, 0.2, 0.65], [0.2, 0, 0.9, 0.5], [-0.3, 0.8, 0, 0.5], [0.45, 0.6, 0.25, 0.4], [0.1, 1.3, 0.05, 0.35], [-0.7, 0, -0.8, 0.55], [0.8, 0, -0.7, 0.5]].forEach(function (p) {
          var c = cols[k++ % cols.length], s = p[3];
          var pg = new T.Group(); pg.position.set(p[0], p[1], p[2]); pg.rotation.y = k * 0.7;
          box(pg, s, s, s, c[0]); box(pg, s * 1.02, s * 1.01, s * 0.18, c[1]); box(pg, s * 0.18, s * 1.01, s * 1.02, c[1]);
          ball(pg, s * 0.16, c[1], -s * 0.1, s * 1.06, 0).scale.set(1, 0.6, 1); ball(pg, s * 0.16, c[1], s * 0.1, s * 1.06, 0).scale.set(1, 0.6, 1);
          g.add(pg);
        });
        return g;
      },
      sleigh: function () { // the launch pad, with a spare sleigh
        var g = new T.Group();
        cyl(g, 1.6, 1.7, 0.12, '#3B4A6B', 0, 0, 0, null, 8);
        for (var k = 0; k < 8; k++) { var a = k / 8 * 6.283; bulb(g, k % 2 ? '#7CFF8A' : '#FFD84D', Math.cos(a) * 1.5, 0.16, Math.sin(a) * 1.5, 0.08); }
        add(g, new T.TorusGeometry(0.9, 0.04, 6, 32).rotateX(Math.PI / 2), GOLD, 0, 0.14, 0, { glow: GOLD, glowI: 0.5 });
        var sl = sleighModel(); sl.position.y = 0.12; sl.rotation.y = 0.6; g.add(sl);
        return g;
      },
      carols: function () { // the bandstand
        var g = new T.Group();
        cyl(g, 1.3, 1.4, 0.3, '#E8EEF8', 0, 0, 0, null, 8);
        for (var k = 0; k < 8; k++) { var a = k / 8 * 6.283; cyl(g, 0.05, 0.05, 1.2, k % 2 ? SNOW : RED, Math.cos(a) * 1.15, 0.3, Math.sin(a) * 1.15, null, 6); bulb(g, '#FFD84D', Math.cos(a) * 1.15, 1.5, Math.sin(a) * 1.15, 0.06); }
        cone(g, 1.5, 0.8, GREEN, 0, 1.5, 0, null, 8); cone(g, 0.8, 0.35, SNOW, 0, 1.95, 0, null, 8);
        ball(g, 0.12, GOLD, 0, 2.35, 0, { glow: GOLD, glowI: 0.6 });
        var notes = new T.Group(); notes.position.y = 2.6; g.add(notes);
        for (var j = 0; j < 4; j++) { var n = new T.Group(); ball(n, 0.1, '#1A1A1A', 0, 0, 0).scale.set(1.2, 0.8, 0.8); box(n, 0.03, 0.35, 0.03, '#1A1A1A', 0.1, 0, 0); n.position.set(Math.cos(j * 1.57) * 0.9, j * 0.2, Math.sin(j * 1.57) * 0.9); notes.add(n); }
        spinners.push({ o: notes, sp: 0.6 });
        return g;
      },
    };

    function reindeer(nose) {
      var g = new T.Group(), b = '#9C6B43';
      ball(g, 0.22, b, 0, 0.42, 0, { smooth: true }).scale.set(0.8, 0.75, 1.3);
      [[-0.1, -0.18], [0.1, -0.18], [-0.1, 0.18], [0.1, 0.18]].forEach(function (p) { cyl(g, 0.03, 0.03, 0.3, '#5B3A29', p[0], 0, p[1], null, 5); });
      ball(g, 0.13, b, 0, 0.66, 0.3, { smooth: true });
      ball(g, 0.05, nose ? '#FF2A2A' : '#2A1E16', 0, 0.64, 0.43, nose ? { glow: '#FF2A2A', glowI: 2, smooth: true } : { smooth: true });
      [-1, 1].forEach(function (m) { var a = cyl(g, 0.015, 0.02, 0.25, '#D9B68C', m * 0.07, 0.74, 0.26, null, 4); a.rotation.z = -m * 0.5; var t = cyl(g, 0.012, 0.012, 0.12, '#D9B68C', m * 0.15, 0.88, 0.26, null, 4); t.rotation.z = m * 0.6; });
      return g;
    }
    function gingerMan() {
      var g = new T.Group(), c = '#B5651D';
      ball(g, 0.2, c, 0, 0.85, 0, { smooth: true }).scale.set(1, 1, 0.4);
      box(g, 0.34, 0.42, 0.12, c, 0, 0.3, 0);
      [-1, 1].forEach(function (m) { var a = box(g, 0.32, 0.1, 0.1, c, m * 0.28, 0.58, 0); a.rotation.z = m * 0.3; box(g, 0.12, 0.32, 0.1, c, m * 0.1, 0, 0); });
      [0.62, 0.48, 0.36].forEach(function (y, i) { ball(g, 0.035, ['#FF4D6D', '#7CFF8A', '#4DD4FF'][i], 0, y, 0.07); });
      [-0.06, 0.06].forEach(function (x) { ball(g, 0.025, SNOW, x, 0.9, 0.08); });
      return g;
    }
    function skater(c) {
      var g = new T.Group();
      cone(g, 0.14, 0.32, c, 0, 0.05, 0, null, 10); ball(g, 0.09, '#F2C9A0', 0, 0.45, 0, { smooth: true }); cone(g, 0.09, 0.14, c, 0, 0.5, 0, null, 10); ball(g, 0.035, SNOW, 0, 0.66, 0);
      add(g, new T.TorusGeometry(0.08, 0.025, 6, 12).rotateX(Math.PI / 2), SNOW, 0, 0.36, 0);
      return g;
    }
    function sleighModel() {
      var g = new T.Group();
      box(g, 0.6, 0.35, 1.0, RED, 0, 0.1, 0); box(g, 0.62, 0.25, 0.3, RED, 0, 0.45, -0.35); box(g, 0.64, 0.05, 1.02, GOLD, 0, 0.44, 0, { metal: 0.5, rough: 0.3 });
      [-0.28, 0.28].forEach(function (x) { box(g, 0.05, 0.05, 1.3, GOLD, x, 0, 0.05, { metal: 0.6, rough: 0.3 }); var tip = add(g, new T.TorusGeometry(0.12, 0.025, 6, 12, Math.PI), GOLD, x, 0.12, 0.7, { metal: 0.6, rough: 0.3 }); tip.rotation.y = Math.PI / 2; });
      var sack = ball(g, 0.3, '#8B5A3C', 0, 0.6, -0.25); sack.scale.set(1, 0.9, 1);
      box(g, 0.2, 0.2, 0.2, '#2E86DE', 0.15, 0.75, -0.15); box(g, 0.18, 0.18, 0.18, GOLD, -0.12, 0.8, -0.3);
      return g;
    }

    // Each zone's landmark, a little north of where its animals stand.
    zones.forEach(function (z) {
      var b = build[z.id]; if (!b) return;
      var g = b();
      place(g, z.x, z.y + OFF, 0, z.id === 'tree' ? 1.0 : 0.95);
      // a glowing sign post with the zone's name is drawn by the map's labels; add a lamp
      lamp(z.x + 1.3, z.y + OFF - 1.6);
      sign(z, z.id === 'tree' ? 6.4 : z.id === 'aurora' ? 3.6 : 3.3);
    });
    // a floating name sign over each spot, so guests can find theirs
    function sign(z, h) {
      var c = document.createElement('canvas'), W = 512, H = 128; c.width = W; c.height = H;
      var x = c.getContext('2d');
      x.font = '800 44px Figtree, system-ui, sans-serif';
      var label = z.emoji + ' ' + z.name, tw = Math.min(W - 40, x.measureText(label).width + 56);
      var x0 = (W - tw) / 2;
      x.fillStyle = 'rgba(255,253,248,0.96)'; x.strokeStyle = '#D7263D'; x.lineWidth = 8;
      x.beginPath(); x.roundRect ? x.roundRect(x0, 18, tw, 88, 44) : x.rect(x0, 18, tw, 88); x.fill(); x.stroke();
      x.fillStyle = '#1B2A4A'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, W / 2, 64, W - 70);
      var tex = new T.CanvasTexture(c); tex.anisotropy = 4;
      var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, fog: false, depthWrite: false, transparent: true }));
      var y = z.y + OFF; sp.position.set(z.x, top(z.x, y) + h, -y); sp.scale.set(3.6, 0.9, 1); sp.renderOrder = 5; S.add(sp);
    }
    function lamp(x, y, s) {
      var g = new T.Group(); g.scale.setScalar(s || 0.8);
      cyl(g, 0.03, 0.04, 0.9, '#2B2B38', 0, 0, 0, null, 6);
      ball(g, 0.09, '#FFE7A3', 0, 0.95, 0, { glow: '#FFC46B', glowI: 1.6, smooth: true });
      add(g, new T.TorusGeometry(0.06, 0.02, 6, 12), RED, 0, 0.8, 0.05);
      g.position.set(x, top(x, y), -y); S.add(g);
    }

    // ------------------------------------------------- paths, lamps, trees
    // snowy paths from the tree out to every zone, lined with lamps
    var pathM = new T.MeshLambertMaterial({ color: 0xDDE6F3 });
    zones.forEach(function (z) {
      if (z.id === 'tree') return;
      var L = Math.hypot(z.x, z.y), N = Math.round(L * 4), pos = [], idx = [];
      var ux = z.x / L, uy = z.y / L;
      for (var k = 0; k <= N; k++) {
        var u = k / N, bend = Math.sin(u * Math.PI) * 1.2, x = z.x * u - uy * bend, y = z.y * u + ux * bend, w = 0.18, h = top(x, y) + 0.012;
        pos.push(x - uy * w, h, -(y + ux * w), x + uy * w, h, -(y - ux * w));
        if (k < N) { var a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        if (k % 14 === 7 && k > 8 && k < N - 6) lamp(x + uy * 0.4, y - ux * 0.4, 0.6);
      }
      var gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals();
      var m = new T.Mesh(gg, pathM); m.receiveShadow = true; S.add(m);
    });

    // snowy pine trees everywhere the landmarks aren't
    var pts = [];
    for (var k = 0, guard = 0; pts.length < 420 && guard < 8000; guard++) {
      var x = -24 + ctx.rnd() * 48, y = -22 + ctx.rnd() * 44, hh = ctx.topAt(x, y);
      if (hh < 0 || near(x, y, 0.6)) continue;
      var nearZone = zones.some(function (z) { return Math.hypot(x - z.x, y - z.y) < 3.2; });
      if (nearZone) continue;
      pts.push([x, y, hh, 0.35 + ctx.rnd() * 0.35]);
    }
    var pineG = new T.ConeGeometry(1, 1, 7).translate(0, 0.5, 0), capG = new T.ConeGeometry(1, 1, 7).translate(0, 0.5, 0), trunkG = new T.CylinderGeometry(0.2, 0.25, 1, 5).translate(0, 0.5, 0);
    var pines = new T.InstancedMesh(pineG, new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), pts.length * 2);
    var caps = new T.InstancedMesh(capG, new T.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 1, flatShading: true }), pts.length * 2);
    var trunks = new T.InstancedMesh(trunkG, new T.MeshStandardMaterial({ color: 0x6E4A33, roughness: 1, flatShading: true }), pts.length);
    pines.castShadow = caps.castShadow = trunks.castShadow = true;
    var M4 = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), SC = new T.Vector3(), C = new T.Color(), pg = ['#1E6B47', '#24804F', '#185C3C', '#2C8A5E'];
    var pi = 0;
    pts.forEach(function (p, i) {
      var s = p[3];
      V.set(p[0], p[2], -p[1]); SC.set(s * 0.12, s * 0.35, s * 0.12); M4.compose(V, Q, SC); trunks.setMatrixAt(i, M4);
      [[0.3, 0.55, 0.9], [0.65, 0.45, 0.65]].forEach(function (t) {
        V.set(p[0], p[2] + s * t[0], -p[1]); SC.set(s * 0.45 * t[2], s * t[1] * 1.4, s * 0.45 * t[2]); M4.compose(V, Q, SC); pines.setMatrixAt(pi, M4); pines.setColorAt(pi, C.set(pg[i % pg.length]));
        V.set(p[0], p[2] + s * t[0] + s * t[1] * 1.4 * 0.55, -p[1]); SC.set(s * 0.45 * t[2] * 0.45, s * t[1] * 1.4 * 0.45, s * 0.45 * t[2] * 0.45); M4.compose(V, Q, SC); caps.setMatrixAt(pi, M4);
        pi++;
      });
    });
    S.add(pines); S.add(caps); S.add(trunks);

    // cosy little cottages, snow on the roofs and lights in the windows
    var HN = 220, hb = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), hr = new T.ConeGeometry(0.75, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0), hw = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    var walls = new T.InstancedMesh(hb, new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), HN), roofs = new T.InstancedMesh(hr, new T.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 1, flatShading: true }), HN);
    var wins = new T.InstancedMesh(hw, new T.MeshStandardMaterial({ color: 0xFFD27A, emissive: 0xFFB347, emissiveIntensity: 1.1 }), HN);
    walls.castShadow = roofs.castShadow = true; walls.receiveShadow = true;
    var wallC = ['#C0392B', '#2E6B4F', '#E8D5B7', '#3C6E9F', '#B5651D', '#F3E2C7', '#8E3B46'];
    var hn = 0; guard = 0;
    while (hn < HN && guard++ < 12000) {
      var a = ctx.rnd() * 6.283, rr = 2.5 + Math.pow(ctx.rnd(), 0.7) * 15, hx = Math.cos(a) * rr, hy = Math.sin(a) * rr * 0.92, h2 = ctx.topAt(hx, hy);
      if (h2 < 0 || near(hx, hy, 0.5) || zones.some(function (z) { return Math.hypot(hx - z.x, hy - z.y) < 2.6; })) continue;
      var s2 = 0.22 + ctx.rnd() * 0.12; Q.setFromAxisAngle(new T.Vector3(0, 1, 0), ctx.rnd() * 3);
      V.set(hx, h2, -hy); SC.set(s2, s2 * 0.8, s2 * 1.1); M4.compose(V, Q, SC); walls.setMatrixAt(hn, M4); walls.setColorAt(hn, C.set(wallC[hn % wallC.length]));
      V.set(hx, h2 + s2 * 0.8, -hy); SC.set(s2 * 1.15, s2 * 0.6, s2 * 1.3); M4.compose(V, Q, SC); roofs.setMatrixAt(hn, M4);
      V.set(hx, h2 + s2 * 0.25, -hy); SC.set(s2 * 1.02, s2 * 0.25, s2 * 0.3); M4.compose(V, Q, SC); wins.setMatrixAt(hn, M4);
      hn++;
    }
    walls.count = roofs.count = wins.count = hn; S.add(walls); S.add(roofs); S.add(wins);
    Q.identity();

    // ----------------------------------------------------- the toy train
    var ringPts = []; for (k = 0; k < 48; k++) { var ra = k / 48 * 6.283; ringPts.push(new T.Vector3(Math.cos(ra) * 16.2, 0, -Math.sin(ra) * 14.6)); }
    var ring = new T.CatmullRomCurve3(ringPts, true, 'centripetal');
    (function track() {
      var N = 300, pos = [], idx = [], p = new T.Vector3(), tg = new T.Vector3();
      for (var i = 0; i <= N; i++) { ring.getPointAt((i / N) % 1, p); ring.getTangentAt((i / N) % 1, tg); var h = top(p.x, -p.z) + 0.014, w = 0.11; pos.push(p.x - tg.z * w, h, p.z + tg.x * w, p.x + tg.z * w, h, p.z - tg.x * w); if (i < N) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      var gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals();
      S.add(new T.Mesh(gg, new T.MeshLambertMaterial({ color: 0x6E5A4A })));
    })();
    var train = [];
    var engine = function () { var g = new T.Group(); box(g, 0.32, 0.26, 0.6, RED, 0, 0.05, 0); cyl(g, 0.12, 0.12, 0.38, '#1A1A1A', 0, 0.2, 0.15).rotation.x = Math.PI / 2; box(g, 0.34, 0.3, 0.22, GREEN, 0, 0.3, -0.2); cyl(g, 0.05, 0.07, 0.18, '#1A1A1A', 0, 0.36, 0.25); ball(g, 0.06, '#FFE7A3', 0, 0.22, 0.36, { glow: '#FFC46B', glowI: 2 }); return sh(g); };
    var wagon = function (i) { var g = new T.Group(); box(g, 0.3, 0.2, 0.45, [GREEN, GOLD, '#2E86DE', '#8E44AD'][i % 4], 0, 0.05, 0); box(g, 0.2, 0.15, 0.2, [RED, SNOW, RED, GOLD][i % 4], 0, 0.25, 0); return sh(g); };
    for (k = 0; k < 6; k++) { var m = k ? wagon(k) : engine(); S.add(m); train.push(m); }
    var trainU = 0, trainPuffAt = 0;

    // ---------------------------------------------- Santa's flying sleigh
    var flyer = new T.Group();
    var sl = sleighModel(); flyer.add(sl);
    var santa = new T.Group(); ball(santa, 0.2, RED, 0, 0.72, 0.05, { smooth: true }); ball(santa, 0.12, '#F2C9A0', 0, 0.98, 0.08, { smooth: true }); ball(santa, 0.11, SNOW, 0, 0.92, 0.16, { smooth: true }); cone(santa, 0.12, 0.22, RED, 0, 1.03, 0.06); ball(santa, 0.04, SNOW, 0, 1.27, 0.06);
    flyer.add(santa);
    var team = [];
    for (k = 0; k < 4; k++) { var d = reindeer(k === 3); d.position.set((k % 2 ? 0.3 : -0.3), -0.15, 1.2 + Math.floor(k / 2) * 0.75 + (k === 3 ? 0.2 : 0)); if (k === 3) d.position.x = 0; flyer.add(d); team.push(d); }
    var rudolph = new T.PointLight(0xFF3030, 1.5, 6, 2); rudolph.position.set(0, 0.5, 3.1); flyer.add(rudolph);
    flyer.scale.setScalar(1.2); S.add(sh(flyer));
    // sparkly trail
    var TRAIL = 70, trailPos = new Float32Array(TRAIL * 3), trailG = new T.BufferGeometry(); trailG.setAttribute('position', new T.BufferAttribute(trailPos, 3));
    var trail = new T.Points(trailG, new T.PointsMaterial({ color: 0xFFE7A3, size: 0.22, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending })); trail.frustumCulled = false; S.add(trail);
    var trailI = 0;

    // ------------------------------------------------- the northern lights
    var aurora = [];
    var auroraMat = function (c1, c2) {
      return new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false,
        uniforms: { t: { value: 0 }, c1: { value: new T.Color(c1) }, c2: { value: new T.Color(c2) } },
        vertexShader: 'uniform float t; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x * 0.12 + t * 0.4) * 3.0; p.y += sin(p.x * 0.2 + t * 0.6) * 0.8; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
        fragmentShader: 'uniform float t; uniform vec3 c1; uniform vec3 c2; varying vec2 vUv; void main(){ float band = sin(vUv.x * 40.0 + t * 0.8) * 0.5 + 0.5; float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y)); float edge = smoothstep(0.0, 0.1, vUv.x) * (1.0 - smoothstep(0.9, 1.0, vUv.x)); vec3 c = mix(c1, c2, vUv.y); gl_FragColor = vec4(c, (0.35 + band * 0.4) * fade * edge * 0.75); }',
      });
    };
    [[0x3DFFB0, 0xA45CFF, -44, 15, 0], [0x5CFFD6, 0x4D7CFF, -54, 19, 0.5], [0x7CFF8A, 0xFF5CC8, -36, 12, -0.4]].forEach(function (a) {
      var m = new T.Mesh(new T.PlaneGeometry(90, 14, 80, 1), auroraMat(a[0], a[1]));
      m.position.set(0, a[3] + 7, a[2]); m.rotation.y = a[4] * 0.3; m.rotation.x = -0.15; m.renderOrder = -1; S.add(m); aurora.push(m);
    });

    // ------------------------------------------- chimney smoke & sparkles
    var puffM = new T.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.7, depthWrite: false });
    var puffG = new T.SphereGeometry(0.12, 8, 6);
    var puffs = [];
    puffers.forEach(function (p) {
      p.g.updateMatrixWorld(true); var wp = new T.Vector3(p.x, p.y, p.z); p.g.localToWorld(wp);
      for (var k2 = 0; k2 < 5; k2++) { var m2 = new T.Mesh(puffG, puffM.clone()); S.add(m2); puffs.push({ m: m2, at: wp, ph: k2 / 5 }); }
    });

    var P = new T.Vector3(), TG = new T.Vector3();
    return {
      update: function (t, dt) {
        twinkles.forEach(function (b) { b.m.material.emissiveIntensity = 0.8 + 0.9 * (0.5 + 0.5 * Math.sin(t * b.sp + b.ph)); });
        spinners.forEach(function (s) { s.o.rotation.y = t * s.sp; });
        bobbers.forEach(function (b) { b.o.position.y = b.base + Math.abs(Math.sin(t * b.sp)) * b.amp; });
        // the train
        trainU = (trainU + dt * 0.012) % 1;
        train.forEach(function (m, i) {
          var u = (trainU - i * 0.0075 + 1) % 1; ring.getPointAt(u, P); ring.getTangentAt(u, TG);
          var y = top(P.x, -P.z) + 0.02; m.position.set(P.x, y, P.z); m.lookAt(P.x + TG.x, y, P.z + TG.z);
        });
        // the sleigh: a big lazy loop over the village, bobbing as it goes
        var a = t * 0.09, R = 15;
        var fx = Math.cos(a) * R, fz = Math.sin(a) * R * 0.75, fy = 12.5 + Math.sin(t * 0.7) * 0.8;
        flyer.position.set(fx, fy, fz);
        flyer.lookAt(Math.cos(a + 0.05) * R, fy, Math.sin(a + 0.05) * R * 0.75);
        flyer.rotation.z += Math.sin(t * 0.9) * 0.08;
        team.forEach(function (d, i) { d.position.y = -0.15 + Math.sin(t * 6 + i) * 0.06; });
        trailI = (trailI + 1) % TRAIL;
        trailPos[trailI * 3] = fx + (Math.random() - 0.5) * 0.4; trailPos[trailI * 3 + 1] = fy - 0.1 + (Math.random() - 0.5) * 0.3; trailPos[trailI * 3 + 2] = fz + (Math.random() - 0.5) * 0.4;
        for (var k3 = 0; k3 < TRAIL; k3++) trailPos[k3 * 3 + 1] -= dt * 0.25;
        trailG.attributes.position.needsUpdate = true;
        aurora.forEach(function (m, i) { m.material.uniforms.t.value = t + i * 3; });
        puffs.forEach(function (p) {
          var k4 = ((t * 0.35 + p.ph) % 1);
          p.m.position.set(p.at.x + Math.sin(k4 * 5 + p.ph * 9) * 0.15, p.at.y + k4 * 1.6, p.at.z - k4 * 0.3);
          p.m.scale.setScalar(0.6 + k4 * 2.2); p.m.material.opacity = 0.6 * (1 - k4);
        });
        if (t > trainPuffAt) trainPuffAt = t + 0.5;
      },
    };
  };
})();
