const STORAGE_KEY = "yotei-memo-items-v2-1";

const listEl = document.getElementById("scheduleList");
const emptyState = document.getElementById("emptyState");
const backdrop = document.getElementById("modalBackdrop");
const form = document.getElementById("scheduleForm");
const modalTitle = document.getElementById("modalTitle");
const scheduleNameInput = document.getElementById("scheduleName");
const placeInput = document.getElementById("place");
const dateInput = document.getElementById("date");
const dateWeekday = document.getElementById("dateWeekday");
const hourSelect = document.getElementById("hour");
const minuteSelect = document.getElementById("minute");
const memoInput = document.getElementById("memo");
const saveScheduleButton = document.getElementById("saveSchedule");
const calendarSyncButton = document.getElementById("calendarSync");
const toast = document.getElementById("toast");

let items = loadItems();
let editingItemId = null;

function pad2(value) {
  return String(value).padStart(2, "0");
}

function toLocalDateValue(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function updateDateWeekday() {
  if (!dateInput.value) {
    dateWeekday.textContent = "";
    return;
  }
  const date = new Date(`${dateInput.value}T00:00:00`);
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
  dateWeekday.textContent = `（${weekdays[date.getDay()]}）`;
}

function setDefaultDateTime() {
  const now = new Date();
  const roundedMinutes = Math.ceil(now.getMinutes() / 5) * 5;
  if (roundedMinutes === 60) {
    now.setHours(now.getHours() + 1);
    now.setMinutes(0);
  } else {
    now.setMinutes(roundedMinutes);
  }
  dateInput.value = toLocalDateValue(now);
  updateDateWeekday();
  hourSelect.value = String(now.getHours());
  minuteSelect.value = String(now.getMinutes());
}

function buildTimeOptions() {
  hourSelect.innerHTML = "";
  minuteSelect.innerHTML = "";
  for (let hour = 0; hour < 24; hour += 1) {
    const option = document.createElement("option");
    option.value = String(hour);
    option.textContent = `${hour}`;
    hourSelect.append(option);
  }
  for (let minute = 0; minute < 60; minute += 5) {
    const option = document.createElement("option");
    option.value = String(minute);
    option.textContent = pad2(minute);
    minuteSelect.append(option);
  }
}

function loadItems() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      title: typeof item.title === "string" && item.title.trim() ? item.title : "予定"
    }));
  } catch {
    return [];
  }
}

function saveItems() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch (error) {
    console.warn("予定を端末に保存できませんでした。", error);
    return false;
  }
}

function itemTimestamp(item) {
  return new Date(`${item.date}T${pad2(item.hour)}:${pad2(item.minute)}:00`).getTime();
}

function dayDiffFromToday(dateValue) {
  const target = new Date(`${dateValue}T00:00:00`);
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((target.getTime() - today.getTime()) / 86400000);
}

function getScheduleStatus(item) {
  if (itemTimestamp(item) < Date.now()) return "status-past";
  const diffDays = dayDiffFromToday(item.date);
  if (diffDays >= 0 && diffDays <= 3) return "status-near";
  if (diffDays >= 4 && diffDays <= 7) return "status-soon";
  return "status-future";
}

function formatDate(dateValue) {
  const date = new Date(`${dateValue}T00:00:00`);
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
  return `${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}）`;
}

function formatTime(hour, minute) {
  return `${hour}時${pad2(minute)}分〜`;
}

function makeInfoBox(label, value, extraClass = "") {
  const div = document.createElement("div");
  div.className = `info-box ${extraClass}`.trim();

  if (label) {
    const labelSpan = document.createElement("span");
    labelSpan.className = "info-label";
    labelSpan.textContent = `${label}：`;
    div.append(labelSpan);
  }

  const valueSpan = document.createElement("span");
  valueSpan.textContent = value || "";
  div.append(valueSpan);

  return div;
}

function render() {
  listEl.innerHTML = "";

  items.sort((a, b) => {
    const aPast = getScheduleStatus(a) === "status-past";
    const bPast = getScheduleStatus(b) === "status-past";
    if (aPast !== bPast) return aPast ? 1 : -1;
    if (aPast && bPast) return itemTimestamp(b) - itemTimestamp(a);
    return itemTimestamp(a) - itemTimestamp(b);
  });
  saveItems();

  emptyState.hidden = items.length > 0;

  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = `schedule-card ${getScheduleStatus(item)}`.trim();

    const main = document.createElement("div");
    main.className = "schedule-main";

    const second = document.createElement("div");
    second.className = "schedule-second";
    second.append(
      makeInfoBox("日付", formatDate(item.date)),
      makeInfoBox("時間", formatTime(item.hour, item.minute))
    );

    const note = makeInfoBox("備考", item.memo, "note");

    main.append(
      makeInfoBox("予定名", item.title, "schedule-title"),
      makeInfoBox("場所", item.place),
      second,
      note
    );

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const editButton = document.createElement("button");
    editButton.className = "edit-button";
    editButton.type = "button";
    editButton.textContent = "編集";
    editButton.setAttribute("aria-label", `${item.title}の予定を編集`);
    editButton.addEventListener("click", () => openEditModal(item.id));

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", `${item.place}の予定を削除`);
    deleteButton.addEventListener("click", () => deleteItem(item.id));

    actions.append(editButton, deleteButton);
    card.append(main, actions);
    listEl.append(card);
  });
}

