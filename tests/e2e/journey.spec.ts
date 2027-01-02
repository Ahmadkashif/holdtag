import { expect, type Page, test } from "@playwright/test";
import { RACK } from "../../src/engine/desk";
import { check, gate } from "../../src/engine/check";
import { PAY } from "../../src/product/choices";
import { sampleForm, samplePolicy } from "../../src/product/seed";
import { money, niceDate } from "../../src/product/words";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, quietLink, signIn, signUp } from "./helpers";

const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const errorsOn = (page: Page) => { const all: string[] = []; page.on("pageerror", (e) => all.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) all.push(m.text()); }); return all; };
const pdf = async (name: string, bytes: Uint8Array) => ({ name, mimeType: "application/pdf", buffer: Buffer.from(bytes) });
const csv = (name: string, rows: string[]) => ({ name, mimeType: "text/csv", buffer: Buffer.from(rows.join("\n")) });
const sample = async (page: Page) => { await page.goto("/"); await page.getByRole("button", { name: "Open the sample desk" }).click(); await page.waitForURL("**/app"); };
const never = /won't qualify|not eligible|don't qualify|do not qualify|ineligible|rejected/i;
/** Fills the three questions. */
async function three(page: Page, people: number, paid: string, pay: string, insured: boolean) {
  await page.getByLabel("How many people live in the household?").fill(String(people)); await page.getByLabel("How much comes in before tax?").fill(paid);
  await page.getByLabel("How often?").selectOption(pay); await page.getByRole("radio", { name: insured ? "Yes" : "No", exact: true }).check();
}

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});

