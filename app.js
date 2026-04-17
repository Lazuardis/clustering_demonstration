const defaultFeatures = [
  { key: "age", label: "Age", type: "numerical" },
  {
    key: "income",
    label: "Income",
    type: "numerical",
    formatter: formatCurrency,
  },
  { key: "spendingScore", label: "Spending Score", type: "numerical" },
  { key: "tenureMonths", label: "Tenure (Months)", type: "numerical" },
  { key: "visitsPerMonth", label: "Visits / Month", type: "numerical" },
  { key: "satisfaction", label: "Satisfaction", type: "numerical" },
  { key: "region", label: "Region", type: "discrete" },
  { key: "segment", label: "Customer Segment", type: "discrete" },
  { key: "membership", label: "Membership", type: "discrete" },
  { key: "channel", label: "Primary Channel", type: "discrete" },
];

const palette = [
  "#006d77",
  "#ee9b00",
  "#03bb3d",
  "#9b2226",
  "#0a9396",
  "#ff25ba",
];
const defaultData = generateCustomerData(180, 42);

const state = {
  datasetName: "Built-in customer dataset",
  features: defaultFeatures.map((feature) => ({ ...feature })),
  data: defaultData,
  xFeature: "income",
  yFeature: "spendingScore",
  clusterAssignments: null,
  algorithm: "kmeans",
  params: {
    kmeans: { clusterCount: 4 },
    hierarchical: { clusterCount: 4 },
  },
};

const elements = {
  featureList: document.getElementById("featureList"),
  xSelect: document.getElementById("xFeatureSelect"),
  ySelect: document.getElementById("yFeatureSelect"),
  xLabel: document.getElementById("xAxisDropLabel"),
  yLabel: document.getElementById("yAxisDropLabel"),
  chart: document.getElementById("chart"),
  chartTitle: document.getElementById("chartTitle"),
  legend: document.getElementById("legend"),
  tooltip: document.getElementById("tooltip"),
  algorithmSelect: document.getElementById("algorithmSelect"),
  parameterFields: document.getElementById("parameterFields"),
  fitButton: document.getElementById("fitButton"),
  resetButton: document.getElementById("resetButton"),
  csvInput: document.getElementById("csvInput"),
  loadSampleButton: document.getElementById("loadSampleButton"),
  dataSourceNote: document.getElementById("dataSourceNote"),
  summaryCount: document.getElementById("summaryCount"),
  summaryMode: document.getElementById("summaryMode"),
  summaryXType: document.getElementById("summaryXType"),
  summaryYType: document.getElementById("summaryYType"),
};

initialize();

function initialize() {
  populateFeatureControls();
  setupDropzones();
  elements.algorithmSelect.value = state.algorithm;
  elements.algorithmSelect.addEventListener("change", (event) => {
    state.algorithm = event.target.value;
    renderParameterFields();
  });

  elements.fitButton.addEventListener("click", fitClusters);
  elements.resetButton.addEventListener("click", () => {
    state.clusterAssignments = null;
    render();
  });
  elements.csvInput.addEventListener("change", handleCsvUpload);
  elements.loadSampleButton.addEventListener("click", loadDefaultDataset);

  renderParameterFields();
  render();
}

function populateFeatureControls() {
  elements.featureList.innerHTML = "";
  elements.xSelect.innerHTML = "";
  elements.ySelect.innerHTML = "";

  state.features.forEach((feature) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "feature-pill";
    pill.draggable = true;
    pill.dataset.featureKey = feature.key;

    const typeBadge = feature.type
      ? `<span class="feature-type ${feature.type === "discrete" ? "discrete" : ""}">${feature.type}</span>`
      : "";
    pill.innerHTML = `<span>${feature.label}</span>${typeBadge}`;
    pill.addEventListener("dragstart", (event) => {
      event.dataTransfer.setData("text/plain", feature.key);
    });
    pill.addEventListener("click", () => {
      cycleFeatureIntoAxes(feature.key);
    });
    elements.featureList.appendChild(pill);

    const xOption = new Option(
      feature.label,
      feature.key,
      false,
      feature.key === state.xFeature,
    );
    const yOption = new Option(
      feature.label,
      feature.key,
      false,
      feature.key === state.yFeature,
    );
    elements.xSelect.add(xOption);
    elements.ySelect.add(yOption);
  });

  elements.xSelect.onchange = (event) => {
    updateAxisFeature("x", event.target.value);
  };
  elements.ySelect.onchange = (event) => {
    updateAxisFeature("y", event.target.value);
  };
}

