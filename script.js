const COLORS = ['#7F77DD', '#1D9E75', '#378ADD', '#BA7517', '#D85A30'];
const MAX_LINKS_PER_NODE = 500;
const MAX_DEPTH = Infinity;

const nodeColor = d => COLORS[Math.min(d.depth, COLORS.length - 1)];
const nodeR     = d => d.depth === 0 ? 24 : d.depth === 1 ? 16 : d.depth === 2 ? 12 : 9;

let nodes = [], links = [], nodeMap = {}, linkSet = new Set(), expanded = new Set();
let sim, svg, g;

const svgEl     = document.getElementById('graph-svg');
const wrap      = document.getElementById('graph-wrap');
const tooltip   = document.getElementById('tooltip');
const hint      = document.getElementById('hint');
const infoPanel = document.getElementById('info-panel');
const statusEl  = document.getElementById('status');

const linkKey = d => {
  const s = (d.source && d.source.id) ? d.source.id : d.source;
  const t = (d.target && d.target.id) ? d.target.id : d.target;
  return s + '|||' + t;
};

function initGraph() {
  nodes = []; links = []; nodeMap = {}; linkSet = new Set(); expanded = new Set();

  svg = d3.select('#graph-svg');
  svg.selectAll('*').remove();

  const W = wrap.offsetWidth;
  const H = wrap.offsetHeight;

  const zoom = d3.zoom()
    .scaleExtent([0.1, 6])
    .on('zoom', e => g.attr('transform', e.transform));
  svg.call(zoom);

  g = svg.append('g');
  g.append('g').attr('id', 'layer-links');
  g.append('g').attr('id', 'layer-nodes');

  sim = d3.forceSimulation()
    .force('link',    d3.forceLink().id(d => d.id).distance(110))
    .force('charge',  d3.forceManyBody().strength(-320))
    .force('center',  d3.forceCenter(W / 2, H / 2))
    .force('collide', d3.forceCollide(d => nodeR(d) + 10))
    .on('tick', () => {
      g.select('#layer-links').selectAll('line')
        .attr('x1', d => d.source.x).attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x).attr('y2', d => d.target.y);

      g.select('#layer-nodes').selectAll('g.nd')
        .attr('transform', d => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });
}