test("an agency checks its first file, a patient applies, and the hospital gets a report", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const errors = errorsOn(page);
  await signUp(page);
  await expect(page.getByRole("heading", { name: "Set up your desk" })).toBeVisible(); await checkPage(page);
  // The agency's own notice.
  await page.getByRole("link", { name: "Add your agency" }).click();
  await page.getByLabel("Name shown before the patient is checked").fill("Example Accounts"); await expect(page.getByRole("figure", { name: "What they see first" })).toContainText("A message for you from Example Accounts"); await page.getByLabel("Full name of the agency").fill("Example Accounts Agency");
  const ag = page.locator("#agency"); await ag.getByLabel("Phone").fill("(555) 555-0142"); await ag.getByLabel("Your own notice to patients").fill("Made-up wording that stands in for the agency's notice.");
  await page.getByRole("button", { name: "Save agency details" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
  // The hospital, its policy and its form.
  await page.goto("/app/hospitals"); await page.getByLabel("Hospital's name").fill("Example General Hospital"); await page.getByLabel("State").selectOption("PA");
  await page.getByLabel("Assistance office phone").fill("(555) 555-0110"); await page.getByLabel("Papers the patient must add").fill("Two pay stubs");
  await page.getByRole("button", { name: "Add hospital" }).click(); await page.waitForURL("**/hospitals/**");
  await page.getByLabel("Policy (PDF)").setInputFiles(await pdf("policy.pdf", await samplePolicy("Example General Hospital", [["Federal poverty level", "Discount"], ["Up to 200%", "100%"], ["201% - 300%", "60%"]], ["You may apply for up to 240 days after the first billing statement."])));
  await page.getByRole("button", { name: "Read the policy" }).click();
  await expect(page.getByText("We found 2 lines")).toBeVisible(); await expect(page.locator("blockquote")).toHaveCount(2); await checkPage(page);
  await page.getByRole("button", { name: "Add a line" }).click(); const last = page.locator(".bands li").last(); await last.getByLabel(/^Income up to/).fill("250"); await last.getByLabel("Taken off, %").fill("80");
  await page.getByRole("button", { name: "Remove line 3" }).click();
  await page.getByRole("checkbox").check(); await page.getByRole("button", { name: "Approve these lines" }).click();
  await expect(page.getByText("Approved by Owner")).toBeVisible(); await expect(page.getByRole("cell", { name: "$31,920" })).toBeVisible();
  await page.getByLabel("Application form (PDF)").setInputFiles(await pdf("form.pdf", await sampleForm("Example General Hospital"))); await page.getByRole("button", { name: "Add the form" }).click();
  await expect(page.getByText(/boxes can be filled/)).toBeVisible();
  // The placement file, with a line that can't be used.
  await page.goto("/app/files");
  await page.getByLabel("Placement file (CSV)").setInputFiles(csv("june.csv", ["Acct,Guarantor name,Birth date,Amount due,First bill,Facility", `A-1,Jordan Sample,03/09/1980,"$2,340.00",${day(-40)},Example General Hospital`, `A-2,Riley Example,1975-12-01,880.50,${day(-300)},Example General Hospital`, "A-3,Casey Placeholder,not a day,100,,Example General Hospital"]));
  await expect(page.getByLabel("Account number")).toHaveValue("0"); await expect(page.getByText("1 line can't be added")).toBeVisible(); await checkPage(page);
  await page.getByRole("button", { name: "Add 2 accounts" }).click(); await expect(page.getByRole("heading", { name: "2 accounts added" })).toBeVisible();
  await page.getByRole("link", { name: "See the accounts" }).click(); await expect(page.getByRole("heading", { name: "1 patient to ask first" })).toBeVisible(); await checkPage(page);
  await page.getByRole("link", { name: "Jordan Sample" }).click(); await checkPage(page);
  await page.getByRole("button", { name: "Make a link" }).click(); const url = await page.locator("code").innerText();

  // The patient, on another device.
  const other = await browser.newContext(), patient = await other.newPage(), theirs = errorsOn(patient);
  expect((await patient.goto(url))!.headers()["x-robots-tag"]).toContain("noindex"); await quietLink(other.request, url);
  await expect(patient.getByRole("heading", { name: "A message for you from Example Accounts" })).toBeVisible();
  const before = await patient.content(); for (const secret of ["Jordan", "Example General", "2,340", "debt", "A-1"]) expect(before).not.toContain(secret);
  await checkPage(patient);
  const born = async (y: string) => { await patient.getByLabel("Month").fill("3"); await patient.getByLabel("Day").fill("9"); await patient.getByLabel("Year").fill(y); await patient.getByRole("button", { name: "Continue" }).click(); };
  await born("1981"); await expect(patient.getByRole("alert").filter({ hasText: /\w/ })).toBeVisible(); await born("1980");
  await expect(patient.getByText("$2,340")).toBeVisible(); await checkPage(patient);
  await three(patient, 4, "200", "month", true); await patient.getByLabel("How much comes in before tax?").fill("lots"); await patient.getByRole("button", { name: "See what the policy says" }).click(); await expect(patient.getByText("Give the income as a number")).toBeVisible();
  await three(patient, 4, "3,400", "month", true); await patient.getByRole("button", { name: "See what the policy says" }).click();
  await expect(patient.locator(".says")).toContainText("free care"); await checkPage(patient);
  await patient.getByLabel("Mailing address").fill("88 Example Road, Sampleton"); await patient.getByLabel("Type your name to sign").fill("Jordan Sample"); await patient.getByRole("button", { name: "Apply for help" }).click();
  await expect(patient.getByRole("heading", { name: "Your application has started" })).toBeVisible(); await checkPage(patient);
  const copy = patient.waitForEvent("download"); await patient.getByRole("link", { name: "Download my copy" }).click(); expect((await copy).suggestedFilename()).toMatch(/\.pdf$/);

  // Back at the agency: held, sent, decided, undone, decided again.
  await page.reload(); await expect(page.locator(".tag")).toContainText("On hold"); await checkPage(page);
  for (const name of ["Download the application", "The hospital's own form, filled in"]) { const got = page.waitForEvent("download"); await page.getByRole("link", { name }).click(); expect((await got).suggestedFilename()).toMatch(/\.pdf$/); }
  await page.getByLabel("How").selectOption({ label: "By fax" }); await page.getByRole("button", { name: "Mark as sent" }).click();
  await page.getByRole("radio", { name: "Took part of it off" }).check(); await page.getByLabel("Still owed, in dollars").fill("936"); await page.getByRole("button", { name: "Record the decision" }).click();
  await expect(page.locator(".letter .owes b")).toHaveText("$936"); await page.getByRole("button", { name: "Undo the decision" }).click(); await expect(page.locator(".tag")).toContainText("On hold");
  await page.getByRole("radio", { name: "Took the whole bill off" }).check(); await page.getByRole("button", { name: "Record the decision" }).click(); await expect(page.getByRole("heading", { name: "Closed, nothing owed" })).toBeVisible();
  await patient.reload(); await expect(patient.getByText("You owe nothing on this account.")).toBeVisible(); await other.close();
  await page.getByRole("link", { name: "Example General Hospital" }).click(); const report = page.waitForEvent("download"); await page.getByRole("link", { name: "Report for the hospital" }).click(); expect((await report).suggestedFilename()).toMatch(/\.pdf$/);
  await page.goto("/app/history"); await expect(page.getByText(/recorded the hospital's decision/).first()).toBeVisible();
  await page.goto("/app?find=riley"); await expect(page.getByRole("link", { name: "Riley Example" })).toBeVisible();
  // Taking a file away asks twice, because an application is in it.
  await page.goto("/app/files"); await page.getByRole("button", { name: "Delete", exact: true }).click(); await page.getByRole("button", { name: "Yes, delete" }).click(); await expect(page.getByRole("group", { name: /^Delete/ })).toBeVisible(); await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("None yet.")).toBeVisible();
  expect(errors).toEqual([]); expect(theirs).toEqual([]);
});

test("the home page gives the engine's own answer for every household, and never says no", async ({ page }) => {
  test.setTimeout(120_000); const errors = errorsOn(page); await page.goto("/");
  const cards = page.locator(".rack li"), set = (l: RegExp, v: number) => page.getByRole("slider", { name: l }).fill(String(v));
  for (let people = 1; people <= 8; people++) for (const income of [0, 40_000, 90_000, 160_000]) {
    await set(/^People/, people); await set(/^Income/, income);
    for (const [i, h] of RACK.entries()) { const c = check(h.policy, { people, income, insured: false }, h.balance); await expect(cards.nth(i)).toContainText(c.band ? money(c.left) : "Ask about large bills"); await expect(cards.nth(i)).not.toContainText(never); }
  }
  for (const days of [0, 120, 240, 245, 400]) { await set(/^Days/, days); for (const [i, h] of RACK.entries()) await expect(cards.nth(i).locator(".tag")).toContainText(gate(new Date(Date.parse("2026-07-01") - days * 864e5).toISOString().slice(0, 10), h.policy, true, "2026-07-01").gate === "ask" ? "Ask first" : "Days ran out"); }
  await checkPage(page);
  await page.goto("/pricing"); const vol = page.getByRole("slider"), top = Number(await vol.getAttribute("max"));
  for (let i = 0; i <= top; i++) { await vol.fill(String(i)); if (i < top) await expect(page.locator(".trays > li[data-fit]")).toHaveCount(1); else await expect(page.getByText("more than our largest plan")).toBeVisible(); }
  expect(errors).toEqual([]);
});

test("one family for each way of being paid, with and without insurance, asked on the phone", async ({ page }) => {
  test.setTimeout(120_000); await sample(page);
  const names = await page.locator(".mail h3 a").evaluateAll((all) => all.map((a) => a.getAttribute("href")!)); await page.goto(names[0]!);
  let first = true;
  for (const [pay, [, times]] of Object.entries(PAY)) for (const insured of [true, false]) for (const year of [30_000, 400_000]) {
    if (!first) await page.getByText("Change the answers").click();
    await three(page, 3, String(year / times), pay, insured);
    await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: first ? "Save the answers" : "Save the new answers" }).click()]); first = false;
    await expect(page.getByText(`${insured ? "with insurance" : "no insurance"}.`)).toBeVisible();
    const says = page.locator(".says"); await expect(says).toContainText(year < 100_000 ? "free care" : "The highest income line"); await expect(page.getByText("ask the hospital what it has")).toHaveCount(year < 100_000 ? 0 : 1); await expect(page.locator("main")).not.toContainText(never);
  }
  await checkPage(page);
  await page.getByLabel("Mailing address").fill("88 Example Road"); await page.getByRole("button", { name: "Start the application and hold the account" }).click(); await expect(page.locator(".tag")).toContainText("On hold");
  await expect(page.getByText("the patient still has to sign it")).toBeVisible();
});

