const viewer = document.querySelector('.visor');
const canvas = viewer.querySelector('canvas');
const ctx = canvas.getContext('2d');

if (ctx) {
  viewer.hidden = false;
  document.querySelector('.estadio-foto').hidden = true;

  const giro = viewer.querySelector('[data-eixo="giro"]');
  const inclinacao = viewer.querySelector('[data-eixo="inclinacao"]');
  const segments = 88;
  const mesh = [];
  const tau = 2 * Math.PI;
  const radians = degrees => degrees * Math.PI / 180;

  // Superellipse contours approximate the stadium's rounded footprint.
  function contour(rx, ry, z, segment) {
    const angle = tau * segment / segments;
    const curve = value => Math.sign(value) * Math.abs(value) ** 0.48;
    return [rx * curve(Math.cos(angle)), ry * curve(Math.sin(angle)), z];
  }

  function ring(outer, inner, color) {
    for (let i = 0; i < segments; i++) {
      mesh.push({
        points: [
          contour(...outer, i), contour(...outer, i + 1),
          contour(...inner, i + 1), contour(...inner, i)
        ],
        color: color(i)
      });
    }
  }

  const ribs = i => i % 2 === 0;
  ring([109, 77, 0], [109, 77, 4], i => ribs(i) ? '#45463f' : '#363731');
  ring([109, 77, 4], [103, 74, 32], i => ribs(i) ? '#b6b6ad' : '#3c3e39');
  ring([104, 74.5, 21], [104, 74.5, 23], () => '#999888');
  ring([103, 74, 32], [96.45, 69, 27.66], i => i % 11 === 0 ? '#a09577' : '#282a25');

  // The bowl rises in discrete steps, with gaps marked by aisle bands.
  for (let step = 0; step < 13; step++) {
    const inner = [62 + step * 2.65, 43 + step * 2, 4 + step * 1.82];
    const outer = [inner[0] + 2.65, inner[1] + 2, inner[2]];
    ring(outer, inner, i => i % 11 === 0 ? '#a09577' : step % 4 === 0 ? '#7e8075' : '#53564e');
    ring([outer[0], outer[1], outer[2] + 1.82], outer, i => i % 11 === 0 ? '#6b624d' : '#33352f');
  }

  ring([104, 75, 33], [101, 73, 38], () => '#8a8c82');
  ring([101, 73, 38], [95, 68, 39], i => ribs(i) ? '#d4d4ca' : '#b7b9ae');
  ring([95, 68, 39], [83, 58, 34], i => ribs(i) ? '#bec0b6' : '#a0a397');
  ring([83, 58, 34], [82, 57, 32], () => '#343630');

  const rectangle = (x1, y1, x2, y2) => [[x1,y1,0],[x2,y1,0],[x2,y2,0],[x1,y2,0]];

  function draw() {
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const pixelRatio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const a = radians(+giro.value);
    const tilt = radians(+inclinacao.value);
    const ca = Math.cos(a), sa = Math.sin(a);
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const scale = Math.min(width / 263, height / 223);

    function project([x, y, z]) {
      const away = -x * sa + y * ca;
      return [
        width / 2 + (x * ca + y * sa) * scale,
        height / 2 + (away * st - (z - 15) * ct) * scale,
        away * ct + z * st
      ];
    }

    function path(points, closed) {
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      if (closed) ctx.closePath();
    }

    function fill(points, color) {
      path(points, true);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }

    function marking(points, closed = false) {
      path(points.map(project), closed);
      ctx.strokeStyle = '#d8e2bd';
      ctx.lineWidth = Math.max(0.65, scale * 0.48);
      ctx.stroke();
    }

    ctx.save();
    ctx.shadowColor = '#000a';
    ctx.shadowBlur = 15;
    ctx.shadowOffsetY = 6;
    fill(Array.from({length: segments}, (_, i) => project(contour(112, 80, -1, i))), '#292b26');
    ctx.restore();

    fill(rectangle(-57, -39, 57, 39).map(project), '#345937');
    for (let i = 0; i < 10; i++) {
      fill(rectangle(-52.5 + i * 10.5, -34, -42 + i * 10.5, 34).map(project), i % 2 ? '#456f3e' : '#557f48');
    }

    marking(rectangle(-52.5, -34, 52.5, 34), true);
    marking([[0,-34,0],[0,34,0]]);
    marking(Array.from({length: 40}, (_, i) => [9 * Math.cos(tau * i / 40), 9 * Math.sin(tau * i / 40), 0]), true);
    for (const side of [-1, 1]) {
      marking(rectangle(side * 52.5, -20, side * 36, 20), true);
      marking(rectangle(side * 52.5, -9, side * 47, 9), true);
    }

    const faces = mesh.map(({points, color}) => {
      const projected = points.map(project);
      const depth = projected.reduce((sum, point) => sum + point[2], 0) / projected.length;
      return {points: projected, color, depth};
    });
    faces.sort((first, second) => first.depth - second.depth);
    for (const face of faces) fill(face.points, face.color);
  }

  let frame;
  function requestDraw() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }

  viewer.addEventListener('input', requestDraw);
  viewer.querySelector('button').addEventListener('click', () => {
    giro.value = 34;
    inclinacao.value = 49;
    requestDraw();
  });

  let drag;
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, turn: +giro.value, tilt: +inclinacao.value};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const turn = drag.turn - (event.clientX - drag.x) / 1.35;
    giro.value = (turn % 360 + 360) % 360;
    if (event.pointerType !== 'touch') inclinacao.value = drag.tilt + (event.clientY - drag.y) / 2;
    requestDraw();
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });

  new ResizeObserver(requestDraw).observe(canvas);
  requestDraw();
}
