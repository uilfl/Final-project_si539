// Define basic constant and data structures.
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const DAY_START = 8 * 60;
const DAY_END = 18 * 60;
const MINUTES_PER_PIXEL = 1;

const COURSES = {
  "si-539": {
    code: "SI 539",
    title: "Web Design",
    credits: 3,
    sections: [
      { id: "001", days: ["Tuesday"], start: 9 * 60, end: 10 * 60 + 30 },
      { id: "002", days: ["Thursday"], start: 16 * 60, end: 17 * 60 + 30 },
    ],
  },
  "si-506": {
    code: "SI 506",
    title: "Data Manipulation",
    credits: 3,
    sections: [
      {
        id: "001",
        days: ["Monday", "Wednesday"],
        start: 11 * 60,
        end: 12 * 60 + 30,
      },
      {
        id: "002",
        days: ["Tuesday", "Thursday"],
        start: 11 * 60,
        end: 12 * 60 + 30,
      },
    ],
  },
  "si-618": {
    code: "SI 618",
    title: "Information Visualization",
    credits: 3,
    sections: [
      { id: "001", days: ["Thursday"], start: 14 * 60, end: 15 * 60 + 30 },
      { id: "002", days: ["Monday"], start: 14 * 60, end: 15 * 60 + 30 },
      { id: "003", days: ["Tuesday"], start: 9 * 60 + 30, end: 11 * 60 },
    ],
  },
};

const defaultPlans = {
  "plan-a": { "si-539": "001", "si-506": "001" },
  "plan-b": { "si-539": "002", "si-506": "002", "si-618": "002" },
};

const STORAGE_KEY = "course-planner-plans-v1";
const plans = defaultPlans;
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  for (const id of Object.keys(plans)) {
    const plan = saved?.[id];
    if (
      plan &&
      typeof plan === "object" &&
      !Array.isArray(plan) &&
      Object.entries(plan).every(([courseId, sectionId]) =>
        COURSES[courseId]?.sections.some((section) => section.id === sectionId),
      )
    ) {
      plans[id] = plan;
    }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
} catch {
  /* Keep the available plans when storage is unavailable. */
}
function planName(id) {
  return { "plan-a": "Plan A", "plan-b": "Plan B" }[id];
}
function savePlans() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
    return true;
  } catch {
    return false;
  }
}
function populatePlans(select, selected) {
  select.replaceChildren(
    ...Object.keys(plans).map((id) => {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = planName(id);
      return option;
    }),
  );
  select.value = selected;
}

const activePlanSelect = document.querySelector("#active-plan");
const requestedPlan = new URLSearchParams(window.location.search).get("plan");
if (activePlanSelect)
  populatePlans(
    activePlanSelect,
    Object.hasOwn(plans, requestedPlan) ? requestedPlan : "plan-a",
  );
const plannerStatus = document.querySelector("#planner-status");
const courseSearch = document.querySelector("#course-search");
const courseList = document.querySelector(".course-list");
const selectedCourseList = document.querySelector("#selected-course-list");
const scheduleGrid = document.querySelector("#schedule-grid");
const scheduleSummary = document.querySelector("#schedule-summary");
const conflictAlert = document.querySelector("#conflict-alert");
const conflictMessage = document.querySelector("#conflict-message");
const addCourseButton = document.querySelector("#add-course-button");

// functions with rendering on conflicts and schedules.
function formatTime(minutes) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}

function formatTimeRange(start, end) {
  return `${formatTime(start)}–${formatTime(end)}`;
}

function getSection(courseId, sectionId) {
  return COURSES[courseId].sections.find((section) => section.id === sectionId);
}