test("links for a whole pile, no answer, asking again, and the wrong person", async ({ page, browser }) => {
  await sample(page);
  const id = (await page.locator(".mail h3 a").first().getAttribute("href"))!;
  const got = page.waitForEvent("download"); await page.getByRole("button", { name: /^Make \d+ links$/ }).click(); const stream = await (await got).createReadStream(); let text = ""; for await (const c of stream) text += c; const urls = text.match(/https?:\/\/[^",\s]+/g)!;
  expect(urls.length).toBeGreaterThan(4); await expect(page.getByRole("heading", { name: `${urls.length} links to send` })).toBeVisible();
  // Nobody has been asked until the links are sent.
  await page.goto("/app?pile=linked"); await expect(page.getByRole("link", { name: "Download these links again" })).toBeVisible(); await checkPage(page); await page.getByRole("button", { name: `I sent these ${urls.length} links` }).click(); await expect(page.getByRole("heading", { level: 1, name: "links to send" })).toHaveCount(0);
  await page.goto(id); await page.getByText("You asked, and no answer came.").getByRole("button").click(); await page.getByRole("button", { name: /^Yes/ }).click(); await expect(page.getByRole("heading", { name: "Checked" })).toBeVisible();
  await page.getByRole("button", { name: "Open it again" }).first().click(); await expect(page.getByRole("link", { name: "Ask first" })).toBeVisible();
  const mine = await browser.newContext(), who = await mine.newPage(); await who.goto(urls.at(-1)!); await who.getByRole("button", { name: "This isn't for me" }).click(); await who.getByRole("button", { name: /^Yes/ }).click(); await expect(who.getByRole("heading", { name: "Thank you" })).toBeVisible(); await checkPage(who); await mine.close();
  await page.goto("/app?pile=wrong"); await expect(page.locator(".mail li")).toHaveCount(1);
  await page.goto("/app?pile=waiting"); const hold = page.waitForEvent("download"); await page.getByRole("link", { name: "Download the hold list" }).click(); expect((await hold).suggestedFilename()).toMatch(/\.csv$/);
});

test("a policy that says more than its lines, and a hospital without a state", async ({ page }) => {
  await signUp(page); await page.goto("/app/files");
  await page.getByLabel("Placement file (CSV)").setInputFiles(csv("june.csv", ["Acct,Patient,Birth date,Amount due,First bill,Facility", `A-1,Jordan Sample,03/09/1980,100,${day(-40)},Sample Island Hospital`, `A-2,Riley Example,3/9/26,100,${day(-40)},Sample Island Hospital`]));
  await page.getByRole("button", { name: "Add 1 account" }).click(); await expect(page.getByText("Write all four digits")).toBeVisible(); await page.reload(); await page.getByText("1 line left out").click(); await expect(page.getByText(/Line 3: .*1926 or 2026/)).toBeVisible(); await checkPage(page);
  await page.goto("/app/hospitals"); await page.getByRole("link", { name: "Sample Island Hospital" }).click(); await expect(page.getByText("1 line of your files was left out")).toBeVisible();
  await page.getByLabel("Policy (PDF)").setInputFiles(await pdf("policy.pdf", await samplePolicy("Sample Island Hospital", [["Federal poverty level", "Patient pays"], ["Up to 200%", "0%"], ["201% - 250%", "25%"]], ["You may apply for up to 240 days after the first billing statement.", "Applicants must be residents of Sample County."]))); await page.getByRole("button", { name: "Read the policy" }).click();
  await expect(page.getByText("We found 2 lines")).toBeVisible(); await expect(page.getByLabel("Taken off, %").first()).toHaveValue("100"); await expect(page.getByLabel("Taken off, %").nth(1)).toHaveValue("75"); await checkPage(page);
  // Nothing can be approved before the state is chosen and each point is ticked.
  const ok = page.getByRole("button", { name: "Approve these lines" }); await page.getByRole("checkbox", { name: /I checked each line/ }).check(); await ok.click(); await expect(page.getByText(/^Approved by/)).toHaveCount(0);
  await page.locator(".bands").getByLabel("Hospital's state").selectOption("HI"); for (const box of await page.locator(".notes input").all()) await box.check(); await ok.click(); await expect(page.getByText(/^Approved by/).first()).toBeVisible(); await expect(page.getByRole("cell", { name: "$36,720" })).toBeVisible();
  await page.getByText("2 points that the lines leave out").click(); await expect(page.getByText("where a patient must live")).toBeVisible(); await checkPage(page);
});

test("papers missing, a refusal and an appeal", async ({ page }) => {
  await sample(page); await page.goto("/app?pile=waiting"); await page.locator(".mail h3 a").first().click();
  await page.getByText("The hospital asked for more papers").click(); await page.getByLabel("What the hospital still needs").fill("Last tax return"); await page.getByLabel("Last day it gave").fill(day(20)); await checkPage(page); await page.getByRole("button", { name: "Record what is missing" }).click();
  await expect(page.getByRole("heading", { name: "The hospital needs more papers" })).toBeVisible(); await expect(page.locator(".tag")).toContainText("On hold"); await checkPage(page);
  await page.getByRole("button", { name: "Mark as sent" }).click(); await page.getByRole("radio", { name: "Did not approve it" }).check(); await page.getByRole("button", { name: "Record the decision" }).click();
  await page.getByText("The patient asks the hospital to look again").click(); await checkPage(page); await page.getByRole("button", { name: "Record that it was sent again" }).click(); await expect(page.locator(".tag")).toContainText("On hold"); await expect(page.locator(".letter")).toContainText("Hospital did not approve it");
});

test("a missing date is added, and the account moves on", async ({ page }) => {
  await sample(page); await page.goto("/app?pile=fix");
  await page.locator(".mail li", { hasText: "No date for the first bill" }).getByRole("link").click(); await page.getByLabel("Date of the first bill").fill(day(-30)); await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".letter")).toContainText(niceDate(day(-30)));
  await page.goto("/app?pile=fix"); await page.locator(".mail li", { hasText: "Policy not approved yet" }).first().getByRole("link").click(); await page.getByRole("link", { name: "Go to the hospital" }).click();
  await page.getByRole("checkbox").check(); await page.getByRole("button", { name: "Approve these lines" }).click(); await expect(page.getByText(/Approved by/)).toBeVisible();
  await page.goto("/app?pile=fix"); await expect(page.getByText("Nothing here.")).toBeVisible();
});

