function formValues(form) {
  return new URLSearchParams(new FormData(form));
}

var themeSelect = document.getElementById("theme-select");
var themeToggle = document.getElementById("theme-toggle");
var savedTheme = localStorage.getItem("lumen-theme") || "sage";
var savedMode = localStorage.getItem("lumen-mode") || "light";
if (["sage", "lavender", "sand", "ocean"].indexOf(savedTheme) === -1) savedTheme = "sage";
if (savedMode !== "dark") savedMode = "light";
document.body.setAttribute("data-theme", savedTheme + "-" + savedMode);
if (themeSelect) themeSelect.value = savedTheme;
if (themeToggle) themeToggle.checked = savedMode === "dark";
if (themeSelect) themeSelect.addEventListener("change", function () {
  savedTheme = themeSelect.value;
  document.body.setAttribute("data-theme", savedTheme + "-" + savedMode);
  localStorage.setItem("lumen-theme", savedTheme);
});
if (themeToggle) themeToggle.addEventListener("change", function () {
  var mode = "light";
  if (themeToggle.checked) mode = "dark";
  savedMode = mode;
  document.body.setAttribute("data-theme", savedTheme + "-" + savedMode);
  localStorage.setItem("lumen-mode", mode);
});

document.querySelectorAll(".tab").forEach(function (tab) {
  tab.addEventListener("click", function () {
    document.querySelectorAll(".tab").forEach(function (item) { item.classList.remove("active"); });
    document.querySelectorAll(".auth-form").forEach(function (form) { form.classList.add("hidden"); });
    tab.classList.add("active");
    document.getElementById(tab.dataset.tab).classList.remove("hidden");
  });
});

document.querySelectorAll(".auth-form").forEach(function (form) {
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    var status = document.getElementById("auth-status");
    status.textContent = "Please wait…";
    try {
      var endpoint = form.id === "signup" ? "/api/signup" : "/api/login";
      var response = await fetch(endpoint, { method: "POST", body: formValues(form) });
      var result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not sign in.");
      location.href = "app.html";
    } catch (error) {
      status.textContent = error.message;
    }
  });
});

function showView(viewId) {
  document.querySelectorAll(".nav-link,.view").forEach(function (el) { el.classList.remove("active"); });
  var link = document.querySelector('.nav-link[data-view="' + viewId + '"]');
  if (link) link.classList.add("active");
  document.getElementById(viewId).classList.add("active");
  if (viewId === "today") loadTodayOverview();
  else if (viewId === "insights") loadInsights();
  else if (viewId === "records") loadRecords();
  else if (viewId === "buddies") loadBuddies();
  else if (viewId === "focus") loadFocusRoom();
}

document.querySelectorAll(".nav-link").forEach(function (link) {
  link.addEventListener("click", function () { showView(link.dataset.view); });
});

document.querySelectorAll(".workspace form:not(#password-form)").forEach(function (form) {
  form.addEventListener("submit", function (event) { event.preventDefault(); });
});

function localDate() {
  var today = new Date();
  var month = String(today.getMonth() + 1).padStart(2, "0");
  var day = String(today.getDate()).padStart(2, "0");
  return today.getFullYear() + "-" + month + "-" + day;
}

function formatDisplayDate(value) {
  var match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(value || "");
  var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return match[3] + " " + months[Number(match[2]) - 1] + " " + match[1];
}

function formatDisplayTime(value) {
  var match = String(value || "").match(/(?:T|\s)(\d{1,2}):(\d{2})/);
  if (!match) match = String(value || "").match(/^(\d{1,2}):(\d{2})/);
  if (!match) return "";
  var hour = Number(match[1]);
  var suffix = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return hour + ":" + match[2] + " " + suffix;
}

function addRecordField(container, label, value) {
  if (value === undefined || value === null || String(value).trim() === "") return;
  var field = document.createElement("div");
  field.className = "record-field";
  var fieldLabel = document.createElement("strong");
  fieldLabel.textContent = label + ":";
  var fieldValue = document.createElement("span");
  fieldValue.textContent = String(value);
  field.append(fieldLabel, fieldValue);
  container.appendChild(field);
}

function addRecordDateTime(container, date, time) {
  if (!date && !time) return;
  var field = document.createElement("div");
  field.className = "record-field record-date-time";
  if (date) {
    var dateField = document.createElement("span");
    dateField.className = "record-date-part";
    var dateLabel = document.createElement("strong");
    dateLabel.textContent = "Date:";
    var dateValue = document.createElement("span");
    dateValue.textContent = formatDisplayDate(date);
    dateField.append(dateLabel, dateValue);
    field.appendChild(dateField);
  }
  if (time) {
    var timeField = document.createElement("span");
    timeField.className = "record-date-part";
    var timeLabel = document.createElement("strong");
    timeLabel.textContent = "Time:";
    var timeValue = document.createElement("span");
    timeValue.textContent = formatDisplayTime(time) || time;
    timeField.append(timeLabel, timeValue);
    field.appendChild(timeField);
  }
  container.appendChild(field);
}

function resolveTaskDate(details, createdAt) {
  var text = String(details || "");
  var explicitDate = text.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (explicitDate) return explicitDate[0];
  var base = String(createdAt || localDate()).slice(0, 10);
  var lower = text.toLowerCase();
  var offset = -1;
  if (/\btoday\b/.test(lower)) offset = 0;
  else if (/\btomorrow\b/.test(lower)) offset = 1;
  else if (/\bnext week\b/.test(lower)) offset = 7;
  if (offset >= 0) {
    var date = new Date(base + "T00:00:00");
    date.setDate(date.getDate() + offset);
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" +
      String(date.getDate()).padStart(2, "0");
  }
  var weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  var weekdayMatch = lower.match(/\b(?:by\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (weekdayMatch) {
    var baseDate = new Date(base + "T00:00:00");
    var days = (weekdays.indexOf(weekdayMatch[1]) - baseDate.getDay() + 7) % 7 || 7;
    baseDate.setDate(baseDate.getDate() + days);
    return baseDate.getFullYear() + "-" + String(baseDate.getMonth() + 1).padStart(2, "0") + "-" +
      String(baseDate.getDate()).padStart(2, "0");
  }
  return "";
}

function appendRecordFields(fields, record) {
  if (record.kind === "buddy") {
    addRecordField(fields, "Status", record.status);
    addRecordDateTime(fields, record.date, "");
    return;
  }
  if (record.kind === "shared_goal") {
    addRecordField(fields, "Buddy", record.buddy);
    addRecordField(fields, "Type", record.goalType);
    addRecordField(fields, "Your progress", record.ownProgress + "%");
    addRecordField(fields, "Partner progress", record.partnerProgress + "%");
    addRecordDateTime(fields, record.date, "");
    return;
  }
  if (record.kind === "focus") {
    addRecordField(fields, "Duration", record.duration + " minutes");
    addRecordDateTime(fields, record.date, "");
    return;
  }
  if (record.kind === "nudge") {
    addRecordField(fields, "To", record.recipient);
    addRecordField(fields, "Message", record.details);
    addRecordField(fields, "Status", record.read ? "Read" : "Unread");
    addRecordDateTime(fields, record.date, "");
    return;
  }
  if (record.kind === "budget") {
    addRecordDateTime(fields, record.date, "");
    addRecordField(fields, "Category", record.category);
    addRecordField(fields, "Description", record.description);
    return;
  }
  if (record.kind === "daily") {
    addRecordDateTime(fields, record.date, "");
    addRecordField(fields, "Sleep", record.sleep + " hours");
    addRecordField(fields, "Mood", record.mood + "/5");
    addRecordField(fields, "Rest day", record.restDay ? "Yes" : "No");
    return;
  }
  if (record.kind === "eco") {
    addRecordDateTime(fields, record.date, "");
    addRecordField(fields, "Type", record.itemType);
    addRecordField(fields, "Eco tag", record.tag);
    return;
  }
  if (record.kind === "balance") {
    addRecordDateTime(fields, record.date, "");
    ["Health", "Career", "Finance", "Relationships", "Growth", "Fun", "Environment", "Rest"]
      .forEach(function (area) { addRecordField(fields, area, record[area]); });
    return;
  }
  var details = String(record.details || "");
  if (record.type === "Event") {
    var when = detailValue(details, "when");
    if (when) addRecordDateTime(fields, when.slice(0, 10), when);
    return;
  }
  if (record.type === "Task") {
    var dueDate = resolveTaskDate(details, record.createdAt);
    var taskTime = details.match(/\b\d{1,2}:\d{2}\s*(?:am|pm)?\b/i);
    addRecordDateTime(fields, dueDate, taskTime ? taskTime[0] : "");
    var priority = details.match(/\b(high|medium|low)\s+priority\b/i);
    if (priority) addRecordField(fields, "Priority", priority[1]);
    return;
  }
  var tokens = details.split(/[;\n]+/).map(function (part) { return part.trim(); }).filter(Boolean);
  tokens.forEach(function (token) {
    var pair = token.match(/^([^=:]+)\s*[=:]\s*(.*)$/);
    if (pair) {
      var key = pair[1].trim();
      var value = pair[2].trim();
      if (key.toLowerCase() === "when") addRecordDateTime(fields, value.slice(0, 10), value);
      else if (key.toLowerCase() === "date" || key.toLowerCase() === "updated") {
        addRecordDateTime(fields, value, "");
      } else {
        addRecordField(fields, key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, function (letter) {
          return letter.toUpperCase();
        }), value);
      }
      return;
    }
    var colon = token.match(/^([^:]+):\s*(.*)$/);
    if (colon) addRecordField(fields, colon[1].trim(), colon[2].trim());
    else addRecordField(fields, "Details", token);
  });
}

function recordModule(record) {
  if (record.kind === "buddy") return "Buddies";
  if (record.kind === "shared_goal") return "Shared goals";
  if (record.kind === "focus") return "Focus Grove";
  if (record.kind === "nudge") return "Nudges";
  if (record.kind === "budget") return "Budget";
  if (record.kind === "daily") return "Health";
  if (record.kind === "eco") return "Ecological footprint";
  if (record.kind === "balance") return "Insights";
  return ({
    Task: "Tasks", Event: "Calendar", Habit: "Habits", Goal: "Goals",
    Note: "Notes", Meal: "Meals", HealthEntry: "Health", Eco: "Ecological footprint",
    "Habit check-in": "Habits"
  })[record.type] || "Insights";
}

function createRecordCard(record, actions) {
  var row = document.createElement("article");
  row.className = "capture-item record-card";
  row.dataset.module = recordModule(record);
  var content = document.createElement("div");
  content.className = "record-content";
  var heading = document.createElement("div");
  heading.className = "record-heading";
  var title = document.createElement("strong");
  title.className = "record-title";
  title.textContent = record.title || record.type || "Record";
  heading.appendChild(title);
  if (record.kind === "budget") {
    var amount = document.createElement("strong");
    amount.className = "record-amount";
    amount.textContent = "Amount: " + money(record.amount, record.currency || "AED");
    heading.appendChild(amount);
    var badge = document.createElement("span");
    badge.className = "record-badge " + String(record.type || "").toLowerCase();
    badge.textContent = record.type || "Budget";
    heading.appendChild(badge);
  } else if (record.type === "Task") {
    var taskBadge = document.createElement("span");
    taskBadge.className = "record-badge " + (record.completed ? "complete" : "pending");
    taskBadge.textContent = record.completed ? "Completed" : "Pending";
    heading.appendChild(taskBadge);
  } else if (record.type === "Goal") {
    var progress = String(record.details || "").match(/(?:^|;)\s*progress\s*=\s*([0-9.]+)/i);
    if (progress) {
      var progressBadge = document.createElement("span");
      progressBadge.className = "record-badge progress";
      progressBadge.textContent = "Progress " + progress[1] + "%";
      heading.appendChild(progressBadge);
    }
  } else if (record.type === "Habit") {
    var habitBadge = document.createElement("span");
    habitBadge.className = "record-badge recurring";
    habitBadge.textContent = detailValue(record.details, "cadence") || "Recurring";
    heading.appendChild(habitBadge);
  } else if (record.kind === "focus") {
    var focusBadge = document.createElement("span");
    focusBadge.className = "record-badge progress";
    focusBadge.textContent = record.duration + " min";
    heading.appendChild(focusBadge);
  } else if (record.kind === "buddy" || record.kind === "nudge") {
    var featureBadge = document.createElement("span");
    featureBadge.className = "record-badge " +
      (record.kind === "nudge" && record.read ? "complete" : "pending");
    featureBadge.textContent = record.kind === "nudge" ? (record.read ? "Read" : "Unread") :
      (record.status || "Buddy");
    heading.appendChild(featureBadge);
  }
  content.appendChild(heading);
  var fields = document.createElement("div");
  fields.className = "record-fields";
  appendRecordFields(fields, record);
  if (fields.childNodes.length) content.appendChild(fields);
  row.appendChild(content);
  if (actions && actions.length) {
    var actionArea = document.createElement("div");
    actionArea.className = "record-actions";
    actions.forEach(function (button) { actionArea.appendChild(button); });
    row.appendChild(actionArea);
  }
  return row;
}

function saveInsightForm(form, path, statusId) {
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    var status = document.getElementById(statusId);
    status.textContent = "Saving…";
    try {
      var response = await fetch(path, { method: "POST", body: formValues(form) });
      var result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save this entry.");
      status.textContent = "Saved. View it in Records.";
      await loadInsights();
      await loadRecords();
    } catch (error) {
      status.textContent = error.message;
    }
  });
}