function deleteItem(id) {
  const target = items.find((item) => item.id === id);
  if (!target) return;
  if (!window.confirm(`「${target.place}」の予定を削除しますか？`)) return;
  items = items.filter((item) => item.id !== id);
  saveItems();
  render();
  showToast("予定を削除しました");
}

function showModal() {
  backdrop.hidden = false;
  backdrop.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  window.setTimeout(() => scheduleNameInput.focus(), 50);
}

function openCreateModal() {
  editingItemId = null;
  form.reset();
  modalTitle.textContent = "新しい予定を入力";
  saveScheduleButton.textContent = "保存する";
  setDefaultDateTime();
  showModal();
}

function openEditModal(id) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;

  editingItemId = id;
  modalTitle.textContent = "予定を編集";
  saveScheduleButton.textContent = "変更を保存";
  scheduleNameInput.value = item.title || "予定";
  placeInput.value = item.place || "";
  dateInput.value = item.date || "";
  hourSelect.value = String(item.hour);
  minuteSelect.value = String(item.minute);
  memoInput.value = item.memo || "";
  updateDateWeekday();
  showModal();
}

function closeModal() {
  backdrop.hidden = true;
  backdrop.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  editingItemId = null;
}

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.hidden = true;
  }, 2200);
}

function escapeIcsText(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function foldIcsLine(line) {
  const encoder = new TextEncoder();
  const lines = [];
  let current = "";

  for (const character of line) {
    const candidate = current + character;
    if (current && encoder.encode(candidate).length > 75) {
      lines.push(current);
      current = ` ${character}`;
    } else {
      current = candidate;
    }
  }

  if (current) lines.push(current);
  return lines.join("\r\n");
}

function createCalendarIcs() {
  if (!form.reportValidity()) return null;

  const title = scheduleNameInput.value.trim() || "予定";
  const place = placeInput.value.trim();
  const date = dateInput.value;
  const hour = Number(hourSelect.value);
  const minute = Number(minuteSelect.value);
  const memo = memoInput.value.trim();
  const start = `${date.replace(/-/g, "")}T${pad2(hour)}${pad2(minute)}00`;
  const uid = editingItemId || `${Date.now()}-${Math.random().toString(16).slice(2)}@yotei-memo`;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const alarmText = escapeIcsText(`${title}（${place}）`);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//inuyama-nekota//yotei-memo//JA",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Tokyo:${start}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `LOCATION:${escapeIcsText(place)}`,
    `DESCRIPTION:${escapeIcsText(memo)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${alarmText}`,
    "TRIGGER:-P1D",
    "END:VALARM",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${alarmText}`,
    "TRIGGER:-PT1H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  ];

  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}

async function syncToCalendar() {
  const ics = createCalendarIcs();
  if (!ics) return;

  const date = dateInput.value;
  const fileName = `予定-${date}.ics`;
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const file = new File([blob], fileName, { type: "text/calendar;charset=utf-8" });
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (isIOS) {
    try {
      const calendarUrl = new URL("./calendar.ics", document.baseURI);
      const calendarCache = await caches.open("yotei-memo-calendar-export");
      await calendarCache.put(
        calendarUrl.toString(),
        new Response(ics, { headers: { "Content-Type": "text/calendar" } })
      );
      window.location.assign(calendarUrl.toString());
    } catch (error) {
      console.warn("iPhone向けカレンダーファイルを準備できませんでした。", error);
      showToast("Safariで開き直してから、もう一度お試しください");
    }
    return;
  }

  try {
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: "予定をカレンダーに追加",
        text: "カレンダーアプリで予定の追加を完了してください。"
      });
      showToast("カレンダーへの共有を開始しました");
      return;
    }
  } catch (error) {
    if (error.name === "AbortError") return;
    console.warn("カレンダー共有を開始できませんでした。", error);
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("カレンダーファイルを作成しました");
}

document.getElementById("openCreate").addEventListener("click", openCreateModal);
document.getElementById("cancelCreate").addEventListener("click", closeModal);
calendarSyncButton.addEventListener("click", syncToCalendar);

backdrop.addEventListener("click", (event) => {
  if (event.target === backdrop) closeModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !backdrop.hidden) closeModal();
});

dateInput.addEventListener("change", updateDateWeekday);
dateInput.addEventListener("input", updateDateWeekday);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  const values = {
    title: scheduleNameInput.value.trim(),
    place: placeInput.value.trim(),
    date: dateInput.value,
    hour: Number(hourSelect.value),
    minute: Number(minuteSelect.value),
    memo: memoInput.value.trim()
  };
  const wasEditing = editingItemId !== null;

  if (wasEditing) {
    const index = items.findIndex((item) => item.id === editingItemId);
    if (index === -1) return;
    items[index] = { ...items[index], ...values, updatedAt: Date.now() };
  } else {
    items.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      ...values,
      createdAt: Date.now()
    });
  }

  saveItems();
  render();
  closeModal();
  showToast(wasEditing ? "予定を変更しました" : "予定を保存しました");
});

buildTimeOptions();
setDefaultDateTime();
render();

setInterval(render, 60000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) render();
});
window.addEventListener("pageshow", render);

const query = new URLSearchParams(location.search);
if (query.get("action") === "new") {
  setTimeout(openCreateModal, 150);
}

const isWebServer = location.protocol === "http:" || location.protocol === "https:";
if (isWebServer && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.warn("オフライン機能を開始できませんでした。", error);
    });
  });
}