test("invite, reset, export and delete", async ({ page, browser }) => {
  const errors = errorsOn(page), email = await signUp(page), guest = newEmail("guest");
  await openMenu(page); await page.getByRole("link", { name: "Settings" }).click(); await page.waitForURL("**/app/settings");
  // The zone came from the browser when the workspace was made.
  const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible(); await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles");
  await page.getByLabel("Email of the person to invite").fill(guest); await page.getByRole("button", { name: "Invite", exact: true }).click(); await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage(); await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Corner Shop" })).toBeVisible(); await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password); await theirs.getByRole("button", { name: "Create account and join" }).click();
  await expect(theirs.getByRole("heading", { name: "Set up your desk" })).toBeVisible();
  await theirs.goto("/app/settings"); await expect(theirs.getByText("An owner can change this.")).toBeVisible(); await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0); await expect(theirs.getByText("Pacific. An owner can change it.")).toBeVisible(); await expect(theirs.getByRole("combobox", { name: "Time zone" })).toHaveCount(0); await other.close();
  await openMenu(page); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/");
  await page.goto("/forgot"); await page.getByLabel("Email").fill(email); await page.getByRole("button", { name: "Send me a link" }).click(); await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email))); await page.getByLabel("New password").fill("a brand new password"); await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1"); await signIn(page, email, "a brand new password");
  await page.goto("/app/settings"); const zip = page.waitForEvent("download"); await page.getByRole("link", { name: "Download everything" }).click(); expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click(); await page.getByRole("button", { name: "Yes, delete workspace" }).click(); await page.waitForURL("**/welcome"); await checkPage(page);
  expect(errors).toEqual([]);
});