async function loadTodayOverview() {
  if (!document.getElementById("today-tasks")) return;
  try {
    var responses = await Promise.all([
      fetch("/api/captures"), fetch("/api/insights"),
      fetch("/api/focus/sessions?today=true"), fetch("/api/nudges?today=true")
    ]);
    var capturesResult = await responses[0].json();
    var insightsResult = await responses[1].json();
    var focusResult = await responses[2].json();
    var nudgesResult = await responses[3].json();
    if (!responses[0].ok) throw new Error(capturesResult.error || "Could not load tasks and activity.");
    if (!responses[1].ok) throw new Error(insightsResult.error || "Could not load health activity.");
    if (!responses[2].ok) throw new Error(focusResult.error || "Could not load today's focus sessions.");
    if (!responses[3].ok) throw new Error(nudgesResult.error || "Could not load today's nudges.");
    var captures = capturesResult.captures || [];
    var taskList = document.getElementById("today-tasks");
    var today = localDate();
    var tasks = captures.filter(function (entry) {
      return entry.type === "Task" && resolveTaskDate(entry.details, entry.createdAt) === today;
    });
    taskList.replaceChildren();
    if (!tasks.length) taskList.textContent = "No tasks due today.";
    tasks.forEach(function (task) { taskList.appendChild(createRecordCard({
      kind: "capture", id: task.id, type: task.type, title: task.title, details: task.details,
      completed: task.completed, createdAt: task.createdAt
    })); });

    var habitList = document.getElementById("today-habits");
    var habits = captures.filter(function (entry) { return entry.type === "Habit"; });
    var checkedIn = captures.filter(function (entry) {
      return entry.type === "Habit check-in" &&
        (detailValue(entry.details, "date") || String(entry.createdAt || "").slice(0, 10)) === today;
    }).map(function (entry) { return entry.title; });
    habitList.replaceChildren();
    if (!habits.length) habitList.textContent = "No habits saved yet.";
    habits.forEach(function (habit) {
      var row = createRecordCard({
        kind: "capture", id: habit.id, type: habit.type, title: habit.title,
        details: habit.details, createdAt: habit.createdAt
      });
      var fields = row.querySelector(".record-fields");
      if (!fields) {
        fields = document.createElement("div");
        fields.className = "record-fields";
        row.querySelector(".record-content").appendChild(fields);
      }
      addRecordField(fields, "Today", checkedIn.indexOf(habit.title) !== -1 ? "Checked in" : "Not checked in");
      var checkIn = document.createElement("button");
      checkIn.type = "button";
      checkIn.className = "button secondary";
      checkIn.textContent = checkedIn.indexOf(habit.title) !== -1 ? "Checked in" : "Check in";
      checkIn.disabled = checkedIn.indexOf(habit.title) !== -1;
      checkIn.addEventListener("click", async function () {
        try {
          await saveModuleEntry("Habit check-in", habit.title, "date=" + localDate());
          await refreshModuleData();
        } catch (error) {
          var message = document.createElement("p");
          message.className = "record-error";
          message.textContent = error.message;
          row.querySelector(".record-content").appendChild(message);
        }
      });
      row.querySelector(".record-content").appendChild(checkIn);
      habitList.appendChild(row);
    });

    var eventList = document.getElementById("today-events");
    var events = captures.filter(function (entry) {
      return entry.type === "Event" && detailValue(entry.details, "when").slice(0, 10) === today;
    });
    eventList.replaceChildren();
    if (!events.length) eventList.textContent = "No events scheduled today.";
    events.forEach(function (entry) { eventList.appendChild(createRecordCard({
      kind: "capture", type: entry.type, title: entry.title, details: entry.details,
      createdAt: entry.createdAt
    })); });

    var mealList = document.getElementById("today-meals");
    var meals = captures.filter(function (entry) {
      return entry.type === "Meal" &&
        (detailValue(entry.details, "date") || String(entry.createdAt || "").slice(0, 10)) === today;
    });
    mealList.replaceChildren();
    if (!meals.length) mealList.textContent = "No meals saved for today.";
    meals.forEach(function (meal) {
      mealList.appendChild(createRecordCard({
        kind: "capture", type: meal.type, title: meal.title, details: meal.details,
        createdAt: meal.createdAt
      }));
    });

    var healthList = document.getElementById("today-health");
    var healthEntries = (insightsResult.health.values || []).filter(function (entry) { return entry.date === today; });
    healthList.replaceChildren();
    if (!healthEntries.length) healthList.textContent = "No health check-in saved for today.";
    healthEntries.forEach(function (entry) {
      healthList.appendChild(createRecordCard({
        kind: "daily", type: "Health", title: "Sleep and mood", date: entry.date,
        sleep: entry.sleepHours, mood: entry.mood, restDay: entry.restDay
      }));
    });

    var focusList = document.getElementById("today-focus");
    focusList.replaceChildren();
    var sessions = focusResult.sessions || [];
    if (!sessions.length) focusList.textContent = "No focus sessions completed today.";
    sessions.forEach(function (session) {
      focusList.appendChild(createRecordCard({
        kind: "focus", type: "Focus session", title: session.task || "Focus session",
        duration: session.duration, date: session.date, createdAt: session.createdAt
      }));
    });

    var nudgeList = document.getElementById("today-nudges");
    nudgeList.replaceChildren();
    var nudges = nudgesResult.nudges || [];
    if (!nudges.length) nudgeList.textContent = "Your nudge inbox is quiet today.";
    nudges.forEach(function (nudge) {
      var actions = [];
      if (!nudge.read) {
        var markRead = document.createElement("button");
        markRead.type = "button";
        markRead.className = "button secondary";
        markRead.textContent = "Mark read";
        markRead.addEventListener("click", async function () {
          try {
            var response = await fetch("/api/nudges/read", {
              method: "POST", body: new URLSearchParams({ id: nudge.id })
            });
            var result = await response.json();
            if (!response.ok) throw new Error(result.error || "Could not update this nudge.");
            await loadTodayOverview();
            await loadRecords();
          } catch (error) {
            console.error("Could not mark nudge as read.", error);
            nudgeList.appendChild(errorMessage(error.message));
          }
        });
        actions.push(markRead);
      }
      nudgeList.appendChild(createRecordCard({
        kind: "nudge", id: nudge.id, type: "Nudge", title: "Nudge to " + nudge.recipient,
        recipient: nudge.recipient, details: nudge.message, date: nudge.createdAt, read: nudge.read
      }, actions));
    });
    await loadContextSuggestions();
  } catch (error) {
    ["today-tasks", "today-habits", "today-events", "today-meals", "today-health",
      "today-focus", "today-nudges"].forEach(function (id) {
      document.getElementById(id).textContent = error.message;
    });
  }
}

