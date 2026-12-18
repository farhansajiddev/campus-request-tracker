// api.test.js: tests for the REST API, covering normal and unauthorized operations.
//   npm test
// Uses a separate test database (MONGODB_URI_TEST), which is wiped and re-seeded first.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test"; // must be set before the app's config is loaded

const { default: request } = await import("supertest");
const { createApp } = await import("../src/app.js");
const { connectDB, disconnectDB } = await import("../src/db.js");
const { seed, DEMO_PASSWORD } = await import("../scripts/seed.js");

const app = createApp();
const agents = {};

async function loginAs(email) {
  const agent = request.agent(app); // keeps the login cookie between requests
  const res = await agent.post("/api/auth/login").send({ email, password: DEMO_PASSWORD });
  assert.equal(res.status, 200, `login failed for ${email}`);
  return agent;
}

const validRequest = {
  title: "Ceiling fan making loud noise",
  category: "Electrical",
  building: "Academic Block B",
  room: "B-210",
  priority: "Low",
  safety: true,
  description: "The fan in the middle row rattles loudly and wobbles at full speed.",
  visitDate: ""
};

let newId;          // created in the tests below
let ayeshaRequestId; // REQ-1001, owned by Ayesha
let farhanOpenId;    // REQ-1006, owned by Farhan, Open

before(async () => {
  await connectDB();
  await seed({ quiet: true });
  agents.farhan = await loginAs("farhan.sajid@campus.edu.pk");
  agents.ayesha = await loginAs("ayesha.khan@campus.edu.pk");
  agents.staff = await loginAs("facilities@campus.edu.pk");

  const { body } = await agents.farhan.get("/api/requests?limit=100");
  ayeshaRequestId = body.data.find(r => r.code === "REQ-1001").id;
  farhanOpenId = body.data.find(r => r.code === "REQ-1006").id;
});

after(async () => {
  await disconnectDB();
});

describe("Authentication", () => {
  test("guest cannot read requests (401)", async () => {
    const res = await request(app).get("/api/requests");
    assert.equal(res.status, 401);
    assert.equal(res.body.ok, false);
  });

  test("wrong password is rejected (401) with a generic message", async () => {
    const res = await request(app).post("/api/auth/login")
      .send({ email: "farhan.sajid@campus.edu.pk", password: "wrong-password1" });
    assert.equal(res.status, 401);
    assert.match(res.body.error, /incorrect/);
  });

  test("register validates input on the server (422)", async () => {
    const res = await request(app).post("/api/auth/register")
      .send({ name: "A", email: "someone@gmail.com", password: "short" });
    assert.equal(res.status, 422);
    assert.deepEqual(Object.keys(res.body.fields).sort(), ["email", "name", "password"]);
  });

  test("register refuses an email that is already used (409)", async () => {
    const res = await request(app).post("/api/auth/register")
      .send({ name: "Another Farhan", email: "farhan.sajid@campus.edu.pk", password: "Password123" });
    assert.equal(res.status, 409);
  });

  test("register creates a student even if 'staff' is requested (201)", async () => {
    const agent = request.agent(app);
    const res = await agent.post("/api/auth/register")
      .send({ name: "New Student", email: "new.student@campus.edu.pk", password: "Password123", role: "staff" });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.role, "student");
    assert.ok(res.headers["set-cookie"][0].includes("HttpOnly"), "cookie must be httpOnly");
    const me = await agent.get("/api/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.body.data.email, "new.student@campus.edu.pk");
  });

  test("password hashes are never sent to the client", async () => {
    const res = await agents.farhan.get("/api/auth/me");
    assert.equal(res.status, 200);
    assert.equal(res.body.data.passwordHash, undefined);
    assert.ok(!JSON.stringify(res.body).includes("$2"), "no bcrypt hash in the response");
  });
});

describe("Reading, searching and the summary view", () => {
  test("lists the 8 seeded requests with paging info (200)", async () => {
    const res = await agents.farhan.get("/api/requests");
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 8);
    assert.equal(res.body.meta.total, 8);
  });

  test("filters by status, overdue and search text", async () => {
    const open = await agents.farhan.get("/api/requests?status=Open");
    assert.ok(open.body.data.length > 0 && open.body.data.every(r => r.status === "Open"));

    const overdue = await agents.farhan.get("/api/requests?overdue=true");
    assert.equal(overdue.body.data.length, 3);
    assert.ok(overdue.body.data.every(r => r.isOverdue));

    const search = await agents.farhan.get("/api/requests?q=projector");
    assert.deepEqual(search.body.data.map(r => r.code), ["REQ-1001"]);

    const byCode = await agents.farhan.get("/api/requests?q=REQ-1004");
    assert.deepEqual(byCode.body.data.map(r => r.code), ["REQ-1004"]);
  });

  test("rejects unknown filter values (400)", async () => {
    const res = await agents.farhan.get("/api/requests?status=Done&limit=500");
    assert.equal(res.status, 400);
    assert.ok(res.body.fields.status && res.body.fields.limit);
  });

  test("summary view counts requests (200)", async () => {
    const res = await agents.staff.get("/api/requests/summary");
    assert.equal(res.status, 200);
    assert.equal(res.body.data.total, 8);
    assert.deepEqual(res.body.data.byStatus, { Open: 4, "In progress": 2, Resolved: 2 });
    assert.equal(res.body.data.overdue, 3);
  });

  test("bad id gives 400, unknown id gives 404", async () => {
    assert.equal((await agents.farhan.get("/api/requests/not-an-id")).status, 400);
    assert.equal((await agents.farhan.get("/api/requests/64b000000000000000000000")).status, 404);
  });
});

