const chips = Array.from(document.querySelectorAll(".filter-chip"));
const cards = Array.from(document.querySelectorAll(".feed-card"));
const shieldRange = document.querySelector("#shield-range");
const pauseRange = document.querySelector("#pause-range");
const meterScore = document.querySelector("#meter-score");
const meterCore = document.querySelector("#meter-core");
const sparkButton = document.querySelector("#spark-button");
const shuffleButton = document.querySelector("#shuffle-button");
const favTabs = Array.from(document.querySelectorAll(".fav-tabs .idea-pill"));
const favSubtitle = document.querySelector("#fav-subtitle");
const dashboardHeader = document.querySelector("#idea-cloud");
const quickConnectButton = document.querySelector("#quick-connect-button");
const connectorStatus = document.querySelector("#connector-status");
const ouraTokenInput = document.querySelector("#oura-token-input");
const ouraFetchButton = document.querySelector("#oura-fetch-button");
const ouraResult = document.querySelector("#oura-result");
const moodKindness = document.querySelector("#mood-kindness");
const moodComparison = document.querySelector("#mood-comparison");
const moodScrollBreaks = document.querySelector("#mood-scroll-breaks");

const favCopy = {
  "kind creators": "Tag a post with the kinds of energy you want more of.",
  "small wins": "Tiny victories deserve a place in the feed too.",
  "soft visuals": "Calmer colors and gentler posts can slow the scroll down.",
  "log off cues": "A healthy feed can remind you to rest, stretch, and sign off."
};

function applyFilter(filter) {
  cards.forEach((card) => {
    const matches = filter === "all" || card.dataset.type === filter;
    card.classList.toggle("is-hidden", !matches);
  });
}

function setActiveChip(targetChip) {
  chips.forEach((chip) => {
    chip.classList.toggle("active", chip === targetChip);
  });
}

function updateMeter() {
  const shield = Number(shieldRange.value);
  const pause = Number(pauseRange.value);
  const score = Math.round(shield * 0.65 + pause * 0.35);
  const tone = score >= 75 ? "calm" : score >= 55 ? "balanced" : "noisy";
  const color = score >= 75 ? "#36b17b" : score >= 55 ? "#ff9b42" : "#ff6f78";
  const degrees = Math.max(18, Math.round((score / 100) * 360));

  meterScore.textContent = `${score}%`;
  meterCore.querySelector("small").textContent = tone;
  meterCore.querySelector("small").style.color = color;
  meterCore.parentElement.style.background =
    `conic-gradient(${color} 0deg ${degrees}deg, rgba(255, 255, 255, 0.75) ${degrees}deg 360deg)`;
}

function applyWellnessSummary({ readiness, sleepScore }) {
  const normalizedReadiness = Math.max(0, Math.min(100, Number(readiness)));
  const normalizedSleep = Math.max(0, Math.min(100, Number(sleepScore)));

  shieldRange.value = String(normalizedReadiness);
  pauseRange.value = String(normalizedSleep);
  updateMeter();
}

function sparkPage() {
  document.body.classList.add("party-mode");
  window.setTimeout(() => {
    document.body.classList.remove("party-mode");
  }, 700);
}

function triggerScrollWave() {
  document.body.classList.remove("scroll-wave");
  // Force reflow so quick repeated taps restart the wave.
  void document.body.offsetWidth;
  document.body.classList.add("scroll-wave");
  window.setTimeout(() => {
    document.body.classList.remove("scroll-wave");
  }, 920);
}