function getMeetings(planId = activePlanSelect.value) {
  return Object.entries(plans[planId]).flatMap(([courseId, sectionId]) => {
    const course = COURSES[courseId];
    const section = getSection(courseId, sectionId);
    return section.days.map((day) => ({
      courseId,
      code: course.code,
      sectionId,
      day,
      start: section.start,
      end: section.end,
    }));
  });
}
// check up conflicts between courses. using the conflict array and match them between the courses the days.
function findConflicts(meetings) {
  const conflicts = [];
  const conflictingMeetings = new Set();

  for (let first = 0; first < meetings.length; first += 1) {
    for (let second = first + 1; second < meetings.length; second += 1) {
      const a = meetings[first];
      const b = meetings[second];
      if (a.courseId === b.courseId || a.day !== b.day) continue;
      if (a.start < b.end && b.start < a.end) {
        conflicts.push(
          `${a.code} and ${b.code} overlap ${a.day}, ${formatTimeRange(Math.max(a.start, b.start), Math.min(a.end, b.end))}`,
        );
        conflictingMeetings.add(`${a.courseId}-${a.day}`);
        conflictingMeetings.add(`${b.courseId}-${b.day}`);
      }
    }
  }

  return { conflicts, conflictingMeetings };
}

function renderSelectedCourses() {
  const selected = plans[activePlanSelect.value];
  const courseIds = Object.keys(selected);
  selectedCourseList.replaceChildren();

  for (const [courseId, sectionId] of Object.entries(selected)) {
    const course = COURSES[courseId];
    const section = getSection(courseId, sectionId);
    const item = document.createElement("li");
    const details = document.createElement("div");
    const code = document.createElement("strong");
    const title = document.createElement("span");
    const sectionLabel = document.createElement("label");
    const sectionSelect = document.createElement("select");
    const removeButton = document.createElement("button");

    code.textContent = course.code;
    title.textContent = `${course.title} · ${course.credits} credits`;
    details.append(code, title);
    sectionLabel.textContent = "Section";
    sectionSelect.dataset.course = courseId;
    sectionSelect.setAttribute("aria-label", `Section for ${course.code}`);

    for (const optionSection of course.sections) {
      const option = document.createElement("option");
      option.value = optionSection.id;
      option.textContent = `Section ${optionSection.id} · ${optionSection.days.join("/")}, ${formatTimeRange(optionSection.start, optionSection.end)}`;
      option.selected = optionSection.id === sectionId;
      sectionSelect.append(option);
    }

    sectionLabel.append(sectionSelect);
    removeButton.type = "button";
    removeButton.className = "button button-secondary";
    removeButton.dataset.removeCourse = courseId;
    removeButton.textContent = "Remove";
    removeButton.setAttribute("aria-label", `Remove ${course.code}`);
    item.append(details, sectionLabel, removeButton);
    selectedCourseList.append(item);
  }

  const courseCount = courseIds.length;
  const credits = courseIds.reduce(
    (total, courseId) => total + COURSES[courseId].credits,
    0,
  );
  scheduleSummary.textContent = `${courseCount} ${courseCount === 1 ? "course" : "courses"} · ${credits} credits`;

  for (const button of courseList.querySelectorAll("[data-course]")) {
    const alreadyAdded = Object.hasOwn(selected, button.dataset.course);
    button.disabled = alreadyAdded;
    button.textContent = alreadyAdded ? "Added" : "Add";
    button.setAttribute(
      "aria-label",
      `${alreadyAdded ? "Added" : "Add"} ${COURSES[button.dataset.course].code}`,
    );
  }
  addCourseButton.disabled = courseCount === Object.keys(COURSES).length;
}

