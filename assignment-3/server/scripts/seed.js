// seed.js: reset the database to the demo data.
//   npm run seed
// WARNING: deletes all users and requests in the database named in MONGODB_URI.
// The 8 requests are the same core records as Assignments 1 and 2; dates are relative to today.
import bcrypt from "bcryptjs";
import { connectDB, disconnectDB } from "../src/db.js";
import { Counter } from "../src/models/Counter.js";
import { Request } from "../src/models/Request.js";
import { User } from "../src/models/User.js";
import { addDays, startOfDay } from "../src/utils/dates.js";

// Demo accounts only: test data, not anyone's real login
export const DEMO_PASSWORD = "Campus@123";

const USERS = {
  farhan: { name: "Farhan Sajid", email: "farhan.sajid@campus.edu.pk", role: "student" },
  ayesha: { name: "Ayesha Khan", email: "ayesha.khan@campus.edu.pk", role: "student" },
  hamza: { name: "Hamza Ali", email: "hamza.ali@campus.edu.pk", role: "student" },
  sana: { name: "Sana Javed", email: "sana.javed@campus.edu.pk", role: "student" },
  facilities: { name: "Facilities Office", email: "facilities@campus.edu.pk", role: "staff" }
};

const REQUESTS = [
  ["ayesha", "Projector not turning on", "Electrical", "Academic Block A", "A-104", "High", "Open", false, 5,
    "The ceiling projector shows no power light. Tried the remote and the wall switch. Lecture at 9am tomorrow."],
  ["hamza", "Wi-Fi drops every few minutes", "Internet / Wi-Fi", "Boys Hostel 1", "Room 212", "Medium", "In progress", false, 3,
    "Connection to the hostel network disconnects roughly every five minutes on the second floor, all devices."],
  ["sana", "Water leaking under washroom sink", "Plumbing", "Girls Hostel 1", "Washroom 2F", "High", "Resolved", false, 9,
    "Pipe joint under the middle sink drips constantly and the floor stays wet. Someone may slip."],
  ["farhan", "Sparking socket near study desks", "Electrical", "Library", "L2 Reading Hall", "Urgent", "Open", true, 2,
    "Wall socket by desk 14 sparked when a charger was plugged in. There is a burn mark. We taped a note on it."],
  ["sana", "AC blowing warm air", "HVAC (AC / heating)", "Academic Block B", "B-301", "Medium", "Open", false, 1,
    "The split AC runs but only blows room-temperature air. The room gets very stuffy during afternoon labs."],
  ["farhan", "Broken chair in computer lab", "Furniture", "Academic Block A", "Lab 3", "Low", "Open", false, 10,
    "One of the rolling chairs at station 22 has a cracked base and tilts to one side. Moved it to the corner."],
  ["ayesha", "Overflowing bins near entrance", "Cleaning", "Cafeteria", "Main Hall", "Medium", "Resolved", false, 4,
    "Both bins at the main entrance were full by lunch and rubbish was spreading onto the floor."],
  ["farhan", "Gate card reader not working", "Security", "Sports Complex", "Main Gate", "High", "In progress", false, 4,
    "The card reader at the main gate shows a red light for every card. The guard is opening the gate by hand."]
];

export async function seed({ quiet = false } = {}) {
  await Promise.all([User.deleteMany({}), Request.deleteMany({}), Counter.deleteMany({})]);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = {};
  for (const [key, info] of Object.entries(USERS)) {
    users[key] = await User.create({ ...info, passwordHash });
  }
  const staff = users.facilities;
  const by = user => ({ by: user._id, byName: user.name, byRole: user.role });

  // Saved one by one so each gets the next code (REQ-1001 ... REQ-1008)
  for (const [owner, title, category, building, room, priority, status, safety, daysAgo, description] of REQUESTS) {
    const created = addDays(startOfDay(), -daysAgo);
    created.setHours(9, 30);
    const activity = [{ type: "created", ...by(users[owner]), at: created }];
    if (status !== "Open") {
      activity.push({ type: "status", from: "Open", to: "In progress", text: "Technician assigned.", ...by(staff), at: addDays(created, 1) });
    }
    if (status === "Resolved") {
      activity.push({ type: "status", from: "In progress", to: "Resolved", text: "Fixed and checked.", ...by(staff), at: addDays(created, 2) });
    }
    if (title.startsWith("Wi-Fi")) {
      activity.push({ type: "comment", text: "It is worst between 9pm and midnight.", ...by(users[owner]), at: addDays(created, 2) });
    }
    await Request.create({
      owner: users[owner]._id, title, category, building, room, priority, status, safety, description,
      createdAt: created,
      resolvedAt: status === "Resolved" ? addDays(created, 2) : null,
      activity
    });
  }

  if (!quiet) {
    console.log(`Seeded ${Object.keys(USERS).length} demo users and ${REQUESTS.length} requests.`);
    console.log(`Demo password for every account: ${DEMO_PASSWORD}`);
  }
  return users;
}

// Run directly: npm run seed
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("seed.js")) {
  try {
    await connectDB();
    await seed();
  } catch (err) {
    console.error("Seeding failed:", err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}
