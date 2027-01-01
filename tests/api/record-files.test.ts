import { expect, test } from "vitest";
import { sampleForm } from "@/product/seed";
import { join, signUp, upload } from "./helpers";
import { approved, BANDS, policyFile } from "./made";

test("a member can't delete the policy file or the form of an approved hospital", async () => {
  const o = await signUp(), m = await join(o), h = `/api/hospitals/${await approved(o)}`;
  await o.ok("POST", `${h}/policy`, await policyFile());
  await o.ok("POST", `${h}/form`, upload("form.pdf", new Uint8Array(await sampleForm("Example General"))));
  const { hospital } = await o.ok("PUT", `${h}/policy`, { bands: BANDS, windowDays: 240 });
  expect(hospital.approved_by).toBeTruthy();
  for (const id of [hospital.policy_file, hospital.form_file]) {
    expect((await m.call("DELETE", `/api/files/${id}`)).status).toBe(409);
    expect((await o.get(`/api/files/${id}`)).status).toBe(200);
  }
  // The hospital's own page still takes a form away. The file stays with the papers it had before.
  await o.ok("DELETE", `${h}/form`);
  expect((await o.get(`/api/files/${hospital.form_file}`)).status).toBe(200); expect((await o.ok("GET", h)).hospital.form_file).toBeNull();
});