function renderSchedule(
  planId = activePlanSelect.value,
  target = scheduleGrid,
) {
  const meetings = getMeetings(planId);
  const { conflicts, conflictingMeetings } = findConflicts(meetings);
  if (target === scheduleGrid) {
    conflictAlert.hidden = conflicts.length === 0;
    conflictMessage.textContent = conflicts.join("; ");
  }
  target.replaceChildren();

  const timeAxis = document.createElement("div");
  const timeHeader = document.createElement("div");
  const timeTrack = document.createElement("div");
  timeAxis.className = "schedule-time-axis";
  timeAxis.setAttribute("aria-hidden", "true");
  timeHeader.className = "schedule-day-header";
  timeHeader.textContent = "Time";
  timeTrack.className = "schedule-time-track";

  for (let time = DAY_START; time <= DAY_END; time += 120) {
    const label = document.createElement("span");
    label.className = "schedule-time-label";
    label.style.top = `${(time - DAY_START) * MINUTES_PER_PIXEL}px`;
    label.textContent = formatTime(time);
    timeTrack.append(label);
  }
  timeAxis.append(timeHeader, timeTrack);
  target.append(timeAxis);

  for (const day of DAYS) {
    const column = document.createElement("div");
    const header = document.createElement("div");
    const track = document.createElement("div");
    column.className = "schedule-day-column";
    column.setAttribute("role", "group");
    column.setAttribute("aria-label", day);
    header.setAttribute("aria-hidden", "true");
    header.className = "schedule-day-header";
    header.textContent = day;
    track.className = "schedule-day-track";
    column.append(header, track);

    const dayMeetings = meetings
      .filter((meeting) => meeting.day === day)
      .sort((a, b) => a.start - b.start);
    const overlapGroups = [];
    let currentGroup = [];
    let currentGroupEnd = -1;

    for (const meeting of dayMeetings) {
      if (currentGroup.length && meeting.start >= currentGroupEnd) {
        overlapGroups.push(currentGroup);
        currentGroup = [];
        currentGroupEnd = -1;
      }
      currentGroup.push(meeting);
      currentGroupEnd = Math.max(currentGroupEnd, meeting.end);
    }
    if (currentGroup.length) overlapGroups.push(currentGroup);

    for (const group of overlapGroups) {
      const laneEnds = [];
      const positioned = group.map((meeting) => {
        let lane = laneEnds.findIndex((end) => end <= meeting.start);
        if (lane === -1) lane = laneEnds.length;
        laneEnds[lane] = meeting.end;
        return { meeting, lane };
      });
      const laneCount = laneEnds.length;

      for (const { meeting, lane } of positioned) {
        const block = document.createElement("div");
        const colorIndex = Object.keys(COURSES).indexOf(meeting.courseId);
        block.className = `schedule-course course-color-${colorIndex}`;
        if (conflictingMeetings.has(`${meeting.courseId}-${meeting.day}`)) {
          block.classList.add("conflicting");
        }
        block.style.top = `${(meeting.start - DAY_START) * MINUTES_PER_PIXEL}px`;
        block.style.height = `${(meeting.end - meeting.start) * MINUTES_PER_PIXEL}px`;
        block.style.left = `${(lane / laneCount) * 100}%`;
        block.style.width = `${100 / laneCount}%`;

        const code = document.createElement("strong");
        const time = document.createElement("span");
        const section = document.createElement("span");
        code.textContent = meeting.code;
        time.textContent = formatTimeRange(meeting.start, meeting.end);
        section.textContent = `Section ${meeting.sectionId}`;
        if (conflictingMeetings.has(`${meeting.courseId}-${meeting.day}`))
          section.textContent += " · Time conflict";
        block.dataset.course = meeting.courseId;
        block.append(code, time, section);
        track.append(block);
      }
    }

    target.append(column);
  }
}

function render() {
  renderSelectedCourses();
  renderSchedule();
  savePlans();
}

function addCourse(courseId) {
  const selected = plans[activePlanSelect.value];
  if (!COURSES[courseId] || Object.hasOwn(selected, courseId)) return;
  selected[courseId] = COURSES[courseId].sections[0].id;
  render();
  selectedCourseList.querySelector(`select[data-course="${courseId}"]`).focus();
  plannerStatus.textContent = `${COURSES[courseId].code} added. ${scheduleSummary.textContent}.`;
}

if (activePlanSelect) {
  courseList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-course]");
    if (button) addCourse(button.dataset.course);
  });

  addCourseButton.addEventListener("click", () => {
    const selected = plans[activePlanSelect.value];
    const nextCourseId = Object.keys(COURSES).find(
      (courseId) => !Object.hasOwn(selected, courseId),
    );
    if (nextCourseId) addCourse(nextCourseId);
  });

  selectedCourseList.addEventListener("change", (event) => {
    const select = event.target.closest("select[data-course]");
    if (!select) return;
    plans[activePlanSelect.value][select.dataset.course] = select.value;
    render();
    selectedCourseList
      .querySelector(`select[data-course="${select.dataset.course}"]`)
      .focus();
    plannerStatus.textContent = `${COURSES[select.dataset.course].code} section updated.`;
  });

  selectedCourseList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-course]");
    if (!button) return;
    const courseId = button.dataset.removeCourse;
    delete plans[activePlanSelect.value][courseId];
    render();
    courseList.querySelector(`[data-course="${courseId}"]`).focus();
    plannerStatus.textContent = `${COURSES[courseId].code} removed. ${scheduleSummary.textContent}.`;
  });

  courseSearch.addEventListener("input", () => {
    const query = courseSearch.value.trim().toLocaleLowerCase();
    for (const item of courseList.querySelectorAll(".course-option")) {
      item.hidden = !item.textContent.toLocaleLowerCase().includes(query);
    }
    const count = courseList.querySelectorAll(
      ".course-option:not([hidden])",
    ).length;
    document.querySelector("#search-status").textContent =
      `${count} ${count === 1 ? "course" : "courses"} found.`;
  });

  activePlanSelect.addEventListener("change", () => {
    render();
    plannerStatus.textContent = `${activePlanSelect.selectedOptions[0].textContent} selected. ${scheduleSummary.textContent}.`;
  });

  render();
}

