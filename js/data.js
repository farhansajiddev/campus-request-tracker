"use strict";

/*
 * data.js: fixed lists and sample records.
 * Sample dates are stored as "daysAgo" so the demo always looks realistic,
 * whatever day you open it (app.js turns them into real dates).
 */

const CATEGORIES = [
  "Electrical",
  "Plumbing",
  "Internet / Wi-Fi",
  "HVAC (AC / heating)",
  "Furniture",
  "Cleaning",
  "Security"
];

const BUILDINGS = [
  "Academic Block A",
  "Academic Block B",
  "Library",
  "Boys Hostel 1",
  "Girls Hostel 1",
  "Cafeteria",
  "Sports Complex"
];

// Target response time (in days) for each priority
const SLA_DAYS = { Urgent: 1, High: 3, Medium: 7, Low: 14 };

// Eight student-created sample records
const SAMPLE_REQUESTS = [
  {
    id: "REQ-1001", title: "Projector not turning on",
    category: "Electrical", building: "Academic Block A", room: "A-104",
    priority: "High", status: "Open", safety: false, daysAgo: 5,
    reporter: "Ayesha Khan", email: "ayesha.khan@campus.edu.pk",
    description: "The ceiling projector shows no power light. Tried the remote and the wall switch. Lecture at 9am tomorrow."
  },
  {
    id: "REQ-1002", title: "Wi-Fi drops every few minutes",
    category: "Internet / Wi-Fi", building: "Boys Hostel 1", room: "Room 212",
    priority: "Medium", status: "In progress", safety: false, daysAgo: 3,
    reporter: "Hamza Ali", email: "hamza.ali@campus.edu.pk",
    description: "Connection to the hostel network disconnects roughly every five minutes on the second floor, all devices."
  },
  {
    id: "REQ-1003", title: "Water leaking under washroom sink",
    category: "Plumbing", building: "Girls Hostel 1", room: "Washroom 2F",
    priority: "High", status: "Resolved", safety: false, daysAgo: 9,
    reporter: "Mahnoor Iqbal", email: "mahnoor.iqbal@campus.edu.pk",
    description: "Pipe joint under the middle sink drips constantly and the floor stays wet. Someone may slip."
  },
  {
    id: "REQ-1004", title: "Sparking socket near study desks",
    category: "Electrical", building: "Library", room: "L2 Reading Hall",
    priority: "Urgent", status: "Open", safety: true, daysAgo: 2,
    reporter: "Usman Tariq", email: "usman.tariq@campus.edu.pk",
    description: "Wall socket by desk 14 sparked when a charger was plugged in. There is a burn mark. We taped a note on it."
  },
  {
    id: "REQ-1005", title: "AC blowing warm air",
    category: "HVAC (AC / heating)", building: "Academic Block B", room: "B-301",
    priority: "Medium", status: "Open", safety: false, daysAgo: 1,
    reporter: "Sana Javed", email: "sana.javed@campus.edu.pk",
    description: "The split AC runs but only blows room-temperature air. The room gets very stuffy during afternoon labs."
  },
  {
    id: "REQ-1006", title: "Broken chair in computer lab",
    category: "Furniture", building: "Academic Block A", room: "Lab 3",
    priority: "Low", status: "Open", safety: false, daysAgo: 10,
    reporter: "Bilal Ahmed", email: "bilal.ahmed@campus.edu.pk",
    description: "One of the rolling chairs at station 22 has a cracked base and tilts to one side. Moved it to the corner."
  },
  {
    id: "REQ-1007", title: "Overflowing bins near entrance",
    category: "Cleaning", building: "Cafeteria", room: "Main Hall",
    priority: "Medium", status: "Resolved", safety: false, daysAgo: 4,
    reporter: "Zainab Raza", email: "zainab.raza@campus.edu.pk",
    description: "Both bins at the main entrance were full by lunch and rubbish was spreading onto the floor."
  },
  {
    id: "REQ-1008", title: "Gate card reader not working",
    category: "Security", building: "Sports Complex", room: "Main Gate",
    priority: "High", status: "In progress", safety: false, daysAgo: 4,
    reporter: "Farhan Sajid", email: "farhan.sajid@campus.edu.pk",
    description: "The card reader at the main gate shows a red light for every card. The guard is opening the gate by hand."
  }
];
