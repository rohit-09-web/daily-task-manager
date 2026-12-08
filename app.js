const DEFAULT_TASKS = [
  { title: "Drink a glass of water", category: "Wellbeing" },
  { title: "Take a few minutes to stretch", category: "Wellbeing" },
  { title: "Write down your top priority", category: "Work" },
  { title: "Tidy one small space", category: "Personal" },
  { title: "Make time for a proper break", category: "Personal" },
];

const CATEGORY_ORDER = ["Work", "Wellbeing", "Personal"];
const PROFILE_KEY = "daylight:profile";
const date = new Date();
const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const dateLabel = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

const elements = {
  date: document.querySelector("#today-date"),
  greeting: document.querySelector("#greeting"),
  subtitle: document.querySelector("#welcome-subtitle"),
  profileButton: document.querySelector("#profile-button"),
  profileButtonLabel: document.querySelector("#profile-button-label"),
  profileForm: document.querySelector("#profile-form"),
  nameInput: document.querySelector("#name-input"),
  taskForm: document.querySelector("#task-form"),
  taskInput: document.querySelector("#task-input"),
  categoryInput: document.querySelector("#category-input"),
  taskList: document.querySelector("#task-list"),
  taskCount: document.querySelector("#task-count"),
  emptyState: document.querySelector("#empty-state"),
  emptyMessage: document.querySelector("#empty-message"),
  progressRing: document.querySelector("#progress-ring"),
  progressValue: document.querySelector("#progress-value"),
  progressMessage: document.querySelector("#progress-message"),
  completedCount: document.querySelector("#completed-count"),
  remainingCount: document.querySelector("#remaining-count"),
};

let profile = readProfile();
let activeFilter = "all";

elements.date.textContent = dateLabel.format(date);
elements.nameInput.value = profile;
updateGreeting();
renderTasks();

elements.profileButton.addEventListener("click", () => {
  elements.profileForm.hidden = !elements.profileForm.hidden;
  if (!elements.profileForm.hidden) {
    elements.nameInput.value = profile === "there" ? "" : profile;
    elements.nameInput.focus();
  }
});

elements.profileForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = elements.nameInput.value.trim();
  if (!name) {
    elements.nameInput.focus();
    return;
  }
  profile = name.slice(0, 32);
  localStorage.setItem(PROFILE_KEY, profile);
  elements.profileForm.hidden = true;
  updateGreeting();
  renderTasks();
});

elements.taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = elements.taskInput.value.trim();
  if (!title) {
    elements.taskInput.focus();
    return;
  }
  const tasks = loadTasks();
  tasks.push({
    id: createId(),
    title: title.slice(0, 100),
    category: elements.categoryInput.value,
    completed: false,
  });
  saveTasks(tasks);
  elements.taskInput.value = "";
  elements.taskInput.focus();
  renderTasks();
});

document.querySelectorAll(".filter-tab").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter-tab").forEach((tab) => {
      const selected = tab === button;
      tab.classList.toggle("active", selected);
      tab.setAttribute("aria-pressed", String(selected));
    });
    renderTasks();
  });
});

function readProfile() {
  const saved = localStorage.getItem(PROFILE_KEY);
  return saved?.trim().slice(0, 32) || "there";
}

function updateGreeting() {
  elements.greeting.innerHTML = profile === "there"
    ? 'Make today <span>count.</span>'
    : `Today is yours, <span>${escapeHtml(profile)}.</span>`;
  elements.subtitle.textContent = profile === "there"
    ? "A few small steps can make a lovely day."
    : "A few small steps can make a lovely day, " + profile + ".";
  elements.profileButtonLabel.textContent = profile === "there" ? "Make it yours" : "Switch person";
}

function storageKey() {
  return `daylight:tasks:${encodeURIComponent(profile.toLocaleLowerCase())}:${dateKey}`;
}