// Describe differences consistently in the course list, calendar, and agenda.
function getScheduleChange(planId, otherPlanId, courseId) {
  const sectionId = plans[planId][courseId];
  const otherSectionId = plans[otherPlanId][courseId];

  if (sectionId === otherSectionId) return "";
  if (otherSectionId) return "Changed section";
  return "Only in this plan";
}

function createPlanHeading(planId, side) {
  const heading = document.createElement("div");
  heading.className = "plan-card-heading";

  const title = document.createElement("h2");
  title.id = `${side}-title`;
  title.textContent = planName(planId);

  const editLink = document.createElement("a");
  editLink.className = "icon-button";
  editLink.href = `index.html?plan=${planId}#planner`;
  editLink.textContent = "Edit";
  editLink.setAttribute("aria-label", `Edit ${planName(planId)}`);

  heading.append(title, editLink);
  return heading;
}

function createPlanSummary(planId) {
  const courseIds = Object.keys(plans[planId]);
  const credits = courseIds.reduce((total, courseId) => {
    return total + COURSES[courseId].credits;
  }, 0);

  const summary = document.createElement("p");
  summary.className = "plan-meta";
  summary.textContent = `${courseIds.length} courses · ${credits} credits`;
  return summary;
}

function createPlanCourseList(planId, otherPlanId) {
  const list = document.createElement("ul");
  list.className = "plan-course-list";

  for (const [courseId, sectionId] of Object.entries(plans[planId])) {
    const section = getSection(courseId, sectionId);
    const change = getScheduleChange(planId, otherPlanId, courseId);
    const days = section.days.join(" / ");
    const time = formatTimeRange(section.start, section.end);
    const description = [
      COURSES[courseId].code,
      `Section ${sectionId}`,
      `${days} ${time}`,
      change || "Same schedule",
    ];

    const item = document.createElement("li");
    item.textContent = description.join(" · ");
    if (change) item.className = "schedule-changed";
    list.append(item);
  }

  if (list.children.length === 0) {
    const emptyMessage = document.createElement("li");
    emptyMessage.textContent = "No courses in this plan.";
    list.append(emptyMessage);
  }

  return list;
}

function createComparisonCalendar(planId, otherPlanId) {
  const calendar = document.createElement("div");
  calendar.className = "compare-calendar schedule-grid-wrapper";
  calendar.tabIndex = 0;
  calendar.setAttribute("role", "region");
  calendar.setAttribute(
    "aria-label",
    `${planName(planId)} weekly calendar; scroll horizontally for all days`,
  );

  const grid = document.createElement("div");
  grid.className = "schedule-grid";
  renderSchedule(planId, grid);

  for (const block of grid.querySelectorAll("[data-course]")) {
    const change = getScheduleChange(planId, otherPlanId, block.dataset.course);
    if (!change) continue;

    const badge = document.createElement("span");
    badge.textContent = change;
    block.classList.add("schedule-changed");
    block.append(badge);
  }

  calendar.append(grid);
  return calendar;
}