async function loadContextSuggestions() {
  var summary = document.getElementById("suggestion-gap-summary");
  var cards = document.getElementById("suggestion-cards");
  if (!summary || !cards) return;
  try {
    var response = await fetch("/api/suggestions", { cache: "no-store" });
    var result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load suggestions.");
    var gap = result.gap;
    if (!gap) {
      summary.textContent = "Free time: No gap of 15 minutes or more remains within waking hours (08:00–22:00).";
    } else {
      var interval = gap.current ? "now until " + formatDisplayTime(gap.end) :
        formatDisplayTime(gap.start) + "–" + formatDisplayTime(gap.end);
      summary.textContent = gap.label + ": " + interval + " (" + gap.minutes + " min).";
    }
    cards.replaceChildren();
    var suggestions = result.suggestions || [];
    if (!suggestions.length) {
      cards.textContent = "No suggestions right now. Your saved plans and free time will shape the next ones.";
      return;
    }
    suggestions.slice(0, 3).forEach(function (suggestion) {
      var card = document.createElement("article");
      card.className = "suggestion-card";
      var title = document.createElement("strong");
      title.textContent = suggestion.title;
      var reason = document.createElement("p");
      reason.className = "muted";
      reason.textContent = "Reason: " + suggestion.reason;
      var actions = document.createElement("div");
      actions.className = "actions";
      if (suggestion.targetView) {
        var target = document.createElement("button");
        target.type = "button";
        target.className = "button secondary";
        target.textContent = suggestion.targetView === "focus" ? "Open Focus Grove" : "Plan a meal";
        target.addEventListener("click", function () { showView(suggestion.targetView); });
        actions.appendChild(target);
      }
      [["Done", "accepted", "button"], ["Dismiss", "dismissed", "button secondary"]]
        .forEach(function (choice) {
          var button = document.createElement("button");
          button.type = "button";
          button.className = choice[2];
          button.textContent = choice[0];
          button.addEventListener("click", async function () {
            button.disabled = true;
            try {
              var actionResponse = await fetch("/api/suggestions/action", {
                method: "POST",
                body: new URLSearchParams({ id: suggestion.id, action: choice[1] })
              });
              var actionResult = await actionResponse.json();
              if (!actionResponse.ok) throw new Error(actionResult.error || "Could not save your response.");
              await loadContextSuggestions();
            } catch (error) {
              button.disabled = false;
              card.appendChild(errorMessage(error.message));
            }
          });
          actions.appendChild(button);
        });
      card.append(title, reason, actions);
      cards.appendChild(card);
    });
  } catch (error) {
    summary.textContent = "Suggestions: " + error.message;
    cards.replaceChildren();
  }
}

function errorMessage(message) {
  var error = document.createElement("p");
  error.className = "record-error";
  error.textContent = message;
  return error;
}

async function saveModuleEntry(type, title, details) {
  var response = await fetch("/api/module-entry", {
    method: "POST",
    body: new URLSearchParams({ type: type, title: title, details: details })
  });
  var result = await response.json();
  if (!response.ok) throw new Error(result.error || "Could not save this entry.");
}

function detailValue(details, key) {
  var prefix = key + "=";
  for (var part of String(details || "").split(";")) {
    var value = part.trim();
    if (value.toLowerCase().indexOf(prefix.toLowerCase()) === 0) return value.substring(prefix.length).trim();
  }
  return "";
}

async function refreshModuleData() {
  await loadTodayOverview();
  if (recordsView) await loadRecords();
  await loadInsights();
}

function saveModuleForm(form, type, statusId, detailsFromValues) {
  if (!form) return;
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    var values = new FormData(form);
    var status = document.getElementById(statusId);
    status.textContent = "Saving…";
    try {
      await saveModuleEntry(type, String(values.get("title") || "").trim(),
        detailsFromValues(values));
      form.reset();
      status.textContent = "Saved. View it in Records.";
      await refreshModuleData();
    } catch (error) {
      status.textContent = error.message;
    }
  });
}

saveModuleForm(document.getElementById("calendar-form"), "Event", "calendar-status",
  function (values) { return "when=" + values.get("when") + "; duration=" + values.get("duration"); });
saveModuleForm(document.getElementById("habit-form"), "Habit", "habit-status",
  function (values) { return "cadence=" + values.get("cadence"); });
saveModuleForm(document.getElementById("goal-form"), "Goal", "goal-status",
  function (values) { return "progress=" + values.get("progress") + "; updated=" + localDate(); });
saveModuleForm(document.getElementById("note-form"), "Note", "note-status",
  function (values) { return String(values.get("body")) + "\nTags: " + values.get("tags") + "\nMood: " + values.get("mood"); });
saveModuleForm(document.getElementById("meal-form"), "Meal", "meal-status",
  function (values) { return "mealType=" + values.get("mealType") + "; date=" + values.get("date"); });
if (document.getElementById("today-tasks")) loadTodayOverview();

var buddiesView = document.getElementById("buddies");
var buddyRecords = [];
var sharedGoalRecords = [];

async function loadBuddies() {
  if (!buddiesView) return;
  var buddyList = document.getElementById("buddies-list");
  var sharedList = document.getElementById("shared-goals-list");
  try {
    var responses = await Promise.all([fetch("/api/buddies"), fetch("/api/captures")]);
    var result = await responses[0].json();
    var captureResult = await responses[1].json();
    if (!responses[0].ok) throw new Error(result.error || "Could not load buddy profiles.");
    if (!responses[1].ok) throw new Error(captureResult.error || "Could not load goals and habits.");
    buddyRecords = result.buddies || [];
    sharedGoalRecords = result.sharedGoals || [];
    renderBuddyProfiles(buddyList, buddyRecords);
    renderSharedGoals(sharedList, sharedGoalRecords);
    fillBuddySelect(document.getElementById("shared-buddy-select"),
      buddyRecords.filter(function (buddy) { return buddy.status === "active"; }), false);
    fillBuddySelect(document.getElementById("nudge-buddy-select"),
      buddyRecords.filter(function (buddy) { return buddy.status === "active"; }), false);
    var sharedCaptures = (captureResult.captures || []).filter(function (capture) {
      return capture.type === "Goal" || capture.type === "Habit";
    });
    fillSelect(document.getElementById("shared-capture-select"), sharedCaptures,
      function (capture) { return capture.title + " (" + capture.type + ")"; });
  } catch (error) {
    buddyList.textContent = error.message;
    sharedList.textContent = error.message;
  }
}

function fillSelect(select, items, labelForItem) {
  select.replaceChildren();
  var placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = items.length ? "Choose…" : "No options available";
  select.appendChild(placeholder);
  items.forEach(function (item) {
    var option = document.createElement("option");
    option.value = item.id;
    option.textContent = labelForItem(item);
    select.appendChild(option);
  });
  select.disabled = items.length === 0;
}

function fillBuddySelect(select, buddies, allowAll) {
  fillSelect(select, allowAll ? buddies : buddies, function (buddy) {
    return buddy.name + (buddy.status === "active" ? "" : " (pending)");
  });
}

function renderBuddyProfiles(container, buddies) {
  container.replaceChildren();
  if (!buddies.length) {
    container.textContent = "No buddies yet. Add a local profile above.";
    return;
  }
  buddies.forEach(function (buddy) {
    var card = document.createElement("article");
    card.className = "feature-item";
    var heading = document.createElement("div");
    heading.className = "feature-item-heading";
    var title = document.createElement("strong");
    title.textContent = buddy.name;
    var badge = document.createElement("span");
    badge.className = "record-badge " + (buddy.status === "active" ? "complete" : "pending");
    badge.textContent = buddy.status;
    heading.append(title, badge);
    card.appendChild(heading);
    var added = document.createElement("p");
    added.className = "muted";
    added.textContent = "Date added: " + formatDisplayDate(buddy.dateAdded);
    card.appendChild(added);

    var nameLabel = document.createElement("label");
    nameLabel.textContent = "Name";
    var nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.maxLength = 80;
    nameInput.value = buddy.name;
    nameLabel.appendChild(nameInput);
    card.appendChild(nameLabel);
    var statusLabel = document.createElement("label");
    statusLabel.textContent = "Status";
    var statusSelect = document.createElement("select");
    [["pending", "Pending"], ["active", "Active"]].forEach(function (choice) {
      var option = document.createElement("option");
      option.value = choice[0];
      option.textContent = choice[1];
      statusSelect.appendChild(option);
    });
    statusSelect.value = buddy.status;
    statusLabel.appendChild(statusSelect);
    card.appendChild(statusLabel);

    var actions = document.createElement("div");
    actions.className = "actions";
    var save = document.createElement("button");
    save.type = "button";
    save.className = "button secondary";
    save.textContent = "Save changes";
    save.addEventListener("click", async function () {
      var status = document.getElementById("buddy-status");
      try {
        var response = await fetch("/api/buddies/update", {
          method: "POST",
          body: new URLSearchParams({ id: buddy.id, name: nameInput.value, status: statusSelect.value })
        });
        var result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not update this buddy.");
        status.textContent = "Buddy updated.";
        await loadBuddies();
        await loadFocusRoom();
        await loadRecords();
      } catch (error) {
        status.textContent = error.message;
      }
    });
    var remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button secondary";
    remove.textContent = "Remove";
    remove.addEventListener("click", async function () {
      if (!window.confirm("Remove this buddy profile?")) return;
      try {
        var response = await fetch("/api/records/state", {
          method: "POST",
          body: new URLSearchParams({ kind: "buddy", id: buddy.id, action: "delete" })
        });
        var result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not remove this buddy.");
        await loadBuddies();
        await loadFocusRoom();
        await loadRecords();
      } catch (error) {
        document.getElementById("buddy-status").textContent = error.message;
      }
    });
    actions.append(save, remove);
    card.appendChild(actions);
    container.appendChild(card);
  });
}