function render() {
  // Enter new links
  g.select('#layer-links').selectAll('line')
    .data(links, linkKey)
    .enter().append('line')
    .attr('stroke', getComputedStyle(document.documentElement).getPropertyValue('--border2') || 'rgba(0,0,0,0.22)')
    .attr('stroke-width', 0.8)
    .attr('opacity', 0.5);

  // Enter new nodes
  const enter = g.select('#layer-nodes').selectAll('g.nd')
    .data(nodes, d => d.id)
    .enter().append('g').attr('class', 'nd')
    .style('cursor', 'pointer');

  enter.append('circle')
    .attr('r', nodeR)
    .attr('fill', nodeColor)
    .attr('stroke', getComputedStyle(document.documentElement).getPropertyValue('--bg') || '#fff')
    .attr('stroke-width', 2.5);

  // Label inside root node
  enter.filter(d => d.depth === 0)
    .append('text')
    .attr('text-anchor', 'middle').attr('dy', '0.35em')
    .attr('fill', '#fff').attr('font-size', '9px').attr('font-weight', '600')
    .attr('pointer-events', 'none')
    .text(d => d.title.length > 9 ? d.title.slice(0, 8) + '…' : d.title);

  // Drag
  enter.call(d3.drag()
    .on('start', (e, d) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
    .on('drag',  (e, d) => { d.fx = e.x; d.fy = e.y; })
    .on('end',   (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; })
  );

  // Hover tooltip
  enter.on('mouseenter', function(e, d) {
    d3.select(this).select('circle').attr('stroke-width', 5);
    tooltip.textContent = d.title;
    tooltip.style.display = 'block';
  }).on('mousemove', e => {
    const r = svgEl.getBoundingClientRect();
    const x = e.clientX - r.left + 14;
    const y = e.clientY - r.top  - 34;
    tooltip.style.left = Math.min(x, r.width - 240) + 'px';
    tooltip.style.top  = Math.max(y, 4) + 'px';
  }).on('mouseleave', function() {
    d3.select(this).select('circle').attr('stroke-width', 2.5);
    tooltip.style.display = 'none';
  });

  // Click to expand + show info
  enter.on('click', (e, d) => { e.stopPropagation(); onNodeClick(d); });

  // Update simulation
  sim.nodes(nodes);
  sim.force('link').links(links);
  sim.alpha(0.4).restart();

  statusEl.textContent = `${nodes.length} articles · ${links.length} links`;
}

async function onNodeClick(d) {
  loadInfo(d);
  if (!expanded.has(d.id) && d.depth < MAX_DEPTH) {
    expanded.add(d.id);
    statusEl.textContent = `Fetching links for "${d.title}"…`;
    await expandNode(d);
  }
}

async function expandNode(d) {
  const titles = await fetchLinks(d.title);
  for (const title of titles.slice(0, MAX_LINKS_PER_NODE)) {
    const lid = d.id + '|||' + title;
    if (linkSet.has(lid)) continue;
    linkSet.add(lid);
    if (!nodeMap[title]) {
      const n = { id: title, title, depth: d.depth + 1 };
      nodes.push(n);
      nodeMap[title] = n;
    }
    links.push({ source: d.id, target: title });
  }
  render();
}

async function fetchLinks(title) {
  try {
    const url = new URL('https://en.wikipedia.org/w/api.php');
    url.searchParams.set('action',     'query');
    url.searchParams.set('titles',     title);
    url.searchParams.set('prop',       'links');
    url.searchParams.set('pllimit',    '500');
    url.searchParams.set('format',     'json');
    url.searchParams.set('origin',     '*');
    url.searchParams.set('plnamespace','0');

    const res = await fetch(url);
    const json = await res.json();
    const page = Object.values(json.query.pages)[0];

    if (!page.links) return [];
    return page.links
      .map(l => l.title)
      .filter(t => !t.includes(':') && !t.startsWith('List of') && !t.includes('disambiguation'));
  } catch {
    return [];
  }
}

async function loadInfo(d) {
  infoPanel.innerHTML = `<p style="font-size:12px;color:var(--text2)">Loading…</p>`;
  try {
    const res  = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(d.title)}`);
    const data = await res.json();

    const label  = d.depth === 0 ? 'Seed article' : `Depth ${d.depth}`;
    const color  = nodeColor(d);
    const extract = data.extract ? data.extract.slice(0, 280) + (data.extract.length > 280 ? '…' : '') : '';
    const canExpand = !expanded.has(d.id) && d.depth < MAX_DEPTH;

    infoPanel.innerHTML = `
      <span class="info-badge" style="background:${color}">${label}</span>
      <p class="info-title">${data.title || d.title}</p>
      ${data.description ? `<p class="info-desc">${data.description}</p>` : ''}
      <p class="info-extract">${extract}</p>
      <a class="info-link" href="https://en.wikipedia.org/wiki/${encodeURIComponent(d.title)}" target="_blank" rel="noopener">Read on Wikipedia →</a>
      ${canExpand ? `<p class="info-note">Click node again to expand its connections</p>` : ''}
    `;
  } catch {
    infoPanel.innerHTML = `<p class="info-title">${d.title}</p><p style="font-size:12px;color:var(--text2);margin-top:6px">Could not load summary.</p>`;
  }
}

async function search() {
  const q = document.getElementById('search-input').value.trim();
  if (!q) return;

  statusEl.textContent = 'Searching Wikipedia…';

  // Resolve canonical title
  let title = q;
  try {
    const url = new URL('https://en.wikipedia.org/w/api.php');
    url.searchParams.set('action',   'query');
    url.searchParams.set('list',     'search');
    url.searchParams.set('srsearch', q);
    url.searchParams.set('srlimit',  '1');
    url.searchParams.set('format',   'json');
    url.searchParams.set('origin',   '*');
    const j = await (await fetch(url)).json();
    if (j.query.search.length > 0) title = j.query.search[0].title;
  } catch {}

  initGraph();
  hint.style.opacity = '0';
  infoPanel.innerHTML = `<p style="font-size:12px;color:var(--text2);line-height:1.6">Click any node to see its Wikipedia summary and expand its connections.</p>`;

  const root = { id: title, title, depth: 0 };
  nodes.push(root);
  nodeMap[title] = root;
  render();

  expanded.add(title);
  await expandNode(root);
}

document.getElementById('search-btn').addEventListener('click', search);
document.getElementById('search-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') search();
});

initGraph();