function createAgendaMeeting(
  meeting,
  planId,
  otherPlanId,
  conflictingMeetings,
) {
  const change = getScheduleChange(planId, otherPlanId, meeting.courseId);
  const item = document.createElement("li");
  const time = document.createElement("span");
  time.className = "agenda-time";
  time.textContent = formatTimeRange(meeting.start, meeting.end);
  const course = document.createElement("strong");
  course.textContent = `${meeting.code} · ${COURSES[meeting.courseId].title}`;
  const section = document.createElement("span");
  section.textContent = `Section ${meeting.sectionId}`;
  item.append(time, course, section);
  if (change) {
    item.className = "schedule-changed";
    const badge = document.createElement("span");
    badge.className = "agenda-badge";
    badge.textContent = change;
    item.append(badge);
  }
  if (conflictingMeetings.has(`${meeting.courseId}-${meeting.day}`)) {
    const conflict = document.createElement("strong");
    conflict.className = "agenda-conflict";
    conflict.textContent = "Time conflict";
    item.append(conflict);
  }
  return item;
}

function createMobileAgenda(planId, otherPlanId) {
  const agenda = document.createElement("div");
  agenda.className = "mobile-agenda";

  const meetings = getMeetings(planId);
  const { conflictingMeetings } = findConflicts(meetings);

  for (const day of DAYS) {
    const daySection = document.createElement("section");
    const heading = document.createElement("h3");
    heading.textContent = day;
    daySection.append(heading);
    daySection.className = "agenda-day";

    const dayMeetings = meetings
      .filter((meeting) => meeting.day === day)
      .sort((first, second) => first.start - second.start);

    if (dayMeetings.length === 0) {
      const emptyMessage = document.createElement("p");
      daySection.classList.add("agenda-day-empty");
      emptyMessage.textContent = "No classes";
      daySection.append(emptyMessage);
    } else {
      const list = document.createElement("ul");
      for (const meeting of dayMeetings) {
        list.append(
          createAgendaMeeting(
            meeting,
            planId,
            otherPlanId,
            conflictingMeetings,
          ),
        );
      }
      daySection.append(list);
    }

    agenda.append(daySection);
  }

  return agenda;
}

function createComparisonCard(planId, otherPlanId, side) {
  const card = document.createElement("article");
  card.className = `plan-card comparison-${side}`;
  card.setAttribute("aria-labelledby", `${side}-title`);
  card.append(
    createPlanHeading(planId, side),
    createPlanSummary(planId),
    createPlanCourseList(planId, otherPlanId),
    createComparisonCalendar(planId, otherPlanId),
    createMobileAgenda(planId, otherPlanId),
  );
  return card;
}

const comparison = document.querySelector("#plan-comparison");
if (comparison) {
  const firstPlanSelect = document.querySelector("#compare-left");
  const secondPlanSelect = document.querySelector("#compare-right");
  const mobilePlanInputs = document.querySelectorAll('input[name="mobile-plan"]');
  function mobilePlanSide() {
    return document.querySelector('input[name="mobile-plan"]:checked').value;
  }
  const comparisonStatus = document.querySelector("#compare-status");

  populatePlans(firstPlanSelect, "plan-a");
  populatePlans(secondPlanSelect, "plan-b");

  function renderComparison() {
    const firstPlanId = firstPlanSelect.value;
    const secondPlanId = secondPlanSelect.value;

    document.querySelector("#mobile-label-left").textContent = planName(firstPlanId);
    document.querySelector("#mobile-label-right").textContent = planName(secondPlanId);
    comparison.replaceChildren(
      createComparisonCard(firstPlanId, secondPlanId, "left"),
      createComparisonCard(secondPlanId, firstPlanId, "right"),
    );
    comparison.dataset.mobilePlan = mobilePlanSide();
  }

  function handleComparisonChange() {
    renderComparison();
    const firstPlanName = planName(firstPlanSelect.value);
    const secondPlanName = planName(secondPlanSelect.value);
    comparisonStatus.textContent = `Comparing ${firstPlanName} with ${secondPlanName}.`;
  }

  firstPlanSelect.addEventListener("change", handleComparisonChange);
  secondPlanSelect.addEventListener("change", handleComparisonChange);
  mobilePlanInputs.forEach((input) => input.addEventListener("change", () => {
    comparison.dataset.mobilePlan = mobilePlanSide();
    const select = mobilePlanSide() === "left" ? firstPlanSelect : secondPlanSelect;
    comparisonStatus.textContent = `Showing daily agenda for ${planName(select.value)}.`;
  }));

  renderComparison();
}