function renderSharedGoals(container, goals) {
  container.replaceChildren();
  if (!goals.length) {
    container.textContent = "No shared goals yet. Link an existing goal or habit above.";
    return;
  }
  goals.forEach(function (goal) {
    var card = document.createElement("article");
    card.className = "feature-item";
    var heading = document.createElement("div");
    heading.className = "feature-item-heading";
    var title = document.createElement("strong");
    title.textContent = goal.title;
    var badge = document.createElement("span");
    badge.className = "record-badge progress";
    badge.textContent = goal.type + " · " + goal.buddyName;
    heading.append(title, badge);
    card.appendChild(heading);
    appendProgress(card, "Your progress", goal.ownProgress);
    appendProgress(card, "Partner progress", goal.partnerProgress);
    var progressLabel = document.createElement("label");
    progressLabel.textContent = "Update partner progress (%)";
    var controls = document.createElement("div");
    controls.className = "shared-progress-controls";
    var progressRange = document.createElement("input");
    progressRange.type = "range";
    progressRange.min = "0";
    progressRange.max = "100";
    progressRange.value = goal.partnerProgress;
    progressRange.setAttribute("aria-label", "Partner progress");
    var progressNumber = document.createElement("input");
    progressNumber.type = "number";
    progressNumber.min = "0";
    progressNumber.max = "100";
    progressNumber.value = goal.partnerProgress;
    progressNumber.setAttribute("aria-label", "Partner progress percent");
    progressRange.addEventListener("input", function () { progressNumber.value = progressRange.value; });
    progressNumber.addEventListener("input", function () { progressRange.value = progressNumber.value; });
    var update = document.createElement("button");
    update.type = "button";
    update.className = "button secondary";
    update.textContent = "Update progress";
    update.addEventListener("click", async function () {
      try {
        var response = await fetch("/api/shared-goals/progress", {
          method: "POST", body: new URLSearchParams({ id: goal.id, progress: progressNumber.value })
        });
        var result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not update shared progress.");
        await loadBuddies();
        await loadRecords();
      } catch (error) {
        card.appendChild(errorMessage(error.message));
      }
    });
    controls.append(progressRange, progressNumber, update);
    progressLabel.appendChild(controls);
    card.appendChild(progressLabel);
    var progressDate = document.createElement("p");
    progressDate.className = "muted";
    progressDate.textContent = "Last progress: " + formatDisplayDate(goal.lastProgressAt);
    card.appendChild(progressDate);
    var unlink = document.createElement("button");
    unlink.type = "button";
    unlink.className = "button secondary";
    unlink.textContent = "Unlink";
    unlink.addEventListener("click", async function () {
      try {
        var response = await fetch("/api/records/state", {
          method: "POST",
          body: new URLSearchParams({ kind: "shared_goal", id: goal.id, action: "delete" })
        });
        var result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not unlink this goal.");
        await loadBuddies();
        await loadRecords();
      } catch (error) {
        card.appendChild(errorMessage(error.message));
      }
    });
    card.appendChild(unlink);
    container.appendChild(card);
  });
}

function appendProgress(container, label, value) {
  var row = document.createElement("div");
  row.className = "shared-progress-row";
  var text = document.createElement("span");
  text.textContent = label + ": " + value + "%";
  var progress = document.createElement("progress");
  progress.max = 100;
  progress.value = Number(value) || 0;
  row.append(progress, text);
  container.appendChild(row);
}

var buddyForm = document.getElementById("buddy-form");
if (buddyForm) buddyForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  var status = document.getElementById("buddy-status");
  try {
    var response = await fetch("/api/buddies", { method: "POST", body: formValues(buddyForm) });
    var result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not add this buddy.");
    buddyForm.reset();
    status.textContent = "Buddy added.";
    await loadBuddies();
    await loadFocusRoom();
    await loadRecords();
  } catch (error) {
    status.textContent = error.message;
  }
});

var sharedGoalForm = document.getElementById("shared-goal-form");
if (sharedGoalForm) sharedGoalForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  var status = document.getElementById("shared-goal-status");
  try {
    var response = await fetch("/api/shared-goals", { method: "POST", body: formValues(sharedGoalForm) });
    var result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not link this shared goal.");
    status.textContent = "Shared goal linked.";
    await loadBuddies();
    await loadRecords();
  } catch (error) {
    status.textContent = error.message;
  }
});

var nudgeForm = document.getElementById("nudge-form");
if (nudgeForm) nudgeForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  var status = document.getElementById("nudge-status");
  try {
    var response = await fetch("/api/nudges", { method: "POST", body: formValues(nudgeForm) });
    var result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not send this nudge.");
    status.textContent = "Nudge sent. It will appear in Today and Records.";
    await loadTodayOverview();
    await loadRecords();
  } catch (error) {
    status.textContent = error.message;
  }
});

var focusView = document.getElementById("focus");
var focusMode = "focus";
var focusRemaining = 25 * 60;
var focusMinutes = 25;
var breakMinutes = 5;
var focusInterval = null;
var focusRunning = false;
var focusCompletedMinutes = 25;
var focusRoomMembers = [];
var focusSettingsLoaded = false;

async function loadFocusRoom() {
  if (!focusView) return;
  try {
    var responses = await Promise.all([
      fetch("/api/focus/room"), fetch("/api/buddies"), fetch("/api/captures")
    ]);
    var room = await responses[0].json();
    var buddyResult = await responses[1].json();
    var captureResult = await responses[2].json();
    if (!responses[0].ok) throw new Error(room.error || "Could not load room settings.");
    if (!responses[1].ok) throw new Error(buddyResult.error || "Could not load buddy profiles.");
    if (!responses[2].ok) throw new Error(captureResult.error || "Could not load tasks.");
    var previousFocusMinutes = focusMinutes;
    var previousBreakMinutes = breakMinutes;
    var roomForm = document.getElementById("focus-room-form");
    focusMinutes = Number(room.focusMinutes) || 25;
    breakMinutes = Number(room.breakMinutes) || 5;
    var roomName = room.configured ? room.roomName : "Focus Grove";
    roomForm.elements.roomName.value = roomName;
    roomForm.elements.focusMinutes.value = focusMinutes;
    roomForm.elements.breakMinutes.value = breakMinutes;
    document.getElementById("focus-room-title").textContent = roomName;
    var buddies = buddyResult.buddies || [];
    var selectedIds = room.memberIds || [];
    if (!room.configured) {
      selectedIds = buddies.filter(function (buddy) { return buddy.status === "active"; })
        .map(function (buddy) { return buddy.id; });
    }
    selectedIds = selectedIds.filter(function (id) {
      return buddies.some(function (buddy) { return buddy.id === id && buddy.status === "active"; });
    });
    focusRoomMembers = buddies.filter(function (buddy) {
      return buddy.status === "active" && selectedIds.indexOf(buddy.id) !== -1;
    });
    renderFocusMemberOptions(buddies, selectedIds);
    renderFocusRoomMembers();
    var tasks = (captureResult.captures || []).filter(function (capture) {
      return capture.type === "Task" && !capture.completed;
    });
    fillSelect(document.getElementById("focus-task-select"), tasks,
      function (task) { return task.title; });
    document.getElementById("focus-topic").value = "";
    if (!focusRunning && (!focusSettingsLoaded ||
        previousFocusMinutes !== focusMinutes || previousBreakMinutes !== breakMinutes)) {
      focusRemaining = (focusMode === "focus" ? focusMinutes : breakMinutes) * 60;
      renderFocusTimer();
    }
    focusSettingsLoaded = true;
  } catch (error) {
    document.getElementById("focus-room-status").textContent = error.message;
    document.getElementById("focus-room-members-list").textContent = error.message;
  }
}

function renderFocusMemberOptions(buddies, selectedIds) {
  var options = document.getElementById("focus-member-options");
  options.replaceChildren();
  if (!buddies.length) {
    options.textContent = "Add buddies to invite local profiles into the room.";
    return;
  }
  buddies.forEach(function (buddy) {
    var label = document.createElement("label");
    label.className = "room-member-option";
    var checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = buddy.id;
    checkbox.checked = selectedIds.indexOf(buddy.id) !== -1;
    checkbox.disabled = buddy.status !== "active";
    var name = document.createElement("span");
    name.textContent = buddy.name + (buddy.status === "active" ? "" : " (pending)");
    label.append(checkbox, name);
    options.appendChild(label);
  });
}

function renderFocusRoomMembers() {
  var container = document.getElementById("focus-room-members-list");
  if (!container) return;
  container.replaceChildren();
  var self = document.createElement("article");
  self.className = "feature-item";
  var selfHeading = document.createElement("div");
  selfHeading.className = "feature-item-heading";
  var selfName = document.createElement("strong");
  selfName.textContent = "You (local profile)";
  var selfStatus = document.createElement("span");
  selfStatus.className = "record-badge " + (focusRunning && focusMode === "focus" ? "complete" : "pending");
  selfStatus.textContent = focusRunning && focusMode === "focus" ? "Focusing" : "Available";
  selfHeading.append(selfName, selfStatus);
  self.appendChild(selfHeading);
  container.appendChild(self);
  focusRoomMembers.forEach(function (buddy) {
    var card = document.createElement("article");
    card.className = "feature-item";
    var heading = document.createElement("div");
    heading.className = "feature-item-heading";
    var name = document.createElement("strong");
    name.textContent = buddy.name;
    var state = document.createElement("span");
    state.className = "record-badge pending";
    state.textContent = "Not currently focusing (local profile)";
    heading.append(name, state);
    card.appendChild(heading);
    container.appendChild(card);
  });
}

var focusRoomForm = document.getElementById("focus-room-form");
if (focusRoomForm) focusRoomForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  var status = document.getElementById("focus-room-status");
  try {
    var selected = Array.from(document.querySelectorAll("#focus-member-options input:checked"))
      .map(function (input) { return input.value; });
    var values = new URLSearchParams({
      roomName: focusRoomForm.elements.roomName.value,
      focusMinutes: focusRoomForm.elements.focusMinutes.value,
      breakMinutes: focusRoomForm.elements.breakMinutes.value,
      buddyIds: selected.join(",")
    });
    var response = await fetch("/api/focus/room", { method: "POST", body: values });
    var result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not save room settings.");
    status.textContent = "Room settings saved.";
    await loadFocusRoom();
  } catch (error) {
    status.textContent = error.message;
  }
});

function renderFocusTimer() {
  var minutes = Math.floor(focusRemaining / 60);
  var seconds = focusRemaining % 60;
  document.getElementById("focus-timer-display").textContent =
    String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
  document.getElementById("focus-mode").textContent = focusMode === "focus" ? "Focus" : "Break";
  renderFocusRoomMembers();
}

function stopFocusTimer() {
  if (focusInterval !== null) window.clearInterval(focusInterval);
  focusInterval = null;
  focusRunning = false;
}

