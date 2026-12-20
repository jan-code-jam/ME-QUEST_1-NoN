const viewport = document.getElementById("viewport");
const layers = [
  { element: document.getElementById("layer-bg"), depth: 4, scale: 1 },
  { element: document.getElementById("layer-nazgul"), depth: 10, scale: 1 },
  { element: document.getElementById("layer-wall"), depth: 16, scale: 1 },
  { element: document.getElementById("layer-hobbit"), depth: 18, scale: 1 },
];

let mouseX = 0;
let mouseY = 0;
let targetX = 0;
let targetY = 0;
let isHovering = false;

viewport.addEventListener("mousemove", (event) => {
  isHovering = true;
  const rect = viewport.getBoundingClientRect();
  targetX = (event.clientX - rect.left) / rect.width - 0.5;
  targetY = (event.clientY - rect.top) / rect.height - 0.5;
});

viewport.addEventListener("mouseleave", () => {
  isHovering = false;
});

function animate(time) {
  if (!isHovering) {
    targetX = Math.sin(time * 0.0007) * 0.22;
    targetY = Math.cos(time * 0.0005) * 0.15;
  }

  mouseX += (targetX - mouseX) * 0.06;
  mouseY += (targetY - mouseY) * 0.06;

  for (const layer of layers) {
    const moveX = -mouseX * layer.depth;
    const moveY = -mouseY * layer.depth;
    layer.element.style.transform =
      `translate3d(${moveX}px, ${moveY}px, 0) scale(${layer.scale})`;
  }

  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