function loadTasks() {
  const saved = localStorage.getItem(storageKey());
  if (saved === null) {
    const tasks = DEFAULT_TASKS.map((task) => ({ ...task, id: createId(), completed: false }));
    saveTasks(tasks);
    return tasks;
  }
  try {
    const tasks = JSON.parse(saved);
    if (!Array.isArray(tasks)) throw new Error("Saved checklist is not a list.");
    return tasks.filter((task) =>
      task &&
      typeof task.id === "string" &&
      typeof task.title === "string" &&
      typeof task.category === "string" &&
      typeof task.completed === "boolean"
    );
  } catch (error) {
    console.error("Could not read the saved checklist.", error);
    return [];
  }
}

function saveTasks(tasks) {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(tasks));
  } catch (error) {
    console.error("Could not save the checklist in this browser.", error);
    elements.emptyMessage.textContent = "We couldn’t save your changes. Check your browser’s storage settings and try again.";
  }
}

function createId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function renderTasks() {
  const tasks = loadTasks();
  const completed = tasks.filter((task) => task.completed).length;
  const remaining = tasks.length - completed;
  const percentage = tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100);
  const visibleTasks = tasks.filter((task) =>
    activeFilter === "all" ||
    (activeFilter === "active" && !task.completed) ||
    (activeFilter === "completed" && task.completed)
  );

  elements.taskCount.textContent = String(tasks.length);
  elements.completedCount.textContent = String(completed);
  elements.remainingCount.textContent = String(remaining);
  elements.progressValue.textContent = `${percentage}%`;
  elements.progressRing.style.background = `conic-gradient(#8068c8 ${percentage}%, #eeeaf6 ${percentage}% 100%)`;
  elements.progressRing.setAttribute("aria-label", `${percentage}% complete`);

  if (tasks.length === 0) {
    elements.progressMessage.innerHTML = "A fresh page,<br />a fresh start.";
  } else if (remaining === 0) {
    elements.progressMessage.innerHTML = "You did it!<br />What a lovely day.";
  } else if (completed > 0) {
    elements.progressMessage.innerHTML = "Look at you,<br />making progress.";
  } else {
    elements.progressMessage.innerHTML = "Every journey starts<br />with one small step.";
  }

  elements.taskList.replaceChildren();
  for (const category of CATEGORY_ORDER) {
    const groupTasks = visibleTasks.filter((task) => task.category === category);
    if (groupTasks.length === 0) continue;

    const group = document.createElement("section");
    group.className = "task-group";
    const heading = document.createElement("h3");
    heading.className = "task-group-heading";
    heading.textContent = category;
    group.append(heading);

    for (const task of groupTasks) group.append(createTaskRow(task));
    elements.taskList.append(group);
  }

  elements.emptyState.hidden = visibleTasks.length !== 0;
  if (visibleTasks.length === 0 && tasks.length > 0) {
    elements.emptyMessage.textContent = activeFilter === "completed"
      ? "No completed tasks yet. You’ve got this."
      : "You’re all caught up. Enjoy the breathing room.";
  } else if (tasks.length === 0) {
    elements.emptyMessage.textContent = "Nothing here just yet. Add a task to get started.";
  }
}

function createTaskRow(task) {
  const row = document.createElement("div");
  row.className = `task-row${task.completed ? " is-complete" : ""}`;

  const toggle = document.createElement("button");
  toggle.className = "task-toggle";
  toggle.type = "button";
  toggle.setAttribute("aria-label", `${task.completed ? "Mark incomplete" : "Complete"}: ${task.title}`);
  toggle.setAttribute("aria-pressed", String(task.completed));
  toggle.textContent = task.completed ? "✓" : "";
  toggle.addEventListener("click", () => {
    const tasks = loadTasks();
    const target = tasks.find((item) => item.id === task.id);
    if (!target) return;
    target.completed = !target.completed;
    saveTasks(tasks);
    renderTasks();
  });

  const title = document.createElement("span");
  title.className = "task-title";
  title.textContent = task.title;

  const remove = document.createElement("button");
  remove.className = "delete-task";
  remove.type = "button";
  remove.setAttribute("aria-label", `Delete: ${task.title}`);
  remove.textContent = "×";
  remove.addEventListener("click", () => {
    saveTasks(loadTasks().filter((item) => item.id !== task.id));
    renderTasks();
  });

  row.append(toggle, title, remove);
  return row;
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}