function setupDropzones() {
  document.querySelectorAll(".axis-dropzone").forEach((dropzone) => {
    dropzone.addEventListener("dragover", (event) => {
      event.preventDefault();
      dropzone.classList.add("drag-over");
    });

    dropzone.addEventListener("dragleave", () => {
      dropzone.classList.remove("drag-over");
    });

    dropzone.addEventListener("drop", (event) => {
      event.preventDefault();
      dropzone.classList.remove("drag-over");
      const featureKey = event.dataTransfer.getData("text/plain");
      updateAxisFeature(dropzone.dataset.axis, featureKey);
    });
  });
}

function renderParameterFields() {
  const params = state.params[state.algorithm];
  elements.parameterFields.innerHTML = `
    <label>
      <span>Number of clusters</span>
      <input id="clusterCountInput" type="number" min="2" max="8" step="1" value="${params.clusterCount}">
    </label>
  `;
}

function updateAxisFeature(axis, featureKey) {
  if (!state.features.some((feature) => feature.key === featureKey)) {
    return;
  }

  if (axis === "x") {
    state.xFeature = featureKey;
    elements.xSelect.value = featureKey;
  } else {
    state.yFeature = featureKey;
    elements.ySelect.value = featureKey;
  }

  if (state.xFeature === state.yFeature) {
    const alternate = state.features.find(
      (feature) => feature.key !== featureKey,
    );
    if (alternate) {
      if (axis === "x") {
        state.yFeature = alternate.key;
        elements.ySelect.value = alternate.key;
      } else {
        state.xFeature = alternate.key;
        elements.xSelect.value = alternate.key;
      }
    }
  }

  state.clusterAssignments = null;
  render();
}

function cycleFeatureIntoAxes(featureKey) {
  if (state.xFeature !== featureKey) {
    updateAxisFeature("x", featureKey);
    return;
  }

  if (state.yFeature !== featureKey) {
    updateAxisFeature("y", featureKey);
  }
}

function fitClusters() {
  const clusterCount = clampInteger(
    document.getElementById("clusterCountInput")?.value,
    2,
    8,
    4,
  );
  state.params[state.algorithm] = { clusterCount };
  const projectedPoints = getProjectedPoints();
  const normalizedPoints = normalizePointsForClustering(projectedPoints);

  if (state.algorithm === "kmeans") {
    state.clusterAssignments = runKMeans(
      normalizedPoints,
      clusterCount,
      16,
    );
  } else {
    state.clusterAssignments = runHierarchical(
      normalizedPoints,
      clusterCount,
      "average",
    );
  }

  render();
}

function render() {
  const xFeature = getFeature(state.xFeature);
  const yFeature = getFeature(state.yFeature);
  const projected = getProjectedPoints();

  elements.xLabel.textContent = xFeature.label;
  elements.yLabel.textContent = yFeature.label;
  elements.chartTitle.textContent = `${xFeature.label} vs ${yFeature.label}`;
  elements.summaryCount.textContent = String(state.data.length);
  elements.summaryMode.textContent = state.clusterAssignments
    ? `${labelForAlgorithm(state.algorithm)} fit`
    : "Raw data";
  elements.summaryXType.textContent = xFeature.type
    ? capitalize(xFeature.type)
    : "Uploaded";
  elements.summaryYType.textContent = yFeature.type
    ? capitalize(yFeature.type)
    : "Uploaded";
  elements.dataSourceNote.textContent = `Current source: ${state.datasetName}`;

  renderLegend();
  renderChart(projected, xFeature, yFeature);
}

function renderLegend() {
  if (!state.clusterAssignments) {
    elements.legend.innerHTML = `<div class="legend-item"><span class="legend-swatch" style="background:${palette[0]}"></span>Unclustered points</div>`;
    return;
  }

  const clusterCount = Math.max(...state.clusterAssignments) + 1;
  elements.legend.innerHTML = Array.from(
    { length: clusterCount },
    (_, index) => {
      return `<div class="legend-item"><span class="legend-swatch" style="background:${palette[index % palette.length]}"></span>Cluster ${index + 1}</div>`;
    },
  ).join("");
}