describe("Creating and editing (normal operations)", () => {
  test("creates a request; safety forces Urgent (201)", async () => {
    const res = await agents.farhan.post("/api/requests").send(validRequest);
    assert.equal(res.status, 201);
    assert.equal(res.body.data.code, "REQ-1009");
    assert.equal(res.body.data.priority, "Urgent");
    assert.equal(res.body.data.status, "Open");
    assert.match(res.headers.location, /\/api\/requests\//);
    newId = res.body.data.id;
  });

  test("invalid or missing input returns 422 with field errors", async () => {
    const res = await agents.farhan.post("/api/requests")
      .send({ title: "Hi", category: "Nope", room: "<b>", description: "short", visitDate: "2020-01-01" });
    assert.equal(res.status, 422);
    for (const field of ["title", "category", "building", "room", "description", "priority", "visitDate"]) {
      assert.ok(res.body.fields[field], `expected an error for ${field}`);
    }
  });

  test("duplicate room + category is blocked (409), ignoring letter case", async () => {
    const res = await agents.ayesha.post("/api/requests").send({ ...validRequest, room: "b-210" });
    assert.equal(res.status, 409);
    assert.equal(res.body.duplicateCode, "REQ-1009");
  });

  test("body that is not JSON is refused (415)", async () => {
    const res = await agents.farhan.post("/api/requests").type("form").send("title=hello");
    assert.equal(res.status, 415);
  });

  test("malformed JSON gives 400", async () => {
    const res = await agents.farhan.post("/api/requests").set("Content-Type", "application/json").send("{not json");
    assert.equal(res.status, 400);
  });

  test("owner edits own Open request (200) and it is logged", async () => {
    const res = await agents.farhan.patch(`/api/requests/${newId}`)
      .send({ ...validRequest, safety: false, priority: "Medium", title: "Ceiling fan wobbling badly" });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.title, "Ceiling fan wobbling badly");
    assert.equal(res.body.data.priority, "Medium");
    assert.equal(res.body.data.activity.at(-1).type, "edited");
  });

  test("owner comments on own request (201)  [new feature]", async () => {
    const res = await agents.farhan.post(`/api/requests/${newId}/comments`).send({ text: "It gets worse after 2pm." });
    assert.equal(res.status, 201);
    const last = res.body.data.activity.at(-1);
    assert.equal(last.type, "comment");
    assert.equal(last.by.name, "Farhan Sajid");
  });

  test("empty comment is rejected (422)", async () => {
    const res = await agents.farhan.post(`/api/requests/${newId}/comments`).send({ text: " " });
    assert.equal(res.status, 422);
  });
});

describe("Unauthorized operations", () => {
  test("student cannot edit another student's request (403)", async () => {
    const res = await agents.farhan.patch(`/api/requests/${ayeshaRequestId}`).send(validRequest);
    assert.equal(res.status, 403);
  });

  test("student cannot change status (403)", async () => {
    const res = await agents.farhan.patch(`/api/requests/${newId}/status`).send({ status: "Resolved" });
    assert.equal(res.status, 403);
  });

  test("student cannot delete another student's request (403)", async () => {
    const res = await agents.farhan.delete(`/api/requests/${ayeshaRequestId}`);
    assert.equal(res.status, 403);
  });

  test("student cannot comment on another student's request (403)", async () => {
    const res = await agents.ayesha.post(`/api/requests/${newId}/comments`).send({ text: "Hello there" });
    assert.equal(res.status, 403);
  });

  test("a request from another website is blocked (403)", async () => {
    const res = await agents.farhan.post("/api/requests")
      .set("Origin", "https://evil.example").send({ ...validRequest, room: "Z-9" });
    assert.equal(res.status, 403);
  });
});

describe("Staff workflow", () => {
  test("staff moves a request to In progress with a note (200)", async () => {
    const res = await agents.staff.patch(`/api/requests/${newId}/status`)
      .send({ status: "In progress", note: "Electrician booked for tomorrow." });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, "In progress");
    const last = res.body.data.activity.at(-1);
    assert.deepEqual([last.type, last.from, last.to], ["status", "Open", "In progress"]);
  });

  test("unknown status gives 422; same status gives 409", async () => {
    assert.equal((await agents.staff.patch(`/api/requests/${newId}/status`).send({ status: "Done" })).status, 422);
    assert.equal((await agents.staff.patch(`/api/requests/${newId}/status`).send({ status: "In progress" })).status, 409);
  });

  test("owner can no longer edit once work has started (403)", async () => {
    const res = await agents.farhan.patch(`/api/requests/${newId}`).send(validRequest);
    assert.equal(res.status, 403);
  });

  test("staff can comment on any request (201)", async () => {
    const res = await agents.staff.post(`/api/requests/${ayeshaRequestId}/comments`).send({ text: "We will check it today." });
    assert.equal(res.status, 201);
  });
});

describe("Deleting and logging out", () => {
  test("owner deletes own Open request (204), then it is gone (404)", async () => {
    assert.equal((await agents.farhan.delete(`/api/requests/${farhanOpenId}`)).status, 204);
    assert.equal((await agents.farhan.get(`/api/requests/${farhanOpenId}`)).status, 404);
  });

  test("staff can delete any request (204)", async () => {
    assert.equal((await agents.staff.delete(`/api/requests/${newId}`)).status, 204);
  });

  test("after logout the session no longer works (401)", async () => {
    const agent = await loginAs("hamza.ali@campus.edu.pk");
    assert.equal((await agent.post("/api/auth/logout").send({})).status, 204);
    assert.equal((await agent.get("/api/auth/me")).status, 401);
  });

  test("unknown API route gives 404 JSON", async () => {
    const res = await agents.farhan.get("/api/nothing-here");
    assert.equal(res.status, 404);
    assert.equal(res.body.ok, false);
  });
});