async function finishFocusTimer() {
  stopFocusTimer();
  if (focusMode === "focus") {
    var taskSelect = document.getElementById("focus-task-select");
    var payload = new URLSearchParams({
      duration: String(focusCompletedMinutes),
      taskId: taskSelect.value,
      topic: document.getElementById("focus-topic").value.trim()
    });
    try {
      var response = await fetch("/api/focus/sessions", { method: "POST", body: payload });
      var result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save the completed focus session.");
      document.getElementById("focus-timer-status").textContent =
        "Focus complete. Your session was saved; take a break when ready.";
      await loadTodayOverview();
      await loadRecords();
      await loadInsights();
    } catch (error) {
      console.error("Could not save a completed focus session.", error);
      document.getElementById("focus-timer-status").textContent = error.message;
    }
    focusMode = "break";
    focusRemaining = breakMinutes * 60;
  } else {
    focusMode = "focus";
    focusRemaining = focusMinutes * 60;
    document.getElementById("focus-timer-status").textContent = "Break complete. Ready for another focus session?";
  }
  renderFocusTimer();
}

var focusStart = document.getElementById("focus-start");
if (focusStart) focusStart.addEventListener("click", function () {
  if (focusRunning) return;
  if (focusRemaining <= 0) focusRemaining = (focusMode === "focus" ? focusMinutes : breakMinutes) * 60;
  if (focusMode === "focus" && focusRemaining === focusMinutes * 60) focusCompletedMinutes = focusMinutes;
  focusRunning = true;
  document.getElementById("focus-timer-status").textContent =
    focusMode === "focus" ? "You are focusing. Your buddies are local profiles." : "Take a gentle break.";
  focusInterval = window.setInterval(function () {
    focusRemaining = Math.max(0, focusRemaining - 1);
    renderFocusTimer();
    if (focusRemaining === 0) finishFocusTimer();
  }, 1000);
  renderFocusTimer();
});

var focusPause = document.getElementById("focus-pause");
if (focusPause) focusPause.addEventListener("click", function () {
  if (!focusRunning) return;
  stopFocusTimer();
  document.getElementById("focus-timer-status").textContent = "Timer paused.";
  renderFocusTimer();
});

var focusReset = document.getElementById("focus-reset");
if (focusReset) focusReset.addEventListener("click", function () {
  stopFocusTimer();
  focusMode = "focus";
  focusRemaining = focusMinutes * 60;
  document.getElementById("focus-timer-status").textContent = "Timer reset.";
  renderFocusTimer();
});

var focusTaskSelect = document.getElementById("focus-task-select");
if (focusTaskSelect) focusTaskSelect.addEventListener("change", function () {
  if (!focusTaskSelect.value) return;
  document.getElementById("focus-topic").value =
    focusTaskSelect.options[focusTaskSelect.selectedIndex].textContent;
});

var healthForm = document.getElementById("health-form");
if (healthForm) {
  healthForm.elements.date.value = localDate();
  saveInsightForm(healthForm, "/api/insights/daily", "health-status");
}
var mealForm = document.getElementById("meal-form");
if (mealForm) mealForm.elements.date.value = localDate();

var insightsView = document.getElementById("insights");
var insightCharts = {};
var insightsRequest = 0;

function destroyInsightCharts() {
  Object.keys(insightCharts).forEach(function (key) { insightCharts[key].destroy(); });
  insightCharts = {};
}

function inInsightsRange(date) {
  var period = document.getElementById("insights-period").value;
  if (period === "all") return true;
  if (!date) return false;
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var start = new Date(today);
  start.setDate(start.getDate() - Number(period) + 1);
  var parsed = new Date(date + "T00:00:00");
  return parsed >= start && parsed <= today;
}

function chartEmpty(canvasId, statusId, message) {
  document.getElementById(canvasId).hidden = true;
  document.getElementById(statusId).textContent = message;
}

function drawInsightChart(key, canvas, type, labels, datasets, options) {
  if (!window.Chart) {
    chartEmpty(canvas.id, canvas.dataset.status, "Charts need Chart.js from its CDN. Check your internet connection.");
    return;
  }
  canvas.hidden = false;
  document.getElementById(canvas.dataset.status).textContent = "";
  var textColor = getComputedStyle(document.body).getPropertyValue("--text").trim();
  var mutedColor = getComputedStyle(document.body).getPropertyValue("--muted").trim();
  Chart.defaults.color = textColor;
  var config = {
    type: type,
    data: { labels: labels, datasets: datasets },
    options: Object.assign({
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: textColor } } },
      scales: {
        x: { ticks: { color: mutedColor }, grid: { color: "rgba(120, 130, 120, .15)" } },
        y: { ticks: { color: mutedColor }, grid: { color: "rgba(120, 130, 120, .15)" } }
      }
    }, options || {})
  };
  insightCharts[key] = new Chart(canvas, config);
}

function insightsCanvas(id, statusId) {
  var canvas = document.getElementById(id);
  canvas.dataset.status = statusId;
  return canvas;
}

function renderBudgetCharts(budget) {
  var entries = (budget.entries || []).filter(function (entry) {
    return inInsightsRange(entry.date) && (entry.type === "Income" || entry.type === "Expense");
  });
  var currencyContainer = document.getElementById("budget-currency-charts");
  var purposeContainer = document.getElementById("budget-purpose-charts");
  currencyContainer.replaceChildren();
  purposeContainer.replaceChildren();
  var periodMessage = (budget.entries || []).length ? "No entries in this date range." : "No data yet.";
  document.getElementById("budget-chart-empty").textContent = entries.length ? "" : periodMessage;
  document.getElementById("budget-purpose-empty").textContent = entries.length ? "" : periodMessage;
  if (!entries.length || !window.Chart) {
    if (entries.length) {
      document.getElementById("budget-chart-empty").textContent =
        "Charts need Chart.js from its CDN. Check your internet connection.";
      document.getElementById("budget-purpose-empty").textContent =
        "Charts need Chart.js from its CDN. Check your internet connection.";
    }
    return;
  }
  var primaryColor = getComputedStyle(document.body).getPropertyValue("--accent").trim();
  var colors = [primaryColor, "#d99b58", "#6285a6"];
  var byCurrency = {};
  entries.forEach(function (entry) {
    var currency = entry.currency;
    if (!byCurrency[currency]) byCurrency[currency] = { income: 0, expenses: 0, categories: {} };
    var values = byCurrency[currency];
    var amount = Number(entry.amount);
    if (entry.type === "Income") values.income += amount;
    else values.expenses += amount;
    var name = entry.category && entry.category !== "Other"
      ? entry.category
      : (entry.description || "Other");
    if (!values.categories[name]) values.categories[name] = { income: 0, expenses: 0 };
    values.categories[name][entry.type === "Income" ? "income" : "expenses"] += amount;
  });
  Object.keys(byCurrency).sort().forEach(function (currency) {
    var values = byCurrency[currency];
    var barSection = document.createElement("section");
    barSection.className = "budget-chart-section";
    var heading = document.createElement("h3");
    heading.textContent = currency;
    var wrapper = document.createElement("div");
    wrapper.className = "chart-container";
    var canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", currency + " income, expenses, and savings bar chart");
    canvas.dataset.status = "budget-chart-empty";
    wrapper.appendChild(canvas);
    barSection.append(heading, wrapper);
    currencyContainer.appendChild(barSection);
    drawInsightChart("budget-bars-" + currency, canvas, "bar",
      ["Income", "Expenses", "Savings"],
      [{ data: [values.income, values.expenses, values.income - values.expenses],
        backgroundColor: colors, borderRadius: 5 }],
      { plugins: { legend: { display: false } }, scales: { x: { ticks: { color: getComputedStyle(document.body).getPropertyValue("--muted").trim() } },
        y: { beginAtZero: true, ticks: { color: getComputedStyle(document.body).getPropertyValue("--muted").trim() } } } });

    var savings = Object.keys(values.categories).map(function (name) {
      var category = values.categories[name];
      return { name: name, amount: category.income - category.expenses };
    }).filter(function (item) { return item.amount > 0; });
    if (!savings.length) return;
    var pieSection = document.createElement("section");
    pieSection.className = "budget-chart-section";
    var pieHeading = document.createElement("h3");
    pieHeading.textContent = currency;
    var pieWrapper = document.createElement("div");
    pieWrapper.className = "chart-container";
    var pie = document.createElement("canvas");
    pie.setAttribute("role", "img");
    pie.setAttribute("aria-label", currency + " savings by category or purpose doughnut chart");
    pie.dataset.status = "budget-purpose-empty";
    pieWrapper.appendChild(pie);
    pieSection.append(pieHeading, pieWrapper);
    purposeContainer.appendChild(pieSection);
    drawInsightChart("budget-savings-" + currency, pie, "doughnut",
      savings.map(function (item) { return item.name; }),
      [{ data: savings.map(function (item) { return item.amount; }),
        backgroundColor: [primaryColor, "#d99b58", "#6285a6", "#bd6f73", "#9a7bb6", "#64a396", "#8d9c60"] }],
      { plugins: { legend: { position: "bottom", labels: { color: getComputedStyle(document.body).getPropertyValue("--text").trim() } } } });
  });
  if (!purposeContainer.children.length) {
    document.getElementById("budget-purpose-empty").textContent = "No positive savings by category or purpose yet.";
  }
}