async function fetchOuraSummary(token) {
  // Preferred path: backend proxy avoids browser CORS issues and keeps token off third-party calls.
  try {
    const proxyUrl = `http://localhost:8787/api/oura/latest?token=${encodeURIComponent(token)}`;
    const proxyResponse = await fetch(proxyUrl, { headers: { Accept: "application/json" } });
    if (proxyResponse.ok) {
      const proxyPayload = await proxyResponse.json();
      if (proxyPayload?.ok && proxyPayload?.data) {
        return {
          readiness: proxyPayload.data.readiness ?? 70,
          sleepScore: proxyPayload.data.sleepScore ?? 68
        };
      }
    }
  } catch (_error) {
    // If local backend isn't running, fall back to direct browser request.
  }

  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 7);

  const startDate = start.toISOString().slice(0, 10);
  const endDate = today.toISOString().slice(0, 10);
  const authHeaders = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json"
  };

  const [readinessResponse, sleepResponse] = await Promise.all([
    fetch(
      `https://api.ouraring.com/v2/usercollection/daily_readiness?start_date=${startDate}&end_date=${endDate}`,
      { headers: authHeaders }
    ),
    fetch(
      `https://api.ouraring.com/v2/usercollection/daily_sleep?start_date=${startDate}&end_date=${endDate}`,
      { headers: authHeaders }
    )
  ]);

  if (!readinessResponse.ok || !sleepResponse.ok) {
    throw new Error("Oura request failed. Confirm token scope and format.");
  }

  const readinessPayload = await readinessResponse.json();
  const sleepPayload = await sleepResponse.json();
  const readinessItem = readinessPayload?.data?.[readinessPayload.data.length - 1];
  const sleepItem = sleepPayload?.data?.[sleepPayload.data.length - 1];

  if (!readinessItem) {
    throw new Error("No readiness data returned from Oura.");
  }

  return {
    readiness: readinessItem.score ?? 70,
    sleepScore: sleepItem?.score ?? 68
  };
}

function shuffleCards() {
  const grid = document.querySelector("#feed-grid");
  const shuffled = [...cards].sort(() => Math.random() - 0.5);

  shuffled.forEach((card) => grid.appendChild(card));
  sparkPage();
}

chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    setActiveChip(chip);
    applyFilter(chip.dataset.filter);
  });
});

[shieldRange, pauseRange].forEach((input) => {
  input.addEventListener("input", updateMeter);
});

sparkButton.addEventListener("click", sparkPage);
shuffleButton.addEventListener("click", shuffleCards);

quickConnectButton.addEventListener("click", () => {
  applyWellnessSummary({ readiness: 81, sleepScore: 74 });
  connectorStatus.textContent = "Connected via Health app (prototype)";
  connectorStatus.classList.add("is-live");
  connectorStatus.classList.remove("is-warning");
  ouraResult.textContent = "Demo values applied: readiness 81, sleep 74.";
  sparkPage();
});

ouraFetchButton.addEventListener("click", async () => {
  const token = ouraTokenInput.value.trim();
  if (!token) {
    connectorStatus.textContent = "Paste a token first";
    connectorStatus.classList.add("is-warning");
    connectorStatus.classList.remove("is-live");
    return;
  }

  connectorStatus.textContent = "Pulling Oura data...";
  connectorStatus.classList.remove("is-warning");

  try {
    const summary = await fetchOuraSummary(token);
    applyWellnessSummary(summary);
    connectorStatus.textContent = "Connected with Oura token";
    connectorStatus.classList.add("is-live");
    ouraResult.textContent =
      `Latest pulled: readiness ${summary.readiness}, sleep ${summary.sleepScore}.`;
    sparkPage();
  } catch (error) {
    connectorStatus.textContent = "Could not pull Oura data in browser";
    connectorStatus.classList.add("is-warning");
    connectorStatus.classList.remove("is-live");
    ouraResult.textContent =
      "Prototype note: some browsers block direct wearable API calls. Backend proxy is the production path.";
  }
});

favTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    favTabs.forEach((item) => item.classList.toggle("active", item === tab));
    favSubtitle.textContent = favCopy[tab.dataset.tab] ?? favCopy["kind creators"];
    shuffleCards();
  });
});

dashboardHeader.addEventListener("click", (event) => {
  if (event.target.closest("button, input, label")) {
    return;
  }
  shuffleCards();
});

moodKindness.addEventListener("click", () => {
  moodKindness.classList.toggle("is-pressed");
});

moodComparison.addEventListener("click", () => {
  moodComparison.classList.toggle("is-pressed");
});

moodScrollBreaks.addEventListener("click", () => {
  moodScrollBreaks.classList.toggle("is-pressed");
  triggerScrollWave();
});

updateMeter();
