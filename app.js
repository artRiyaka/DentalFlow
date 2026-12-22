(function () {
  "use strict";

  const STORAGE_KEY = "dentalflow-crm-demo-v3";

  const LEAD_STATUSES = ["New", "Contacted", "Follow-up", "Appointment Booked", "Won", "Lost"];
  const PIPELINE_STAGES = [
    { status: "New", label: "New Inquiry" },
    { status: "Contacted", label: "Contacted" },
    { status: "Follow-up", label: "Follow-up" },
    { status: "Appointment Booked", label: "Appointment Booked" },
    { status: "Won", label: "Won" }
  ];
  const LEAD_SOURCES = ["Google Ads", "Website", "Facebook", "Instagram", "Referral", "Yelp", "Walk-in"];
  const TREATMENTS = [
    "Teeth Whitening",
    "Dental Implants",
    "Invisalign",
    "Veneers",
    "Root Canal",
    "Emergency Visit",
    "Hygiene Cleaning",
    "Crowns",
    "Periodontal Care"
  ];
  const APPT_STATUSES = ["Scheduled", "Confirmed", "Completed", "Cancelled", "No-show"];

  const PAGE_META = {
    dashboard: { title: "Dashboard", subtitle: "Practice overview and lead performance" },
    leads: { title: "Leads", subtitle: "Manage incoming patient inquiries" },
    pipeline: { title: "Pipeline", subtitle: "Move patients through each stage of care" },
    appointments: { title: "Appointments", subtitle: "Schedule, confirm, and track visits" },
    followups: { title: "Follow-ups", subtitle: "Automated workflows and staff tasks" },
    analytics: { title: "Analytics", subtitle: "Conversion, sources, and monthly trends" },
    settings: { title: "Settings", subtitle: "Practice profile, hours, and demo controls" }
  };

  const state = {
    page: "dashboard",
    data: null,
    leadQuery: "",
    leadStatus: "all",
    leadSource: "all",
    leadSort: { key: "dateReceived", dir: "desc" },
    selectedLeadId: null,
    analyticsRange: "all",
    weekOffset: 0,
    draggedLeadId: null
  };

  const els = {};

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    cacheElements();
    state.data = loadData();
    bindGlobalEvents();
    renderApp();
  }

  function cacheElements() {
    els.sidebar = document.getElementById("sidebar");
    els.sidebarBackdrop = document.getElementById("sidebarBackdrop");
    els.pageTitle = document.getElementById("pageTitle");
    els.pageSubtitle = document.getElementById("pageSubtitle");
    els.globalSearch = document.getElementById("globalSearch");
    els.leadPanel = document.getElementById("leadPanel");
    els.leadPanelBody = document.getElementById("leadPanelBody");
    els.leadPanelTitle = document.getElementById("leadPanelTitle");
    els.panelBackdrop = document.getElementById("panelBackdrop");
    els.modalRoot = document.getElementById("modalRoot");
    els.modalTitle = document.getElementById("modalTitle");
    els.modalBody = document.getElementById("modalBody");
    els.toastStack = document.getElementById("toastStack");
    els.sidebarPracticeName = document.getElementById("sidebarPracticeName");
    els.sidebarPracticeInitials = document.getElementById("sidebarPracticeInitials");
  }

  function bindGlobalEvents() {
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.addEventListener("click", function () {
        navigate(btn.getAttribute("data-page"));
        closeSidebar();
      });
    });

    document.getElementById("sidebarToggle").addEventListener("click", openSidebar);
    document.getElementById("sidebarClose").addEventListener("click", closeSidebar);
    els.sidebarBackdrop.addEventListener("click", closeSidebar);
    document.getElementById("headerAddLeadBtn").addEventListener("click", function () {
      openLeadForm();
    });
    document.getElementById("sidebarResetBtn").addEventListener("click", confirmReset);
    document.getElementById("leadPanelClose").addEventListener("click", closeLeadPanel);
    els.panelBackdrop.addEventListener("click", closeLeadPanel);
    document.getElementById("modalClose").addEventListener("click", closeModal);
    document.getElementById("modalBackdrop").addEventListener("click", closeModal);

    els.globalSearch.addEventListener("input", function () {
      state.leadQuery = els.globalSearch.value.trim();
      if (state.page !== "leads") navigate("leads");
      else renderLeads();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeModal();
        closeLeadPanel();
        closeSidebar();
      }
    });

    window.addEventListener("resize", function () {
      if (state.page === "dashboard" || state.page === "analytics") renderCurrentPage();
    });
  }

  function navigate(page) {
    if (!PAGE_META[page]) return;
    state.page = page;
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-page") === page);
    });
    document.querySelectorAll(".page").forEach(function (section) {
      section.classList.toggle("is-active", section.getAttribute("data-page") === page);
    });
    els.pageTitle.textContent = PAGE_META[page].title;
    els.pageSubtitle.textContent = PAGE_META[page].subtitle;
    renderCurrentPage();
  }

  function renderApp() {
    updatePracticeChrome();
    navigate(state.page);
  }

  function renderCurrentPage() {
    const renderers = {
      dashboard: renderDashboard,
      leads: renderLeads,
      pipeline: renderPipeline,
      appointments: renderAppointments,
      followups: renderFollowups,
      analytics: renderAnalytics,
      settings: renderSettings
    };
    renderers[state.page]();
    if (state.selectedLeadId) renderLeadPanel();
  }

  function persistAndRefresh(message, tone) {
    saveData();
    updatePracticeChrome();
    renderCurrentPage();
    if (message) showToast(message, tone || "success");
  }

  /* ---------- Data ---------- */

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.leads) && parsed.settings) return parsed;
      }
    } catch (error) {
      console.warn("Unable to read saved demo data.", error);
    }
    const seed = createSeedData();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }

  function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
  }

  function createSeedData() {
    const team = [
      { id: "tm-1", name: "Dr. Sarah Chen, DDS", role: "Lead Dentist" },
      { id: "tm-2", name: "Dr. Marcus Hale, DMD", role: "Associate Dentist" },
      { id: "tm-3", name: "Jessica Morales", role: "Practice Manager" },
      { id: "tm-4", name: "Tyler Brooks", role: "Patient Coordinator" }
    ];

    const leads = [
      lead("ld-01", "Emily Carter", "emily.carter@email.com", "(512) 555-0142", "Google Ads", "Teeth Whitening", "New", 0, "tm-4", "Asked about weekend whitening availability."),
      lead("ld-02", "James Whitfield", "james.whitfield@email.com", "(512) 555-0198", "Website", "Dental Implants", "Contacted", 1, "tm-3", "Requested implant consultation pricing."),
      lead("ld-03", "Sophia Ramirez", "sophia.ramirez@email.com", "(737) 555-0114", "Facebook", "Invisalign", "Follow-up", 2, "tm-4", "Comparing Invisalign vs. traditional braces."),
      lead("ld-04", "Michael Brennan", "michael.brennan@email.com", "(512) 555-0176", "Referral", "Root Canal", "Appointment Booked", 3, "tm-1", "Referred by existing patient Hannah Cole."),
      lead("ld-05", "Olivia Nguyen", "olivia.nguyen@email.com", "(512) 555-0133", "Google Ads", "Veneers", "Won", 18, "tm-2", "Completed veneer consult and accepted treatment plan."),
      lead("ld-06", "Daniel Okonkwo", "daniel.okonkwo@email.com", "(737) 555-0181", "Yelp", "Emergency Visit", "Lost", 11, "tm-4", "Chose a clinic closer to downtown."),
      lead("ld-07", "Ava Thompson", "ava.thompson@email.com", "(512) 555-0160", "Instagram", "Teeth Whitening", "New", 1, "tm-4", "Submitted form after seeing a whitening reel."),
      lead("ld-08", "Noah Patel", "noah.patel@email.com", "(512) 555-0127", "Website", "Hygiene Cleaning", "Contacted", 4, "tm-3", "New patient exam and cleaning inquiry."),
      lead("ld-09", "Isabella Rossi", "isabella.rossi@email.com", "(737) 555-0155", "Referral", "Invisalign", "Follow-up", 8, "tm-2", "Waiting on insurance verification."),
      lead("ld-10", "William Hayes", "william.hayes@email.com", "(512) 555-0109", "Google Ads", "Dental Implants", "Appointment Booked", 6, "tm-1", "Booked implant consult for next week."),
      lead("ld-11", "Mia Johansson", "mia.johansson@email.com", "(512) 555-0188", "Facebook", "Veneers", "New", 2, "tm-4", "Asked whether veneers can be completed before a wedding."),
      lead("ld-12", "Ethan Morales", "ethan.morales@email.com", "(737) 555-0144", "Yelp", "Emergency Visit", "Contacted", 5, "tm-3", "Reported tooth pain after a weekend injury."),
      lead("ld-13", "Charlotte Kim", "charlotte.kim@email.com", "(512) 555-0119", "Website", "Teeth Whitening", "Follow-up", 7, "tm-4", "Requested a callback after 5 p.m."),
      lead("ld-14", "Benjamin Clark", "benjamin.clark@email.com", "(512) 555-0151", "Referral", "Crowns", "Appointment Booked", 9, "tm-2", "Needs crown replacement on upper molar."),
      lead("ld-15", "Amelia Foster", "amelia.foster@email.com", "(737) 555-0172", "Instagram", "Invisalign", "Won", 34, "tm-2", "Started Invisalign after complimentary scan."),
      lead("ld-16", "Lucas Bennett", "lucas.bennett@email.com", "(512) 555-0138", "Google Ads", "Dental Implants", "New", 0, "tm-3", "Downloaded the implant financing guide."),
      lead("ld-17", "Harper Diaz", "harper.diaz@email.com", "(512) 555-0166", "Website", "Hygiene Cleaning", "Contacted", 12, "tm-4", "Family of four interested in new-patient specials."),
      lead("ld-18", "Henry Walsh", "henry.walsh@email.com", "(737) 555-0190", "Referral", "Root Canal", "Follow-up", 10, "tm-1", "No response after initial call; due for reactivation.")
    ];

    const appointments = [
      appt("ap-01", "ld-04", "Michael Brennan", 2, "09:30", "Root Canal", "Confirmed"),
      appt("ap-02", "ld-10", "William Hayes", 3, "11:00", "Dental Implants", "Scheduled"),
      appt("ap-03", "ld-14", "Benjamin Clark", 1, "14:15", "Crowns", "Confirmed"),
      appt("ap-04", "ld-05", "Olivia Nguyen", -2, "10:00", "Veneers", "Completed"),
      appt("ap-05", "ld-15", "Amelia Foster", -4, "15:30", "Invisalign", "Completed"),
      appt("ap-06", "ld-08", "Noah Patel", 4, "08:45", "Hygiene Cleaning", "Scheduled"),
      appt("ap-07", "ld-12", "Ethan Morales", 0, "16:00", "Emergency Visit", "Confirmed"),
      appt("ap-08", "ld-09", "Isabella Rossi", 6, "13:00", "Invisalign", "Scheduled"),
      appt("ap-09", "ld-06", "Daniel Okonkwo", -1, "09:00", "Emergency Visit", "Cancelled"),
      appt("ap-10", "ld-03", "Sophia Ramirez", -3, "11:30", "Invisalign", "No-show")
    ];

    const followUps = [
      task("fu-01", "ld-03", "Sophia Ramirez", 0, "Call about Invisalign financing", "Pending", "tm-4"),
      task("fu-02", "ld-09", "Isabella Rossi", 1, "Share insurance verification update", "Pending", "tm-2"),
      task("fu-03", "ld-13", "Charlotte Kim", 0, "Evening callback for whitening consult", "Pending", "tm-4"),
      task("fu-04", "ld-18", "Henry Walsh", -1, "Reactivation call after 7 days of inactivity", "Pending", "tm-1"),
      task("fu-05", "ld-02", "James Whitfield", 2, "Send implant packet and financing options", "Pending", "tm-3"),
      task("fu-06", "ld-08", "Noah Patel", -2, "Confirm new-patient paperwork", "Completed", "tm-3")
    ];

    const activities = [
      activity("ac-01", "ld-07", "inquiry", "New Instagram inquiry received from Ava Thompson.", 0, 2),
      activity("ac-02", "ld-01", "inquiry", "Google Ads form submitted by Emily Carter.", 0, 4),
      activity("ac-03", "ld-16", "inquiry", "Lucas Bennett requested implant information.", 0, 6),
      activity("ac-04", "ld-02", "sms", "Simulated SMS sent to James Whitfield.", 1, 3),
      activity("ac-05", "ld-04", "appointment", "Appointment confirmed for Michael Brennan.", 1, 5),
      activity("ac-06", "ld-10", "appointment", "Implant consult booked for William Hayes.", 2, 2),
      activity("ac-07", "ld-03", "note", "Follow-up note added for Sophia Ramirez.", 2, 4),
      activity("ac-08", "ld-05", "status", "Olivia Nguyen moved to Won.", 3, 1),
      activity("ac-09", "ld-14", "email", "Simulated email sent to Benjamin Clark.", 3, 6),
      activity("ac-10", "ld-18", "workflow", "Inactive lead workflow flagged Henry Walsh.", 4, 3)
    ];

    const historicalOffsets = {
      "ld-05": 18,
      "ld-09": 41,
      "ld-10": 27,
      "ld-14": 78,
      "ld-15": 34,
      "ld-17": 112,
      "ld-18": 22,
      "ld-06": 11
    };

    leads.forEach(function (item) {
      if (historicalOffsets[item.id]) {
        item.dateReceived = isoDaysAgo(historicalOffsets[item.id], 9);
        item.lastContact = isoDaysAgo(Math.max(historicalOffsets[item.id] - 2, 0), 14);
        if (item.notes[0]) item.notes[0].at = item.dateReceived;
      }
      item.activities = activities
        .filter(function (entry) { return entry.leadId === item.id; })
        .map(function (entry) {
          return { id: entry.id, type: entry.type, message: entry.message, at: entry.at };
        });
      if (!item.activities.length) {
        item.activities.push({
          id: uid("ac"),
          type: "inquiry",
          message: "Lead created from " + item.source + ".",
          at: item.dateReceived
        });
      }
      item.interactions = item.activities.slice();
    });

    return {
      leads: leads,
      appointments: appointments,
      followUps: followUps,
      activities: activities,
      workflows: createWorkflows(),
      simulationLog: [],
      settings: {
        practiceName: "BrightSmile Dental Studio",
        phone: "(512) 555-0148",
        email: "hello@brightsmiledental.example",
        address: "1842 Maple Ridge Drive, Suite 200, Austin, TX 78701",
        hours: [
          { day: "Monday", open: "08:00", close: "17:00", closed: false },
          { day: "Tuesday", open: "08:00", close: "17:00", closed: false },
          { day: "Wednesday", open: "08:00", close: "18:00", closed: false },
          { day: "Thursday", open: "08:00", close: "17:00", closed: false },
          { day: "Friday", open: "08:00", close: "15:00", closed: false },
          { day: "Saturday", open: "09:00", close: "13:00", closed: false },
          { day: "Sunday", open: "09:00", close: "13:00", closed: true }
        ],
        team: team
      }
    };
  }

  function lead(id, name, email, phone, source, treatment, status, daysAgo, assignedTo, note) {
    const received = isoDaysAgo(daysAgo, 9);
    return {
      id: id,
      name: name,
      email: email,
      phone: phone,
      source: source,
      treatment: treatment,
      status: status,
      lastContact: isoDaysAgo(Math.max(daysAgo - 1, 0), 14),
      dateReceived: received,
      assignedTo: assignedTo,
      notes: note ? [{ id: uid("nt"), text: note, at: received }] : [],
      activities: [],
      interactions: []
    };
  }

  function appt(id, leadId, patientName, dayOffset, time, treatment, status) {
    return {
      id: id,
      leadId: leadId,
      patientName: patientName,
      date: dateOffset(dayOffset),
      time: time,
      treatment: treatment,
      status: status,
      notes: ""
    };
  }

  function task(id, leadId, patientName, dayOffset, title, status, assignedTo) {
    return {
      id: id,
      leadId: leadId,
      patientName: patientName,
      dueDate: dateOffset(dayOffset),
      title: title,
      status: status,
      assignedTo: assignedTo
    };
  }

  function activity(id, leadId, type, message, daysAgo, hour) {
    return { id: id, leadId: leadId, type: type, message: message, at: isoDaysAgo(daysAgo, hour) };
  }

  function createWorkflows() {
    return [
      {
        id: "wf-1",
        name: "New Lead Follow-up",
        trigger: "New patient inquiry received.",
        active: true,
        steps: [
          { title: "Trigger", detail: "New patient inquiry received." },
          { title: "SMS after 1 minute", detail: "Send a welcome SMS confirming the inquiry was received." },
          { title: "Email after 1 hour", detail: "If there is no response, send a treatment overview email." },
          { title: "Staff task after 24 hours", detail: "Create a follow-up task for the assigned coordinator." }
        ]
      },
      {
        id: "wf-2",
        name: "Appointment Reminder",
        trigger: "Appointment booked.",
        active: true,
        steps: [
          { title: "Trigger", detail: "Appointment booked." },
          { title: "Confirmation SMS", detail: "Send an appointment confirmation SMS immediately." },
          { title: "24-hour reminder", detail: "Send a reminder 24 hours before the visit." },
          { title: "2-hour reminder", detail: "Send a final reminder 2 hours before the visit." }
        ]
      },
      {
        id: "wf-3",
        name: "Inactive Lead Reactivation",
        trigger: "No activity for 7 days.",
        active: true,
        steps: [
          { title: "Trigger", detail: "No activity for 7 days." },
          { title: "Follow-up message", detail: "Send a reactivation message with a booking link." },
          { title: "Notify team member", detail: "Alert the assigned coordinator to call the patient." }
        ]
      }
    ];
  }

  /* ---------- Metrics ---------- */

  function getMetrics() {
    const leads = state.data.leads;
    const appointments = state.data.appointments;
    const followUps = state.data.followUps;
    const total = leads.length;
    const booked = leads.filter(function (lead) {
      return lead.status === "Appointment Booked" || lead.status === "Won";
    }).length;
    const due = followUps.filter(function (item) {
      return item.status === "Pending" && item.dueDate <= todayISO();
    }).length;
    return {
      total: total,
      newLeads: countStatus("New"),
      contacted: countStatus("Contacted"),
      bookedAppointments: appointments.filter(function (item) {
        return item.status === "Scheduled" || item.status === "Confirmed" || item.status === "Completed";
      }).length,
      conversion: total ? Math.round((booked / total) * 100) : 0,
      followUpsDue: due
    };
  }

  function countStatus(status) {
    return state.data.leads.filter(function (lead) { return lead.status === status; }).length;
  }

  function sourceBreakdown(leads) {
    const counts = {};
    LEAD_SOURCES.forEach(function (source) { counts[source] = 0; });
    leads.forEach(function (lead) {
      counts[lead.source] = (counts[lead.source] || 0) + 1;
    });
    return Object.keys(counts)
      .map(function (source) { return { source: source, count: counts[source] }; })
      .filter(function (row) { return row.count > 0; })
      .sort(function (a, b) { return b.count - a.count; });
  }

  function leadsOverTime(days) {
    const points = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const date = dateOffset(-i);
      const count = state.data.leads.filter(function (lead) {
        return lead.dateReceived.slice(0, 10) === date;
      }).length;
      points.push({ date: date, count: count });
    }
    return points;
  }

  function monthlyLeadTrends() {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = date.getFullYear() + "-" + pad(date.getMonth() + 1);
      const count = state.data.leads.filter(function (lead) {
        return lead.dateReceived.slice(0, 7) === key;
      }).length;
      months.push({
        label: date.toLocaleString("en-US", { month: "short" }),
        count: count
      });
    }
    return months;
  }

  function filteredLeadsByRange(range) {
    if (range === "all") return state.data.leads.slice();
    const days = Number(range);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return state.data.leads.filter(function (lead) {
      return new Date(lead.dateReceived) >= cutoff;
    });
  }

  /* ---------- Dashboard ---------- */

  function renderDashboard() {
    const metrics = getMetrics();
    const attention = state.data.leads.filter(function (lead) {
      return lead.status === "New" || lead.status === "Follow-up";
    }).slice(0, 6);
    const upcoming = upcomingAppointments().slice(0, 5);
    const recent = state.data.activities.slice().sort(byDateDesc).slice(0, 6);
    const sources = sourceBreakdown(state.data.leads);
    const maxSource = sources.reduce(function (max, row) { return Math.max(max, row.count); }, 1);

    pageEl("dashboard").innerHTML =
      '<div class="kpi-grid">' +
        kpi("Total Leads", metrics.total, "All inquiries in the demo") +
        kpi("New Leads", metrics.newLeads, "Awaiting first contact") +
        kpi("Contacted Leads", metrics.contacted, "Reached by the team") +
        kpi("Appointments Booked", metrics.bookedAppointments, "Scheduled, confirmed, or completed") +
        kpi("Conversion Rate", metrics.conversion + "%", "Leads booked or won") +
        kpi("Follow-ups Due", metrics.followUpsDue, "Tasks due today or overdue") +
      "</div>" +
      '<div class="dash-grid">' +
        '<article class="card span-2"><div class="card-header"><div><h2>Leads over time</h2><p>New inquiries during the last 14 days</p></div></div><div class="chart-wrap"><canvas id="leadsChart"></canvas></div></article>' +
        '<article class="card"><div class="card-header"><div><h2>Lead sources</h2><p>Where patients are finding the practice</p></div></div><div class="source-list">' +
          (sources.length ? sources.map(function (row) {
            return '<div class="source-row"><strong>' + escapeHtml(row.source) + '</strong><div class="bar"><span style="width:' + Math.round((row.count / maxSource) * 100) + '%"></span></div><em>' + row.count + "</em></div>";
          }).join("") : emptyState("No source data", "Add a lead to populate this chart.")) +
        "</div></article>" +
        '<article class="card"><div class="card-header"><div><h2>Recent activity</h2><p>Latest team and automation events</p></div></div><div class="activity-list">' +
          (recent.length ? recent.map(activityItem).join("") : emptyState("No activity yet", "Actions you take in the demo will appear here.")) +
        "</div></article>" +
        '<article class="card"><div class="card-header"><div><h2>Upcoming appointments</h2><p>Next visits on the schedule</p></div><button class="btn btn-secondary btn-sm" data-goto="appointments" type="button">View all</button></div><div class="mini-list">' +
          (upcoming.length ? upcoming.map(function (item) {
            return '<div class="mini-item"><div><strong>' + escapeHtml(item.patientName) + "</strong><span>" + formatDate(item.date) + " · " + formatTime(item.time) + " · " + escapeHtml(item.treatment) + "</span></div>" + statusBadge(item.status) + "</div>";
          }).join("") : emptyState("No upcoming appointments", "Book a visit from the Appointments page.")) +
        "</div></article>" +
        '<article class="card"><div class="card-header"><div><h2>Leads requiring attention</h2><p>New inquiries and follow-up patients</p></div><button class="btn btn-secondary btn-sm" data-goto="leads" type="button">Open leads</button></div><div class="mini-list">' +
          (attention.length ? attention.map(function (lead) {
            return '<div class="mini-item"><div><strong>' + escapeHtml(lead.name) + "</strong><span>" + escapeHtml(lead.treatment) + " · " + escapeHtml(lead.source) + "</span></div><button class=\"linkish\" data-open-lead=\"" + lead.id + "\" type=\"button\">Open</button></div>";
          }).join("") : emptyState("Inbox is clear", "No new or follow-up leads need attention.")) +
        "</div></article>" +
      "</div>";

    bindPageActions(pageEl("dashboard"));
    drawLineChart("leadsChart", leadsOverTime(14), "count");
  }

  function kpi(label, value, hint) {
    return '<article class="kpi-card"><span>' + label + "</span><strong>" + value + "</strong><em>" + hint + "</em></article>";
  }

  function activityItem(item) {
    return '<div class="activity-item"><span class="activity-dot"></span><div><strong>' + escapeHtml(item.message) + "</strong><span>" + formatDateTime(item.at) + "</span></div></div>";
  }

  /* ---------- Leads ---------- */

  function renderLeads() {
    const rows = getVisibleLeads();
    pageEl("leads").innerHTML =
      '<div class="toolbar">' +
        '<div class="search-wrap"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3-3"/></svg><input type="search" id="leadSearch" placeholder="Search name, email, or phone" value="' + escapeAttr(state.leadQuery) + '"></div>' +
        '<select class="filter-select" id="leadStatusFilter"><option value="all">All statuses</option>' + options(LEAD_STATUSES, state.leadStatus) + "</select>" +
        '<select class="filter-select" id="leadSourceFilter"><option value="all">All sources</option>' + options(LEAD_SOURCES, state.leadSource) + "</select>" +
        '<button class="btn btn-primary" id="addLeadBtn" type="button">Add New Lead</button>' +
      "</div>" +
      '<article class="card table-card"><div class="table-scroll">' +
        (rows.length ? leadTable(rows) : emptyState("No leads match these filters", "Adjust search or add a new patient inquiry.")) +
      "</div></article>";

    const search = document.getElementById("leadSearch");
    search.addEventListener("input", function () {
      state.leadQuery = search.value.trim();
      els.globalSearch.value = state.leadQuery;
      renderLeads();
      document.getElementById("leadSearch").focus();
    });
    document.getElementById("leadStatusFilter").addEventListener("change", function (event) {
      state.leadStatus = event.target.value;
      renderLeads();
    });
    document.getElementById("leadSourceFilter").addEventListener("change", function (event) {
      state.leadSource = event.target.value;
      renderLeads();
    });
    document.getElementById("addLeadBtn").addEventListener("click", function () { openLeadForm(); });
    bindPageActions(pageEl("leads"));
  }

  function getVisibleLeads() {
    const query = state.leadQuery.toLowerCase();
    const filtered = state.data.leads.filter(function (lead) {
      const matchesQuery = !query || [lead.name, lead.email, lead.phone].join(" ").toLowerCase().indexOf(query) !== -1;
      const matchesStatus = state.leadStatus === "all" || lead.status === state.leadStatus;
      const matchesSource = state.leadSource === "all" || lead.source === state.leadSource;
      return matchesQuery && matchesStatus && matchesSource;
    });
    const key = state.leadSort.key;
    const dir = state.leadSort.dir === "asc" ? 1 : -1;
    return filtered.sort(function (a, b) {
      const left = String(a[key] || "").toLowerCase();
      const right = String(b[key] || "").toLowerCase();
      if (left < right) return -1 * dir;
      if (left > right) return 1 * dir;
      return 0;
    });
  }

  function leadTable(rows) {
    const headers = [
      ["name", "Patient Name"],
      ["email", "Email"],
      ["phone", "Phone"],
      ["source", "Lead Source"],
      ["treatment", "Treatment Interest"],
      ["status", "Lead Status"],
      ["lastContact", "Last Contact"]
    ];
    return "<table><thead><tr>" + headers.map(function (header) {
      const arrow = state.leadSort.key === header[0] ? (state.leadSort.dir === "asc" ? " ↑" : " ↓") : "";
      return '<th><button type="button" data-sort="' + header[0] + '">' + header[1] + arrow + "</button></th>";
    }).join("") + "<th>Actions</th></tr></thead><tbody>" +
      rows.map(function (lead) {
        return '<tr data-open-lead="' + lead.id + '">' +
          '<td class="patient-cell"><strong>' + escapeHtml(lead.name) + "</strong><span>" + escapeHtml(lead.treatment) + "</span></td>" +
          "<td>" + escapeHtml(lead.email) + "</td>" +
          "<td>" + escapeHtml(lead.phone) + "</td>" +
          "<td>" + escapeHtml(lead.source) + "</td>" +
          "<td>" + escapeHtml(lead.treatment) + "</td>" +
          "<td>" + statusBadge(lead.status) + "</td>" +
          "<td>" + formatDate(lead.lastContact) + "</td>" +
          '<td><div class="row-actions">' +
            '<button type="button" data-open-lead="' + lead.id + '">View</button>' +
            '<button type="button" data-edit-lead="' + lead.id + '">Edit</button>' +
            '<button type="button" data-delete-lead="' + lead.id + '">Delete</button>' +
          "</div></td></tr>";
      }).join("") + "</tbody></table>";
  }

  /* ---------- Pipeline ---------- */

  function renderPipeline() {
    const lostCount = countStatus("Lost");
    pageEl("pipeline").innerHTML =
      '<div class="section-toolbar"><p class="muted">Drag cards between columns or use the stage dropdown. Lost leads stay in the Leads table (' + lostCount + ").</p></div>" +
      '<div class="pipeline-board">' +
        PIPELINE_STAGES.map(function (stage) {
          const cards = state.data.leads.filter(function (lead) { return lead.status === stage.status; });
          return '<section class="pipeline-col" data-stage="' + stage.status + '">' +
            '<div class="pipeline-col-header"><h3>' + stage.label + '</h3><span class="pipeline-count">' + cards.length + "</span></div>" +
            (cards.length ? cards.map(pipelineCard).join("") : emptyState("No leads", "Drop a card here or add a new inquiry.")) +
          "</section>";
        }).join("") +
      "</div>";
    bindPipelineEvents();
    bindPageActions(pageEl("pipeline"));
  }

  function pipelineCard(lead) {
    return '<article class="pipeline-card" draggable="true" data-lead-id="' + lead.id + '">' +
      "<h4>" + escapeHtml(lead.name) + "</h4>" +
      "<p>" + escapeHtml(lead.treatment) + "</p>" +
      '<div class="meta"><small>' + escapeHtml(lead.source) + " · Received " + formatDate(lead.dateReceived) + "</small>" +
      "<small>" + escapeHtml(lead.phone) + " · " + escapeHtml(lead.email) + "</small></div>" +
      '<select data-move-lead="' + lead.id + '" aria-label="Move ' + escapeAttr(lead.name) + '">' +
        options(PIPELINE_STAGES.map(function (stage) { return stage.status; }), lead.status, PIPELINE_STAGES.map(function (stage) { return stage.label; })) +
        '<option value="Lost"' + (lead.status === "Lost" ? " selected" : "") + ">Lost</option>" +
      "</select></article>";
  }

  function bindPipelineEvents() {
    pageEl("pipeline").querySelectorAll(".pipeline-card").forEach(function (card) {
      card.addEventListener("dragstart", function (event) {
        state.draggedLeadId = card.getAttribute("data-lead-id");
        event.dataTransfer.setData("text/plain", state.draggedLeadId);
        event.dataTransfer.effectAllowed = "move";
      });
      card.addEventListener("click", function (event) {
        if (event.target.closest("select")) return;
        openLeadPanel(card.getAttribute("data-lead-id"));
      });
    });

    pageEl("pipeline").querySelectorAll("[data-move-lead]").forEach(function (select) {
      select.addEventListener("click", function (event) { event.stopPropagation(); });
      select.addEventListener("change", function () {
        updateLeadStatus(select.getAttribute("data-move-lead"), select.value);
      });
    });

    pageEl("pipeline").querySelectorAll(".pipeline-col").forEach(function (column) {
      column.addEventListener("dragover", function (event) {
        event.preventDefault();
        column.classList.add("is-drop");
      });
      column.addEventListener("dragleave", function () {
        column.classList.remove("is-drop");
      });
      column.addEventListener("drop", function (event) {
        event.preventDefault();
        column.classList.remove("is-drop");
        const leadId = event.dataTransfer.getData("text/plain") || state.draggedLeadId;
        updateLeadStatus(leadId, column.getAttribute("data-stage"));
      });
    });
  }

  /* ---------- Appointments ---------- */

  function renderAppointments() {
    const week = weekDays(state.weekOffset);
    const upcoming = upcomingAppointments();
    const all = state.data.appointments.slice().sort(function (a, b) {
      return (a.date + a.time).localeCompare(b.date + b.time);
    });

    pageEl("appointments").innerHTML =
      '<div class="section-toolbar"><div class="week-nav">' +
        '<button class="btn btn-secondary btn-sm" id="prevWeek" type="button">Previous week</button>' +
        "<strong>" + formatDate(week[0].iso) + " – " + formatDate(week[6].iso) + "</strong>" +
        '<button class="btn btn-secondary btn-sm" id="nextWeek" type="button">Next week</button>' +
        '<button class="btn btn-ghost btn-sm" id="thisWeek" type="button">This week</button>' +
      '</div><button class="btn btn-primary" id="addApptBtn" type="button">Add Appointment</button></div>' +
      '<div class="calendar-week">' + week.map(function (day) {
        const events = state.data.appointments.filter(function (item) { return item.date === day.iso; })
          .sort(function (a, b) { return a.time.localeCompare(b.time); });
        return '<div class="day-col' + (day.iso === todayISO() ? " is-today" : "") + '"><h3>' + day.label + "<strong>" + day.dayNum + "</strong></h3>" +
          (events.length ? events.map(function (item) {
            return '<button class="cal-event" type="button" data-edit-appt="' + item.id + '"><strong>' + formatTime(item.time) + " · " + escapeHtml(item.patientName) + "</strong><span>" + escapeHtml(item.treatment) + " · " + escapeHtml(item.status) + "</span></button>";
          }).join("") : '<p class="muted">No visits</p>') +
        "</div>";
      }).join("") + "</div>" +
      '<article class="card table-card"><div class="card-header" style="padding:18px 18px 0"><div><h2>Upcoming appointments</h2><p>Scheduled and confirmed visits</p></div></div><div class="table-scroll">' +
        (upcoming.length ? appointmentTable(upcoming, false) : emptyState("No upcoming appointments", "Add an appointment to populate the schedule.")) +
      "</div></article>" +
      '<article class="card table-card" style="margin-top:16px"><div class="card-header" style="padding:18px 18px 0"><div><h2>All appointments</h2><p>Includes completed, cancelled, and no-show visits</p></div></div><div class="table-scroll">' +
        (all.length ? appointmentTable(all, true) : emptyState("No appointments yet", "Create the first visit for this demo practice.")) +
      "</div></article>";

    document.getElementById("prevWeek").addEventListener("click", function () {
      state.weekOffset -= 1;
      renderAppointments();
    });
    document.getElementById("nextWeek").addEventListener("click", function () {
      state.weekOffset += 1;
      renderAppointments();
    });
    document.getElementById("thisWeek").addEventListener("click", function () {
      state.weekOffset = 0;
      renderAppointments();
    });
    document.getElementById("addApptBtn").addEventListener("click", function () { openAppointmentForm(); });
    bindPageActions(pageEl("appointments"));
  }

  function appointmentTable(rows) {
    return "<table><thead><tr><th>Patient name</th><th>Appointment date</th><th>Appointment time</th><th>Treatment type</th><th>Appointment status</th><th>Actions</th></tr></thead><tbody>" +
      rows.map(function (item) {
        return "<tr>" +
          "<td>" + escapeHtml(item.patientName) + "</td>" +
          "<td>" + formatDate(item.date) + "</td>" +
          "<td>" + formatTime(item.time) + "</td>" +
          "<td>" + escapeHtml(item.treatment) + "</td>" +
          '<td><select class="filter-select" data-appt-status="' + item.id + '">' + options(APPT_STATUSES, item.status) + "</select></td>" +
          '<td><div class="row-actions">' +
            '<button type="button" data-edit-appt="' + item.id + '">Edit</button>' +
            '<button type="button" data-delete-appt="' + item.id + '">Delete</button>' +
          "</div></td></tr>";
      }).join("") + "</tbody></table>";
  }

  function upcomingAppointments() {
    return state.data.appointments.filter(function (item) {
      return item.date >= todayISO() && (item.status === "Scheduled" || item.status === "Confirmed");
    }).sort(function (a, b) {
      return (a.date + a.time).localeCompare(b.date + b.time);
    });
  }

  /* ---------- Follow-ups ---------- */

  function renderFollowups() {
    const tasks = state.data.followUps.slice().sort(function (a, b) {
      return a.dueDate.localeCompare(b.dueDate);
    });
    pageEl("followups").innerHTML =
      '<div class="section-toolbar"><p class="muted">These automations are simulated for demonstration only. No real SMS or email messages are sent.</p></div>' +
      '<div class="workflow-grid">' +
        state.data.workflows.map(workflowCard).join("") +
      "</div>" +
      '<article class="card" style="margin-top:16px"><div class="card-header"><div><h2>Staff follow-up tasks</h2><p>Work created by the team and by simulated workflows</p></div></div>' +
        (tasks.length ? tasks.map(followUpRow).join("") : emptyState("No follow-up tasks", "Schedule a follow-up from a lead record.")) +
      "</article>" +
      '<article class="card sim-log"><div class="card-header"><div><h2>Simulation log</h2><p>Results from Run Demo actions</p></div></div>' +
        (state.data.simulationLog.length ? state.data.simulationLog.slice().reverse().map(function (entry) {
          return '<div class="sim-log-item"><strong>' + escapeHtml(entry.title) + "</strong><div>" + escapeHtml(entry.detail) + "</div><span class=\"muted\">" + formatDateTime(entry.at) + "</span></div>";
        }).join("") : emptyState("No simulations yet", "Run a workflow to see the simulated activity log.")) +
      "</article>";
    bindPageActions(pageEl("followups"));
  }

  function workflowCard(workflow) {
    return '<article class="workflow-card">' +
      '<div class="workflow-top"><div><h3>' + escapeHtml(workflow.name) + "</h3><p class=\"muted\">Trigger: " + escapeHtml(workflow.trigger) + "</p></div>" +
      '<div class="workflow-actions"><button class="toggle' + (workflow.active ? " is-on" : "") + '" data-toggle-workflow="' + workflow.id + '" type="button" aria-pressed="' + workflow.active + '" aria-label="Toggle ' + escapeAttr(workflow.name) + '"></button>' +
      '<button class="btn btn-primary btn-sm" data-run-workflow="' + workflow.id + '" type="button"' + (workflow.active ? "" : " disabled") + ">Run Demo</button></div></div>" +
      '<div class="timeline-steps">' + workflow.steps.map(function (step, index) {
        return '<div class="step"><div class="step-marker"><span>' + (index + 1) + "</span><i></i></div><div class=\"step-body\"><strong>" + escapeHtml(step.title) + "</strong><p>" + escapeHtml(step.detail) + "</p></div></div>";
      }).join("") + "</div></article>";
  }

  function followUpRow(item) {
    return '<div class="followup-task"><div><strong>' + escapeHtml(item.patientName) + "</strong><div class=\"muted\">" + escapeHtml(item.title) + " · Due " + formatDate(item.dueDate) + " · " + escapeHtml(teamName(item.assignedTo)) + "</div></div>" +
      '<div class="row-actions">' + statusBadge(item.status === "Completed" ? "Completed" : "Pending", item.status === "Completed" ? "badge-done" : "badge-pending") +
      (item.status === "Pending" ? '<button type="button" data-complete-followup="' + item.id + '">Mark complete</button>' : "") +
      '<button type="button" data-open-lead="' + item.leadId + '">Open lead</button></div></div>';
  }

  /* ---------- Analytics ---------- */

  function renderAnalytics() {
    const leads = filteredLeadsByRange(state.analyticsRange);
    const leadIds = {};
    leads.forEach(function (lead) { leadIds[lead.id] = true; });
    const relatedAppts = state.data.appointments.filter(function (item) { return leadIds[item.leadId]; });
    const bookedLeads = leads.filter(function (lead) {
      return lead.status === "Appointment Booked" || lead.status === "Won";
    }).length;
    const completedFollowUps = state.data.followUps.filter(function (item) { return item.status === "Completed"; }).length;
    const followUpRate = state.data.followUps.length ? Math.round((completedFollowUps / state.data.followUps.length) * 100) : 0;
    const bookingRate = leads.length ? Math.round((relatedAppts.length / leads.length) * 100) : 0;
    const conversion = leads.length ? Math.round((bookedLeads / leads.length) * 100) : 0;
    const sources = sourceBreakdown(leads);
    const maxSource = sources.reduce(function (max, row) { return Math.max(max, row.count); }, 1);

    pageEl("analytics").innerHTML =
      '<div class="analytics-toolbar"><div class="range-pills">' +
        rangeBtn("7", "Last 7 days") + rangeBtn("30", "Last 30 days") + rangeBtn("90", "Last 90 days") + rangeBtn("all", "All time") +
      '</div><p class="muted">Analytics update automatically when demo records change.</p></div>' +
      '<div class="analytics-kpis">' +
        kpi("Total leads", leads.length, "In selected date range") +
        kpi("Lead-to-appointment conversion", conversion + "%", "Booked or won") +
        kpi("Appointment booking rate", bookingRate + "%", "Appointments per lead") +
        kpi("Follow-up completion rate", followUpRate + "%", "Completed staff tasks") +
        kpi("Won patients", leads.filter(function (lead) { return lead.status === "Won"; }).length, "Accepted treatment") +
        kpi("Lost leads", leads.filter(function (lead) { return lead.status === "Lost"; }).length, "Closed without booking") +
      "</div>" +
      '<div class="analytics-grid">' +
        '<article class="card"><div class="card-header"><div><h2>Leads by source</h2><p>Filtered by the selected date range</p></div></div><div class="source-list">' +
          (sources.length ? sources.map(function (row) {
            return '<div class="source-row"><strong>' + escapeHtml(row.source) + '</strong><div class="bar"><span style="width:' + Math.round((row.count / maxSource) * 100) + '%"></span></div><em>' + row.count + "</em></div>";
          }).join("") : emptyState("No leads in this range", "Choose a wider date filter.")) +
        "</div></article>" +
        '<article class="card"><div class="card-header"><div><h2>Monthly lead trends</h2><p>Inquiry volume over the last six months</p></div></div><div class="chart-wrap"><canvas id="monthlyChart"></canvas></div></article>' +
        '<article class="card span-2"><div class="card-header"><div><h2>Pipeline health</h2><p>Current distribution of every lead in the practice</p></div></div><div class="metric-pair">' +
          PIPELINE_STAGES.concat([{ status: "Lost", label: "Lost" }]).map(function (stage) {
            return '<div class="metric-box"><span>' + stage.label + "</span><strong>" + countStatus(stage.status) + "</strong></div>";
          }).join("") +
        "</div></article>" +
      "</div>";

    pageEl("analytics").querySelectorAll("[data-range]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.analyticsRange = btn.getAttribute("data-range");
        renderAnalytics();
      });
    });
    drawBarChart("monthlyChart", monthlyLeadTrends());
  }

  function rangeBtn(value, label) {
    return '<button type="button" data-range="' + value + '" class="' + (state.analyticsRange === value ? "is-active" : "") + '">' + label + "</button>";
  }

  /* ---------- Settings ---------- */

  function renderSettings() {
    const settings = state.data.settings;
    pageEl("settings").innerHTML =
      '<div class="settings-grid">' +
        '<article class="settings-card"><h2>Practice profile</h2><p class="help-text">Fictional clinic details used throughout this demo.</p>' +
          '<form id="settingsForm" class="stack-form" style="margin-top:14px">' +
            field("Practice name", "practiceName", settings.practiceName) +
            field("Practice phone", "phone", settings.phone) +
            field("Practice email", "email", settings.email, "email") +
            field("Business address", "address", settings.address) +
            '<div class="form-actions"><button class="btn btn-primary" type="submit">Save practice details</button></div>' +
          "</form></article>" +
        '<article class="settings-card"><h2>Working hours</h2><p class="help-text">Used as the demo schedule for the front desk.</p><form id="hoursForm" class="stack-form" style="margin-top:14px"><div class="hours-list">' +
          settings.hours.map(function (row, index) {
            return '<div class="hours-item"><strong>' + row.day + '</strong><div class="row-actions">' +
              '<input type="time" name="open-' + index + '" value="' + row.open + '"' + (row.closed ? " disabled" : "") + ">" +
              '<input type="time" name="close-' + index + '" value="' + row.close + '"' + (row.closed ? " disabled" : "") + ">" +
              '<label><input type="checkbox" name="closed-' + index + '"' + (row.closed ? " checked" : "") + "> Closed</label></div></div>";
          }).join("") +
        '</div><div class="form-actions"><button class="btn btn-primary" type="submit">Save hours</button></div></form></article>' +
        '<article class="settings-card"><h2>Team members</h2><p class="help-text">Assigned owners for leads and follow-up tasks.</p><div class="team-list" style="margin-top:12px">' +
          settings.team.map(function (member) {
            return '<div class="team-item"><div><strong>' + escapeHtml(member.name) + '</strong><div class="muted">' + escapeHtml(member.role) + "</div></div></div>";
          }).join("") +
        '</div><form id="teamForm" class="form-grid" style="margin-top:14px">' +
          field("Full name", "memberName", "") +
          field("Role", "memberRole", "") +
          '<div class="form-actions full"><button class="btn btn-secondary" type="submit">Add team member</button></div>' +
        "</form></article>" +
        '<article class="settings-card"><h2>Demo controls</h2><p class="help-text">Restore the original sample patients, appointments, workflows, and practice settings.</p>' +
          '<div class="form-actions" style="justify-content:flex-start;margin-top:16px"><button class="btn btn-danger" id="resetDemoBtn" type="button">Reset Demo Data</button></div>' +
        "</article>" +
      "</div>";

    document.getElementById("settingsForm").addEventListener("submit", function (event) {
      event.preventDefault();
      const form = event.target;
      settings.practiceName = form.practiceName.value.trim();
      settings.phone = form.phone.value.trim();
      settings.email = form.email.value.trim();
      settings.address = form.address.value.trim();
      persistAndRefresh("Practice details saved.");
    });

    document.getElementById("hoursForm").addEventListener("submit", function (event) {
      event.preventDefault();
      settings.hours = settings.hours.map(function (row, index) {
        const closed = event.target["closed-" + index].checked;
        return {
          day: row.day,
          open: event.target["open-" + index].value,
          close: event.target["close-" + index].value,
          closed: closed
        };
      });
      persistAndRefresh("Working hours updated.");
    });

    document.getElementById("hoursForm").addEventListener("change", function (event) {
      if (event.target.name && event.target.name.indexOf("closed-") === 0) {
        const index = event.target.name.split("-")[1];
        event.target.form["open-" + index].disabled = event.target.checked;
        event.target.form["close-" + index].disabled = event.target.checked;
      }
    });

    document.getElementById("teamForm").addEventListener("submit", function (event) {
      event.preventDefault();
      const name = event.target.memberName.value.trim();
      const role = event.target.memberRole.value.trim();
      if (!name || !role) {
        showToast("Enter a team member name and role.", "error");
        return;
      }
      settings.team.push({ id: uid("tm"), name: name, role: role });
      persistAndRefresh("Team member added.");
    });

    document.getElementById("resetDemoBtn").addEventListener("click", confirmReset);
  }

  /* ---------- Lead panel ---------- */

  function openLeadPanel(leadId) {
    const lead = findLead(leadId);
    if (!lead) return;
    state.selectedLeadId = leadId;
    renderLeadPanel();
    els.leadPanel.classList.add("is-open");
    els.leadPanel.setAttribute("aria-hidden", "false");
    els.panelBackdrop.hidden = false;
  }

  function closeLeadPanel() {
    state.selectedLeadId = null;
    els.leadPanel.classList.remove("is-open");
    els.leadPanel.setAttribute("aria-hidden", "true");
    els.panelBackdrop.hidden = true;
  }

  function renderLeadPanel() {
    const lead = findLead(state.selectedLeadId);
    if (!lead) {
      closeLeadPanel();
      return;
    }
    els.leadPanelTitle.textContent = lead.name;
    const timeline = (lead.activities || []).slice().sort(byDateDesc);
    els.leadPanelBody.innerHTML =
      '<div class="detail-grid">' +
        detail("Email", lead.email) +
        detail("Phone", lead.phone) +
        detail("Treatment interest", lead.treatment) +
        detail("Lead source", lead.source) +
        detail("Date received", formatDate(lead.dateReceived)) +
        detail("Last contact", formatDate(lead.lastContact)) +
        detail("Assigned team member", teamName(lead.assignedTo)) +
        detail("Current pipeline stage", pipelineLabel(lead.status)) +
      "</div>" +
      '<div class="field"><label for="panelStatus">Change lead status</label><select id="panelStatus">' + options(LEAD_STATUSES, lead.status) + "</select></div>" +
      '<div class="action-row">' +
        '<button class="btn btn-secondary btn-sm" id="panelSms" type="button">Send SMS</button>' +
        '<button class="btn btn-secondary btn-sm" id="panelEmail" type="button">Send Email</button>' +
        '<button class="btn btn-secondary btn-sm" id="panelNote" type="button">Add Note</button>' +
        '<button class="btn btn-secondary btn-sm" id="panelFollow" type="button">Schedule Follow-up</button>' +
        '<button class="btn btn-ghost btn-sm" id="panelEdit" type="button">Edit lead</button>' +
      "</div>" +
      "<h3>Notes</h3>" +
      '<div class="note-list">' +
        ((lead.notes && lead.notes.length) ? lead.notes.slice().reverse().map(function (note) {
          return '<div class="note-item"><strong>' + escapeHtml(note.text) + "</strong><span>" + formatDateTime(note.at) + "</span></div>";
        }).join("") : emptyState("No notes yet", "Add an internal note for the care team.")) +
      "</div>" +
      "<h3 style=\"margin-top:16px\">Activity timeline</h3>" +
      '<div class="timeline">' +
        (timeline.length ? timeline.map(function (item) {
          return '<div class="timeline-item"><span class="timeline-dot"></span><div><strong>' + escapeHtml(item.message) + "</strong><span>" + formatDateTime(item.at) + "</span></div></div>";
        }).join("") : emptyState("No activity yet", "Communications and status changes will appear here.")) +
      "</div>" +
      "<h3 style=\"margin-top:16px\">Previous interactions</h3>" +
      '<div class="timeline">' +
        ((lead.interactions && lead.interactions.length) ? lead.interactions.slice().sort(byDateDesc).map(function (item) {
          return '<div class="timeline-item"><span class="timeline-dot"></span><div><strong>' + escapeHtml(item.message) + "</strong><span>" + formatDateTime(item.at) + "</span></div></div>";
        }).join("") : emptyState("No previous interactions", "Simulated SMS and email messages will be listed here.")) +
      "</div>";

    document.getElementById("panelStatus").addEventListener("change", function (event) {
      updateLeadStatus(lead.id, event.target.value);
    });
    document.getElementById("panelSms").addEventListener("click", function () { openComposeModal(lead.id, "sms"); });
    document.getElementById("panelEmail").addEventListener("click", function () { openComposeModal(lead.id, "email"); });
    document.getElementById("panelNote").addEventListener("click", function () { openNoteModal(lead.id); });
    document.getElementById("panelFollow").addEventListener("click", function () { openFollowUpModal(lead.id); });
    document.getElementById("panelEdit").addEventListener("click", function () { openLeadForm(lead.id); });
  }

  function detail(label, value) {
    return "<div><span>" + label + "</span><strong>" + escapeHtml(value) + "</strong></div>";
  }

  /* ---------- Modals and forms ---------- */

  function openLeadForm(leadId) {
    const lead = leadId ? findLead(leadId) : null;
    openModal(lead ? "Edit lead" : "Add New Lead",
      '<form id="leadForm" class="form-grid">' +
        field("Patient name", "name", lead ? lead.name : "", "text", true) +
        field("Email", "email", lead ? lead.email : "", "email", true) +
        field("Phone", "phone", lead ? lead.phone : "", "tel", true) +
        selectField("Lead source", "source", LEAD_SOURCES, lead ? lead.source : "Website") +
        selectField("Treatment interest", "treatment", TREATMENTS, lead ? lead.treatment : "Hygiene Cleaning") +
        selectField("Lead status", "status", LEAD_STATUSES, lead ? lead.status : "New") +
        selectField("Assigned team member", "assignedTo", state.data.settings.team.map(function (member) { return member.id; }), lead ? lead.assignedTo : state.data.settings.team[0].id, state.data.settings.team.map(function (member) { return member.name; })) +
        '<div class="field full"><label for="notes">Internal note</label><textarea id="notes" name="notes" placeholder="Optional note for the care team"></textarea></div>' +
        '<div class="form-actions full"><button class="btn btn-secondary" type="button" id="cancelModal">Cancel</button><button class="btn btn-primary" type="submit">' + (lead ? "Save changes" : "Create lead") + "</button></div>" +
      "</form>"
    );
    document.getElementById("cancelModal").addEventListener("click", closeModal);
    document.getElementById("leadForm").addEventListener("submit", function (event) {
      event.preventDefault();
      saveLeadForm(event.target, lead);
    });
  }

  function saveLeadForm(form, existing) {
    const payload = {
      name: form.name.value.trim(),
      email: form.email.value.trim(),
      phone: form.phone.value.trim(),
      source: form.source.value,
      treatment: form.treatment.value,
      status: form.status.value,
      assignedTo: form.assignedTo.value
    };
    if (!payload.name || !payload.email || !payload.phone) {
      showToast("Name, email, and phone are required.", "error");
      return;
    }
    if (existing) {
      Object.assign(existing, payload);
      existing.lastContact = nowISO();
      addLeadActivity(existing, "status", "Lead details updated for " + existing.name + ".");
      if (form.notes.value.trim()) addNoteToLead(existing, form.notes.value.trim());
      closeModal();
      persistAndRefresh("Lead updated.");
      return;
    }
    const created = {
      id: uid("ld"),
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      source: payload.source,
      treatment: payload.treatment,
      status: payload.status,
      lastContact: nowISO(),
      dateReceived: nowISO(),
      assignedTo: payload.assignedTo,
      notes: [],
      activities: [],
      interactions: []
    };
    if (form.notes.value.trim()) addNoteToLead(created, form.notes.value.trim());
    addLeadActivity(created, "inquiry", "New inquiry created for " + created.name + ".");
    state.data.leads.unshift(created);
    closeModal();
    persistAndRefresh("New lead added.");
    openLeadPanel(created.id);
  }

  function openAppointmentForm(appointmentId) {
    const current = appointmentId ? findAppointment(appointmentId) : null;
    const leadOptions = state.data.leads.map(function (lead) { return lead.id; });
    const leadLabels = state.data.leads.map(function (lead) { return lead.name; });
    openModal(current ? "Edit appointment" : "Add appointment",
      '<form id="apptForm" class="form-grid">' +
        selectField("Patient", "leadId", leadOptions, current ? current.leadId : (state.data.leads[0] && state.data.leads[0].id), leadLabels) +
        field("Appointment date", "date", current ? current.date : todayISO(), "date", true) +
        field("Appointment time", "time", current ? current.time : "09:00", "time", true) +
        selectField("Treatment type", "treatment", TREATMENTS, current ? current.treatment : "Hygiene Cleaning") +
        selectField("Appointment status", "status", APPT_STATUSES, current ? current.status : "Scheduled") +
        '<div class="field full"><label for="apptNotes">Notes</label><textarea id="apptNotes" name="notes">' + escapeHtml(current ? current.notes : "") + "</textarea></div>" +
        '<div class="form-actions full"><button class="btn btn-secondary" type="button" id="cancelModal">Cancel</button><button class="btn btn-primary" type="submit">' + (current ? "Save appointment" : "Create appointment") + "</button></div>" +
      "</form>"
    );
    document.getElementById("cancelModal").addEventListener("click", closeModal);
    document.getElementById("apptForm").addEventListener("submit", function (event) {
      event.preventDefault();
      saveAppointmentForm(event.target, current);
    });
  }

  function saveAppointmentForm(form, existing) {
    const lead = findLead(form.leadId.value);
    if (!lead) {
      showToast("Select a patient before saving.", "error");
      return;
    }
    const payload = {
      leadId: lead.id,
      patientName: lead.name,
      date: form.date.value,
      time: form.time.value,
      treatment: form.treatment.value,
      status: form.status.value,
      notes: form.notes.value.trim()
    };
    if (!payload.date || !payload.time) {
      showToast("Date and time are required.", "error");
      return;
    }
    if (existing) {
      Object.assign(existing, payload);
      addLeadActivity(lead, "appointment", "Appointment updated for " + lead.name + ".");
      closeModal();
      persistAndRefresh("Appointment updated.");
      return;
    }
    payload.id = uid("ap");
    state.data.appointments.push(payload);
    if (lead.status !== "Won" && lead.status !== "Lost") {
      lead.status = "Appointment Booked";
    }
    lead.lastContact = nowISO();
    addLeadActivity(lead, "appointment", "Appointment booked for " + lead.name + " on " + formatDate(payload.date) + ".");
    closeModal();
    persistAndRefresh("Appointment created.");
  }

  function openComposeModal(leadId, channel) {
    const lead = findLead(leadId);
    if (!lead) return;
    const isSms = channel === "sms";
    openModal(isSms ? "Send SMS" : "Send Email",
      '<div class="sim-banner">Simulated communication — no real ' + (isSms ? "SMS" : "email") + " will be sent.</div>" +
      '<form id="composeForm" class="stack-form">' +
        field(isSms ? "To phone" : "To email", "to", isSms ? lead.phone : lead.email) +
        (isSms ? "" : field("Subject", "subject", "Following up from " + state.data.settings.practiceName)) +
        '<div class="field"><label for="message">Message</label><textarea id="message" name="message" required>' +
          (isSms
            ? "Hi " + lead.name.split(" ")[0] + ", this is " + state.data.settings.practiceName + ". We received your inquiry about " + lead.treatment.toLowerCase() + " and would be happy to help you schedule a visit."
            : "Hello " + lead.name.split(" ")[0] + ",\n\nThank you for contacting " + state.data.settings.practiceName + ". We would be glad to help with " + lead.treatment.toLowerCase() + ". Reply to this email or call " + state.data.settings.phone + " to book a convenient time.\n\nBest regards,\n" + state.data.settings.practiceName) +
        "</textarea></div>" +
        '<div class="form-actions"><button class="btn btn-secondary" type="button" id="cancelModal">Cancel</button><button class="btn btn-primary" type="submit">Send simulated ' + (isSms ? "SMS" : "email") + "</button></div>" +
      "</form>"
    );
    document.getElementById("cancelModal").addEventListener("click", closeModal);
    document.getElementById("composeForm").addEventListener("submit", function (event) {
      event.preventDefault();
      const message = event.target.message.value.trim();
      if (!message) {
        showToast("Enter a message before sending.", "error");
        return;
      }
      lead.lastContact = nowISO();
      addLeadActivity(lead, isSms ? "sms" : "email", "Simulated " + (isSms ? "SMS" : "email") + " sent to " + lead.name + ".");
      closeModal();
      persistAndRefresh("Simulated " + (isSms ? "SMS" : "email") + " sent successfully.");
    });
  }

  function openNoteModal(leadId) {
    openModal("Add Note",
      '<form id="noteForm" class="stack-form">' +
        '<div class="field"><label for="noteText">Internal note</label><textarea id="noteText" name="noteText" required placeholder="Add context for the care team"></textarea></div>' +
        '<div class="form-actions"><button class="btn btn-secondary" type="button" id="cancelModal">Cancel</button><button class="btn btn-primary" type="submit">Save note</button></div>' +
      "</form>"
    );
    document.getElementById("cancelModal").addEventListener("click", closeModal);
    document.getElementById("noteForm").addEventListener("submit", function (event) {
      event.preventDefault();
      const lead = findLead(leadId);
      const text = event.target.noteText.value.trim();
      if (!lead || !text) {
        showToast("Enter a note before saving.", "error");
        return;
      }
      addNoteToLead(lead, text);
      addLeadActivity(lead, "note", "Internal note added for " + lead.name + ".");
      closeModal();
      persistAndRefresh("Note added.");
    });
  }

  function openFollowUpModal(leadId) {
    const lead = findLead(leadId);
    if (!lead) return;
    openModal("Schedule Follow-up",
      '<form id="followForm" class="form-grid">' +
        field("Due date", "dueDate", dateOffset(1), "date", true) +
        '<div class="field full"><label for="title">Task</label><input id="title" name="title" required value="Follow up with ' + escapeAttr(lead.name) + '"></div>' +
        selectField("Assigned team member", "assignedTo", state.data.settings.team.map(function (member) { return member.id; }), lead.assignedTo, state.data.settings.team.map(function (member) { return member.name; })) +
        '<div class="form-actions full"><button class="btn btn-secondary" type="button" id="cancelModal">Cancel</button><button class="btn btn-primary" type="submit">Schedule follow-up</button></div>' +
      "</form>"
    );
    document.getElementById("cancelModal").addEventListener("click", closeModal);
    document.getElementById("followForm").addEventListener("submit", function (event) {
      event.preventDefault();
      state.data.followUps.push({
        id: uid("fu"),
        leadId: lead.id,
        patientName: lead.name,
        dueDate: event.target.dueDate.value,
        title: event.target.title.value.trim(),
        status: "Pending",
        assignedTo: event.target.assignedTo.value
      });
      if (lead.status === "New" || lead.status === "Contacted") lead.status = "Follow-up";
      addLeadActivity(lead, "followup", "Follow-up scheduled for " + lead.name + ".");
      closeModal();
      persistAndRefresh("Follow-up scheduled.");
    });
  }

  function confirmDeleteLead(leadId) {
    const lead = findLead(leadId);
    if (!lead) return;
    openModal("Delete lead",
      "<p>Delete <strong>" + escapeHtml(lead.name) + "</strong> from this demo? Related appointments and follow-up tasks will also be removed.</p>" +
      '<div class="form-actions"><button class="btn btn-secondary" type="button" id="cancelModal">Cancel</button><button class="btn btn-danger" type="button" id="confirmDeleteLead">Delete lead</button></div>'
    );
    document.getElementById("cancelModal").addEventListener("click", closeModal);
    document.getElementById("confirmDeleteLead").addEventListener("click", function () {
      state.data.leads = state.data.leads.filter(function (item) { return item.id !== leadId; });
      state.data.appointments = state.data.appointments.filter(function (item) { return item.leadId !== leadId; });
      state.data.followUps = state.data.followUps.filter(function (item) { return item.leadId !== leadId; });
      if (state.selectedLeadId === leadId) closeLeadPanel();
      closeModal();
      persistAndRefresh("Lead deleted.");
    });
  }

  function confirmDeleteAppointment(appointmentId) {
    const appointment = findAppointment(appointmentId);
    if (!appointment) return;
    openModal("Delete appointment",
      "<p>Delete the appointment for <strong>" + escapeHtml(appointment.patientName) + "</strong> on " + formatDate(appointment.date) + "?</p>" +
      '<div class="form-actions"><button class="btn btn-secondary" type="button" id="cancelModal">Cancel</button><button class="btn btn-danger" type="button" id="confirmDeleteAppt">Delete appointment</button></div>'
    );
    document.getElementById("cancelModal").addEventListener("click", closeModal);
    document.getElementById("confirmDeleteAppt").addEventListener("click", function () {
      state.data.appointments = state.data.appointments.filter(function (item) { return item.id !== appointmentId; });
      closeModal();
      persistAndRefresh("Appointment deleted.");
    });
  }

  function confirmReset() {
    openModal("Reset demo data",
      "<p>This restores the original fictional patients, appointments, workflows, and practice settings. Changes made during this demo will be cleared.</p>" +
      '<div class="form-actions"><button class="btn btn-secondary" type="button" id="cancelModal">Cancel</button><button class="btn btn-danger" type="button" id="confirmResetBtn">Reset Demo Data</button></div>'
    );
    document.getElementById("cancelModal").addEventListener("click", closeModal);
    document.getElementById("confirmResetBtn").addEventListener("click", function () {
      state.data = createSeedData();
      state.leadQuery = "";
      state.leadStatus = "all";
      state.leadSource = "all";
      state.weekOffset = 0;
      state.analyticsRange = "all";
      els.globalSearch.value = "";
      closeLeadPanel();
      closeModal();
      persistAndRefresh("Demo data restored.");
      navigate("dashboard");
    });
  }

  function openModal(title, body) {
    els.modalTitle.textContent = title;
    els.modalBody.innerHTML = body;
    els.modalRoot.hidden = false;
  }

  function closeModal() {
    els.modalRoot.hidden = true;
    els.modalBody.innerHTML = "";
  }

  /* ---------- Domain actions ---------- */

  function updateLeadStatus(leadId, status) {
    const lead = findLead(leadId);
    if (!lead || !status || lead.status === status) return;
    lead.status = status;
    lead.lastContact = nowISO();
    addLeadActivity(lead, "status", lead.name + " moved to " + pipelineLabel(status) + ".");
    persistAndRefresh("Lead status updated to " + status + ".");
  }

  function addNoteToLead(lead, text) {
    lead.notes.push({ id: uid("nt"), text: text, at: nowISO() });
  }

  function addLeadActivity(lead, type, message) {
    const entry = { id: uid("ac"), type: type, message: message, at: nowISO() };
    lead.activities = lead.activities || [];
    lead.interactions = lead.interactions || [];
    lead.activities.unshift(entry);
    lead.interactions.unshift(entry);
    state.data.activities.unshift({
      id: entry.id,
      leadId: lead.id,
      type: type,
      message: message,
      at: entry.at
    });
  }

  function runWorkflow(workflowId) {
    const workflow = state.data.workflows.find(function (item) { return item.id === workflowId; });
    if (!workflow) return;
    if (!workflow.active) {
      showToast("Activate this workflow before running the demo.", "error");
      return;
    }

    let target = null;
    if (workflow.id === "wf-1") {
      target = state.data.leads.find(function (lead) { return lead.status === "New"; }) || state.data.leads[0];
    } else if (workflow.id === "wf-2") {
      const appointment = upcomingAppointments()[0];
      target = appointment ? findLead(appointment.leadId) : state.data.leads.find(function (lead) { return lead.status === "Appointment Booked"; });
    } else {
      target = state.data.leads.find(function (lead) { return lead.status === "Follow-up"; }) || state.data.leads[0];
    }

    if (!target) {
      showToast("Add a lead before running this workflow.", "error");
      return;
    }

    const details = {
      "wf-1": "Simulated welcome SMS, overview email, and 24-hour staff task for " + target.name + ".",
      "wf-2": "Simulated confirmation and reminder messages for " + target.name + ".",
      "wf-3": "Simulated reactivation message and team notification for " + target.name + "."
    };

    if (workflow.id === "wf-1") {
      target.status = target.status === "New" ? "Contacted" : target.status;
      state.data.followUps.push({
        id: uid("fu"),
        leadId: target.id,
        patientName: target.name,
        dueDate: dateOffset(1),
        title: "Staff follow-up after new inquiry",
        status: "Pending",
        assignedTo: target.assignedTo
      });
    }

    if (workflow.id === "wf-3") {
      state.data.followUps.push({
        id: uid("fu"),
        leadId: target.id,
        patientName: target.name,
        dueDate: todayISO(),
        title: "Call inactive lead after reactivation message",
        status: "Pending",
        assignedTo: target.assignedTo
      });
    }

    target.lastContact = nowISO();
    addLeadActivity(target, "workflow", workflow.name + " simulated for " + target.name + ".");
    state.data.simulationLog.push({
      id: uid("sl"),
      title: workflow.name + " completed",
      detail: details[workflow.id],
      at: nowISO()
    });
    persistAndRefresh(workflow.name + " simulated successfully.");
  }

  /* ---------- Charts ---------- */

  function drawLineChart(canvasId, points) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = prepareCanvas(canvas);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const padding = { top: 16, right: 12, bottom: 28, left: 28 };
    const max = Math.max.apply(null, points.map(function (point) { return point.count; }).concat([1]));
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = "#e4eaf2";
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      const y = padding.top + ((height - padding.top - padding.bottom) / 3) * i;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();
    }
    const coords = points.map(function (point, index) {
      return {
        x: padding.left + ((width - padding.left - padding.right) / Math.max(points.length - 1, 1)) * index,
        y: height - padding.bottom - ((height - padding.top - padding.bottom) * (point.count / max))
      };
    });
    ctx.beginPath();
    coords.forEach(function (point, index) {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.lineTo(coords[coords.length - 1].x, height - padding.bottom);
    ctx.lineTo(coords[0].x, height - padding.bottom);
    ctx.closePath();
    ctx.fillStyle = "rgba(37, 99, 235, 0.12)";
    ctx.fill();
    ctx.beginPath();
    coords.forEach(function (point, index) {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    coords.forEach(function (point) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#2563eb";
      ctx.fill();
    });
    ctx.fillStyle = "#5b6b80";
    ctx.font = "11px sans-serif";
    points.forEach(function (point, index) {
      if (index % 2 !== 0 && points.length > 8) return;
      const x = padding.left + ((width - padding.left - padding.right) / Math.max(points.length - 1, 1)) * index;
      ctx.fillText(point.date.slice(5), x - 10, height - 8);
    });
  }

  function drawBarChart(canvasId, points) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = prepareCanvas(canvas);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const padding = { top: 16, right: 12, bottom: 28, left: 28 };
    const max = Math.max.apply(null, points.map(function (point) { return point.count; }).concat([1]));
    const slot = (width - padding.left - padding.right) / points.length;
    ctx.clearRect(0, 0, width, height);
    points.forEach(function (point, index) {
      const barHeight = ((height - padding.top - padding.bottom) * (point.count / max));
      const x = padding.left + slot * index + slot * 0.22;
      const y = height - padding.bottom - barHeight;
      ctx.fillStyle = "#2563eb";
      roundRect(ctx, x, y, slot * 0.56, Math.max(barHeight, 2), 6);
      ctx.fill();
      ctx.fillStyle = "#5b6b80";
      ctx.font = "11px sans-serif";
      ctx.fillText(point.label, x, height - 8);
    });
  }

  function prepareCanvas(canvas) {
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 600;
    const height = canvas.clientHeight || 240;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return ctx;
  }

  function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
  }

  /* ---------- Events and helpers ---------- */

  function bindPageActions(root) {
    root.querySelectorAll("[data-goto]").forEach(function (btn) {
      btn.addEventListener("click", function () { navigate(btn.getAttribute("data-goto")); });
    });
    root.querySelectorAll("[data-open-lead]").forEach(function (btn) {
      btn.addEventListener("click", function (event) {
        event.stopPropagation();
        openLeadPanel(btn.getAttribute("data-open-lead"));
      });
    });
    root.querySelectorAll("[data-edit-lead]").forEach(function (btn) {
      btn.addEventListener("click", function (event) {
        event.stopPropagation();
        openLeadForm(btn.getAttribute("data-edit-lead"));
      });
    });
    root.querySelectorAll("[data-delete-lead]").forEach(function (btn) {
      btn.addEventListener("click", function (event) {
        event.stopPropagation();
        confirmDeleteLead(btn.getAttribute("data-delete-lead"));
      });
    });
    root.querySelectorAll("[data-sort]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const key = btn.getAttribute("data-sort");
        if (state.leadSort.key === key) state.leadSort.dir = state.leadSort.dir === "asc" ? "desc" : "asc";
        else {
          state.leadSort.key = key;
          state.leadSort.dir = "asc";
        }
        renderLeads();
      });
    });
    root.querySelectorAll("[data-edit-appt]").forEach(function (btn) {
      btn.addEventListener("click", function () { openAppointmentForm(btn.getAttribute("data-edit-appt")); });
    });
    root.querySelectorAll("[data-delete-appt]").forEach(function (btn) {
      btn.addEventListener("click", function () { confirmDeleteAppointment(btn.getAttribute("data-delete-appt")); });
    });
    root.querySelectorAll("[data-appt-status]").forEach(function (select) {
      select.addEventListener("change", function () {
        const appointment = findAppointment(select.getAttribute("data-appt-status"));
        if (!appointment) return;
        appointment.status = select.value;
        const lead = findLead(appointment.leadId);
        if (lead) addLeadActivity(lead, "appointment", appointment.patientName + " appointment marked " + appointment.status + ".");
        persistAndRefresh("Appointment status updated.");
      });
    });
    root.querySelectorAll("[data-toggle-workflow]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const workflow = state.data.workflows.find(function (item) { return item.id === btn.getAttribute("data-toggle-workflow"); });
        if (!workflow) return;
        workflow.active = !workflow.active;
        persistAndRefresh(workflow.name + (workflow.active ? " activated." : " deactivated."));
      });
    });
    root.querySelectorAll("[data-run-workflow]").forEach(function (btn) {
      btn.addEventListener("click", function () { runWorkflow(btn.getAttribute("data-run-workflow")); });
    });
    root.querySelectorAll("[data-complete-followup]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const task = state.data.followUps.find(function (item) { return item.id === btn.getAttribute("data-complete-followup"); });
        if (!task) return;
        task.status = "Completed";
        const lead = findLead(task.leadId);
        if (lead) addLeadActivity(lead, "followup", "Follow-up completed for " + lead.name + ".");
        persistAndRefresh("Follow-up marked complete.");
      });
    });
  }

  function pageEl(name) {
    return document.getElementById("page-" + name);
  }

  function findLead(id) {
    return state.data.leads.find(function (lead) { return lead.id === id; });
  }

  function findAppointment(id) {
    return state.data.appointments.find(function (item) { return item.id === id; });
  }

  function teamName(id) {
    const member = state.data.settings.team.find(function (item) { return item.id === id; });
    return member ? member.name : "Unassigned";
  }

  function pipelineLabel(status) {
    const stage = PIPELINE_STAGES.find(function (item) { return item.status === status; });
    return stage ? stage.label : status;
  }

  function statusBadge(status, extraClass) {
    const map = {
      New: "badge-new",
      Contacted: "badge-contacted",
      "Follow-up": "badge-followup",
      "Appointment Booked": "badge-booked",
      Won: "badge-won",
      Lost: "badge-lost",
      Scheduled: "badge-scheduled",
      Confirmed: "badge-confirmed",
      Completed: "badge-completed",
      Cancelled: "badge-cancelled",
      "No-show": "badge-noshow",
      Pending: "badge-pending"
    };
    return '<span class="badge ' + (extraClass || map[status] || "badge-new") + '">' + escapeHtml(status) + "</span>";
  }

  function options(values, selected, labels) {
    return values.map(function (value, index) {
      const label = labels ? labels[index] : value;
      return '<option value="' + escapeAttr(value) + '"' + (value === selected ? " selected" : "") + ">" + escapeHtml(label) + "</option>";
    }).join("");
  }

  function field(label, name, value, type, required) {
    return '<div class="field"><label for="' + name + '">' + label + '</label><input id="' + name + '" name="' + name + '" type="' + (type || "text") + '" value="' + escapeAttr(value || "") + '"' + (required ? " required" : "") + "></div>";
  }

  function selectField(label, name, values, selected, labels) {
    return '<div class="field"><label for="' + name + '">' + label + '</label><select id="' + name + '" name="' + name + '">' + options(values, selected, labels) + "</select></div>";
  }

  function emptyState(title, text) {
    return '<div class="empty-state"><strong>' + title + "</strong>" + text + "</div>";
  }

  function updatePracticeChrome() {
    const name = state.data.settings.practiceName;
    els.sidebarPracticeName.textContent = name;
    els.sidebarPracticeInitials.textContent = initials(name);
  }

  function openSidebar() {
    els.sidebar.classList.add("is-open");
    els.sidebarBackdrop.hidden = false;
  }

  function closeSidebar() {
    els.sidebar.classList.remove("is-open");
    els.sidebarBackdrop.hidden = true;
  }

  function showToast(message, tone) {
    const toast = document.createElement("div");
    toast.className = "toast " + (tone || "");
    toast.textContent = message;
    els.toastStack.appendChild(toast);
    setTimeout(function () { toast.remove(); }, 3200);
  }

  function byDateDesc(a, b) {
    return String(b.at).localeCompare(String(a.at));
  }

  function uid(prefix) {
    return prefix + "-" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function todayISO() {
    return dateOffset(0);
  }

  function dateOffset(days) {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + days);
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function isoDaysAgo(days, hour) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    date.setHours(hour || 10, 15, 0, 0);
    return date.toISOString();
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function weekDays(offset) {
    const start = new Date();
    start.setHours(12, 0, 0, 0);
    const day = start.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    start.setDate(start.getDate() + diff + offset * 7);
    return Array.from({ length: 7 }).map(function (_, index) {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const iso = date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
      return {
        iso: iso,
        label: date.toLocaleDateString("en-US", { weekday: "short" }),
        dayNum: date.getDate()
      };
    });
  }

  function formatDate(value) {
    if (!value) return "—";
    const date = value.length === 10 ? new Date(value + "T12:00:00") : new Date(value);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function formatTime(value) {
    const parts = String(value).split(":");
    const date = new Date();
    date.setHours(Number(parts[0]), Number(parts[1] || 0), 0, 0);
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }

  function formatDateTime(value) {
    return new Date(value).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function initials(name) {
    return name.split(" ").filter(Boolean).slice(0, 2).map(function (part) { return part[0]; }).join("").toUpperCase();
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/'/g, "&#39;");
  }
})();