function renderInsightCharts(result) {
  destroyInsightCharts();
  var primaryColor = getComputedStyle(document.body).getPropertyValue("--accent").trim();
  renderBudgetCharts(result.budget);

  var health = (result.health.values || []).filter(function (entry) { return inInsightsRange(entry.date); });
  var healthCanvas = insightsCanvas("health-chart", "health-chart-empty");
  if (health.length) {
    drawInsightChart("health", healthCanvas, "line", health.map(function (entry) { return entry.date; }), [
      { label: "Sleep (hours)", data: health.map(function (entry) { return entry.sleepHours; }),
        borderColor: primaryColor, backgroundColor: primaryColor + "26", tension: .25, yAxisID: "y" },
      { label: "Mood (1–5)", data: health.map(function (entry) { return entry.mood; }),
        borderColor: "#d99b58", backgroundColor: "rgba(217, 155, 88, .15)", tension: .25, yAxisID: "y1" }
    ], { scales: { y: { min: 0, max: 24, title: { display: true, text: "Sleep hours" } },
      y1: { position: "right", min: 0, max: 5, grid: { drawOnChartArea: false },
        title: { display: true, text: "Mood" } } } });
  } else chartEmpty("health-chart", "health-chart-empty",
    result.health.values.length ? "No entries in this date range." : "No data yet.");

  var meals = (result.meals.perDay || []).filter(function (entry) { return inInsightsRange(entry.date); });
  var mealsCanvas = insightsCanvas("meals-chart", "meals-chart-empty");
  if (meals.length) {
    drawInsightChart("meals", mealsCanvas, "bar", meals.map(function (entry) { return entry.date; }),
      [{ label: "Meals", data: meals.map(function (entry) { return entry.count; }),
        backgroundColor: primaryColor, borderRadius: 5 }],
      { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } });
  } else chartEmpty("meals-chart", "meals-chart-empty",
    result.meals.perDay.length ? "No entries in this date range." : "No data yet.");

  var tasks = (result.tasks.entries || []).filter(function (entry) { return inInsightsRange(entry.date); });
  var taskCounts = { completed: 0, pending: 0, overdue: 0 };
  tasks.forEach(function (entry) { taskCounts[entry.status]++; });
  var tasksCanvas = insightsCanvas("tasks-chart", "tasks-chart-empty");
  if (tasks.length) {
    drawInsightChart("tasks", tasksCanvas, "doughnut", ["Completed", "Pending", "Overdue"],
      [{ data: [taskCounts.completed, taskCounts.pending, taskCounts.overdue],
        backgroundColor: ["#44785c", "#d99b58", "#bd6f73"] }],
      { plugins: { legend: { position: "bottom" } } });
  } else chartEmpty("tasks-chart", "tasks-chart-empty",
    result.tasks.total ? "No tasks in this date range." : "No data yet.");

  var eco = (result.ecologicalFootprint.values || []).filter(function (entry) { return inInsightsRange(entry.date); });
  var ecoCanvas = insightsCanvas("eco-chart", "eco-chart-empty");
  if (eco.length) {
    drawInsightChart("eco", ecoCanvas, "line", eco.map(function (entry) { return entry.date; }),
      [{ label: "Average eco tag (1–3)", data: eco.map(function (entry) { return entry.averageTag; }),
        borderColor: primaryColor, backgroundColor: primaryColor + "26", fill: true, tension: .25 }],
      { scales: { y: { min: 0, max: 3 } } });
  } else chartEmpty("eco-chart", "eco-chart-empty",
    result.ecologicalFootprint.values.length ? "No entries in this date range." : "No data yet.");

  var goals = result.goals.goals || [];
  var goalCanvas = insightsCanvas("goals-chart", "goals-chart-empty");
  var goalValues = goals.filter(function (goal) {
    return goal.progressPercent != null && Number.isFinite(Number(goal.progressPercent));
  });
  if (goalValues.length) {
    drawInsightChart("goals", goalCanvas, "bar", goalValues.map(function (goal) { return goal.name; }),
      [{ label: "Progress (%)", data: goalValues.map(function (goal) { return goal.progressPercent; }),
        backgroundColor: primaryColor, borderRadius: 5 }],
      { indexAxis: "y", scales: { x: { min: 0, max: 100 } } });
  } else chartEmpty("goals-chart", "goals-chart-empty",
    goals.length ? "Goal progress is not available yet." : "No data yet.");

  var habits = result.habits.habits || [];
  var habitValues = habits.filter(function (habit) {
    return habit.completionRate != null && Number.isFinite(Number(habit.completionRate));
  });
  var habitCanvas = insightsCanvas("habits-chart", "habits-chart-empty");
  if (habitValues.length) {
    drawInsightChart("habits", habitCanvas, "bar", habitValues.map(function (habit) { return habit.name; }),
      [{ label: "Completion rate (%)", data: habitValues.map(function (habit) { return habit.completionRate; }),
        backgroundColor: primaryColor, borderRadius: 5 }],
      { scales: { y: { min: 0, max: 100 } } });
    document.getElementById("habits-chart-empty").textContent = habits.map(function (habit) {
      return habit.name + " streak: " + (habit.streak == null ? "No data yet" :
        habit.streak + (Number(habit.streak) === 1 ? " day" : " days"));
    }).join(" · ");
  } else chartEmpty("habits-chart", "habits-chart-empty",
    habits.length ? "No check-ins yet. Current streak: No data yet."
      : "No data yet. Current streak: No data yet.");

  var notes = (result.notes.weekly || []).filter(function (entry) { return inInsightsRange(entry.week); });
  var notesCanvas = insightsCanvas("notes-chart", "notes-chart-empty");
  if (notes.length) {
    drawInsightChart("notes", notesCanvas, "bar", notes.map(function (entry) { return entry.week; }),
      [{ label: "Notes", data: notes.map(function (entry) { return entry.count; }),
        backgroundColor: primaryColor, borderRadius: 5 }],
      { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } });
  } else chartEmpty("notes-chart", "notes-chart-empty",
    result.notes.total ? "No entries in this date range." : "No data yet.");

  var focusDaily = (result.focus.daily || []).filter(function (entry) { return inInsightsRange(entry.date); });
  var focusCanvas = insightsCanvas("focus-chart", "focus-chart-empty");
  if (focusDaily.length) {
    drawInsightChart("focus", focusCanvas, "bar", focusDaily.map(function (entry) { return entry.date; }),
      [{ label: "Focus minutes", data: focusDaily.map(function (entry) { return entry.minutes; }),
        backgroundColor: primaryColor, borderRadius: 5 }],
      { scales: { y: { beginAtZero: true, title: { display: true, text: "Minutes" } } } });
  } else chartEmpty("focus-chart", "focus-chart-empty",
    result.focus.totalSessions ? "No focus sessions in this date range." : "No focus sessions yet.");

  var suggestionStats = result.suggestionFeedback || { accepted: 0, dismissed: 0 };
  var suggestionCanvas = insightsCanvas("suggestion-feedback-chart", "suggestion-feedback-chart-empty");
  var accepted = Number(suggestionStats.accepted) || 0;
  var dismissed = Number(suggestionStats.dismissed) || 0;
  if (accepted + dismissed) {
    drawInsightChart("suggestion-feedback", suggestionCanvas, "doughnut", ["Done", "Dismissed"], [{
      label: "Suggestion responses",
      data: [accepted, dismissed],
      backgroundColor: ["rgba(56,116,92,.72)", "rgba(137,94,49,.55)"],
      borderColor: ["#38745c", "#895e31"],
      borderWidth: 1
    }]);
  } else chartEmpty("suggestion-feedback-chart", "suggestion-feedback-chart-empty",
    "No suggestion responses yet.");
}

function insightNumber(value) {
  return value == null ? "No data yet" : Number(value).toFixed(1);
}

function insightMoney(value, currency) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency }).format(Number(value));
  } catch (error) {
    return Number(value).toFixed(2) + " " + currency;
  }
}

function renderBudgetInsights(budget) {
  var lines = [];
  (budget.currencies || []).forEach(function (item) {
    lines.push(item.currency + " — income " + insightMoney(item.income, item.currency) +
      ", expenses " + insightMoney(item.expenses, item.currency) +
      ", savings " + insightMoney(item.savings, item.currency));
  });
  var categories = (budget.categories || []).slice().sort(function (a, b) { return b.expenses - a.expenses; });
  var keywords = (budget.keywords || []).slice().sort(function (a, b) { return b.expenses - a.expenses; });
  if (categories.length) {
    lines.push("By category: " + categories.slice(0, 4).map(function (item) {
      return item.name + " (" + item.currency + "): " + insightMoney(item.expenses, item.currency) +
        " spent, " + insightMoney(item.savings, item.currency) + " savings";
    }).join("; "));
  }
  if (keywords.length) {
    lines.push("Description keywords: " + keywords.slice(0, 4).map(function (item) {
      return item.name + " (" + item.currency + "): " + insightMoney(item.expenses, item.currency) +
        " spent, " + insightMoney(item.savings, item.currency) + " savings";
    }).join("; "));
  }
  document.getElementById("budget-result").textContent = lines.length ? lines.join(" · ") : "No data yet";
}

function renderNotesInsights(notes) {
  if (!notes.total) {
    document.getElementById("notes-result").textContent = "Notes: No data yet";
    return;
  }
  var weeks = (notes.weekly || []).slice(-4).map(function (week) {
    return week.week + ": " + week.count;
  });
  document.getElementById("notes-result").textContent = "Notes: " + notes.total +
    " total; " + notes.thisWeek + " this week" + (weeks.length ? " · Weekly: " + weeks.join(", ") : "");
}

function renderHealthInsights(health) {
  var current = health.last7Days;
  var previous = health.previous7Days;
  if (!health.values.length) {
    document.getElementById("health-result").textContent = "No data yet";
    return;
  }
  var currentText = current.count
    ? "Last 7 days: sleep " + insightNumber(current.averageSleep) + "h, mood " +
      insightNumber(current.averageMood) + "/5 (" + current.count + " check-ins)"
    : "Last 7 days: No data yet";
  var previousText = previous.count
    ? "Previous 7: sleep " + insightNumber(previous.averageSleep) + "h, mood " +
      insightNumber(previous.averageMood) + "/5 (" + previous.count + " check-ins)"
    : "Previous 7: No data yet";
  var history = health.values.slice(-5).map(function (item) {
    return item.date + ": " + item.sleepHours + "h sleep, mood " + item.mood + "/5";
  });
  document.getElementById("health-result").textContent =
    currentText + " · " + previousText + " · Recent: " + history.join("; ");
}

function renderMealInsights(meals) {
  if (!meals.total) {
    document.getElementById("meals-result").textContent = "Meals: No data yet";
    return;
  }
  var days = (meals.perDay || []).slice(-5).map(function (item) {
    return item.date + ": " + item.count;
  });
  var weeks = (meals.perWeek || []).slice(-4).map(function (item) {
    return item.week + ": " + item.count;
  });
  document.getElementById("meals-result").textContent = "Meal-tagged eco entries: " + meals.total +
    " total; " + meals.thisWeek + " in the last 7 days" +
    (days.length ? " · Per day: " + days.join(", ") : "") +
    (weeks.length ? " · Per week: " + weeks.join(", ") : "") +
    " · Meal type: " + meals.mealTypeStatus;
}