function renderChart(projected, xFeature, yFeature) {
  const svg = elements.chart;
  const width = 860;
  const height = 560;
  const margin = { top: 30, right: 26, bottom: 82, left: 84 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const xValues = projected.map((point) => point.x);
  const yValues = projected.map((point) => point.y);
  const xDomain = paddedDomain(Math.min(...xValues), Math.max(...xValues));
  const yDomain = paddedDomain(Math.min(...yValues), Math.max(...yValues));

  const xScale = (value) =>
    margin.left +
    ((value - xDomain[0]) / (xDomain[1] - xDomain[0])) * innerWidth;
  const yScale = (value) =>
    margin.top +
    innerHeight -
    ((value - yDomain[0]) / (yDomain[1] - yDomain[0])) * innerHeight;

  const xTicks = buildTicks(xDomain[0], xDomain[1], xFeature);
  const yTicks = buildTicks(yDomain[0], yDomain[1], yFeature);

  const grid = [
    ...xTicks.map(
      (tick) =>
        `<line class="grid-line" x1="${xScale(tick.value)}" x2="${xScale(tick.value)}" y1="${margin.top}" y2="${margin.top + innerHeight}"></line>`,
    ),
    ...yTicks.map(
      (tick) =>
        `<line class="grid-line" x1="${margin.left}" x2="${margin.left + innerWidth}" y1="${yScale(tick.value)}" y2="${yScale(tick.value)}"></line>`,
    ),
  ].join("");

  const xTickLabels = xTicks
    .map((tick) => {
      return `<g><line class="axis-line" x1="${xScale(tick.value)}" x2="${xScale(tick.value)}" y1="${margin.top + innerHeight}" y2="${margin.top + innerHeight + 6}"></line><text class="tick-label" x="${xScale(tick.value)}" y="${height - 30}" text-anchor="middle">${escapeHtml(tick.label)}</text></g>`;
    })
    .join("");

  const yTickLabels = yTicks
    .map((tick) => {
      return `<g><line class="axis-line" x1="${margin.left - 6}" x2="${margin.left}" y1="${yScale(tick.value)}" y2="${yScale(tick.value)}"></line><text class="tick-label" x="${margin.left - 12}" y="${yScale(tick.value) + 5}" text-anchor="end">${escapeHtml(tick.label)}</text></g>`;
    })
    .join("");

  const pointsMarkup = projected
    .map((point, index) => {
      const cluster = state.clusterAssignments
        ? state.clusterAssignments[index]
        : -1;
      const color =
        cluster >= 0 ? palette[cluster % palette.length] : palette[0];
      return `
      <circle
        class="point"
        cx="${xScale(point.x)}"
        cy="${yScale(point.y)}"
        r="6"
        fill="${color}"
        fill-opacity="0.82"
        stroke="rgba(255,255,255,0.72)"
        stroke-width="1.4"
        data-index="${index}"
      ></circle>
    `;
    })
    .join("");

  svg.innerHTML = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="transparent"></rect>
    ${grid}
    <line class="axis-line" x1="${margin.left}" y1="${margin.top + innerHeight}" x2="${margin.left + innerWidth}" y2="${margin.top + innerHeight}"></line>
    <line class="axis-line" x1="${margin.left}" y1="${margin.top}" x2="${margin.left}" y2="${margin.top + innerHeight}"></line>
    ${xTickLabels}
    ${yTickLabels}
    <text class="axis-label" x="${margin.left + innerWidth / 2}" y="${height - 8}" text-anchor="middle">${escapeHtml(xFeature.label)}</text>
    <text class="axis-label" x="24" y="${margin.top + innerHeight / 2}" text-anchor="middle" transform="rotate(-90 24 ${margin.top + innerHeight / 2})">${escapeHtml(yFeature.label)}</text>
    ${pointsMarkup}
  `;

  svg.querySelectorAll(".point").forEach((node) => {
    node.addEventListener("mouseenter", (event) =>
      showTooltip(event, Number(node.dataset.index)),
    );
    node.addEventListener("mousemove", (event) => moveTooltip(event));
    node.addEventListener("mouseleave", hideTooltip);
  });
}

function showTooltip(event, index) {
  const record = state.data[index];
  const xFeature = getFeature(state.xFeature);
  const yFeature = getFeature(state.yFeature);
  const clusterLabel = state.clusterAssignments
    ? `Cluster ${state.clusterAssignments[index] + 1}`
    : "Unclustered";

  elements.tooltip.hidden = false;
  elements.tooltip.innerHTML = `
    <strong>${record.name || record.id || `Row ${index + 1}`}</strong>
    <div>${xFeature.label}: ${formatFeatureValue(record, xFeature)}</div>
    <div>${yFeature.label}: ${formatFeatureValue(record, yFeature)}</div>
    <div>${clusterLabel}</div>
  `;
  moveTooltip(event);
}

function moveTooltip(event) {
  const bounds = elements.chart.getBoundingClientRect();
  elements.tooltip.style.left = `${event.clientX - bounds.left + 18}px`;
  elements.tooltip.style.top = `${event.clientY - bounds.top + 18}px`;
}

function hideTooltip() {
  elements.tooltip.hidden = true;
}

function getProjectedPoints() {
  const xFeature = getFeature(state.xFeature);
  const yFeature = getFeature(state.yFeature);
  const xCategoryMap = buildCategoryMap(xFeature);
  const yCategoryMap = buildCategoryMap(yFeature);

  return state.data.map((record) => ({
    x: featureToNumber(record, xFeature, xCategoryMap),
    y: featureToNumber(record, yFeature, yCategoryMap),
  }));
}

function normalizePointsForClustering(points) {
  if (!points.length) {
    return [];
  }

  const xValues = points.map((point) => point.x);
  const yValues = points.map((point) => point.y);
  const xStats = getNormalizationStats(xValues);
  const yStats = getNormalizationStats(yValues);

  return points.map((point) => ({
    x: normalizeValue(point.x, xStats),
    y: normalizeValue(point.y, yStats),
  }));
}

function getNormalizationStats(values) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
    values.length;
  const scale = Math.sqrt(variance) || 1;

  return { mean, scale };
}

function normalizeValue(value, stats) {
  return (value - stats.mean) / stats.scale;
}

function buildCategoryMap(feature) {
  if (feature.type === "numerical") {
    return null;
  }

  const values = [...new Set(state.data.map((record) => record[feature.key]))];
  return new Map(values.map((value, index) => [value, index + 1]));
}

function featureToNumber(record, feature, categoryMap) {
  const value = record[feature.key];
  if (feature.type === "numerical") {
    return Number(value);
  }

  return categoryMap.get(value);
}

function buildTicks(min, max, feature) {
  if (feature.type !== "numerical") {
    const values = [
      ...new Set(state.data.map((record) => record[feature.key])),
    ];
    const numericLike = values.every((value) => !Number.isNaN(Number(value)));
    if (!numericLike) {
      return values.map((value, index) => ({ value: index + 1, label: value }));
    }
  }

  const step = niceStep((max - min) / 5 || 1);
  const start = Math.ceil(min / step) * step;
  const ticks = [];
  for (let value = start; value <= max + step * 0.5; value += step) {
    ticks.push({ value, label: formatTick(value, feature) });
  }
  return ticks;
}

function paddedDomain(min, max) {
  if (min === max) {
    return [min - 1, max + 1];
  }
  const padding = (max - min) * 0.08;
  return [min - padding, max + padding];
}

function niceStep(roughStep) {
  const power = 10 ** Math.floor(Math.log10(Math.abs(roughStep)));
  const normalized = roughStep / power;
  if (normalized <= 1) return power;
  if (normalized <= 2) return 2 * power;
  if (normalized <= 5) return 5 * power;
  return 10 * power;
}

function runKMeans(points, clusterCount, iterations) {
  const centroids = points
    .slice(0, clusterCount)
    .map((point) => ({ ...point }));
  let assignments = new Array(points.length).fill(0);

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    assignments = points.map((point) => {
      let bestCluster = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      centroids.forEach((centroid, index) => {
        const distance = squaredDistance(point, centroid);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestCluster = index;
        }
      });
      return bestCluster;
    });

    const sums = Array.from({ length: clusterCount }, () => ({
      x: 0,
      y: 0,
      count: 0,
    }));
    points.forEach((point, index) => {
      const bucket = sums[assignments[index]];
      bucket.x += point.x;
      bucket.y += point.y;
      bucket.count += 1;
    });

    sums.forEach((bucket, index) => {
      if (bucket.count === 0) {
        centroids[index] = { ...points[(index * 13) % points.length] };
        return;
      }
      centroids[index] = {
        x: bucket.x / bucket.count,
        y: bucket.y / bucket.count,
      };
    });
  }

  return assignments;
}

function runHierarchical(points, clusterCount, linkage) {
  let clusters = points.map((point, index) => ({
    id: index,
    members: [index],
  }));

  while (clusters.length > clusterCount) {
    let bestPair = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (let i = 0; i < clusters.length; i += 1) {
      for (let j = i + 1; j < clusters.length; j += 1) {
        const distance = linkageDistance(
          clusters[i],
          clusters[j],
          points,
          linkage,
        );
        if (distance < bestDistance) {
          bestDistance = distance;
          bestPair = [i, j];
        }
      }
    }

    const [firstIndex, secondIndex] = bestPair;
    const mergedMembers = [
      ...clusters[firstIndex].members,
      ...clusters[secondIndex].members,
    ];
    clusters = clusters.filter(
      (_, index) => index !== firstIndex && index !== secondIndex,
    );
    clusters.push({
      id: `${firstIndex}-${secondIndex}-${clusters.length}`,
      members: mergedMembers,
    });
  }

  const assignments = new Array(points.length).fill(0);
  clusters.forEach((cluster, index) => {
    cluster.members.forEach((member) => {
      assignments[member] = index;
    });
  });
  return assignments;
}

function linkageDistance(clusterA, clusterB, points, linkage) {
  const distances = [];
  clusterA.members.forEach((memberA) => {
    clusterB.members.forEach((memberB) => {
      distances.push(
        Math.sqrt(squaredDistance(points[memberA], points[memberB])),
      );
    });
  });

  if (linkage === "single") {
    return Math.min(...distances);
  }
  if (linkage === "complete") {
    return Math.max(...distances);
  }
  return distances.reduce((sum, value) => sum + value, 0) / distances.length;
}

function squaredDistance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function getFeature(key) {
  return state.features.find((feature) => feature.key === key);
}

function formatFeatureValue(record, feature) {
  const value = record[feature.key];
  if (feature.type === "discrete") {
    return value;
  }
  if (feature.formatter) {
    return feature.formatter(value);
  }
  return formatNumber(value);
}

function formatTick(value, feature) {
  if (feature.formatter === formatCurrency) {
    return formatCurrency(value);
  }
  return formatNumber(value);
}

function formatNumber(value) {
  return Number(value).toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function formatCurrency(value) {
  return `$${Math.round(value).toLocaleString("en-US")}k`;
}

function clampInteger(value, min, max, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

function labelForAlgorithm(algorithm) {
  return algorithm === "kmeans" ? "K-means" : "Hierarchical";
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function handleCsvUpload(event) {
  const file = event.target.files?.[0];
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const { rows, headers } = parseCsv(String(reader.result));
      if (!rows.length || headers.length < 2) {
        throw new Error("CSV needs a header row and at least one data row.");
      }

      const features = buildUploadedFeatures(headers, rows);
      applyDataset(rows, features, file.name);
    } catch (error) {
      window.alert(`Could not load CSV: ${error.message}`);
    }
  };
  reader.readAsText(file);
}

function loadDefaultDataset() {
  state.datasetName = "Built-in customer dataset";
  state.data = generateCustomerData(180, 42);
  state.features = defaultFeatures.map((feature) => ({ ...feature }));
  state.xFeature = "income";
  state.yFeature = "spendingScore";
  state.clusterAssignments = null;
  elements.csvInput.value = "";
  populateFeatureControls();
  render();
}

function applyDataset(rows, features, name) {
  state.datasetName = name;
  state.data = rows;
  state.features = features;
  state.xFeature = features[0].key;
  state.yFeature = features[1].key ?? features[0].key;
  state.clusterAssignments = null;
  populateFeatureControls();
  render();
}

function buildUploadedFeatures(headers, rows) {
  return headers.map((header) => {
    return {
      key: header,
      label: prettifyLabel(header),
      type: inferUploadedFeatureType(header, rows),
    };
  });
}

function inferUploadedFeatureType(header, rows) {
  const values = rows
    .map((row) => String(row[header] ?? "").trim())
    .filter((value) => value !== "");

  if (!values.length) {
    return "discrete";
  }

  const numericValues = values.filter((value) => !Number.isNaN(Number(value)));
  const numericRatio = numericValues.length / values.length;

  if (numericRatio < 0.9) {
    return "discrete";
  }

  const lowerHeader = header.toLowerCase();
  if (
    lowerHeader === "id" ||
    lowerHeader.endsWith("_id") ||
    lowerHeader.endsWith("id") ||
    lowerHeader.includes("code") ||
    lowerHeader.includes("zip") ||
    lowerHeader.includes("postal") ||
    lowerHeader.includes("phone")
  ) {
    return "discrete";
  }

  const uniqueCount = new Set(values).size;
  const uniqueRatio = uniqueCount / values.length;
  const allIntegerLike = numericValues.every((value) => Number.isInteger(Number(value)));

  if (allIntegerLike && uniqueRatio <= 0.2) {
    return "discrete";
  }

  return "numerical";
}

function prettifyLabel(header) {
  return header
    .replaceAll(/[_-]+/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function parseCsv(text) {
  const rows = [];
  let current = "";
  let row = [];
  let insideQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"') {
      if (insideQuotes && next === '"') {
        current += '"';
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
      continue;
    }

    if (char === "," && !insideQuotes) {
      row.push(current);
      current = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && next === "\n") {
        index += 1;
      }
      row.push(current);
      if (row.some((cell) => cell !== "")) {
        rows.push(row);
      }
      row = [];
      current = "";
      continue;
    }

    current += char;
  }

  if (current !== "" || row.length) {
    row.push(current);
    rows.push(row);
  }

  const headers = rows.shift()?.map((header) => header.trim()) ?? [];
  const records = rows
    .filter((values) => values.length > 0)
    .map((values, index) => {
      const record = {};
      headers.forEach((header, headerIndex) => {
        record[header] = (values[headerIndex] ?? "").trim();
      });
      if (!record.name && !record.id) {
        record.name = `Row ${index + 1}`;
      }
      return record;
    });

  return { headers, rows: records };
}

function generateCustomerData(count, seed) {
  const random = createSeededRandom(seed);
  const regions = ["North", "South", "East", "West"];
  const segments = ["Budget", "Balanced", "Premium"];
  const memberships = ["Bronze", "Silver", "Gold"];
  const channels = ["Store", "Web", "Mobile"];

  return Array.from({ length: count }, (_, index) => {
    const baseCluster = index % 3;
    const age = randomBetween(
      random,
      21 + baseCluster * 6,
      62 - baseCluster * 3,
    );
    const income = randomBetween(
      random,
      28 + baseCluster * 24,
      72 + baseCluster * 28,
    );
    const spendingScore = randomBetween(
      random,
      baseCluster === 0 ? 30 : 50 + baseCluster * 12,
      baseCluster === 0 ? 65 : 82 + baseCluster * 8,
    );
    const tenureMonths = randomBetween(
      random,
      4 + baseCluster * 9,
      44 + baseCluster * 18,
    );
    const visitsPerMonth = randomBetween(
      random,
      1 + baseCluster,
      7 + baseCluster * 2,
    );
    const satisfaction = randomBetween(
      random,
      55 + baseCluster * 10,
      82 + baseCluster * 7,
    );
    const region = regions[(index + baseCluster) % regions.length];
    const segment = segments[baseCluster];
    const membership =
      memberships[Math.min(2, Math.floor((spendingScore - 20) / 30))];
    const channel = channels[(index * 2 + baseCluster) % channels.length];

    return {
      id: index + 1,
      name: `Customer ${String(index + 1).padStart(3, "0")}`,
      age: Math.round(age),
      income: Math.round(income),
      spendingScore: Math.round(spendingScore),
      tenureMonths: Math.round(tenureMonths),
      visitsPerMonth: Number(visitsPerMonth.toFixed(1)),
      satisfaction: Math.round(satisfaction),
      region,
      segment,
      membership,
      channel,
    };
  });
}

function createSeededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (1664525 * value + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

function randomBetween(random, min, max) {
  return min + random() * (max - min);
}
