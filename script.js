const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const priorityInput = document.getElementById("priorityInput");
const dateInput = document.getElementById("dateInput");
const charCount = document.getElementById("charCount");
const taskList = document.getElementById("taskList");
const emptyState = document.getElementById("emptyState");
const filterButtons = [...document.querySelectorAll(".filter")];
const clearCompleted = document.getElementById("clearCompleted");
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");
const remainingText = document.getElementById("remainingText");
const doneCount = document.getElementById("doneCount");
const leftCount = document.getElementById("leftCount");
const greeting = document.getElementById("greeting");
const dayNumber = document.getElementById("dayNumber");
const monthName = document.getElementById("monthName");
const submitText = document.getElementById("submitText");
const toast = document.getElementById("toast");
const modal = document.getElementById("modal");
const cancelDelete = document.getElementById("cancelDelete");
const confirmDelete = document.getElementById("confirmDelete");

// Keep the same key so existing tasks from the previous version remain available.
const STORAGE_KEY = "jihedTodoTasksV2";

let tasks = loadTasks();
let currentFilter = "current";
let editingId = null;
let pendingDeleteId = null;

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function escapeHTML(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 1800);
}

function setDateAndGreeting() {
  const now = new Date();
  dayNumber.textContent = String(now.getDate()).padStart(2, "0");
  monthName.textContent = now.toLocaleDateString("en-US", { month: "short" }).toUpperCase();

  const hour = now.getHours();
  greeting.textContent =
    hour < 12
      ? "Good morning. Pick one task and start."
      : hour < 18
      ? "Good afternoon. Keep your day moving."
      : "Good evening. Finish the day with a clear list.";
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function wasCompletedToday(task) {
  if (!task.completed || !task.completedAt) return false;

  const completedDate = new Date(task.completedAt);
  if (Number.isNaN(completedDate.getTime())) return false;

  return localDateKey(completedDate) === localDateKey(new Date());
}

function getVisibleTasks() {
  if (currentFilter === "active") {
    return tasks.filter(task => !task.completed);
  }

  if (currentFilter === "today") {
    return tasks.filter(wasCompletedToday);
  }

  if (currentFilter === "completed") {
    return tasks.filter(task => task.completed);
  }

  // "Current" keeps the main screen clean:
  // all unfinished tasks + only tasks finished today.
  return tasks.filter(task => !task.completed || wasCompletedToday(task));
}

function getDueInfo(dateString) {
  if (!dateString) return null;

  const due = new Date(`${dateString}T00:00:00`);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((due - today) / 86400000);

  if (diff < 0) return { label: "Overdue", cls: "overdue" };
  if (diff === 0) return { label: "Today", cls: "today" };
  if (diff === 1) return { label: "Tomorrow", cls: "" };

  return {
    label: due.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    cls: ""
  };
}

function taskMarkup(task) {
  const due = getDueInfo(task.date);
  const priorityName = task.priority[0].toUpperCase() + task.priority.slice(1);

  return `
    <li class="task-item priority-${task.priority} ${task.completed ? "completed" : ""}" data-id="${task.id}">
      <button class="check-btn" data-action="toggle" type="button" aria-label="Toggle completed">✓</button>

      <div>
        <p class="task-title">${escapeHTML(task.title)}</p>
        <div class="task-meta">
          <span class="priority priority-${task.priority}">${priorityName}</span>
          ${due ? `<span class="due ${due.cls}">${due.label}</span>` : ""}
          ${
            task.completed && task.completedAt
              ? `<span class="due">Done ${new Date(task.completedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric"
                })}</span>`
              : ""
          }
        </div>
      </div>

      <div class="actions">
        <button class="icon-btn" data-action="edit" type="button" title="Edit">✎</button>
        <button class="icon-btn delete" data-action="delete" type="button" title="Delete">×</button>
      </div>
    </li>
  `;
}

function render() {
  const visible = getVisibleTasks();
  taskList.innerHTML = visible.map(taskMarkup).join("");

  emptyState.classList.toggle("hidden", visible.length > 0);

  if (visible.length === 0) {
    const title = emptyState.querySelector("h3");
    const paragraph = emptyState.querySelector("p");

    if (currentFilter === "active") {
      title.textContent = "Nothing left to do";
      paragraph.textContent = "You have no unfinished tasks right now.";
    } else if (currentFilter === "today") {
      title.textContent = "Nothing completed today";
      paragraph.textContent = "Finish a task and it will appear here for today.";
    } else if (currentFilter === "completed") {
      title.textContent = "No completed history";
      paragraph.textContent = "Every task you complete will be kept here.";
    } else {
      title.textContent = "Nothing here yet";
      paragraph.textContent = "Create a task above and start moving.";
    }
  }

  updateStats();
}