function renderEcoInsights(eco) {
  if (!eco.values.length) {
    document.getElementById("eco-history-result").textContent = "Footprint history: No data yet";
    return;
  }
  var current = eco.thisWeek;
  var previous = eco.lastWeek;
  var history = eco.values.slice(-5).map(function (item) {
    return item.date + ": " + item.count + " (avg tag " + insightNumber(item.averageTag) + ")";
  });
  document.getElementById("eco-history-result").textContent =
    "This week: " + current.count + " entries, avg tag " + insightNumber(current.averageTag) +
    " · Last week: " + previous.count + " entries, avg tag " + insightNumber(previous.averageTag) +
    " · Recent: " + history.join("; ");
}

function renderTaskInsights(tasks) {
  if (!tasks.total) {
    document.getElementById("tasks-result").textContent = "Tasks: No data yet";
    return;
  }
  document.getElementById("tasks-result").textContent =
    "Tasks: " + tasks.completed + " completed · " + tasks.pending + " pending (" +
    tasks.overdue + " overdue) · Completion " + insightNumber(tasks.completionPercent) + "%";
}

function renderInsightAssessment(assessment) {
  var summary = document.getElementById("insights-summary-sentences");
  summary.replaceChildren();
  (assessment.summary || []).forEach(function (sentence) {
    var paragraph = document.createElement("p");
    paragraph.textContent = sentence;
    summary.appendChild(paragraph);
  });

  function renderList(id, values, emptyText, getText) {
    var list = document.getElementById(id);
    list.replaceChildren();
    if (!values.length) {
    var empty = document.createElement("li");
    empty.textContent = emptyText;
    list.appendChild(empty);
    return;
    }
    values.forEach(function (value) {
    var item = document.createElement("li");
    item.textContent = getText(value);
    list.appendChild(item);
    });
  }

  renderList("insights-strengths", assessment.strengths || [], "No strengths can be assessed yet.",
    function (strength) { return strength; });
  renderList("insights-improvements", assessment.areasToImprove || [], "No immediate improvement flags.",
    function (area) { return area.module + ": " + area.suggestion; });

  var statuses = document.getElementById("insights-module-statuses");
  statuses.replaceChildren();
  (assessment.modules || []).forEach(function (module) {
    var item = document.createElement("li");
    item.className = "insight-module-status";
    var name = document.createElement("strong");
    name.textContent = module.name;
    var badge = document.createElement("span");
    badge.className = "status-badge " +
    (module.status === "Good" ? "status-good" :
      module.status === "Needs attention" ? "status-needs-attention" : "status-no-data");
    badge.textContent = module.status;
    item.append(name, badge);
    statuses.appendChild(item);
  });
}

async function loadInsights() {
  if (!insightsView) return;
  var request = ++insightsRequest;
  try {
    var response = await fetch("/api/insights", { cache: "no-store" });
    var result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load insights.");
    if (request !== insightsRequest) return;
    renderInsightCharts(result);
    renderInsightAssessment(result.summaryAndAreasToImprove);
    document.getElementById("pace-result").textContent = result.pace;
    document.getElementById("eco-result").textContent = result.eco;
    document.getElementById("correlation-result").textContent = result.correlation;
    renderBudgetInsights(result.budget);
    renderNotesInsights(result.notes);
    renderHealthInsights(result.health);
    renderMealInsights(result.meals);
    renderEcoInsights(result.ecologicalFootprint);
    renderTaskInsights(result.tasks);
    var suggestionFeedback = result.suggestionFeedback || { accepted: 0, dismissed: 0 };
    document.getElementById("suggestion-feedback-summary").textContent =
      "Accepted: " + suggestionFeedback.accepted + " · Dismissed: " + suggestionFeedback.dismissed;
    document.getElementById("focus-result").textContent =
      "Total: " + result.focus.totalMinutes + " focus minutes across " + result.focus.totalSessions +
      " sessions. This week: " + result.focus.thisWeekSessions + " sessions (" +
      result.focus.thisWeekMinutes + " minutes).";
    document.getElementById("goals-result").textContent =
      result.goals.goals.length ? "Goals: " + result.goals.goals.length : "Goals: " + result.goals.status;
    document.getElementById("habits-result").textContent = result.habits.habits.length
      ? "Habits: " + result.habits.habits.map(function (habit) {
        return habit.name + " · " + habit.status;
      }).join("; ")
      : "Habits: " + result.habits.status;
    document.getElementById("balance-chart").hidden = !result.balanceHasData;
    document.getElementById("balance-result").textContent =
      result.balanceHasData ? "" : "No data yet";
    if (result.balanceHasData) drawBalanceChart(result.balance);
  } catch (error) {
    if (request !== insightsRequest) return;
    destroyInsightCharts();
    ["pace-result", "eco-result", "correlation-result", "budget-result", "notes-result",
      "health-result", "meals-result", "eco-history-result", "tasks-result",
      "goals-result", "habits-result", "balance-result", "budget-chart-empty",
      "budget-purpose-empty", "health-chart-empty", "meals-chart-empty", "tasks-chart-empty",
      "eco-chart-empty", "goals-chart-empty", "habits-chart-empty", "notes-chart-empty",
      "focus-result", "focus-chart-empty", "suggestion-feedback-chart-empty",
      "suggestion-feedback-summary"].forEach(function (id) {
      document.getElementById(id).textContent = "Could not load insights: " + error.message;
    });
    document.getElementById("insights-summary-sentences").textContent = "Could not load summary: " + error.message;
    ["insights-strengths", "insights-improvements", "insights-module-statuses"].forEach(function (id) {
      document.getElementById(id).replaceChildren();
    });
    document.querySelectorAll("#insights canvas:not(#balance-chart)").forEach(function (canvas) {
      canvas.hidden = true;
    });
  }
}