test("menu, contact form and a wrong password", async ({ page }, info) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.locator("header").getByRole("link", { name: "Pricing" });
  if (info.project.name === "phone") {
    await expect(link).toBeHidden(); expect((await page.locator("header").boundingBox())!.height).toBeLessThan(80);
    const go = (await page.getByRole("link", { name: "Check your first file free" }).first().boundingBox())!; expect(go.y + go.height).toBeLessThan(740);
    await button.click(); await checkPage(page); await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused(); await button.click();
  } else await expect(button).toBeHidden();
  await link.click(); await page.waitForURL("**/pricing");
  await page.goto("/contact"); await page.getByLabel("Your name").fill("Sam"); await page.getByLabel("Email").fill("sam@example.com"); await page.getByLabel("Message").fill("Hello there"); await page.getByRole("button", { name: "Send message" }).click(); await expect(page.getByText("Your message is saved")).toBeVisible();
  await page.goto("/sign-in"); await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password"); await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  test.setTimeout(240_000);
  for (const p of ["/", "/how", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(p); await checkPage(page); }
  await sample(page); const seen = new Set<string>();
  for (const pile of ["ask", "asked", "send", "waiting", "fix", "late", "wrong", "checked", "free"]) {
    await page.goto(`/app?pile=${pile}`); await checkPage(page); const to = page.locator(".mail h3 a"); if (await to.count()) { const at = (await to.first().getAttribute("href"))!; seen.add(at); await page.goto(at); await expect(page.locator("main")).not.toContainText(never); await checkPage(page); }
  }
  expect(seen.size).toBe(8);
  await page.goto("/app/hospitals"); await checkPage(page); const all = await page.locator(".houses h2 a").evaluateAll((x) => x.map((a) => a.getAttribute("href")!)); expect(all).toHaveLength(3);
  for (const p of [...all, "/app/files", "/app/history", "/app/settings"]) { await page.goto(p); await checkPage(page); }
  await page.context().clearCookies(); await signUp(page);
  for (const p of ["/app", "/app/hospitals", "/app/files", "/app/settings", "/app/account", "/app/history"]) { await page.goto(p); await checkPage(page); }
});