function updateStats() {
  const active = tasks.filter(task => !task.completed).length;
  const completedToday = tasks.filter(wasCompletedToday).length;

  // Daily/current progress ignores old completed history.
  const currentTotal = active + completedToday;
  const percent = currentTotal
    ? Math.round((completedToday / currentTotal) * 100)
    : 0;

  progressBar.style.width = `${percent}%`;
  progressText.textContent = `${percent}%`;

  if (currentTotal === 0) {
    remainingText.textContent = "No current tasks";
  } else if (active === 0) {
    remainingText.textContent = "Everything completed today";
  } else {
    remainingText.textContent = `${active} task${active === 1 ? "" : "s"} left`;
  }

  doneCount.textContent = completedToday;
  leftCount.textContent = active;
  clearCompleted.disabled = !tasks.some(task => task.completed);
}

function resetForm() {
  editingId = null;
  taskInput.value = "";
  priorityInput.value = "medium";
  dateInput.value = "";
  charCount.textContent = "0/120";
  submitText.textContent = "Create task";
}

taskForm.addEventListener("submit", event => {
  event.preventDefault();
  const title = taskInput.value.trim();

  if (!title) {
    showToast("Write a task first");
    taskInput.focus();
    return;
  }

  if (editingId) {
    const task = tasks.find(task => task.id === editingId);

    if (task) {
      task.title = title;
      task.priority = priorityInput.value;
      task.date = dateInput.value;
      showToast("Task updated");
    }
  } else {
    tasks.unshift({
      id: uid(),
      title,
      priority: priorityInput.value,
      date: dateInput.value,
      completed: false,
      completedAt: null,
      createdAt: Date.now()
    });

    showToast("Task created");
  }

  saveTasks();
  resetForm();
  render();
  taskInput.focus();
});

taskInput.addEventListener("input", () => {
  charCount.textContent = `${taskInput.value.length}/120`;
});

taskInput.addEventListener("keydown", event => {
  if (event.key === "Escape" && editingId) {
    resetForm();
    showToast("Editing cancelled");
  }
});

taskList.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const item = button.closest(".task-item");
  if (!item) return;

  const id = item.dataset.id;
  const action = button.dataset.action;
  const task = tasks.find(task => task.id === id);
  if (!task) return;

  if (action === "toggle") {
    task.completed = !task.completed;

    if (task.completed) {
      task.completedAt = new Date().toISOString();
      showToast("Task completed ✓");
    } else {
      task.completedAt = null;
      showToast("Task moved back to to-do");
    }

    saveTasks();
    render();
  }

  if (action === "edit") {
    editingId = id;
    taskInput.value = task.title;
    priorityInput.value = task.priority;
    dateInput.value = task.date || "";
    charCount.textContent = `${task.title.length}/120`;
    submitText.textContent = "Save changes";
    taskInput.focus();
    taskForm.scrollIntoView({ behavior: "smooth", block: "center" });
    showToast("Editing task");
  }

  if (action === "delete") {
    pendingDeleteId = id;
    modal.classList.remove("hidden");
  }
});

filterButtons.forEach(button => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    filterButtons.forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    render();
  });
});

clearCompleted.addEventListener("click", () => {
  const count = tasks.filter(task => task.completed).length;
  if (!count) return;

  tasks = tasks.filter(task => !task.completed);
  saveTasks();
  render();
  showToast(`${count} completed task${count === 1 ? "" : "s"} cleared`);
});

cancelDelete.addEventListener("click", () => {
  pendingDeleteId = null;
  modal.classList.add("hidden");
});

confirmDelete.addEventListener("click", () => {
  if (!pendingDeleteId) return;

  tasks = tasks.filter(task => task.id !== pendingDeleteId);

  if (editingId === pendingDeleteId) {
    resetForm();
  }

  pendingDeleteId = null;
  saveTasks();
  render();
  modal.classList.add("hidden");
  showToast("Task deleted");
});

modal.addEventListener("click", event => {
  if (event.target === modal) {
    pendingDeleteId = null;
    modal.classList.add("hidden");
  }
});

setDateAndGreeting();
render();