function drawBalanceChart(scores) {
  var canvas = document.getElementById("balance-chart");
  if (!canvas) return;
  var context = canvas.getContext("2d");
  if (!context) return;
  var labels = ["Health", "Career", "Finance", "Relationships", "Growth", "Fun", "Environment", "Rest"];
  var centerX = canvas.width / 2;
  var centerY = canvas.height / 2;
  var radius = 105;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.font = "12px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.strokeStyle = "#b9c9bd";
  context.fillStyle = getComputedStyle(document.body).color;
  for (var level = 1; level <= 5; level++) {
    context.beginPath();
    for (var point = 0; point < labels.length; point++) {
      var ringAngle = (Math.PI * 2 * point / labels.length) - Math.PI / 2;
      var ringRadius = radius * level / 5;
      var ringX = centerX + Math.cos(ringAngle) * ringRadius;
      var ringY = centerY + Math.sin(ringAngle) * ringRadius;
      if (point === 0) context.moveTo(ringX, ringY);
      else context.lineTo(ringX, ringY);
    }
    context.closePath();
    context.stroke();
  }
  for (var index = 0; index < labels.length; index++) {
    var angle = (Math.PI * 2 * index / labels.length) - Math.PI / 2;
    var labelX = centerX + Math.cos(angle) * (radius + 28);
    var labelY = centerY + Math.sin(angle) * (radius + 22);
    context.fillText(labels[index], labelX, labelY);
    context.beginPath();
    context.moveTo(centerX, centerY);
    context.lineTo(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius);
    context.stroke();
  }
  context.beginPath();
  for (var scoreIndex = 0; scoreIndex < labels.length; scoreIndex++) {
    var scoreAngle = (Math.PI * 2 * scoreIndex / labels.length) - Math.PI / 2;
    var score = Math.max(0, Math.min(10, scores[labels[scoreIndex]] || 0));
    var x = centerX + Math.cos(scoreAngle) * radius * score / 10;
    var y = centerY + Math.sin(scoreAngle) * radius * score / 10;
    if (scoreIndex === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
  context.fillStyle = "rgba(56,116,92,.2)";
  context.fill();
  context.strokeStyle = "#38745c";
  context.lineWidth = 2;
  context.stroke();
}

if (insightsView) {
  document.querySelectorAll("#insights input[type=date]").forEach(function (input) {
    input.value = localDate();
  });
  saveInsightForm(document.getElementById("daily-insight-form"), "/api/insights/daily", "daily-insight-status");
  saveInsightForm(document.getElementById("eco-insight-form"), "/api/insights/eco", "eco-insight-status");
  saveInsightForm(document.getElementById("balance-insight-form"), "/api/insights/balance", "balance-insight-status");
  document.getElementById("eco-insight-form").elements.date.value = localDate();
  document.getElementById("insights-period").addEventListener("change", loadInsights);
  loadInsights();
}

var recordsView = document.getElementById("records");
var showingDeleted = false;
async function loadRecords() {
  if (!recordsView) return;
  var status = document.getElementById("records-status");
  var list = document.getElementById("records-list");
  try {
    var response = await fetch("/api/records?deleted=" + showingDeleted);
    var result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load records.");
    list.replaceChildren();
    var moduleFilter = document.getElementById("records-module-filter").value;
    var records = result.records.slice().sort(function (left, right) {
      return String(right.date || right.createdAt || "").localeCompare(String(left.date || left.createdAt || ""));
    }).filter(function (record) {
      return moduleFilter === "all" || recordModule(record) === moduleFilter;
    });
    status.textContent = "";
    if (!records.length) {
      list.textContent = showingDeleted ? "No deleted records." :
        moduleFilter === "all" ? "No saved records yet." : "No records for this module.";
      return;
    }
    records.forEach(function (record) {
      var actions = [];
      if (showingDeleted) {
        actions.push(recordButton("Restore", "restore", record));
        actions.push(recordButton("Erase", "erase", record));
      } else {
        if (record.kind === "capture" && record.type === "Task" && !record.completed) {
          actions.push(recordButton("Mark done", "complete", record));
        }
        if (["capture", "budget", "daily", "eco", "balance"].indexOf(record.kind) !== -1) {
          actions.push(recordButton("Edit", "edit", record));
        }
        actions.push(recordButton("Delete", "delete", record));
      }
      list.appendChild(createRecordCard(record, actions));
    });
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message;
  }
}

function recordButton(label, action, record) {
  var button = document.createElement("button");
  button.type = "button";
  button.className = "button secondary";
  button.textContent = label;
  button.addEventListener("click", async function () {
    if (action === "edit") {
      editRecord(record);
      return;
    }
    if (action === "erase" && !window.confirm("Erase this record permanently?")) return;
    try {
      var response;
      if (action === "complete") {
        response = await fetch("/api/captures/complete", {
          method: "POST", body: new URLSearchParams({ id: record.id })
        });
      } else if (record.kind === "budget") {
        if (action !== "delete") throw new Error("Budget records cannot be restored or erased here.");
        response = await fetch("/api/budget/delete", {
          method: "POST", body: new URLSearchParams({ id: record.id })
        });
      } else {
        response = await fetch("/api/records/state", {
          method: "POST",
          body: new URLSearchParams({ kind: record.kind, id: record.id, action: action })
        });
      }
      var result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update this record.");
      await loadRecords();
      await loadTodayOverview();
      await loadInsights();
    } catch (error) {
      document.getElementById("records-status").textContent = error.message;
    }
  });
  return button;
}

function editRecord(record) {
  var form = document.getElementById("record-editor");
  form.replaceChildren();
  form.classList.remove("hidden");
  var heading = document.createElement("h2");
  heading.textContent = "Edit " + record.type;
  form.appendChild(heading);
  addEditorInput(form, "kind", record.kind, "hidden");
  addEditorInput(form, "id", record.id, "hidden");
  if (record.kind === "capture") {
    addEditorInput(form, "Title", record.title, "text");
    if (record.type === "Goal") {
      var progressLabel = document.createElement("label");
      progressLabel.appendChild(document.createTextNode("Progress (%)"));
      var progressInput = document.createElement("input");
      progressInput.name = "goalProgress";
      progressInput.type = "number";
      progressInput.min = "0";
      progressInput.max = "100";
      progressInput.required = true;
      var match = record.details.match(/(?:^|;)\s*progress\s*=\s*([0-9.]+)/i);
      progressInput.value = match ? match[1] : "0";
      progressLabel.appendChild(progressInput);
      form.appendChild(progressLabel);
    } else {
      addEditorTextarea(form, "Details", record.details);
    }
  } else if (record.kind === "budget") {
    addEditorInput(form, "Date", record.date, "date");
    addEditorSelect(form, "Type", "type", record.type, ["Expense", "Income"]);
    addEditorInput(form, "Category", record.category, "text");
    addEditorInput(form, "Amount", record.amount, "number", "0.000000000000000001");
    addEditorSelect(form, "Currency", "currency", record.currency || "AED",
      ["AED", "USD", "EUR", "GBP", "INR", "SAR", "QAR", "KWD", "JPY", "AUD", "CAD"]);
    addEditorInput(form, "Description", record.description, "text");
  } else {
    addEditorInput(form, "Date", record.date, "date");
    if (record.kind === "daily") {
      addEditorInput(form, "Sleep hours", record.sleep, "number", "0.1", "24");
      addEditorSelect(form, "Mood", "mood", record.mood, ["1", "2", "3", "4", "5"]);
      addEditorInput(form, "Rest day", record.restDay, "checkbox");
    } else if (record.kind === "eco") {
      addEditorSelect(form, "Type", "itemType", record.itemType, ["Meal", "Purchase"]);
      addEditorInput(form, "Item", record.label, "text");
      addEditorSelect(form, "Eco tag", "tag", record.tag, ["1", "2", "3"]);
    } else {
      ["Health", "Career", "Finance", "Relationships", "Growth", "Fun", "Environment", "Rest"]
        .forEach(function (area) { addEditorInput(form, area, record[area] || 0, "number", "0", "1000"); });
    }
  }
  var save = document.createElement("button");
  save.className = "button";
  save.textContent = "Save changes";
  form.appendChild(save);
  var cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "button secondary";
  cancel.textContent = "Cancel";
  cancel.addEventListener("click", function () { form.classList.add("hidden"); });
  form.appendChild(cancel);
  form.onsubmit = async function (event) {
    event.preventDefault();
    var values = new FormData(form);
    if (record.kind === "capture") {
      values.set("title", form.elements.title.value.trim());
      values.set("details", record.type === "Goal"
        ? "progress=" + form.elements.goalProgress.value + "; updated=" + localDate()
        : form.elements.details.value.trim());
    }
    if (record.kind === "daily") values.set("restDay", form.elements.restDay.checked ? "true" : "false");
    try {
      var path = record.kind === "budget" ? "/api/budget/update" : "/api/records/update";
      var response = await fetch(path, { method: "POST", body: new URLSearchParams(values) });
      var result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save changes.");
      form.classList.add("hidden");
      await loadRecords();
      await loadTodayOverview();
      await loadInsights();
    } catch (error) {
      document.getElementById("records-status").textContent = error.message;
    }
  };
}

function addEditorInput(form, labelText, value, type, min, max) {
  var input = document.createElement("input");
  input.name = labelText.toLowerCase().replace(/ /g, "");
  if (labelText === "Title") input.name = "title";
  if (labelText === "Details") input.name = "details";
  if (labelText === "Date") input.name = "date";
  if (labelText === "Sleep hours") input.name = "sleep";
  if (labelText === "Rest day") input.name = "restDay";
  if (labelText === "Item") input.name = "label";
  if (labelText === "Amount") input.name = "amount";
  if (labelText === "Currency") input.name = "currency";
  if (labelText === "Category") input.name = "category";
  if (labelText === "Description") input.name = "description";
  if (["Health", "Career", "Finance", "Relationships", "Growth", "Fun", "Environment", "Rest"]
    .indexOf(labelText) !== -1) input.name = labelText;
  input.type = type;
  if (type === "checkbox") input.checked = value;
  else input.value = value;
  if (min) input.min = min;
  if (max) input.max = max;
  if (labelText === "Sleep hours") input.step = "0.1";
  if (type === "hidden") {
    form.appendChild(input);
    return;
  }
  var label = document.createElement("label");
  label.appendChild(document.createTextNode(labelText));
  label.appendChild(input);
  form.appendChild(label);
}

function addEditorTextarea(form, labelText, value) {
  var label = document.createElement("label");
  label.appendChild(document.createTextNode(labelText));
  var textarea = document.createElement("textarea");
  textarea.name = "details";
  textarea.value = value || "";
  label.appendChild(textarea);
  form.appendChild(label);
}

function addEditorSelect(form, labelText, name, value, options) {
  var label = document.createElement("label");
  label.appendChild(document.createTextNode(labelText));
  var select = document.createElement("select");
  select.name = name;
  options.forEach(function (optionValue) {
    var option = document.createElement("option");
    option.value = optionValue;
    option.textContent = optionValue;
    select.appendChild(option);
  });
  select.value = String(value);
  label.appendChild(select);
  form.appendChild(label);
}

if (recordsView) {
  document.querySelectorAll(".record-filter").forEach(function (button) {
    button.addEventListener("click", function () {
      showingDeleted = button.dataset.deleted === "true";
      document.querySelectorAll(".record-filter").forEach(function (item) { item.classList.remove("active"); });
      button.classList.add("active");
      document.getElementById("record-editor").classList.add("hidden");
      loadRecords();
    });
  });
  document.getElementById("records-module-filter").addEventListener("change", loadRecords);
  loadRecords();
}

var budgetForm = document.getElementById("budget-form");
function money(value, currency) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency }).format(value);
  } catch (error) {
    return Number(value).toFixed(2) + " " + currency;
  }
}

if (budgetForm) {
  budgetForm.elements.date.value = localDate();
  budgetForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    try {
      var response = await fetch("/api/budget", { method: "POST", body: formValues(budgetForm) });
      var result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save budget entry.");
      budgetForm.reset();
      budgetForm.elements.date.value = localDate();
      document.getElementById("budget-status").textContent = "Saved. View it in Records.";
      await refreshModuleData();
    } catch (error) {
      document.getElementById("budget-status").textContent = error.message;
    }
  });
}

document.querySelectorAll(".logout-button").forEach(function (button) {
  button.addEventListener("click", async function (event) {
    event.preventDefault();
    try {
      await fetch("/api/logout", { method: "POST" });
      location.href = "login.html";
    } catch (error) {
      alert("Could not sign out. Please try again.");
    }
  });
});

var passwordForm = document.getElementById("password-form");
if (passwordForm) passwordForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  var status = document.getElementById("password-status");
  status.textContent = "Updating password…";
  try {
    var response = await fetch("/api/password", { method: "POST", body: formValues(passwordForm) });
    var result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not update password.");
    passwordForm.reset();
    status.textContent = "Password updated.";
  } catch (error) {
    status.textContent = error.message;
  }
});

var manualTaskForm = document.getElementById("manual-task-form");

if (manualTaskForm) manualTaskForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  var status = document.getElementById("manual-task-status");
  var title = manualTaskForm.elements.title.value.trim();
  var priority = (manualTaskForm.elements.priority.value || "Medium").toLowerCase();
  var due = manualTaskForm.elements.due.value;
  var dueTime = manualTaskForm.elements.dueTime.value;
  var duration = manualTaskForm.elements.duration.value;
  var text = "Remind me to " + title;
  if (due) text += " " + due;
  if (dueTime) text += " at " + dueTime;
  text += ", " + priority + " priority";
  try {
    var parse = await fetch("/api/capture/parse", {
      method: "POST", headers: { "Content-Type": "text/plain" }, body: text
    });
    var parsed = await parse.json();
    if (!parse.ok) throw new Error(parsed.error || "Could not add this task.");
    var confirm = await fetch("/api/capture/confirm", {
      method: "POST",
      body: new URLSearchParams({
        text: text,
        module: "Task",
        title: parsed.title,
        details: parsed.details + (dueTime ? "; duration=" + duration : ""),
        amount: "",
        currency: "AED",
        date: due || localDate()
      })
    });
    var saved = await confirm.json();
    if (!confirm.ok) throw new Error(saved.error || "Could not save this task.");
    manualTaskForm.reset();
    status.textContent = "Saved. View it in Records.";
    await refreshModuleData();
  } catch (error) {
    status.textContent = error.message;
  }
});

var exportCsv = document.getElementById("export-csv");
if (exportCsv) exportCsv.addEventListener("click", async function () {
  await downloadResponse("/api/export/csv", "lumen-captures.csv");
});

var backupDb = document.getElementById("backup-db");
if (backupDb) backupDb.addEventListener("click", async function () {
  await downloadResponse("/api/backup", "lumen-backup.db");
});

async function downloadResponse(path, filename) {
  var response = await fetch(path);
  if (!response.ok) throw new Error("Could not download " + filename + ".");
  var blob = await response.blob();
  var url = URL.createObjectURL(blob);
  var link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
